'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Coffee,
  Edit3,
  Info,
  Loader2,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface PostExamBatchDecisionCardProps {
  sourceBatchId?: string | null;
  targetBatchId?: string | null;
  examAttemptId?: string | null;
  compact?: boolean;
  onDecisionSaved?: (decision: 'lanjut' | 'cuti') => void;
}

interface DecisionPayload {
  targetBatch: {
    id: string;
    name: string;
    status: string | null;
    registration_end_date: string | null;
  } | null;
  decision: {
    id: string;
    decision: 'lanjut' | 'cuti';
    chosen_program: 'tikrar_tahfidz' | 'pra_tikrar' | null;
    updated_at: string;
  } | null;
  hasCompletedFinalExam: boolean;
  isRegistrationOpen: boolean;
  canEdit: boolean;
  mustChoosePraTikrar: boolean;
  hasCompletedJuz30: boolean;
  isAlumni: boolean;
}

export function PostExamBatchDecisionCard({
  sourceBatchId,
  targetBatchId,
  examAttemptId,
  compact = false,
  onDecisionSaved,
}: PostExamBatchDecisionCardProps) {
  const [data, setData] = useState<DecisionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<'lanjut' | 'cuti' | null>(null);
  const [editing, setEditing] = useState(false);

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (targetBatchId) qs.set('target_batch_id', targetBatchId);
      if (sourceBatchId) qs.set('source_batch_id', sourceBatchId);

      const res = await fetch(`/api/alumni/post-exam-decision?${qs.toString()}`, {
        cache: 'no-store',
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json.data) {
        setData(json.data);
      }
    } catch (err) {
      console.error('[PostExamBatchDecisionCard] load error:', err);
    } finally {
      setLoading(false);
    }
  }, [sourceBatchId, targetBatchId]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const handleChoose = async (choice: 'lanjut' | 'cuti') => {
    if (!data?.targetBatch?.id) {
      toast.error('Batch pendaftaran berikutnya belum tersedia.');
      return;
    }

    setSaving(choice);
    try {
      const res = await fetch('/api/alumni/post-exam-decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision: choice,
          target_batch_id: data.targetBatch.id,
          source_batch_id: sourceBatchId || undefined,
          exam_attempt_id: examAttemptId || undefined,
          chosen_program:
            choice === 'lanjut'
              ? data.mustChoosePraTikrar
                ? 'pra_tikrar'
                : 'tikrar_tahfidz'
              : undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || json?.error || 'Gagal menyimpan pilihan');
      }

      toast.success(json.data?.message || 'Pilihan berhasil disimpan!');
      setEditing(false);
      await loadState();
      onDecisionSaved?.(choice);
    } catch (err: any) {
      toast.error(err?.message || 'Terjadi kesalahan saat menyimpan pilihan');
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-white p-5 flex items-center gap-3 text-sm text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
        <span>Memuat status kelanjutan batch berikutnya...</span>
      </div>
    );
  }

  if (!data?.targetBatch) return null;

  // In compact mode (e.g. RegistrationHubCard), only show if user is an alumni who finished final exam or already has a decision
  if (compact && !data.hasCompletedFinalExam && !data.decision) {
    return null;
  }

  const currentDecision = data.decision?.decision || null;
  const targetName = data.targetBatch.name || 'Batch Berikutnya';
  const registrationHref = data.mustChoosePraTikrar
    ? `/pendaftaran/pra-tikrar?batchId=${data.targetBatch.id}`
    : `/pendaftaran/tikrar-tahfidz?batchId=${data.targetBatch.id}`;

  const showOptions = !currentDecision || editing;

  return (
    <div
      className={cn(
        'rounded-2xl border-2 overflow-hidden shadow-sm bg-white',
        currentDecision === 'lanjut'
          ? 'border-emerald-300'
          : currentDecision === 'cuti'
          ? 'border-amber-300'
          : 'border-emerald-400 shadow-md shadow-emerald-950/5'
      )}
    >
      {/* Header */}
      <div
        className={cn(
          'px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2',
          currentDecision === 'cuti'
            ? 'bg-gradient-to-r from-amber-50 via-orange-50/60 to-white border-b border-amber-100'
            : 'bg-gradient-to-r from-emerald-900 via-teal-900 to-green-900 text-white'
        )}
      >
        <div className="space-y-0.5">
          <div
            className={cn(
              'inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider',
              currentDecision === 'cuti' ? 'text-amber-800' : 'text-amber-300'
            )}
          >
            <CalendarClock className="h-3.5 w-3.5" />
            Keputusan Alumni Pasca Ujian Akhir
          </div>
          <h3
            className={cn(
              'text-base sm:text-lg font-black tracking-tight',
              currentDecision === 'cuti' ? 'text-gray-900' : 'text-white'
            )}
          >
            Lanjut {targetName} atau Cuti Dulu?
          </h3>
        </div>

        {currentDecision && !editing && data.canEdit && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors self-start sm:self-center',
              currentDecision === 'cuti'
                ? 'bg-amber-600 text-white hover:bg-amber-700'
                : 'bg-white/15 text-white hover:bg-white/25 border border-white/20'
            )}
          >
            <Edit3 className="h-3.5 w-3.5" />
            Ubah Pilihan
          </button>
        )}
      </div>

      {/* Body */}
      <div className="p-5 space-y-4">
        {data.mustChoosePraTikrar && (
          <div className="rounded-xl bg-fuchsia-50 border border-fuchsia-200 p-3.5 text-xs text-fuchsia-900 flex items-start gap-2.5">
            <Info className="h-4 w-4 text-fuchsia-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Ketentuan Program:</strong> Karena Ukhti belum menyelesaikan <strong>Juz 30 di MTI</strong>, apabila memilih <strong>Lanjut</strong>, program yang tersedia adalah <strong>Pra-Tikrar</strong> (kecuali terdapat pengecualian dari Admin).
            </p>
          </div>
        )}

        {showOptions ? (
          <>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              Alhamdulillah Ukhti telah menyelesaikan ujian akhir. Silakan tentukan pilihan untuk{' '}
              <strong>{targetName}</strong> sekarang. Apabila berubah pikiran, pilihan ini{' '}
              <strong>tetap dapat diubah selama masa pendaftaran masih dibuka</strong>.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Option 1: Lanjut */}
              <button
                type="button"
                disabled={saving !== null}
                onClick={() => handleChoose('lanjut')}
                className={cn(
                  'text-left p-4 rounded-2xl border-2 transition-all flex flex-col justify-between gap-3 group',
                  currentDecision === 'lanjut'
                    ? 'border-emerald-600 bg-emerald-50/70'
                    : 'border-emerald-200 hover:border-emerald-500 bg-white hover:bg-emerald-50/40'
                )}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase text-emerald-700">
                      <Sparkles className="h-4 w-4 text-emerald-600" />
                      Pilihan 1 (Direkomendasikan)
                    </span>
                    {saving === 'lanjut' && <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />}
                  </div>
                  <h4 className="text-sm sm:text-base font-black text-gray-900">
                    Lanjut Daftar {targetName}
                  </h4>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {data.mustChoosePraTikrar
                      ? 'Melanjutkan ke program Pra-Tikrar pada batch berikutnya dengan status alumni lanjutan.'
                      : 'Melanjutkan langsung ke batch berikutnya tanpa harus mengulang ujian tulis seleksi seperti pendaftar baru.'}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 group-hover:translate-x-0.5 transition-transform">
                  Pilih Lanjut Sekarang
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>

              {/* Option 2: Cuti */}
              <button
                type="button"
                disabled={saving !== null}
                onClick={() => handleChoose('cuti')}
                className={cn(
                  'text-left p-4 rounded-2xl border-2 transition-all flex flex-col justify-between gap-3 group',
                  currentDecision === 'cuti'
                    ? 'border-amber-600 bg-amber-50/70'
                    : 'border-gray-200 hover:border-amber-400 bg-white hover:bg-amber-50/30'
                )}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase text-amber-700">
                      <Coffee className="h-4 w-4 text-amber-600" />
                      Pilihan 2
                    </span>
                    {saving === 'cuti' && <Loader2 className="h-4 w-4 animate-spin text-amber-600" />}
                  </div>
                  <h4 className="text-sm sm:text-base font-black text-gray-900">
                    Cuti Dulu (Tidak Lanjut)
                  </h4>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    Beristirahat sementara dari program batch ini. Perlu diketahui: jika nanti mendaftar kembali, status akan <strong>disamakan dengan pendaftar baru (wajib mengulang ujian tulis seleksi)</strong>.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800">
                  Pilih Cuti Dulu
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>
            </div>

            {editing && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="text-xs font-semibold text-gray-500 hover:text-gray-800"
                >
                  Batal ubah
                </button>
              </div>
            )}
          </>
        ) : currentDecision === 'lanjut' ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-emerald-50/70 border border-emerald-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-emerald-950">
                  Ukhti memilih: Lanjut Daftar {targetName}
                </p>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  {data.mustChoosePraTikrar
                    ? 'Silakan lanjutkan mengisi formulir pendaftaran Pra-Tikrar.'
                    : 'Status alumni lanjutan Ukhti aktif. Silakan lanjutkan melengkapi formulir pendaftaran.'}
                </p>
              </div>
            </div>
            <Link
              href={registrationHref}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shrink-0 shadow-xs transition-colors"
            >
              <span>
                {data.mustChoosePraTikrar ? 'Isi Form Pra-Tikrar' : `Daftar ${targetName}`}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-amber-950">
                  Ukhti memilih: Cuti untuk {targetName}
                </p>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Catatan: Alumni yang tidak langsung melanjutkan akan disamakan dengan pendaftar baru (wajib mengulang ujian tulis seleksi) apabila mendaftar kembali di kemudian hari.{' '}
                  {data.canEdit &&
                    'Jika berubah pikiran, Ukhti masih bisa klik "Ubah Pilihan" selama masa pendaftaran dibuka.'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
