'use client';

import React, { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { prepareAudioBlob, audioDownloadName } from '@/lib/audio-playback';

interface SafeAudioPlayerProps {
  src: string;
  className?: string;
}

function browserCanPlayAudio(mime: string): boolean {
  if (typeof document === 'undefined' || !mime) return true;
  const baseMime = mime.split(';')[0].trim().toLowerCase();
  if (!baseMime || baseMime === 'application/octet-stream') return false;
  const probe = document.createElement('audio');
  if (typeof probe.canPlayType !== 'function') return true;
  if (probe.canPlayType(baseMime) !== '') return true;
  if (baseMime === 'audio/webm' && probe.canPlayType('audio/webm; codecs="opus"') !== '') return true;
  if (baseMime === 'audio/ogg' && probe.canPlayType('audio/ogg; codecs="opus"') !== '') return true;
  return false;
}

export function SafeAudioPlayer({ src, className }: SafeAudioPlayerProps) {
  // Remount on source changes so an old recording/error never appears for the new source.
  return <AudioSource key={src} src={src} className={className} />;
}

function AudioSource({ src, className }: SafeAudioPlayerProps) {
  const [audio, setAudio] = useState<{ url: string; filename: string; mime: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playbackFailed, setPlaybackFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [forceMp3, setForceMp3] = useState(false);

  const isProxiedSource = /^https?:\/\//i.test(src) || src.startsWith('/uploads/');

  useEffect(() => {
    const controller = new AbortController();
    let createdUrl: string | null = null;
    setAudio(null);
    setError(null);
    setPlaybackFailed(false);

    const load = async () => {
      try {
        if (!src) throw new Error('Alamat rekaman belum tersedia.');
        // Route local uploads through the same authenticated reader as absolute URLs.
        const baseFetchUrl = isProxiedSource
          ? `/api/audio-proxy?url=${encodeURIComponent(src)}` : src;
        const fetchUrl = isProxiedSource && forceMp3
          ? `${baseFetchUrl}&format=mp3`
          : baseFetchUrl;

        const response = await fetch(fetchUrl, { signal: controller.signal, cache: 'no-store' });
        if (!response.ok) {
          if (forceMp3 && response.status === 501) {
            setPlaybackFailed(true);
            throw new Error('Rekaman tidak bisa diputar di browser ini. Unduh lalu coba pemutar audio di HP atau browser lain.');
          }
          if (response.status === 404 || response.status === 410) {
            throw new Error('File rekaman tidak ditemukan di server. Hubungi admin untuk memulihkan berkas. Data pendaftaran tetap tersimpan; jangan hapus rekaman untuk mencoba memperbaikinya.');
          }
          if (response.status === 401 || response.status === 403) {
            throw new Error('Rekaman tidak dapat diakses. Muat ulang halaman dan pastikan Ukhti sudah login.');
          }
          throw new Error(`Gagal mengambil rekaman (HTTP ${response.status}). Silakan coba lagi.`);
        }
        let blob = await prepareAudioBlob(await response.blob());

        // Safari / iOS cannot decode WebM/Ogg/Opus/AMR inline; request server MP3 transcode
        // automatically so admins can listen inline without downloading every recording.
        if (isProxiedSource && !forceMp3 && !browserCanPlayAudio(blob.type) && blob.type !== 'audio/mpeg') {
          try {
            const mp3Res = await fetch(`${baseFetchUrl}&format=mp3`, {
              signal: controller.signal,
              cache: 'no-store',
            });
            if (mp3Res.ok) {
              const mp3Blob = await prepareAudioBlob(await mp3Res.blob());
              if (mp3Blob.type === 'audio/mpeg') {
                blob = mp3Blob;
              }
            }
          } catch {
            // Fall back to original blob if transcode is unavailable or aborted
          }
        }

        if (controller.signal.aborted) return;
        createdUrl = URL.createObjectURL(blob);
        setAudio({ url: createdUrl, filename: audioDownloadName(blob.type), mime: blob.type });
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof TypeError
            ? 'Rekaman belum bisa diambil. Periksa koneksi internet lalu coba lagi.'
            : err instanceof Error ? err.message : 'Gagal mengambil rekaman. Silakan coba lagi.');
        }
      }
    };
    void load();
    return () => {
      controller.abort();
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [src, attempt, forceMp3, isProxiedSource]);

  const handleAudioError = () => {
    const baseMime = audio?.mime.split(';')[0].trim().toLowerCase() || '';
    // If browser reported "maybe" for WebM/Ogg/Opus/AMR/3GP but failed during decode,
    // automatically retry once with server-side MP3 transcode.
    if (
      isProxiedSource &&
      !forceMp3 &&
      baseMime !== 'audio/mpeg' &&
      baseMime !== 'audio/wav'
    ) {
      setForceMp3(true);
      return;
    }
    setPlaybackFailed(true);
  };

  if (error) {
    return (
      <div className={cn('p-4 bg-red-50 border border-red-100 rounded-2xl text-sm text-red-700', className)}>
        <p role="alert">{error}</p>
        <button type="button" onClick={() => { setForceMp3(false); setAttempt(value => value + 1); }} className="mt-2 font-semibold underline">
          Coba lagi
        </button>
      </div>
    );
  }

  if (!audio) {
    return (
      <div role="status" className={cn('flex items-center gap-3 p-4 bg-gray-50 rounded-2xl border border-gray-100 text-xs font-semibold text-gray-500 justify-center', className)}>
        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
        <span>Memuat audio...</span>
      </div>
    );
  }

  return (
    <div className={cn('w-full', className)}>
      <audio src={audio.url} controls preload="metadata" onError={handleAudioError}
        className="w-full focus:outline-none focus:ring-2 focus:ring-blue-500 rounded-lg min-h-[54px]" />
      {playbackFailed && <p role="alert" className="mt-2 text-xs text-amber-700">
        Rekaman tidak bisa diputar di browser ini. Unduh lalu coba pemutar audio di HP atau browser lain.
      </p>}
      <a href={audio.url} download={audio.filename} className="mt-2 inline-block text-xs font-semibold underline">
        Unduh rekaman
      </a>
    </div>
  );
}
