import { createHash, randomUUID } from 'crypto';
import { execFile } from 'child_process';
import { mkdir, readFile, rename, stat, unlink, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join, resolve, sep } from 'path';
import { promisify } from 'util';
import { getCurrentUser } from '@/lib/auth';
import { unwrapAudioBytes } from '@/lib/audio-playback';

const execFileAsync = promisify(execFile);

const UPLOAD_DIR = resolve(process.env.UPLOAD_DIR || join(process.cwd(), 'public', 'uploads'));
const MP3_CACHE_DIR = join(tmpdir(), 'tikrar-audio-mp3-cache');
const MAX_AUDIO_BYTES = 50 * 1024 * 1024;
const TRANSCODE_TIMEOUT_MS = 30_000;
// On shared VPS hosts ffmpeg is often installed per-user (no root), so allow an
// explicit path before falling back to PATH lookup.
const FFMPEG_BIN = process.env.FFMPEG_PATH?.trim() || 'ffmpeg';
let ffmpegMissingLogged = false;

const AUDIO_CONTENT_TYPES: Record<string, string> = {
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  opus: 'audio/opus',
  wav: 'audio/wav',
  webm: 'audio/webm',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  '3gp': 'audio/3gpp',
  amr: 'audio/amr',
  flac: 'audio/flac',
};

const PRODUCTION_HOSTS = ['markaztikrar.id', 'www.markaztikrar.id'];

function getAllowedHosts(appUrl: string): Set<string> {
  const hosts = new Set<string>(PRODUCTION_HOSTS);
  try {
    hosts.add(new URL(appUrl).host);
  } catch {
    // ignore malformed NEXT_PUBLIC_APP_URL
  }
  if (process.env.NODE_ENV !== 'production') {
    hosts.add('localhost:3000');
    hosts.add('localhost');
  }
  return hosts;
}

function parseByteRange(rangeHeader: string | null, totalLength: number): { start: number; end: number } | 'invalid' | null {
  if (!rangeHeader || totalLength <= 0) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return 'invalid';

  const [, startStr, endStr] = match;
  if (!startStr && !endStr) return 'invalid';

  let start: number;
  let end: number;

  if (!startStr) {
    const suffixLength = Number(endStr);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return 'invalid';
    start = Math.max(0, totalLength - suffixLength);
    end = totalLength - 1;
  } else {
    start = Number(startStr);
    end = endStr ? Number(endStr) : totalLength - 1;
  }

  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= totalLength || end < start) {
    return 'invalid';
  }

  return { start, end: Math.min(end, totalLength - 1) };
}

function buildAudioResponse(bytes: Uint8Array<ArrayBuffer>, contentType: string, request: Request, headOnly = false): Response {
  const totalLength = bytes.byteLength;
  const baseHeaders: Record<string, string> = {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': 'inline',
    'Cache-Control': 'private, max-age=31536000, immutable',
  };

  const range = parseByteRange(request.headers.get('range'), totalLength);
  if (range === 'invalid') {
    return new Response('Range Not Satisfiable', {
      status: 416,
      headers: {
        ...baseHeaders,
        'Content-Range': `bytes */${totalLength}`,
      },
    });
  }

  if (range) {
    const chunk = bytes.subarray(range.start, range.end + 1);
    return new Response(headOnly ? null : chunk, {
      status: 206,
      headers: {
        ...baseHeaders,
        'Content-Range': `bytes ${range.start}-${range.end}/${totalLength}`,
        'Content-Length': String(chunk.byteLength),
      },
    });
  }

  return new Response(headOnly ? null : bytes, {
    status: 200,
    headers: {
      ...baseHeaders,
      'Content-Length': String(totalLength),
    },
  });
}

async function transcodeToMp3(sourceBytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer> | null> {
  const hash = createHash('sha256').update(sourceBytes).digest('hex');
  const cachedPath = join(MP3_CACHE_DIR, `${hash}.mp3`);

  const cachedStat = await stat(cachedPath).catch(() => null);
  if (cachedStat?.isFile() && cachedStat.size > 0) {
    return new Uint8Array(await readFile(cachedPath));
  }

  await mkdir(MP3_CACHE_DIR, { recursive: true });
  const runId = randomUUID();
  const inputPath = join(MP3_CACHE_DIR, `${runId}.input`);
  const tempOutputPath = join(MP3_CACHE_DIR, `${runId}.mp3`);

  try {
    await writeFile(inputPath, sourceBytes);
    await execFileAsync(
      FFMPEG_BIN,
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-i',
        inputPath,
        '-vn',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '96k',
        '-ar',
        '44100',
        '-ac',
        '1',
        tempOutputPath,
      ],
      { timeout: TRANSCODE_TIMEOUT_MS }
    );

    const mp3Bytes = new Uint8Array(await readFile(tempOutputPath));
    if (!mp3Bytes.byteLength) return null;

    await rename(tempOutputPath, cachedPath).catch(() => undefined);
    return mp3Bytes;
  } catch (err: any) {
    if (err?.code === 'ENOENT') {
      if (!ffmpegMissingLogged) {
        ffmpegMissingLogged = true;
        console.warn(`Audio proxy: ffmpeg not found (${FFMPEG_BIN}); MP3 fallback disabled.`);
      }
      return null;
    }
    console.error('Audio proxy MP3 transcode failed:', err?.message || err);
    return null;
  } finally {
    await unlink(inputPath).catch(() => undefined);
    await unlink(tempOutputPath).catch(() => undefined);
  }
}

