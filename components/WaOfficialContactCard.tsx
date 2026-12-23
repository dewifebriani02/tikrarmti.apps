'use client';

import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink, MessageCircle, ShieldCheck, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  MTI_WA_CONTACT_NAME,
  MTI_WA_DISPLAY,
  MTI_WA_E164,
  MTI_WA_GREET_LINK,
  MTI_WA_RAW_LOCAL,
  MTI_WA_VCF_PATH,
} from '@/lib/wa-contact-constants';

interface WaOfficialContactCardProps {
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  showCheckbox?: boolean;
  checkboxId?: string;
  checkboxLabel?: string;
  error?: string;
  compact?: boolean;
  disabled?: boolean;
  className?: string;
}

export function WaOfficialContactCard({
  checked = false,
  onCheckedChange,
  showCheckbox = Boolean(onCheckedChange),
  checkboxId = 'wa-contact-saved-checkbox',
  checkboxLabel = `Saya sudah menyimpan nomor resmi Admin MTI (${MTI_WA_DISPLAY}) di kontak HP saya`,
  error,
  compact = false,
  disabled = false,
  className,
}: WaOfficialContactCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(MTI_WA_RAW_LOCAL);
      setCopied(true);
      toast.success(`Nomor ${MTI_WA_DISPLAY} berhasil disalin ke clipboard`);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.info(`Nomor Admin MTI: ${MTI_WA_DISPLAY}`);
    }
  };

  const handleDownloadVcf = () => {
    toast.success('File kontak MTI sedang diunduh', {
      description: 'Silakan buka file "Markaz-Tikrar-Indonesia-MTI.vcf" lalu ketuk Simpan di Kontak HP Ukhti.',
      duration: 6000,
    });
  };

  return (
    <div
      className={cn(
        'rounded-2xl border bg-gradient-to-br from-emerald-50/90 via-white to-amber-50/70 shadow-xs transition-all',
        error ? 'border-red-400 ring-1 ring-red-200' : 'border-emerald-200',
        compact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-5',
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
          <UserPlus className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              Kontak Resmi Sistem &amp; Admin MTI
            </div>
            <h3 className={cn('mt-1.5 font-bold text-gray-900', compact ? 'text-sm' : 'text-sm sm:text-base')}>
              Wajib Simpan Nomor WhatsApp Resmi Markaz Tikrar Indonesia
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-gray-600">
              Seluruh pengumuman seleksi, hasil ujian, undangan grup, dan pengingat kelas dikirim dari nomor resmi ini.
              Mohon simpan di kontak HP <em>Ukhti</em> agar pesan tidak masuk spam dan nomor resmi MTI tidak terblokir.
            </p>
          </div>

          {/* Box Nomor Resmi */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-xl border border-emerald-200/90 bg-white px-3.5 py-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                Simpan dengan Nama Kontak:
              </p>
              <p className="truncate text-xs sm:text-sm font-bold text-gray-900">{MTI_WA_CONTACT_NAME}</p>
            </div>
            <div className="flex items-baseline gap-2 sm:text-right">
              <span className="font-mono text-base sm:text-lg font-extrabold tracking-tight text-emerald-800">
                {MTI_WA_DISPLAY}
              </span>
              <span className="text-[11px] font-medium text-gray-500">({MTI_WA_E164})</span>
            </div>
          </div>

          {/* Tombol Aksi Cepat */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={MTI_WA_VCF_PATH}
              download="Markaz-Tikrar-Indonesia-MTI.vcf"
              onClick={handleDownloadVcf}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-emerald-800"
            >
              <Download className="h-3.5 w-3.5" />
              Simpan Kontak Otomatis (.vcf)
            </a>

            <a
              href={MTI_WA_GREET_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-900 transition-colors hover:bg-emerald-50"
            >
              <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
              Sapa Admin di WA
              <ExternalLink className="h-3 w-3 opacity-70" />
            </a>

            <button
              type="button"
              onClick={handleCopyNumber}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-gray-500" />
                  Salin Nomor
                </>
              )}
            </button>
          </div>

          {/* Checkbox Konfirmasi */}
          {showCheckbox && (
            <div className="pt-0.5">
              <label
                htmlFor={checkboxId}
                className={cn(
                  'flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-3 transition-colors',
                  checked
                    ? 'border-emerald-400 bg-emerald-50/80'
                    : error
                      ? 'border-red-300 bg-red-50/50'
                      : 'border-amber-200 bg-amber-50/60 hover:bg-amber-50'
                )}
              >
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={(e) => onCheckedChange?.(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded accent-emerald-700"
                />
                <span className="text-xs sm:text-sm font-semibold leading-snug text-gray-900">
                  {checkboxLabel} <span className="text-red-500">*</span>
                </span>
              </label>
              {error && <p className="mt-1.5 text-xs sm:text-sm font-medium text-red-500">{error}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
