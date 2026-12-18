'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Loader2, Gauge } from 'lucide-react';
import { cn } from '@/lib/utils';
import { prepareAudioBlob, audioDownloadName } from '@/lib/audio-playback';

interface SafeAudioPlayerProps {
  src: string;
  className?: string;
}

const PLAYBACK_RATES = [1, 1.25, 1.5, 2] as const;
const PLAYBACK_RATE_STORAGE_KEY = 'mti_audio_playback_rate';

function readStoredPlaybackRate(): number {
  if (typeof window === 'undefined') return 1;
  try {
    const raw = window.localStorage.getItem(PLAYBACK_RATE_STORAGE_KEY);
    const parsed = raw ? Number(raw) : NaN;
    if ((PLAYBACK_RATES as readonly number[]).includes(parsed)) {
      return parsed;
    }
  } catch {
    // Ignore storage access errors in private/restricted browsers
  }
  return 1;
}

function storePlaybackRate(rate: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLAYBACK_RATE_STORAGE_KEY, String(rate));
  } catch {
    // Ignore storage access errors
  }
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
  const [playbackRate, setPlaybackRate] = useState<number>(() => readStoredPlaybackRate());
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isProxiedSource = /^https?:\/\//i.test(src) || src.startsWith('/uploads/');

  const applyPlaybackRate = useCallback((el: HTMLAudioElement | null, rate: number) => {
    if (!el) return;
    el.defaultPlaybackRate = rate;
    el.playbackRate = rate;
    // Keep natural pitch at faster speeds so tajweed/makhraj stays clear
    const mediaEl = el as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    if ('preservesPitch' in mediaEl) mediaEl.preservesPitch = true;
    if ('mozPreservesPitch' in mediaEl) mediaEl.mozPreservesPitch = true;
    if ('webkitPreservesPitch' in mediaEl) mediaEl.webkitPreservesPitch = true;
  }, []);

  useEffect(() => {
    applyPlaybackRate(audioRef.current, playbackRate);
  }, [playbackRate, audio?.url, applyPlaybackRate]);

  const handleSelectPlaybackRate = (rate: number) => {
    setPlaybackRate(rate);
    storePlaybackRate(rate);
    applyPlaybackRate(audioRef.current, rate);
  };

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
            throw new Error('File rekaman tidak ditemukan di server. Data pendaftaran tetap tersimpan. Jika belum dinilai, silakan klik tombol "Hapus & Rekam Ulang" di bawah untuk mengunggah ulang rekaman, atau hubungi admin untuk bantuan.');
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
      <audio
        ref={audioRef}
        src={audio.url}
        controls
        preload="metadata"
        onError={handleAudioError}
        onLoadedMetadata={(e) => applyPlaybackRate(e.currentTarget, playbackRate)}
        onPlay={(e) => applyPlaybackRate(e.currentTarget, playbackRate)}
        onRateChange={(e) => {
          const currentRate = e.currentTarget.playbackRate;
          if (currentRate > 0 && currentRate !== playbackRate) {
            setPlaybackRate(currentRate);
            if ((PLAYBACK_RATES as readonly number[]).includes(currentRate)) {
              storePlaybackRate(currentRate);
            }
          }
        }}
        className="w-full focus:outline-none focus:ring-2 focus:ring-blue-500 rounded-lg min-h-[54px]"
      />
      {playbackFailed && <p role="alert" className="mt-2 text-xs text-amber-700">
        Rekaman tidak bisa diputar di browser ini. Unduh lalu coba pemutar audio di HP atau browser lain.
      </p>}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Kecepatan putar audio"
          className="inline-flex items-center gap-1"
        >
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-600 mr-0.5">
            <Gauge className="w-3.5 h-3.5 text-emerald-700" />
            Kecepatan:
          </span>
          {PLAYBACK_RATES.map((rate) => {
            const isActive = playbackRate === rate;
            return (
              <button
                key={rate}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleSelectPlaybackRate(rate)}
                className={cn(
                  'px-2 py-0.5 rounded-md text-xs font-bold transition-colors border cursor-pointer',
                  isActive
                    ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                    : 'bg-white text-gray-700 border-gray-200 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800'
                )}
              >
                {rate}x
              </button>
            );
          })}
        </div>
        <a href={audio.url} download={audio.filename} className="text-xs font-semibold underline text-gray-700 hover:text-gray-900">
          Unduh rekaman
        </a>
      </div>
    </div>
  );
}
