'use client';

import { useEffect, useState } from 'react';
import { MessageCircle, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { usePersona } from '@/hooks/usePersona';

interface WaContactState {
  saved: boolean;
  number: string;
  link: string;
}

/**
 * Pengingat + ceklis bagi peserta/calon peserta untuk menyimpan nomor WhatsApp resmi MTI,
 * supaya pesan sistem (pengingat ujian, pengumuman) tidak dianggap spam / diblokir.
 */
export function WaContactBanner() {
  const { activePersona } = usePersona();
  const [state, setState] = useState<WaContactState | null>(null);
  const [saving, setSaving] = useState(false);

  const isLearner = activePersona === 'thalibah' || activePersona === 'calon_thalibah';

  useEffect(() => {
    if (!isLearner) return;
    let cancelled = false;
    fetch('/api/user/wa-contact', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.success) setState({ saved: d.saved, number: d.number, link: d.link });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isLearner]);

  if (!isLearner || !state) return null;

  const update = async (saved: boolean) => {
    setSaving(true);
    try {
      const res = await fetch('/api/user/wa-contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ saved }),
      });
      if (!res.ok) throw new Error();
      setState((s) => (s ? { ...s, saved } : s));
      if (saved) toast.success('Jazakillah khairan, terima kasih sudah menyimpan nomor MTI');
    } catch {
      toast.error('Gagal menyimpan konfirmasi. Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  if (state.saved) return null;

  return (
    <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-xl bg-amber-100 p-2 text-amber-800">
          <MessageCircle className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1 space-y-2.5">
          <div>
            <h3 className="text-sm font-bold text-amber-950">Simpan nomor WhatsApp Markaz Tikrar Indonesia</h3>
            <p className="mt-1 text-xs leading-relaxed text-amber-900">
              Pengumuman, pengingat ujian, dan info penting dikirim dari nomor{' '}
              <strong className="whitespace-nowrap">{state.number}</strong>. Mohon simpan nomor ini di kontak HP Ukhti
              (misalnya dengan nama <strong>MTI</strong>) supaya pesan tidak dianggap spam dan nomor kami tidak
              terblokir.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={state.link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Buka chat WhatsApp MTI
            </a>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl bg-white/70 px-3 py-2.5">
            <input
              type="checkbox"
              checked={false}
              disabled={saving}
              onChange={() => update(true)}
              className="mt-0.5 h-4 w-4 cursor-pointer accent-emerald-700"
            />
            <span className="text-xs font-semibold text-gray-800">
              Saya sudah menyimpan nomor {state.number} di kontak HP saya
            </span>
          </label>
        </div>
      </div>
    </div>
  );
}
