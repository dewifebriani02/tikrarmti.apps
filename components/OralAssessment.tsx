'use client';

import { useState, useEffect, useRef } from 'react';
import { Volume2, CheckCircle, XCircle, AlertCircle, Sparkles, Loader2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { AdminVoiceRecorder } from '@/components/AdminVoiceRecorder';
import { SafeAudioPlayer } from '@/components/SafeAudioPlayer';

type NumericField = number | string | null | undefined;

export interface OralAssessmentSavePayload {
  oral_makhraj_errors: number | null;
  oral_sifat_errors: number | null;
  oral_mad_errors: number | null;
  oral_ghunnah_errors: number | null;
  oral_harakat_errors: number | null;
  oral_itmamul_harakat_errors: number | null;
  oral_total_score: number;
  oral_assessment_status: 'pass' | 'fail' | null;
  oral_assessment_notes: string;
  oral_assessment_audio_url: string | null;
}

interface OralAssessmentProps {
  registrationId: string;
  oralSubmissionUrl?: string | null;
  oralFileMissing?: boolean;
  currentAssessment?: {
    oral_makhraj_errors?: NumericField;
    oral_sifat_errors?: NumericField;
    oral_mad_errors?: NumericField;
    oral_ghunnah_errors?: NumericField;
    oral_harakat_errors?: NumericField;
    oral_itmamul_harakat_errors?: NumericField;
    oral_total_score?: NumericField;
    oral_assessment_status?: string | null;
    oral_assessment_notes?: string | null;
    oral_assessment_audio_url?: string | null;
  };
  onSave?: (data: OralAssessmentSavePayload) => void | Promise<void>;
  onResetComplete?: () => void;
  readOnly?: boolean;
  allowNoSubmission?: boolean; // Allow assessment without VN
}

interface ErrorCounts {
  makhraj: number | null;
  sifat: number | null;
  mad: number | null;
  ghunnah: number | null;
  harakat: number | null;
  itmamul_harakat: number | null;
}

interface OralAiDraftData {
  errors: {
    makhraj: number;
    sifat: number;
    mad: number;
    ghunnah: number;
    harakat: number;
    itmamul_harakat: number;
  };
  calculated_score: number;
  recommended_status: 'pass' | 'fail';
  audio_quality: 'clear' | 'noisy' | 'low_volume' | 'unintelligible';
  completeness: 'complete' | 'partial' | 'wrong_verse' | 'empty';
  fluency: 'fluent' | 'minor_hesitation' | 'halting';
  highlights: string[];
  draft_notes: string;
  needs_extra_review: boolean;
  model_used: string;
}

interface PreAiSnapshot {
  errors: ErrorCounts;
  notes: string;
  manualScore: number | null;
  useManualScore: boolean;
}

const PASSING_SCORE = 80;
const MAX_ERRORS_PER_CATEGORY = 10;
const CATEGORY_KEYS = ['makhraj', 'sifat', 'mad', 'ghunnah', 'harakat', 'itmamul_harakat'] as const;

const COMPLETENESS_BADGE: Record<OralAiDraftData['completeness'], { label: string; className: string }> = {
  complete: { label: 'Ayat Lengkap', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  partial: { label: 'Belum Tuntas / Terpotong', className: 'bg-red-100 text-red-800 border-red-200' },
  wrong_verse: { label: 'Ayat Tidak Sesuai', className: 'bg-red-100 text-red-800 border-red-200' },
  empty: { label: 'Tidak Ada Suara Bacaan', className: 'bg-red-100 text-red-800 border-red-200' },
};

const FLUENCY_BADGE: Record<OralAiDraftData['fluency'], { label: string; className: string }> = {
  fluent: { label: 'Lancar & Tartil', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  minor_hesitation: { label: 'Sedikit Terbata', className: 'bg-amber-100 text-amber-800 border-amber-200' },
  halting: { label: 'Terbata-bata', className: 'bg-red-100 text-red-800 border-red-200' },
};

const AUDIO_QUALITY_BADGE: Record<OralAiDraftData['audio_quality'], { label: string; className: string }> = {
  clear: { label: 'Suara Jelas', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  noisy: { label: 'Agak Bising', className: 'bg-amber-100 text-amber-800 border-amber-200' },
  low_volume: { label: 'Volume Kecil', className: 'bg-amber-100 text-amber-800 border-amber-200' },
  unintelligible: { label: 'Suara Kurang Terdengar', className: 'bg-red-100 text-red-800 border-red-200' },
};

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function extractInitialErrors(
  assessment?: OralAssessmentProps['currentAssessment']
): ErrorCounts {
  const isGraded =
    assessment?.oral_assessment_status === 'pass' ||
    assessment?.oral_assessment_status === 'fail' ||
    toNumberOrNull(assessment?.oral_total_score) !== null;

  if (!isGraded) {
    return {
      makhraj: null,
      sifat: null,
      mad: null,
      ghunnah: null,
      harakat: null,
      itmamul_harakat: null,
    };
  }

  return {
    makhraj: toNumberOrNull(assessment?.oral_makhraj_errors),
    sifat: toNumberOrNull(assessment?.oral_sifat_errors),
    mad: toNumberOrNull(assessment?.oral_mad_errors),
    ghunnah: toNumberOrNull(assessment?.oral_ghunnah_errors),
    harakat: toNumberOrNull(assessment?.oral_harakat_errors),
    itmamul_harakat: toNumberOrNull(assessment?.oral_itmamul_harakat_errors),
  };
}

function computeScoreFromErrors(errCounts: ErrorCounts): number | null {
  const pointsPerCategory = 100 / 6; // ~16.67 per category
  const penaltyPerError = pointsPerCategory / 5; // Max 5 errors = 0 points

  if (CATEGORY_KEYS.some((cat) => errCounts[cat] === null)) {
    return null;
  }

  const totalScore = CATEGORY_KEYS.reduce((total, category) => {
    const categoryErrors = errCounts[category] as number;
    if (categoryErrors >= 5) {
      return total + 0;
    }
    const categoryScore = Math.max(0, pointsPerCategory - categoryErrors * penaltyPerError);
    return total + categoryScore;
  }, 0);

  return Math.round(totalScore * 100) / 100;
}

function shouldStartWithManualScore(
  assessment?: OralAssessmentProps['currentAssessment']
): boolean {
  const savedScore = toNumberOrNull(assessment?.oral_total_score);
  if (savedScore === null) return false;
  const initialErrors = extractInitialErrors(assessment);
  const calculated = computeScoreFromErrors(initialErrors);
  if (calculated === null) return true;
  return Math.abs(savedScore - calculated) > 0.05;
}

export function OralAssessment({
  registrationId,
  oralSubmissionUrl,
  oralFileMissing = false,
  currentAssessment,
  onSave,
  onResetComplete,
  readOnly = false,
  allowNoSubmission = false
}: OralAssessmentProps) {
  const [errors, setErrors] = useState<ErrorCounts>(() => extractInitialErrors(currentAssessment));
  const [notes, setNotes] = useState(currentAssessment?.oral_assessment_notes || '');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [existingAudioUrl, setExistingAudioUrl] = useState<string | null>(
    currentAssessment?.oral_assessment_audio_url || null
  );
  const [saving, setSaving] = useState(false);
  const [manualScore, setManualScore] = useState<number | null>(() =>
    toNumberOrNull(currentAssessment?.oral_total_score)
  );
  const [useManualScore, setUseManualScore] = useState<boolean>(() =>
    shouldStartWithManualScore(currentAssessment)
  );

  // AI Co-Pilot draft state (strictly local draft until Ustadzah clicks "Simpan Penilaian")
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<OralAiDraftData | null>(null);
  const [preAiSnapshot, setPreAiSnapshot] = useState<PreAiSnapshot | null>(null);
  const aiAbortRef = useRef<AbortController | null>(null);
  const latestAssessmentRef = useRef(currentAssessment);
  latestAssessmentRef.current = currentAssessment;

  // Sync local state whenever switching to another registration
  useEffect(() => {
    aiAbortRef.current?.abort();
    aiAbortRef.current = null;
    setAiLoading(false);
    setAiError(null);
    setAiDraft(null);
    setPreAiSnapshot(null);

    const latest = latestAssessmentRef.current;
    setErrors(extractInitialErrors(latest));
    setNotes(latest?.oral_assessment_notes || '');
    setAudioBlob(null);
    setExistingAudioUrl(latest?.oral_assessment_audio_url || null);
    setManualScore(toNumberOrNull(latest?.oral_total_score));
    setUseManualScore(shouldStartWithManualScore(latest));
  }, [registrationId]);

  useEffect(() => {
    return () => {
      aiAbortRef.current?.abort();
    };
  }, []);

  const categories = [
    { key: 'makhraj' as const, label: 'Makhraj', shortLabel: 'Makhraj', description: 'Titik keluar huruf' },
    { key: 'sifat' as const, label: 'Sifat', shortLabel: 'Sifat', description: 'Sifat huruf' },
    { key: 'mad' as const, label: 'Mad', shortLabel: 'Mad', description: 'Panjang mad' },
    { key: 'ghunnah' as const, label: 'Ghunnah', shortLabel: 'Ghunnah', description: 'Dengung' },
    { key: 'harakat' as const, label: 'Harakat', shortLabel: 'Harakat', description: 'Tanda baca' },
    { key: 'itmamul_harakat' as const, label: 'Itmamul Harakat', shortLabel: 'Itmam', description: 'Kesempurnaan harakat' },
  ];

  const calculatedScore = computeScoreFromErrors(errors);
  const safeManualScore = toNumberOrNull(manualScore);
  const finalScore: number | null = useManualScore ? safeManualScore : calculatedScore;
  const isPassing = finalScore !== null && finalScore >= PASSING_SCORE;
  const assessmentStatus = finalScore !== null ? (finalScore >= PASSING_SCORE ? 'pass' : 'fail') : null;
  const isComplete = useManualScore ? safeManualScore !== null : calculatedScore !== null;

  const handleErrorChange = (category: keyof ErrorCounts, value: number) => {
    setErrors(prev => ({
      ...prev,
      [category]: Math.max(0, Math.min(MAX_ERRORS_PER_CATEGORY, value))
    }));
  };

  const handleAnalyzeAiDraft = async () => {
    if (!oralSubmissionUrl || oralFileMissing || aiLoading || saving || readOnly) return;

    aiAbortRef.current?.abort();
    const controller = new AbortController();
    aiAbortRef.current = controller;

    setAiLoading(true);
    setAiError(null);

    try {
      const response = await fetch(`/api/admin/tikrar/${registrationId}/ai-oral-draft`, {
        method: 'POST',
        credentials: 'include',
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.success || !payload?.data) {
        throw new Error(payload?.error || 'Gagal menganalisis rekaman VN dengan AI.');
      }

      if (controller.signal.aborted) return;

      const draft = payload.data as OralAiDraftData;

      // Capture pre-AI snapshot once so Ustadzah can revert in 1 click
      setPreAiSnapshot(prev =>
        prev ?? {
          errors: { ...errors },
          notes,
          manualScore,
          useManualScore,
        }
      );

      setErrors({
        makhraj: draft.errors.makhraj,
        sifat: draft.errors.sifat,
        mad: draft.errors.mad,
        ghunnah: draft.errors.ghunnah,
        harakat: draft.errors.harakat,
        itmamul_harakat: draft.errors.itmamul_harakat,
      });
      setUseManualScore(false);
      setManualScore(null);
      if (draft.draft_notes) {
        setNotes(draft.draft_notes);
      }
      setAiDraft(draft);
      toast.success('Draf penilaian AI berhasil dimuat. Silakan tinjau sebelum menyimpan.');
    } catch (err: unknown) {
      const errorObj = err as { name?: string; message?: string };
      if (errorObj?.name === 'AbortError') return;
      const message = errorObj?.message || 'Gagal menganalisis rekaman VN dengan AI.';
      setAiError(message);
      toast.error(message);
    } finally {
      if (aiAbortRef.current === controller) {
        setAiLoading(false);
        aiAbortRef.current = null;
      }
    }
  };

  const handleRevertAiDraft = () => {
    if (!preAiSnapshot) {
      setAiDraft(null);
      setAiError(null);
      return;
    }
    setErrors(preAiSnapshot.errors);
    setNotes(preAiSnapshot.notes);
    setManualScore(preAiSnapshot.manualScore);
    setUseManualScore(preAiSnapshot.useManualScore);
    setAiDraft(null);
    setAiError(null);
    setPreAiSnapshot(null);
    toast.info('Draf AI dibatalkan; nilai dikembalikan ke kondisi semula.');
  };

  const handleSave = async () => {
    if (!onSave || finalScore === null) return;

    setSaving(true);
    try {
      let finalAudioUrl = existingAudioUrl;

      if (audioBlob) {
        const fileName = `${registrationId}-${Date.now()}.webm`;
        const formData = new FormData();
        formData.append('file', audioBlob, fileName);
        formData.append('bucket', 'selection-audios');
        formData.append('subfolder', 'feedback');
        formData.append('customFileName', fileName);

        const uploadRes = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });

        const uploadData = await uploadRes.json();
        if (!uploadRes.ok || !uploadData.success) {
          console.error("Error uploading audio feedback:", uploadData);
          alert('Gagal mengupload audio feedback');
          throw new Error('Gagal mengupload audio feedback');
        }

        finalAudioUrl = uploadData.publicUrl || uploadData.data?.publicUrl;
      }

      await onSave({
        oral_makhraj_errors: errors.makhraj,
        oral_sifat_errors: errors.sifat,
        oral_mad_errors: errors.mad,
        oral_ghunnah_errors: errors.ghunnah,
        oral_harakat_errors: errors.harakat,
        oral_itmamul_harakat_errors: errors.itmamul_harakat,
        oral_total_score: finalScore,
        oral_assessment_status: assessmentStatus,
        oral_assessment_notes: notes,
        oral_assessment_audio_url: finalAudioUrl,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetSubmission = async () => {
    if (!window.confirm("Apakah Ukhti yakin ingin menghapus rekaman ini dan meminta thalibah merekam ulang? Rekaman saat ini akan dihapus permanen.")) {
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`/api/pendaftaran/tikrar/${registrationId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          oral_submission_url: null,
          oral_submission_file_name: null,
          oral_submitted_at: null,
          oral_assessment_status: 'pending',
          oral_makhraj_errors: null,
          oral_sifat_errors: null,
          oral_mad_errors: null,
          oral_ghunnah_errors: null,
          oral_harakat_errors: null,
          oral_itmamul_harakat_errors: null,
          oral_total_score: null,
          oral_assessment_notes: 'NEEDS_REVISION',
          oral_assessment_audio_url: null,
          selection_status: 'pending'
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update database');
      }

      if (onResetComplete) {
        onResetComplete();
      } else {
        alert('Rekaman berhasil dihapus. Status didefinisikan kembali ke belum kirim.');
        window.location.reload();
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Kesalahan tidak diketahui';
      console.error('Error resetting submission:', err);
      alert('Gagal meriset rekaman: ' + message);
    } finally {
      setSaving(false);
    }
  };

  if (!oralSubmissionUrl && !allowNoSubmission) {
    return (
      <div className="bg-gray-50 p-6 rounded-lg">
        <div className="flex items-center gap-2 text-gray-600">
          <AlertCircle className="w-5 h-5" />
          <p>Rekaman oral belum disubmit</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {oralSubmissionUrl ? (
        <div className="bg-green-50 p-4 rounded-lg">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Volume2 className="w-5 h-5 text-green-700" />
              <h4 className="font-semibold text-green-900">Rekaman QS. Al-Fath 29</h4>
            </div>
          </div>
          <SafeAudioPlayer src={oralSubmissionUrl} />
          {!readOnly && (
            <div className="mt-3 flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-green-200/60">
              <button
                type="button"
                onClick={handleAnalyzeAiDraft}
                disabled={saving || aiLoading || oralFileMissing}
                title={
                  oralFileMissing
                    ? 'File rekaman VN tidak ditemukan di server'
                    : 'Minta AI menyimak VN dan mengisi draf skor 6 kategori + draf catatan tajwid'
                }
                className="px-3.5 py-2 bg-indigo-600 text-white hover:bg-indigo-700 disabled:bg-gray-200 disabled:text-gray-500 disabled:cursor-not-allowed rounded-md text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Menganalisis Draf AI...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{aiDraft ? 'Analisis Ulang Draf AI (Co-Pilot)' : 'Analisis Draf AI (Co-Pilot)'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleResetSubmission}
                disabled={saving || aiLoading}
                className="px-3 py-1.5 bg-red-50 text-red-700 hover:bg-red-100 disabled:bg-gray-100 disabled:text-gray-400 border border-red-200 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {saving ? 'Memproses...' : '⚠️ Hapus & Minta Rekam Ulang'}
              </button>
            </div>
          )}

          {aiError && (
            <div role="alert" className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{aiError}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-yellow-50 p-4 rounded-lg">
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle className="w-5 h-5 text-yellow-700" />
            <h4 className="font-semibold text-yellow-900">Tidak Ada Rekaman VN</h4>
          </div>
          <p className="text-sm text-yellow-800">
            Penilaian dilakukan tanpa rekaman video/audio. Pastikan penilaian berdasarkan evaluasi langsung atau metode lain yang sah.
          </p>
        </div>
      )}

      {aiDraft && !readOnly && (
        <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-600 text-white">
                <Sparkles className="w-3 h-3" />
                Draf AI Co-Pilot — Belum Disimpan
              </span>
              <span className="text-xs font-semibold text-indigo-900">
                Skor Draf: {aiDraft.calculated_score.toFixed(2)} ({aiDraft.recommended_status === 'pass' ? 'Rekomendasi Lulus' : 'Rekomendasi Tidak Lulus'})
              </span>
            </div>
            <button
              type="button"
              onClick={handleRevertAiDraft}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-white text-gray-700 hover:bg-gray-100 border border-gray-300 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Kembalikan Nilai Awal
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${COMPLETENESS_BADGE[aiDraft.completeness].className}`}>
              {COMPLETENESS_BADGE[aiDraft.completeness].label}
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${FLUENCY_BADGE[aiDraft.fluency].className}`}>
              {FLUENCY_BADGE[aiDraft.fluency].label}
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${AUDIO_QUALITY_BADGE[aiDraft.audio_quality].className}`}>
              {AUDIO_QUALITY_BADGE[aiDraft.audio_quality].label}
            </span>
          </div>

          {aiDraft.highlights.length > 0 && (
            <div className="bg-white/90 border border-indigo-100 rounded-lg p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-800 mb-1.5">
                Temuan Tajwid Spesifik untuk Disimak Ustadzah:
              </p>
              <ul className="list-disc list-inside space-y-1 text-xs text-gray-800">
                {aiDraft.highlights.map((item, idx) => (
                  <li key={idx} className="leading-relaxed">{item}</li>
                ))}
              </ul>
            </div>
          )}

          {aiDraft.needs_extra_review && (
            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Zona Review Penguji:</strong> Skor berada di rentang ambang batas atau audio kurang optimal. Mohon Ustadzah mencermati kembali <em>lahn khafiy</em> (kesempurnaan <em>itmamul harakat</em>, sifat huruf, dan konsistensi <em>mad</em>) sebelum menyimpan.
              </span>
            </div>
          )}

          <p className="text-[11px] text-indigo-800">
            Angka kesalahan 6 kategori dan draf catatan di bawah telah diisi otomatis. Ustadzah tetap memegang keputusan penuh untuk menyesuaikan angka/catatan sebelum klik <strong>Simpan Penilaian</strong>.
          </p>
        </div>
      )}

      <div className="bg-white border rounded-lg p-6">
        <h4 className="font-semibold text-gray-900 mb-4">Penilaian Tajweed - Klik kategori yang salah</h4>

        {/* Compact Grid Layout - All categories visible at once */}
        <div className="grid grid-cols-1 gap-4 mb-6">
          {categories.map(category => (
            <div key={category.key} className="bg-gray-50 p-4 rounded-lg">
              <div className="flex items-start justify-between gap-4">
                {/* Category Name */}
                <div className="flex-shrink-0 w-24">
                  <p className="text-sm font-semibold text-gray-900">{category.label}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{category.description}</p>
                </div>

                {/* Error Count Buttons - Compact inline */}
                <div className="flex items-center gap-2 flex-wrap">
                  {[0, 1, 2, 3, 4, 5].map((errorCount) => (
                    <button
                      key={errorCount}
                      type="button"
                      onClick={() => handleErrorChange(category.key, errorCount)}
                      disabled={readOnly}
                      className={`w-10 h-10 flex items-center justify-center border-2 rounded-md font-medium transition-all ${
                        errors[category.key] === errorCount
                          ? 'border-green-600 bg-green-600 text-white shadow-md'
                          : 'border-gray-300 bg-white text-gray-700 hover:border-green-500 hover:bg-green-50'
                      } ${readOnly ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                    >
                      {errorCount}
                    </button>
                  ))}
                  {errors[category.key] !== null && (errors[category.key] as number) >= 5 && (
                    <span className="ml-2 px-2 py-1 bg-red-100 text-red-600 text-xs rounded font-medium">
                      0 poin
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Score Display and Manual Override */}
        <div className="mt-6 space-y-4">
          {/* Calculated Score */}
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-blue-600 font-medium">Nilai Otomatis (dari hitungan kesalahan)</p>
                <p className="text-2xl font-bold text-blue-900">
                  {calculatedScore !== null ? calculatedScore.toFixed(2) : '-'}
                </p>
              </div>
              {!useManualScore && calculatedScore !== null && (
                <div className="flex items-center gap-2">
                  {calculatedScore >= PASSING_SCORE ? (
                    <CheckCircle className="w-6 h-6 text-green-600" />
                  ) : (
                    <XCircle className="w-6 h-6 text-red-600" />
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Manual Override Option */}
          {!readOnly && (
            <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useManualScore}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setUseManualScore(checked);
                    if (checked) {
                      if (toNumberOrNull(manualScore) === null) {
                        setManualScore(calculatedScore ?? 0);
                      }
                    } else {
                      setManualScore(null);
                    }
                  }}
                  className="mt-1 w-4 h-4 text-green-600 border-gray-300 rounded focus:ring-green-500"
                />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-yellow-900">Atur Nilai Manual (Override)</p>
                  <p className="text-xs text-yellow-700 mt-0.5">
                    Centang untuk mengatur nilai final secara manual. Gunakan prerogatif ini untuk penyesuaian khusus.
                  </p>
                </div>
              </label>

              {useManualScore && (
                <div className="mt-3 flex items-center gap-3">
                  <label className="text-sm font-medium text-gray-700">Nilai Final:</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={safeManualScore ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === '') {
                        setManualScore(null);
                        return;
                      }
                      const parsed = Number(raw);
                      if (Number.isFinite(parsed)) {
                        setManualScore(Math.max(0, Math.min(100, parsed)));
                      }
                    }}
                    className="w-24 px-3 py-2 border border-gray-300 rounded-md text-center font-bold focus:ring-2 focus:ring-yellow-500 focus:border-yellow-500"
                  />
                  <span className="text-xs text-gray-500">(0-100)</span>
                </div>
              )}
            </div>
          )}

          {/* Final Score Display */}
          <div className={`p-4 rounded-lg ${
            finalScore === null ? 'bg-gray-50 border border-gray-200' :
            isPassing ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
          }`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium" style={{ color: finalScore === null ? '#6b7280' : isPassing ? '#065f46' : '#991b1b' }}>
                  Nilai Final {useManualScore && '(Manual Override)'}
                </p>
                <p className="text-3xl font-bold" style={{ color: finalScore === null ? '#9ca3af' : isPassing ? '#047857' : '#dc2626' }}>
                  {finalScore !== null ? finalScore.toFixed(2) : '-'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {finalScore === null ? (
                  <div className="text-right">
                    <p className="text-lg font-bold text-gray-400">Belum Dinilai</p>
                    <p className="text-xs text-gray-500">Pilih kesalahan di atas</p>
                  </div>
                ) : isPassing ? (
                  <>
                    <CheckCircle className="w-8 h-8 text-green-600" />
                    <div>
                      <p className="text-lg font-bold text-green-900">LULUS</p>
                      <p className="text-xs text-green-600">≥ {PASSING_SCORE}</p>
                    </div>
                  </>
                ) : (
                  <>
                    <XCircle className="w-8 h-8 text-red-600" />
                    <div>
                      <p className="text-lg font-bold text-red-900">TIDAK LULUS</p>
                      <p className="text-xs text-red-600">&#60; {PASSING_SCORE}</p>
                    </div>
                  </>
                )}
              </div>
            </div>

            {finalScore !== null && !isPassing && (
              <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded">
                <p className="text-sm text-yellow-800">
                  <strong>Himbauan:</strong> Peserta akan diminta mendaftar ulang pada batch berikutnya
                  dan dihimbau untuk mengikuti Kelas Tashih Umum untuk memperbaiki bacaan.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-gray-900">
              Catatan Penilaian (Opsional)
            </label>
            {aiDraft && (
              <span className="text-[11px] font-semibold text-indigo-600">
                ✨ Diisi dari draf AI (dapat disunting Ustadzah)
              </span>
            )}
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={readOnly}
            rows={3}
            placeholder="Tambahkan catatan untuk peserta..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500 disabled:bg-gray-100 mb-4"
          />
          {!readOnly && (
            <AdminVoiceRecorder
              existingAudioUrl={existingAudioUrl}
              onAudioReady={(blob) => {
                setAudioBlob(blob);
                if (!blob) setExistingAudioUrl(null); // Deleted
              }}
            />
          )}
        </div>

        {!readOnly && onSave && (
          <div className="mt-4">
            <button
              onClick={handleSave}
              disabled={saving || aiLoading || !isComplete}
              className="w-full px-4 py-2 bg-green-900 text-white rounded-md hover:bg-green-800 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed"
            >
              {saving ? 'Menyimpan...' : aiDraft ? 'Simpan Penilaian Final' : 'Simpan Penilaian'}
            </button>
          </div>
        )}
      </div>

      <div className="bg-blue-50 p-3 rounded-lg text-xs text-blue-900">
        <p className="font-semibold mb-1">Formula: 6 kategori × 16.67 poin | 1 kesalahan = -3.33 poin | ≥5 kesalahan = 0 poin | Lulus ≥{PASSING_SCORE}</p>
      </div>
    </div>
  );
}