async function handleAudioRequest(request: Request, headOnly: boolean): Promise<Response> {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return new Response('Unauthorized', { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const audioUrl = searchParams.get('url');
    const requestedFormat = searchParams.get('format')?.toLowerCase() || '';

    if (!audioUrl) {
      return new Response('Missing url parameter', { status: 400 });
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || `https://${PRODUCTION_HOSTS[0]}`;

    let target: URL;
    try {
      target = new URL(audioUrl, appUrl);
    } catch {
      return new Response('Invalid url', { status: 400 });
    }

    const isAllowedOrigin =
      (target.protocol === 'https:' || target.protocol === 'http:') &&
      !target.username &&
      !target.password &&
      getAllowedHosts(appUrl).has(target.host);

    if (!isAllowedOrigin || !target.pathname.startsWith('/uploads/')) {
      return new Response('Unauthorized audio origin', { status: 403 });
    }

    let relativePart: string;
    try {
      relativePart = decodeURIComponent(target.pathname.slice('/uploads/'.length));
    } catch {
      return new Response('Invalid url', { status: 400 });
    }

    const ext = relativePart.split('.').pop()?.toLowerCase() || '';
    const extContentType = AUDIO_CONTENT_TYPES[ext];
    if (!extContentType) {
      return new Response('Unsupported audio type', { status: 415 });
    }

    // Resolve and make sure the file stays inside the uploads directory
    const localFilePath = resolve(UPLOAD_DIR, relativePart);
    if (!localFilePath.startsWith(UPLOAD_DIR + sep)) {
      return new Response('Forbidden', { status: 403 });
    }

    let rawBytes: Uint8Array<ArrayBuffer>;
    const fileStat = await stat(localFilePath).catch(() => null);
    if (fileStat?.isFile()) {
      if (fileStat.size > MAX_AUDIO_BYTES) {
        return new Response('Audio file too large', { status: 413 });
      }
      rawBytes = new Uint8Array(await readFile(localFilePath));
    } else {
      // Not on this server's disk (e.g. local dev) — fetch the same file from the allowed host
      const response = await fetch(target.toString(), { redirect: 'error' });
      if (!response.ok) {
        return new Response('Failed to fetch audio', { status: response.status === 404 ? 404 : 502 });
      }

      const declaredLength = Number(response.headers.get('content-length') || 0);
      if (declaredLength > MAX_AUDIO_BYTES) {
        return new Response('Audio file too large', { status: 413 });
      }

      const audioBuffer = await response.arrayBuffer();
      if (audioBuffer.byteLength > MAX_AUDIO_BYTES) {
        return new Response('Audio file too large', { status: 413 });
      }

      rawBytes = new Uint8Array(audioBuffer);
    }

    const { bytes, mime } = unwrapAudioBytes(rawBytes);
    const resolvedContentType = mime || extContentType;

    if (requestedFormat === 'mp3' && resolvedContentType !== 'audio/mpeg') {
      const mp3Bytes = await transcodeToMp3(bytes);
      if (!mp3Bytes) {
        return new Response('MP3 transcode unavailable', { status: 501 });
      }
      return buildAudioResponse(mp3Bytes, 'audio/mpeg', request, headOnly);
    }

    return buildAudioResponse(bytes, resolvedContentType, request, headOnly);
  } catch (error) {
    console.error('Audio proxy error:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}

/**
 * GET /api/audio-proxy?url=<audio url>[&format=mp3]
 * Serves recorded audio from our own /uploads/ directory (same-origin, avoids CORS),
 * with magic-byte MIME detection, HTTP Range support for Safari/iOS, and optional
 * server-side MP3 fallback for browsers that cannot decode WebM/Ogg/Opus inline.
 */
export async function GET(request: Request) {
  return handleAudioRequest(request, false);
}

export async function HEAD(request: Request) {
  return handleAudioRequest(request, true);
}
