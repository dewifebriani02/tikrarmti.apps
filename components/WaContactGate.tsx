'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Download, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { WaOfficialContactCard } from '@/components/WaOfficialContactCard';
import { MTI_WA_DISPLAY, MTI_WA_VCF_PATH } from '@/lib/wa-contact-constants';

interface WaContactGateProps {
  userId: string;
  initialSaved: boolean;
  isAdmin: boolean;
}

/**
 * WaContactGate (Opsi A):
 * 1. Popup Modal per sesi browser bagi seluruh pengguna non-admin yang belum menyimpan nomor WA resmi MTI (0813-8884-240).
 * 2. Sticky Top Strip permanen di bagian atas semua halaman terproteksi apabila popup ditunda ("Nanti saja"),
 *    sampai pengguna mengonfirmasi sudah menyimpan nomor resmi MTI.
 */
export function WaContactGate({ userId, initialSaved, isAdmin }: WaContactGateProps) {
  const router = useRouter();
  const [saved, setSaved] = useState<boolean>(initialSaved);
  const [hydrated, setHydrated] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [checkError, setCheckError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const snoozeKey = `mti_wa_contact_snoozed_${userId}`;

  useEffect(() => {
    setSaved(initialSaved);
  }, [initialSaved]);

  useEffect(() => {
    if (isAdmin || saved) {
      setHydrated(true);
      setIsModalOpen(false);
      return;
    }

    let isSnoozed = false;
    try {
      isSnoozed = window.sessionStorage.getItem(snoozeKey) === '1';
    } catch {
      isSnoozed = false;
    }

    setHydrated(true);
    if (!isSnoozed) {
      setIsModalOpen(true);
    }
  }, [isAdmin, saved, snoozeKey]);

  if (isAdmin || saved || !hydrated) {
    return null;
  }

  const handleSnooze = () => {
    try {
      window.sessionStorage.setItem(snoozeKey, '1');
    } catch {
      // Ignore storage quota / privacy mode errors
    }
    setIsModalOpen(false);
  };

  const handleOpenModal = () => {
    setCheckError('');
    setIsModalOpen(true);
  };

  const handleConfirmSaved = async () => {
    if (!checked) {
      setCheckError(
        `Mohon centang pernyataan bahwa Ukhti sudah menyimpan nomor ${MTI_WA_DISPLAY} di kontak HP terlebih dahulu.`
      );
      return;
    }

    setCheckError('');
    setIsSubmitting(true);

    try {
      const res = await fetch('/api/user/wa-contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ saved: true }),
      });

      if (!res.ok) {
        throw new Error('Gagal menyimpan konfirmasi');
      }

      try {
        window.sessionStorage.removeItem(snoozeKey);
      } catch {
        // Ignore
      }

      setSaved(true);
      setIsModalOpen(false);
      toast.success('Jazakillah khairan Ukhti, konfirmasi simpan nomor resmi MTI berhasil dicatat!');
      router.refresh();
    } catch {
      toast.error('Gagal menyimpan konfirmasi. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      {/* Sticky Top Strip di Seluruh Halaman Terproteksi */}
      <div className="border-b border-amber-300 bg-gradient-to-r from-amber-50 via-amber-100/80 to-amber-50 px-3 py-2 sm:px-4 shadow-2xs z-40">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start sm:items-center gap-2 min-w-0">
            <AlertTriangle className="mt-0.5 sm:mt-0 h-4 w-4 shrink-0 text-amber-700" />
            <p className="text-xs leading-snug text-amber-950">
              <strong className="font-bold">Penting:</strong> Simpan nomor WhatsApp resmi Admin MTI{' '}
              <span className="inline-block rounded bg-white/90 px-1.5 py-0.5 font-mono font-extrabold text-emerald-900 border border-amber-300">
                {MTI_WA_DISPLAY}
              </span>{' '}
              agar info seleksi, hasil ujian, &amp; pengumuman kelas tidak terlewat.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
            <a
              href={MTI_WA_VCF_PATH}
              download="Markaz-Tikrar-Indonesia-MTI.vcf"
              className="inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-white px-2.5 py-1.5 text-[11px] sm:text-xs font-bold text-amber-950 transition-colors hover:bg-amber-50"
            >
              <Download className="h-3.5 w-3.5 text-emerald-700" />
              Unduh Kontak (.vcf)
            </a>
            <button
              type="button"
              onClick={handleOpenModal}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] sm:text-xs font-bold text-white shadow-2xs transition-colors hover:bg-emerald-800 cursor-pointer"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Sudah Simpan
            </button>
          </div>
        </div>
      </div>

      {/* Popup Modal per Sesi Browser */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="wa-contact-gate-title"
        >
          <div className="relative my-auto w-full max-w-lg rounded-3xl border border-emerald-100 bg-white p-4 sm:p-6 shadow-2xl">
            <button
              type="button"
              onClick={handleSnooze}
              aria-label="Tunda pengingat untuk sesi ini"
              className="absolute right-3.5 top-3.5 rounded-full p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-3 pr-7">
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                Pengingat Penting Peserta MTI
              </span>
              <h2 id="wa-contact-gate-title" className="mt-1.5 text-base sm:text-lg font-extrabold text-gray-900">
                Pastikan Nomor Resmi Admin MTI Sudah Tersimpan
              </h2>
              <p className="mt-1 text-xs text-gray-600 leading-relaxed">
                <em>Afwan Ukhti</em>, sistem mencatat <em>Ukhti</em> belum mengonfirmasi penyimpanan nomor WhatsApp resmi
                Markaz Tikrar Indonesia. Simpan sekarang dalam 1 ketukan agar seluruh pesan resmi masuk dengan lancar.
              </p>
            </div>

            <WaOfficialContactCard
              checked={checked}
              onCheckedChange={(val) => {
                setChecked(val);
                if (val && checkError) setCheckError('');
              }}
              checkboxId="wa-gate-modal-checkbox"
              error={checkError}
              disabled={isSubmitting}
              compact
            />

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleConfirmSaved}
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Menyimpan Konfirmasi...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Konfirmasi Sudah Simpan Nomor MTI
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleSnooze}
                disabled={isSubmitting}
                className="w-full rounded-xl px-3 py-2 text-xs font-semibold text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
              >
                Nanti saja (tetap tampilkan pengingat di bagian atas layar)
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
