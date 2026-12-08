'use client';

import React, { useEffect, useState } from 'react';
import { FormattedQuestionText } from '@/components/exam/FormattedQuestionText';
import {
  X,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  User,
  TrendingUp,
  BookOpen,
  FileText,
  AlertCircle,
  Phone,
  Mail,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface SectionResult {
  section_number: number;
  section_title: string;
  total_questions: number;
  correct_answers: number;
  percentage: number;
}

interface ReviewItem {
  questionId: string;
  number: number;
  section_number?: number;
  section_title: string;
  question_text: string;
  question_package?: string | null;
  juz_code?: string | null;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
}

interface AttemptDetailResponse {
  attempt: {
    id: string;
    user_id: string;
    juz_number: number;
    exam_type?: string | null;
    status: string;
    started_at?: string | null;
    submitted_at?: string | null;
    total_questions: number;
    correct_answers: number;
    score: number;
  };
  participant?: {
    id: string;
    full_name: string | null;
    email: string | null;
    whatsapp: string | null;
  } | null;
  registration?: {
    id: string;
    batch_id: string | null;
    batch_name: string | null;
    chosen_juz: string | null;
    confirmed_chosen_juz: string | null;
    effective_juz: string | null;
  } | null;
  sections: SectionResult[];
  review?: ReviewItem[];
  overall_percentage: number;
  passing_score: number;
  passed: boolean;
}

interface AdminExamAttemptDetailModalProps {
  attemptId: string | null;
  onClose: () => void;
}

export function AdminExamAttemptDetailModal({
  attemptId,
  onClose,
}: AdminExamAttemptDetailModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<AttemptDetailResponse | null>(null);
  const [reviewFilter, setReviewFilter] = useState<'wrong' | 'all' | 'correct'>('wrong');

  useEffect(() => {
    if (!attemptId) {
      setDetail(null);
      setError(null);
      return;
    }

    let cancelled = false;
    const fetchDetail = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/exam/attempts/${attemptId}`);
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok || !data.result) {
          setError(data.error || 'Gagal memuat detail hasil ujian');
          setDetail(null);
        } else {
          const result: AttemptDetailResponse = data.result;
          setDetail(result);
          const wrongCount = (result.review || []).filter((r) => !r.isCorrect).length;
          setReviewFilter(wrongCount > 0 ? 'wrong' : 'all');
        }
      } catch (e) {
        if (!cancelled) {
          setError('Terjadi kesalahan saat menghubungi server');
          setDetail(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchDetail();
    return () => {
      cancelled = true;
    };
  }, [attemptId]);

  useEffect(() => {
    if (!attemptId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [attemptId, onClose]);

  if (!attemptId) return null;

  const formatDuration = (startedAt?: string | null, submittedAt?: string | null) => {
    if (!startedAt || !submittedAt) return '-';
    const diffSec = Math.max(
      0,
      Math.floor((new Date(submittedAt).getTime() - new Date(startedAt).getTime()) / 1000)
    );
    const hours = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;
    if (hours > 0) return `${hours}j ${mins}m ${secs}d`;
    if (mins > 0) return `${mins}m ${secs}d`;
    return `${secs}d`;
  };

  const formatDateTime = (iso?: string | null) => {
    if (!iso) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Jakarta',
    }).format(new Date(iso)) + ' WIB';
  };

  const reviewItems = detail?.review || [];
  const wrongItems = reviewItems.filter((r) => !r.isCorrect);
  const correctItems = reviewItems.filter((r) => r.isCorrect);
  const visibleReview =
    reviewFilter === 'wrong'
      ? wrongItems
      : reviewFilter === 'correct'
        ? correctItems
        : reviewItems;

  const isFinalExam = detail?.attempt?.exam_type === 'final-exam';
  const isSubmitted = detail?.attempt?.status === 'submitted';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[92vh] shadow-2xl overflow-hidden flex flex-col border border-gray-100">
        {/* Sticky Header */}
        <div className="px-5 sm:px-7 py-4 sm:py-5 border-b border-gray-100 bg-gradient-to-r from-green-900 to-emerald-800 text-white flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span
                className={cn(
                  'px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider',
                  isFinalExam ? 'bg-amber-400 text-amber-950' : 'bg-white/20 text-white'
                )}
              >
                {isFinalExam ? 'Ujian Akhir Tulisan (CBT)' : 'Ujian Seleksi / Daftar Ulang'}
              </span>
              {detail?.registration?.batch_name && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/15 text-green-50">
                  {detail.registration.batch_name}
                </span>
              )}
              {detail?.attempt && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/15 text-green-50">
                  Soal Juz {detail.attempt.juz_number}
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-black tracking-tight truncate flex items-center gap-2">
              <User className="w-5 h-5 shrink-0 opacity-80" />
              <span>{detail?.participant?.full_name || 'Detail Hasil Ujian Thalibah'}</span>
            </h2>
            {detail?.participant && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-green-100/90 mt-1">
                {detail.participant.whatsapp && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    {detail.participant.whatsapp}
                  </span>
                )}
                {detail.participant.email && (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3 h-3" />
                    {detail.participant.email}
                  </span>
                )}
                {detail.registration?.effective_juz && (
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />
                    Target Juz: <strong>{detail.registration.effective_juz}</strong>
                    {detail.registration.confirmed_chosen_juz &&
                      detail.registration.chosen_juz &&
                      detail.registration.confirmed_chosen_juz !== detail.registration.chosen_juz && (
                        <span className="opacity-75">
                          (awal: {detail.registration.chosen_juz})
                        </span>
                      )}
                  </span>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 bg-gray-50/60">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-gray-500">
              <Loader2 className="w-10 h-10 text-green-800 animate-spin mb-3" />
              <p className="text-sm font-semibold">Memuat detail jawaban ujian...</p>
            </div>
          ) : error ? (
            <div className="py-16 flex flex-col items-center justify-center text-center">
              <AlertCircle className="w-12 h-12 text-red-500 mb-3" />
              <p className="font-bold text-gray-800">{error}</p>
            </div>
          ) : detail ? (
            <>
              {/* Score & Meta Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div
                  className={cn(
                    'rounded-2xl p-4 border shadow-sm col-span-2 sm:col-span-1 flex flex-col justify-between',
                    !isSubmitted
                      ? 'bg-amber-50 border-amber-200'
                      : detail.passed
                        ? 'bg-emerald-50 border-emerald-200'
                        : 'bg-red-50 border-red-200'
                  )}
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                    Nilai Akhir
                  </div>
                  <div
                    className={cn(
                      'text-3xl font-black mt-1',
                      !isSubmitted
                        ? 'text-amber-700'
                        : detail.passed
                          ? 'text-emerald-700'
                          : 'text-red-700'
                    )}
                  >
                    {isSubmitted ? `${detail.overall_percentage}%` : 'Draft'}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs font-bold">
                    {!isSubmitted ? (
                      <span className="text-amber-700">Sedang mengerjakan</span>
                    ) : detail.passed ? (
                      <span className="text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Lulus (KKM {detail.passing_score}%)
                      </span>
                    ) : (
                      <span className="text-red-700 inline-flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> Belum Lulus (KKM {detail.passing_score}%)
                      </span>
                    )}
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    Benar / Total
                  </div>
                  <div className="text-2xl font-black text-emerald-700 mt-1">
                    {detail.attempt.correct_answers}{' '}
                    <span className="text-sm font-bold text-gray-400">
                      / {detail.attempt.total_questions}
                    </span>
                  </div>
                  <div className="text-xs text-red-600 font-semibold mt-1">
                    Salah: {Math.max(0, (detail.attempt.total_questions || 0) - (detail.attempt.correct_answers || 0))} soal
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Durasi
                  </div>
                  <div className="text-xl font-black text-gray-900 mt-1">
                    {formatDuration(detail.attempt.started_at, detail.attempt.submitted_at)}
                  </div>
                  <div className="text-[11px] text-gray-500 mt-1">
                    Mulai: {formatDateTime(detail.attempt.started_at)}
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                    Waktu Submit
                  </div>
                  <div className="text-sm font-bold text-gray-900 mt-1.5 leading-snug">
                    {formatDateTime(detail.attempt.submitted_at)}
                  </div>
                  <div className="text-[11px] text-gray-400 mt-1">
                    Status: <span className="font-semibold text-gray-600">{detail.attempt.status}</span>
                  </div>
                </div>
              </div>

              {/* Section Breakdown */}
              {detail.sections && detail.sections.length > 0 && (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-wider mb-3.5 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-green-700" />
                    Rincian per Bagian ({detail.sections.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {detail.sections.map((sec) => {
                      const secPassed = sec.percentage >= detail.passing_score;
                      return (
                        <div
                          key={sec.section_number}
                          className="rounded-xl border border-gray-100 bg-gray-50/60 p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-gray-900 truncate">
                                {sec.section_title}
                              </p>
                              <p className="text-[11px] text-gray-500">
                                {sec.correct_answers} / {sec.total_questions} benar
                              </p>
                            </div>
                            <span
                              className={cn(
                                'text-sm font-black shrink-0',
                                secPassed ? 'text-emerald-700' : 'text-orange-600'
                              )}
                            >
                              {sec.percentage}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                            <div
                              className={cn(
                                'h-full rounded-full transition-all',
                                secPassed ? 'bg-emerald-600' : 'bg-orange-500'
                              )}
                              style={{ width: `${sec.percentage}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Per-Question Answer Review */}
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h3 className="text-sm font-black text-gray-900 uppercase tracking-wider flex items-center gap-2">
                    <FileText className="w-4 h-4 text-green-700" />
                    Review Jawaban Soal ({reviewItems.length})
                  </h3>

                  <div className="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-0.5 text-xs font-bold self-start">
                    <button
                      type="button"
                      onClick={() => setReviewFilter('wrong')}
                      className={cn(
                        'px-3 py-1.5 rounded-lg transition-all',
                        reviewFilter === 'wrong'
                          ? 'bg-red-600 text-white shadow-sm'
                          : 'text-gray-600 hover:text-gray-900'
                      )}
                    >
                      Salah ({wrongItems.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewFilter('all')}
                      className={cn(
                        'px-3 py-1.5 rounded-lg transition-all',
                        reviewFilter === 'all'
                          ? 'bg-green-900 text-white shadow-sm'
                          : 'text-gray-600 hover:text-gray-900'
                      )}
                    >
                      Semua ({reviewItems.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewFilter('correct')}
                      className={cn(
                        'px-3 py-1.5 rounded-lg transition-all',
                        reviewFilter === 'correct'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-gray-600 hover:text-gray-900'
                      )}
                    >
                      Benar ({correctItems.length})
                    </button>
                  </div>
                </div>

                {reviewItems.length === 0 ? (
                  <p className="text-sm text-gray-500 text-center py-8">
                    Belum ada jawaban tersimpan untuk attempt ini.
                  </p>
                ) : visibleReview.length === 0 ? (
                  <div className="text-center py-8 rounded-xl bg-emerald-50/60 border border-emerald-100">
                    <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                    <p className="text-sm font-bold text-emerald-800">
                      {reviewFilter === 'wrong'
                        ? 'Masyaa Allah, tidak ada soal yang salah!'
                        : 'Tidak ada soal pada filter ini.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {visibleReview.map((item) => (
                      <div
                        key={item.questionId}
                        className={cn(
                          'rounded-2xl border p-4 transition-colors',
                          item.isCorrect
                            ? 'border-emerald-200/80 bg-emerald-50/40'
                            : 'border-red-200/80 bg-red-50/40'
                        )}
                      >
                        <div className="flex flex-wrap items-center gap-2 mb-2.5 text-xs">
                          <span className="px-2 py-0.5 rounded-md bg-white border border-gray-200 font-black text-gray-800">
                            Soal #{item.number}
                          </span>
                          {item.section_title && (
                            <span className="text-gray-600 font-medium">{item.section_title}</span>
                          )}
                          {item.question_package && (
                            <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold text-[10px] border border-indigo-100">
                              Paket {item.question_package}
                            </span>
                          )}
                          <span className="ml-auto">
                            {item.isCorrect ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Benar
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-800 font-bold text-[11px]">
                                <XCircle className="w-3.5 h-3.5" /> Salah
                              </span>
                            )}
                          </span>
                        </div>

                        <FormattedQuestionText text={item.question_text} className="mb-3" />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                          <div
                            className={cn(
                              'rounded-xl px-3.5 py-2.5 border',
                              item.isCorrect
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                : 'bg-red-50 border-red-200 text-red-900'
                            )}
                          >
                            <div className="text-[10px] font-black uppercase tracking-wider opacity-70 mb-0.5">
                              Jawaban Thalibah
                            </div>
                            <div className="font-semibold break-words">
                              {item.userAnswer || '(tidak dijawab)'}
                            </div>
                          </div>

                          <div className="rounded-xl px-3.5 py-2.5 border bg-white border-emerald-200 text-emerald-900">
                            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-700 mb-0.5">
                              Kunci Jawaban
                            </div>
                            <div className="font-semibold break-words">
                              {item.correctAnswer || '-'}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
