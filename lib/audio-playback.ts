/** Browser-safe container detection for older recordings with incorrect MIME labels. */
export function sniffAudioMime(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  const ascii = (start: number, end: number) => String.fromCharCode(...Array.from(bytes.subarray(start, end)));
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return 'audio/webm';
  if (ascii(0, 4) === 'OggS') return 'audio/ogg';
  if (ascii(4, 8) === 'ftyp') return 'audio/mp4';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return 'audio/wav';
  if (ascii(0, 5) === '#!AMR') return 'audio/amr';
  if (ascii(0, 4) === 'fLaC') return 'audio/flac';
  if (ascii(0, 3) === 'ID3') return 'audio/mpeg';
  if (bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0) return 'audio/aac';
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return 'audio/mpeg';
  return null;
}

/**
 * Unwraps legacy multipart-enveloped audio bytes safely using the actual boundary
 * and returns the cleaned audio bytes plus the sniffed MIME type.
 */
export function unwrapAudioBytes(rawBytes: Uint8Array<ArrayBuffer>): { bytes: Uint8Array<ArrayBuffer>; mime: string | null; header: string } {
  let bytes = rawBytes;
  const header = new TextDecoder().decode(bytes.subarray(0, 1024));
  // Some legacy files contain the multipart envelope. Match its actual boundary,
  // not any CRLF + "--" sequence that might legitimately occur in audio bytes.
  if (header.startsWith('--')) {
    const lineEnd = header.indexOf('\r\n');
    const bodyStart = header.indexOf('\r\n\r\n');
    if (lineEnd > 2 && bodyStart > lineEnd) {
      const boundary = new TextEncoder().encode('\r\n' + header.slice(0, lineEnd));
      const start = bodyStart + 4;
      let end = -1;
      for (let i = start; i <= bytes.length - boundary.length; i++) {
        if (boundary.every((byte, offset) => bytes[i + offset] === byte)) {
          end = i;
          break;
        }
      }
      if (end > start && sniffAudioMime(bytes.subarray(start, end))) {
        bytes = bytes.slice(start, end);
      }
    }
  }
  return { bytes, mime: sniffAudioMime(bytes), header };
}

export async function prepareAudioBlob(blob: Blob): Promise<Blob> {
  if (!blob.size) throw new Error('File rekaman kosong. Hubungi admin untuk memeriksa berkasnya.');
  const { bytes, mime, header } = unwrapAudioBytes(new Uint8Array(await blob.arrayBuffer()));
  if (!mime && (/^\s*(?:<!doctype|<html|\{|\[)/i.test(header) || /text\/html|application\/json/i.test(blob.type))) {
    throw new Error('Server tidak mengirim file audio. Coba lagi atau hubungi admin.');
  }
  return new Blob([bytes], { type: mime || blob.type || 'application/octet-stream' });
}

export function audioDownloadName(mime: string): string {
  const extensions: Record<string, string> = {
    'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/wav': 'wav',
    'audio/mpeg': 'mp3', 'audio/aac': 'aac', 'audio/amr': 'amr', 'audio/flac': 'flac',
  };
  return `rekaman.${extensions[mime.split(';')[0]] || 'audio'}`;
}
