'use client';

import React, { useState, useMemo, useEffect } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { useMyRegistrations, useAllRegistrations } from '@/hooks/useRegistrations';
import { useActiveBatch, useRegistrationBatch, useBatches } from '@/hooks/useBatches';
import { useDashboardStats, useLearningJourney, useUserProgress, useJurnalStatus } from '@/hooks/useDashboard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

import { CheckCircle, AlertCircle, BookOpen, Award, Target, Calendar, TrendingUp, Edit, Clock, Phone, MapPin, Ban, Info, RotateCcw, FileText, HeartHandshake, Star, Sparkles, User, BadgeCheck, Zap, Eye, Play, FileCheck, Lock, Circle, Heart, AppWindow, Users } from 'lucide-react';
import { SWRLoadingFallback, SWRErrorFallback } from '@/lib/swr/providers';
import { ReviewSubmissionModal } from '@/components/ReviewSubmissionModal';
import { FinalExamPortalModal } from '@/components/dashboard/FinalExamPortalModal';
import { Pendaftaran } from '@/types/database';
import { ExamEligibility } from '@/types/exam';
import { TimelineItem, TimelineItemWithStatus } from '@/components/TimelineMilestone';
import { useBatchTimeline } from '@/hooks/useBatchTimeline';
import { formatFullDateIndo, formatDateIndo, getDayNameIndo, toHijri, isWibDateStarted, isWibDatePassed, getWibDateKey } from '@/lib/utils/date-helpers';
import { getRoleRank, ROLE_RANKS, isStaff } from '@/lib/roles';
import { cn } from '@/lib/utils';
import { getRequiredSelectionExam, isNoSelectionExamJuz } from '@/lib/exam-utils';

// Extended type for tikrar registration with all fields from pendaftaran_tikrar_tahfidz table
interface TikrarRegistration extends Pendaftaran {
  chosen_juz?: string;
  main_time_slot?: string;
  backup_time_slot?: string;
  full_name?: string;
  wa_phone?: string;
  address?: string;
  motivation?: string;
  oral_submission_url?: string;
  oral_submitted_at?: string;
  oral_score?: number;
  oral_assessment_status?: string;
  exam_score?: number;
  written_quiz_submitted_at?: string;
  selection_status?: 'pending' | 'selected' | 'not_selected' | 'waitlist';
  final_juz?: string;
  oral_total_score?: number;
  needs_revision?: boolean;
  // daftar_ulang is now inherited from Pendaftaran interface
}

// Pairing data interface
interface PairingData {
  submission_id?: string;
  current_user: {
    id: string;
    full_name: string;
    email: string;
    zona_waktu: string;
    whatsapp: string | null;
    tanggal_lahir: string | null;
    chosen_juz: string;
    main_time_slot: string;
    backup_time_slot: string;
  };
  pairing: {
    id: string;
    pairing_type: string;
    paired_at: string;
    is_group_of_3: boolean;
    user_role: 'user_1' | 'user_2' | 'user_3' | null;
  };
  user_1: {
    id: string;
    full_name: string;
    email: string;
    zona_waktu: string;
    whatsapp: string | null;
    tanggal_lahir: string | null;
    chosen_juz: string;
    main_time_slot: string;
    backup_time_slot: string;
  };
  user_2: {
    id: string;
    full_name: string;
    email: string;
    zona_waktu: string;
    whatsapp: string | null;
    tanggal_lahir: string | null;
    chosen_juz: string;
    main_time_slot: string;
    backup_time_slot: string;
  };
  user_3: {
    id: string;
    full_name: string;
    email: string;
    zona_waktu: string;
    whatsapp: string | null;
    tanggal_lahir: string | null;
    chosen_juz: string;
    main_time_slot: string;
    backup_time_slot: string;
  } | null;
  partner_details?: {
    partner_name: string | null;
    partner_relationship: string | null;
    partner_notes: string | null;
    partner_wa_phone: string | null;
    is_mutual_match?: boolean;
    partner_type?: string;
    partner_user_id?: string;
  } | null;
}

// Helper functions for formatting
const getJuzLabel = (juz: string | undefined | null) => {
  if (!juz) return '-';
  const cleanJuz = juz.toUpperCase();
  if (cleanJuz.endsWith('A') || cleanJuz.endsWith('B')) {
    return `Juz ${cleanJuz.slice(0, -1)} (Bagian ${cleanJuz.slice(-1)})`;
  }
  return `Juz ${cleanJuz}`;
};

const getDayNameFromNumber = (dayNum: number | string | undefined | null) => {
  if (dayNum === undefined || dayNum === null) return '-';
  const num = typeof dayNum === 'string' ? parseInt(dayNum) : dayNum;
  const days = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  return days[num] || '-';
};

// Helper to get concise clean batch name (e.g. "Batch 4")
const getBatchShortName = (b?: { name?: string | null; batch_number?: number | null } | null) => {
  if (!b) return 'Batch';
  const match = b.name?.match(/Batch\s+\d+/i);
  if (match) return match[0];
  if (b.batch_number) return `Batch ${b.batch_number}`;
  return b.name || 'Batch';
};

export default function PerjalananSaya() {
  const { user, isLoading: authLoading, isAuthenticated, isUnauthenticated } = useAuth();
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);
  const [examEligibility, setExamEligibility] = useState<ExamEligibility | null>(null);
  const [hasSessionError, setHasSessionError] = useState(false);
  const [pairingData, setPairingData] = useState<PairingData | null>(null);
  const [isLoadingPairing, setIsLoadingPairing] = useState(false);
  const [finalExams, setFinalExams] = useState<any[]>([]);
  const [finalWrittenAttempt, setFinalWrittenAttempt] = useState<any | null>(null);
  const [isAlumnus, setIsAlumnus] = useState(false);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);

  // User batch filter selector
  const handleSelectBatch = (id: string) => {
    setSelectedBatchId(id);
  };

  // Sync batchId from URL query param if provided
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlBatch = params.get('batchId') || params.get('batch');
      if (urlBatch) {
        setSelectedBatchId(urlBatch);
      }
    }
  }, []);
  
  useEffect(() => {
    fetch('/api/alumni/testimonial/my')
      .then(res => res.json())
      .then(data => {
        if (data && typeof data.isAlumni === 'boolean') {
          setIsAlumnus(data.isAlumni);
        }
      })
      .catch(err => console.error('Error fetching alumni status:', err));
  }, []);
  
  // Review Modal States
  const [reviewType, setReviewType] = useState<'written' | 'oral' | 'akad' | null>(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [isExamPortalOpen, setIsExamPortalOpen] = useState(false);

  // Fetch Akad Quiz status
  const { data: akadQuizData, isLoading: akadQuizLoading } = useSWR('/api/akad-quiz/attempts', (url: string) => fetch(url).then(r => r.json()));
  const hasPassedAkadQuiz = akadQuizData?.data?.[0]?.passed === true;

  // Identify if user is Admin/Staff for preview mode
  const isAdmin = useMemo(() => {
    const primaryRole = (user as any)?.primaryRole;
    return getRoleRank(primaryRole) >= ROLE_RANKS.admin;
  }, [user]);

  // SWR hooks for data fetching - useAllRegistrations to show ALL registrations (no batch filter)
  const { registrations, isLoading: registrationsLoading, error: registrationsError } = useAllRegistrations();
  const { activeBatch, isLoading: activeBatchLoading } = useActiveBatch();
  const { registrationBatch, isLoading: regBatchLoading } = useRegistrationBatch();
  const { batches: allBatches } = useBatches();
  const { progress } = useUserProgress();
  const { journey } = useLearningJourney();
  
  // Compute list of all available batches for this user (Open batch, Active batch, and Registered batches)
  const availableBatches = useMemo(() => {
    const batchesMap = new Map<string, { id: string; name: string }>();

    const getBatchLabel = (b: { id: string; name?: string | null; batch_number?: number | null; status?: string | null }) => {
      const shortName = getBatchShortName(b);
      if (registrationBatch && b.id === registrationBatch.id) {
        return `${shortName} (Pendaftaran Dibuka)`;
      }
      if (activeBatch && b.id === activeBatch.id) {
        return `${shortName} (Sedang Berjalan)`;
      }
      return shortName;
    };

    // 1. Add registrationBatch first (so it appears at the top of dropdown)
    if (registrationBatch) {
      batchesMap.set(registrationBatch.id, {
        id: registrationBatch.id,
        name: getBatchLabel(registrationBatch)
      });
    }

    // 2. Add activeBatch (ongoing KBM batch)
    if (activeBatch && !batchesMap.has(activeBatch.id)) {
      batchesMap.set(activeBatch.id, {
        id: activeBatch.id,
        name: getBatchLabel(activeBatch)
      });
    }

    // 3. Add all batches from user registrations
    if (registrations && registrations.length > 0) {
      registrations.forEach(reg => {
        if (reg.batch_id && !batchesMap.has(reg.batch_id)) {
          const matched = allBatches?.find(b => b.id === reg.batch_id);
          const shortName = matched ? getBatchShortName(matched) : ((reg as any).batch_name?.match(/Batch\s+\d+/i)?.[0] || 'Batch');
          const suffix = (reg.batch_id === registrationBatch?.id)
            ? ' (Pendaftaran Dibuka)'
            : (reg.batch_id === activeBatch?.id)
            ? ' (Sedang Berjalan)'
            : ' (Riwayat)';
          batchesMap.set(reg.batch_id, {
            id: reg.batch_id,
            name: `${shortName}${suffix}`
          });
        }
      });
    }

    // 4. Add any other open or ongoing batches from allBatches
    if (allBatches && allBatches.length > 0) {
      allBatches.forEach(b => {
        if (!batchesMap.has(b.id) && (b.status === 'open' || b.status === 'ongoing')) {
          batchesMap.set(b.id, {
            id: b.id,
            name: getBatchLabel(b)
          });
        }
      });
    }

    return Array.from(batchesMap.values());
  }, [registrationBatch, activeBatch, registrations, allBatches]);

  // Priority: User Selected -> Open/Registration Batch (Batch Baru yang sedang buka) -> Latest User Registration -> Active/Ongoing Batch -> First Available
  const batchId = useMemo(() => {
    // 1. Explicit user selection from dropdown filter
    if (selectedBatchId) {
      return selectedBatchId;
    }

    // 2. Default: Open batch yang sedang buka (Batch Baru)
    // Sesuai instruksi: calon thalibah baru maupun thalibah berjalan defaultnya di batch baru yang sedang buka
    if (registrationBatch?.id) {
      return registrationBatch.id;
    }

    // 3. Fallback: Latest registration of user
    if (registrations && registrations.length > 0 && registrations[0].batch_id) {
      return registrations[0].batch_id;
    }

    // 4. Fallback: Active ongoing batch
    if (activeBatch?.id) {
      return activeBatch.id;
    }

    // 5. Fallback: First available batch
    if (allBatches && allBatches.length > 0) {
      return allBatches[0].id;
    }

    return null;
  }, [selectedBatchId, registrationBatch, registrations, activeBatch, allBatches]);

  // Check if user has an active ongoing registration in activeBatch
  const userOngoingReg = useMemo(() => {
    if (!registrations || !activeBatch) return null;
    return registrations.find(r => r.batch_id === activeBatch.id && ['approved', 'pending'].includes(r.status));
  }, [registrations, activeBatch]);

  const userRole = (user as any)?.primaryRole || 'thalibah';
  const canSeeAdminStats = isStaff(userRole);
  const { stats, isLoading: statsLoading } = useDashboardStats(canSeeAdminStats);
  const { jurnalStatus, isLoading: jurnalLoading } = useJurnalStatus(undefined, batchId || undefined);

  // Unified Statistics Logic (Same as Dashboard)
  const statsOverview = useMemo(() => {
    const totalHariTarget = canSeeAdminStats ? (stats?.totalHariTarget || 0) : (jurnalStatus?.summary.total_blocks || 0);
    const hariAktual = canSeeAdminStats ? (stats?.hariAktual || 0) : (jurnalStatus?.summary.completed_blocks || 0);
    const percentage = totalHariTarget > 0 ? Math.round((hariAktual / totalHariTarget) * 100) : 0;
    
    return {
      totalHariTarget,
      hariAktual,
      percentage
    };
  }, [canSeeAdminStats, stats, jurnalStatus]);

  const percentage = statsOverview.percentage;
  const completedCount = statsOverview.hariAktual;
  const totalCount = statsOverview.totalHariTarget;

  const isMurajaahCompleted = useMemo(() => {
    if (!jurnalStatus || !jurnalStatus.blocks) return false;
    const murajaahBlocks = jurnalStatus.blocks.filter((b: any) => b.week_number === 11 || b.block_code?.startsWith('M'));
    if (murajaahBlocks.length === 0) return false;
    return murajaahBlocks.every((b: any) => b.is_completed);
  }, [jurnalStatus]);

  // Current user registration specifically for current batchId
  const currentBatchReg = useMemo(() => {
    if (!registrations || !batchId) return null;
    const batchRegs = registrations.filter(reg => reg.batch_id === batchId && reg.status !== 'withdrawn');
    return (
      batchRegs.find(reg => reg.selection_status === 'selected') ||
      batchRegs.find(reg => (reg as any).needs_revision || (reg as any).oral_assessment_status === 'needs_revision' || (reg as any).oral_assessment_notes === 'NEEDS_REVISION') ||
      batchRegs.find(reg => !!(reg as any).oral_submission_url) ||
      batchRegs[0] ||
      registrations.find(reg => reg.batch_id === batchId) ||
      null
    );
  }, [registrations, batchId]);

  // Fetch batch timeline data - scoped to current batchId and currentBatchReg
  const { batch, timeline: batchTimeline, isLoading: batchLoading } = useBatchTimeline(batchId, {
    registrationStatus: currentBatchReg && (currentBatchReg.selection_status === 'selected' || currentBatchReg.status === 'completed') ? 'approved' : currentBatchReg?.status as any,
    selectionStatus: currentBatchReg?.selection_status
  });

  // Calculate registration status from SWR data - safely handle undefined registrations
  const registrationStatus = useMemo(() => {
    if (!user || !registrations || registrations.length === 0) {
      return { hasRegistered: false };
    }

    // Filter registrations to only those matching the current batchId
    const batchRegistrations = batchId 
      ? registrations.filter(reg => reg.batch_id === batchId)
      : registrations;

    if (batchRegistrations.length === 0) {
      return { hasRegistered: false };
    }

    // hasRegistered = true for anyone with registration (except withdrawn)
    // This allows rejected users to still see their journey timeline
    const hasAnyRegistration = batchRegistrations.some(reg => reg.status !== 'withdrawn');
    const hasActiveRegistration = batchRegistrations.some(reg => ['approved', 'pending'].includes(reg.status));
    const approvedRegistration = batchRegistrations.find(reg => reg.selection_status === 'selected');
    const revisionRegistration = batchRegistrations.find(reg =>
      (reg as any)?.needs_revision ||
      (reg as any)?.oral_assessment_status === 'needs_revision' ||
      (reg as any)?.oral_assessment_notes === 'NEEDS_REVISION'
    );
    const oralSubmittedRegistration = batchRegistrations.find(reg => !!(reg as any)?.oral_submission_url);
    const registration = (approvedRegistration || revisionRegistration || oralSubmittedRegistration || batchRegistrations[0]) as TikrarRegistration;

    const showSelectionResult = isWibDateStarted(batch?.selection_result_date);

    const displaySelectionStatus = showSelectionResult ? (registration?.selection_status || 'pending') : 'pending';
    const displayStatus = showSelectionResult ? (registration?.status || 'pending') : 'pending';

    return {
      hasRegistered: hasAnyRegistration, // Show timeline for all registered users (including rejected)
      registration: registration ? { ...registration, status: displayStatus, selection_status: displaySelectionStatus } : undefined,
      hasActiveRegistration,
      pendingApproval: batchRegistrations.some(reg => reg.selection_status === 'pending') || !showSelectionResult,
      approved: showSelectionResult && !!approvedRegistration,
      rejected: showSelectionResult && batchRegistrations.some(reg => reg.selection_status === 'not_selected'),
      isAlumnus,
      // Consider having oral assessment as having submitted (even without url if admin input score manually)
      hasOralSubmission: !!(
        (registration?.oral_submission_url ||
        (registration?.oral_assessment_status && registration?.oral_assessment_status !== 'pending' && registration?.oral_assessment_status !== 'not_submitted' && registration?.oral_assessment_status !== 'needs_revision') ||
        (registration?.oral_total_score != null && registration?.oral_total_score > 0) ||
        (registration?.oral_score != null && registration?.oral_score > 0)) &&
        !((registration as any)?.needs_revision || registration?.oral_assessment_status === 'needs_revision' || (registration as any)?.oral_assessment_notes === 'NEEDS_REVISION')
      ),
      oralSubmissionUrl: registration?.oral_submission_url,
      oralSubmittedAt: registration?.oral_submitted_at,
      oralAssessmentStatus: registration?.oral_assessment_status || 'pending',
      oralScore: registration?.oral_total_score || (registration as any)?.oral_score,
      registrationId: registration?.id,
      chosenJuz: registration?.chosen_juz,
      examStatus: (registration as any)?.exam_status,
      examScore: registration?.exam_score,
      examSubmittedAt: (registration as any)?.exam_submitted_at,
      needsRevision: (registration as any)?.needs_revision || registration?.oral_assessment_status === 'needs_revision' || (registration as any)?.oral_assessment_notes === 'NEEDS_REVISION',
      writtenQuizSubmittedAt: registration?.written_quiz_submitted_at || (registration as any)?.written_submitted_at,
      selectionStatus: displaySelectionStatus,
      showSelectionResult,
      oralAssessmentAudioUrl: (registration as any)?.oral_assessment_audio_url,
      oralAssessmentNotes: (registration as any)?.oral_assessment_notes,
    };
  }, [user, registrations, batch, isAlumnus, batchId]);

  const isJuz30 = isNoSelectionExamJuz(registrationStatus?.chosenJuz);
  const requiredSelectionExam = getRequiredSelectionExam(registrationStatus?.chosenJuz);

  const isLoading = authLoading || registrationsLoading || akadQuizLoading;

  const daftarUlangArray = registrationStatus?.registration?.daftar_ulang;
  const daftarUlangData = Array.isArray(daftarUlangArray) ? daftarUlangArray[0] : daftarUlangArray;
  // Check individual completion of each sub-step from daftar_ulang data
  const hasAkadFiles = !!(daftarUlangData?.akad_files && daftarUlangData.akad_files.length > 0);
  const isAkadSubmitted = !!(daftarUlangData && (
    daftarUlangData.akad_status === 'submitted' || 
    daftarUlangData.akad_status === 'approved' || 
    (daftarUlangData.status === 'approved' && !daftarUlangData.akad_status) ||
    (daftarUlangData.status === 'submitted' && !daftarUlangData.akad_status)
  ));
  // hasAkad = akad files uploaded AND status is submitted/approved
  const hasAkad = hasAkadFiles && isAkadSubmitted;
  
  const hasHalaqah = !!(daftarUlangData?.ujian_halaqah_id || daftarUlangData?.tashih_halaqah_id);
  const hasPartnerSelection = !!(daftarUlangData?.partner_type);
  const isPartnerSubmitted = !!(daftarUlangData && (
    daftarUlangData.partner_status === 'submitted' || 
    daftarUlangData.partner_status === 'approved' || 
    (daftarUlangData.status === 'approved' && !daftarUlangData.partner_status) ||
    (daftarUlangData.status === 'submitted' && !daftarUlangData.partner_status)
  ));
  const isSelfMatch = daftarUlangData?.partner_type === 'self_match';
  const isMutualSelfMatch = !!(pairingData as any)?.partner_details?.is_mutual_match;
  const isPartnerComplete = (isPartnerSubmitted && (!isSelfMatch || isMutualSelfMatch)) || daftarUlangData?.pairing_status === 'paired';
  
  const hasPhase3 = hasAkad && hasHalaqah && isPartnerComplete;
  const hasPartner = !!(pairingData) || (hasHalaqah && hasPartnerSelection && isPartnerSubmitted);
  
  const partner = [pairingData?.user_1, pairingData?.user_2, pairingData?.user_3].find(p => p && p.id !== user?.id);
  const partnerName = partner ? partner.full_name : pairingData?.partner_details?.partner_name;

  // PHASE TRACKER LOGIC
  const phases = useMemo(() => {
    if (!user || isLoading) return [];

    const isProfileComplete = !!(user.full_name && user.whatsapp && (user as any).tanggal_lahir);
    const isSelectionDone = registrationStatus?.selectionStatus && registrationStatus.selectionStatus !== 'pending';
    const chosenJuz = (registrationStatus?.registration as any)?.daftar_ulang?.confirmed_chosen_juz ||
                      (registrationStatus?.registration as any)?.confirmed_chosen_juz ||
                      (registrationStatus?.registration as any)?.chosen_juz || '';
    const isHalfJuzTikrar = /^[0-9]+[AB]$/i.test(chosenJuz.trim());
    const isPraTikrar = !isHalfJuzTikrar && ((registrationStatus?.registration?.program as any)?.class_type === 'pra_tahfidz' || registrationStatus?.selectionStatus === 'waitlist');
    // Lulus jika nilai oral assessment >= 80 atau jika status seleksi sudah 'selected' (misal: alumni yang diluluskan otomatis)
    const isSelectionPassed = (registrationStatus?.oralScore != null && registrationStatus.oralScore >= 80) || registrationStatus?.selectionStatus === 'selected';
    // Pra-Tikrar tidak melalui Daftar Ulang/Akad sama sekali (langsung Jurnal Harian &
    // Tashih begitu periode mulai), jadi "enrollment" mereka dianggap selesai begitu
    // masuk status Pra-Tikrar, tanpa menunggu re_enrollment_completed dari form Daftar Ulang.
    const isEnrollmentDone = isPraTikrar || registrationStatus?.registration?.re_enrollment_completed === true;
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const getIsDatePassed = (dateStr: string | null | undefined) => isWibDatePassed(dateStr);

    const getIsDateStarted = (dateStr: string | null | undefined) => isWibDateStarted(dateStr);

    const formatDateShort = (dateStr: string | null | undefined) => {
      const key = getWibDateKey(dateStr);
      if (!key) return '';
      const [, monthStr, dayStr] = key.split('-');
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      return `${parseInt(dayStr, 10)} ${months[parseInt(monthStr, 10) - 1]}`;
    };

    const formatDateRangeShort = (startStr: string | null | undefined, endStr: string | null | undefined) => {
      if (!startStr) return '';
      if (!endStr) return formatDateShort(startStr);
      return `${formatDateShort(startStr)} - ${formatDateShort(endStr)}`;
    };

    const reviewWeekEnd = batch?.review_week_end_date ? new Date(batch.review_week_end_date) : null;
    const isLearningDone = isEnrollmentDone && getIsDatePassed(batch?.review_week_end_date);

    const isRegistrationStarted = getIsDateStarted(batch?.registration_start_date);
    const isRegistrationDone = getIsDatePassed(batch?.registration_end_date);
    const isSelectionStarted = getIsDateStarted(batch?.selection_start_date);
    const isSelectionDoneByDate = getIsDateStarted(batch?.re_enrollment_date) || getIsDatePassed(batch?.selection_result_date);
    const isReEnrollmentStarted = getIsDateStarted(batch?.re_enrollment_date);
    const isReEnrollmentDoneByDate = getIsDatePassed(batch?.opening_class_date);
    const isLearningDoneByDate = getIsDateStarted(batch?.final_exam_start_date) || getIsDatePassed(batch?.review_week_end_date);
    const isGraduationDoneByDate = getIsDatePassed(batch?.graduation_end_date);
    const isFinalExamStarted = getIsDateStarted(batch?.final_exam_start_date);
    
    // Check if user has registered for the current batch
    const hasFormPendaftaran = !!registrationStatus?.registration?.id;
    const isEditModeUrl = hasFormPendaftaran && !isReEnrollmentDoneByDate;

    const oralExam = finalExams.find(r => r.schedule?.exam_type === 'oral');
    const writtenExam = finalExams.find(r => r.schedule?.exam_type === 'written');
    const hasCompletedFinalWritten = !!(
      (finalWrittenAttempt && finalWrittenAttempt.status === 'submitted') ||
      (writtenExam && writtenExam.status === 'graded') ||
      (oralExam && oralExam.score_tulisan !== null && oralExam.score_tulisan !== undefined)
    );
    const finalWrittenScore = finalWrittenAttempt?.score ?? writtenExam?.score_tulisan ?? oralExam?.score_tulisan;

    // Graduation is done only when both oral and written exams have been completed/graded
    const isGraduationDone = !!(oralExam?.status === 'graded' && hasCompletedFinalWritten);


    // Sub-phase detailed logic & data formatting
    const hasOral = !!(registrationStatus?.hasOralSubmission);
    const hasWritten = !!(registrationStatus?.examStatus === 'completed');
    const isOralGraded =
      ['pass', 'fail'].includes(registrationStatus?.oralAssessmentStatus || '') ||
      (!!registrationStatus?.selectionStatus && registrationStatus.selectionStatus !== 'pending');
    const isBatchClosed = ['closed', 'archived', 'completed'].includes(String(batch?.status || ''));
    const canSubmitOrUpdateOral = !isBatchClosed && !isSelectionDoneByDate && !isOralGraded;

    return [
      { 
        id: 1, name: 'Pendaftaran', status: isRegistrationDone ? 'completed' : 'current', 
        desc: batch?.registration_start_date ? `${formatDateIndo(batch.registration_start_date)} - ${formatDateIndo(batch.registration_end_date || '')}` : 'Lengkapi Profil', 
        icon: <User className="w-4 h-4" />,
        subPhases: [
          { name: 'Lengkapi Profil', done: isProfileComplete, data: isProfileComplete ? `${user.full_name} (${user.whatsapp})` : 'Belum lengkap', reviewType: isProfileComplete ? 'profile' : null },
          { 
            name: 'Form Pendaftaran', 
            date: formatDateRangeShort(batch?.registration_start_date, batch?.registration_end_date),
            done: hasFormPendaftaran, 
            data: hasFormPendaftaran ? 'Pendaftaran Berhasil' : 'Belum daftar', 
            reviewType: hasFormPendaftaran ? 'registration' : null, 
            isEditAction: !isRegistrationDone || isEditModeUrl, 
            isEditDisabled: hasFormPendaftaran ? isReEnrollmentDoneByDate : isRegistrationDone,
            editUrl: `/pendaftaran/tikrar-tahfidz?edit=true`
          },
          { 
            name: 'Test Lisan', 
            date: formatDateRangeShort(batch?.registration_start_date, batch?.registration_end_date),
            done: hasFormPendaftaran && hasOral, 
            data: hasFormPendaftaran && hasOral 
              ? (registrationStatus.oralAssessmentStatus === 'pending'
                  ? 'Sudah Rekaman (Belum Dinilai)'
                  : (isSelectionDone 
                      ? (isSelectionPassed 
                          ? `Lulus ✓${registrationStatus.oralScore != null ? ` | Nilai: ${registrationStatus.oralScore}` : ''}` 
                          : `Tidak Lulus${registrationStatus.oralScore != null ? ` | Nilai: ${registrationStatus.oralScore}` : ''}`)
                      : 'Sudah Dinilai (Menunggu Pengumuman)'
                    )
                )
              : (registrationStatus.needsRevision ? 'Perlu Rekam Ulang' : (hasFormPendaftaran ? 'Belum rekaman' : 'Isi form dahulu')), 
            reviewType: hasFormPendaftaran && hasOral ? 'oral' : null,
            isLocked: !hasFormPendaftaran,
            // Allow recording / re-recording until selection ends as long as not yet graded (or explicitly requested for revision)
            isTestAction: hasFormPendaftaran && (registrationStatus.needsRevision || (!isOralGraded && (!hasOral || canSubmitOrUpdateOral))),
            isTestDisabled: !isRegistrationStarted || (!registrationStatus.needsRevision && !canSubmitOrUpdateOral),
            testUrl: `/seleksi/rekam-suara?batchId=${batchId}${registrationStatus?.registrationId ? `&registrationId=${registrationStatus.registrationId}` : ''}`,
            testLabel: registrationStatus.needsRevision ? 'Rekam Ulang' : (hasOral ? 'Lihat / Ulangi' : 'Mulai'),
            isTestSecondary: hasOral && !registrationStatus.needsRevision,
            isTestRevision: !!registrationStatus.needsRevision,
          },
        ]
      },
      { 
        id: 2, name: 'Seleksi', status: isSelectionDoneByDate ? 'completed' : (isRegistrationDone ? 'current' : 'future'), 
        desc: batch?.selection_start_date ? `${formatDateIndo(batch.selection_start_date)} - ${formatDateIndo(batch.selection_end_date || '')}` : 'Penilaian & Hasil', 
        icon: <FileText className="w-4 h-4" />,
        subPhases: [
          { name: 'Penilaian Seleksi', date: formatDateRangeShort(batch?.selection_start_date, batch?.selection_end_date), done: isSelectionDone, data: isSelectionDone ? 'Selesai ✓' : 'Proses Penilaian oleh Admin' },
          { 
            name: 'Pengumuman', 
            date: batch?.selection_result_date ? formatDateShort(batch.selection_result_date) : '', 
            done: isSelectionDone, 
            data: isSelectionDone 
              ? (isSelectionPassed 
                  ? `Lulus ✓ | Juz ${registrationStatus.registration?.final_juz || registrationStatus.chosenJuz}${registrationStatus.oralScore != null ? ` | Nilai: ${registrationStatus.oralScore}` : ''}` 
                  : (registrationStatus.selectionStatus === 'waitlist' 
                      ? 'Masuk Pra-Tikrar ✓' 
                      : `Tidak Lulus${registrationStatus.oralScore != null ? ` | Nilai: ${registrationStatus.oralScore}` : ''}`))
              : (batch?.selection_result_date ? `Mulai ${formatDateIndo(batch.selection_result_date)}` : 'Menunggu hasil') 
          }
        ]
      },
      { 
        id: 3, name: 'Daftar Ulang', status: (!isSelectionDone || (!isSelectionPassed && registrationStatus?.selectionStatus !== 'waitlist')) ? 'future' : (isReEnrollmentDoneByDate ? 'completed' : (isReEnrollmentStarted ? 'current' : 'future')), 
        desc: batch?.re_enrollment_date ? `Mulai ${formatDateIndo(batch.re_enrollment_date)}` : 'Akad & Pasangan', 
        icon: <CheckCircle className="w-4 h-4" />,
        subPhases: [
          { 
            name: requiredSelectionExam && !isPraTikrar ? `Test Tertulis (Juz ${requiredSelectionExam.code})` : 'Test Tertulis', 
            date: formatDateRangeShort(batch?.re_enrollment_date, batch?.opening_class_date),
            done: isPraTikrar || isJuz30 || (hasFormPendaftaran && hasWritten), 
            data: (isPraTikrar || isJuz30) ? `Tidak wajib (${isPraTikrar ? 'Pra-Tikrar' : 'Juz 30A'}) ✓` : (hasFormPendaftaran && hasWritten ? 'Selesai ✓' : (registrationStatus?.examScore != null ? `Nilai: ${registrationStatus.examScore} (Belum Lulus)` : (hasFormPendaftaran ? (requiredSelectionExam ? `Wajib ujian prasyarat Juz ${requiredSelectionExam.code}` : 'Penempatan juz (bukan kelulusan)') : 'Isi form dahulu'))), 
            reviewType: hasFormPendaftaran && (hasWritten || registrationStatus?.examScore != null) ? 'written' : null,
            isLocked: !hasFormPendaftaran || !isSelectionDone || (!isSelectionPassed && !isPraTikrar),
            isTestAction: hasFormPendaftaran && !isPraTikrar && !isJuz30 && !hasWritten && isSelectionDone && isSelectionPassed,
            // Uploading the akad must not close the written-exam portal. The exam
            // remains available independently until the re-enrollment period ends.
            isTestDisabled: !isSelectionDone || !isSelectionPassed || !isReEnrollmentStarted || isReEnrollmentDoneByDate,
            testUrl: `/seleksi/pilihan-ganda?batchId=${batchId}`
          },
          {
            name: 'Kuis Pemahaman Akad',
            date: formatDateRangeShort(batch?.re_enrollment_date, batch?.opening_class_date),
            done: isPraTikrar || hasPassedAkadQuiz,
            data: isPraTikrar ? 'Tidak wajib (Pra-Tikrar) ✓' : (hasPassedAkadQuiz ? 'Selesai ✓' : 'Wajib lulus 100'),
            isLocked: !isSelectionDone || !isSelectionPassed,
            isTestAction: !isPraTikrar && !hasPassedAkadQuiz && isSelectionDone && isSelectionPassed,
            isTestDisabled: !isSelectionDone || !isSelectionPassed || !isReEnrollmentStarted || isReEnrollmentDoneByDate,
            testUrl: `/seleksi/kuis-akad?batchId=${batchId}`
          },
          {
            name: 'Upload Akad',
            date: formatDateRangeShort(batch?.re_enrollment_date, batch?.opening_class_date),
            done: isPraTikrar || hasAkad,
            data: isPraTikrar ? 'Tidak wajib (Pra-Tikrar) ✓' : (hasAkad ? ((daftarUlangData?.akad_status === 'approved' || daftarUlangData?.status === 'approved') ? 'Sudah disetujui' : 'Sudah dikirim') : (hasAkadFiles ? 'Draft (belum dikirim)' : 'Belum ada data')),
            reviewType: hasAkadFiles ? 'akad' : null,
            isLocked: !isSelectionDone || !isSelectionPassed || !hasPassedAkadQuiz,
            isTestAction: !isPraTikrar && !hasAkadFiles && isSelectionDone && isSelectionPassed && hasPassedAkadQuiz,
            isTestDisabled: !isSelectionDone || !isSelectionPassed || !hasPassedAkadQuiz || !isReEnrollmentStarted || isReEnrollmentDoneByDate,
            testUrl: `/daftar-ulang?batchId=${batchId}`,
            // Once akad is uploaded, let her come back and add a file she missed —
            // but only until Fase 4 (Masa Belajar) actually starts.
            isEditAction: !isPraTikrar && hasAkadFiles,
            isEditDisabled: isReEnrollmentDoneByDate || isAkadSubmitted,
            editUrl: hasAkad ? `/daftar-ulang?editAkad=true` : `/daftar-ulang?batchId=${batchId}`,
            editLabel: 'Edit',
            editActiveTitle: hasAkad ? 'Tambah/Ubah file akad' : 'Lanjutkan pengisian daftar ulang',
            editDisabledTitle: isAkadSubmitted ? 'Data akad telah dikirim/disetujui. Hubungi admin untuk mengubah.' : 'Sudah masuk Masa Belajar, upload akad tidak bisa diubah lagi'
          },
          {
            name: 'Pilih Halaqah & Pasangan',
            date: formatDateRangeShort(batch?.re_enrollment_date, batch?.opening_class_date),
            done: isPraTikrar || (hasHalaqah && hasPartnerSelection && isPartnerComplete),
            data: isPraTikrar ? 'Tidak wajib (Pra-Tikrar) ✓' : (() => {
              if (!hasAkadFiles) return 'Belum submit akad';
              if (!isAkadSubmitted) return 'Silakan klik Mulai di Upload Akad terlebih dahulu';
              if (!isPraTikrar && !isJuz30 && !hasWritten) return requiredSelectionExam ? `Selesaikan Test Tertulis Juz ${requiredSelectionExam.code} terlebih dahulu` : 'Selesaikan Test Tertulis terlebih dahulu';
              // Build detailed status showing what's done and what's missing
              const parts: string[] = [];
              parts.push(hasHalaqah ? `Halaqah: ✓` : `Halaqah belum dipilih`);
              if (hasPartnerSelection) {
                parts.push(partnerName ? partnerName : 'Menunggu Dipasangkan');
              } else {
                parts.push('Pasangan belum dipilih');
              }
              
              const pStatus = daftarUlangData?.partner_status || daftarUlangData?.status;
              if (pStatus === 'draft' && hasHalaqah && hasPartnerSelection) {
                parts.push('(Perlu Diperbaiki)');
              } else if (isSelfMatch && isPartnerSubmitted && !isMutualSelfMatch) {
                parts.push('(Menunggu dipilih kembali)');
              } else if (pStatus === 'submitted' || pStatus === 'approved') {
                parts.push('✓');
              }
              
              return parts.join(' · ');
            })(),
            pairingType: pairingData?.partner_details?.partner_type,
            reviewType: hasPartner ? 'pairing' : null,
            isLocked: !hasAkad || (!isPraTikrar && !isJuz30 && !hasWritten),
            isTestAction: !isPraTikrar && hasAkad && (isPraTikrar || isJuz30 || hasWritten) && !(hasHalaqah && hasPartnerSelection),
            isTestDisabled: !hasAkad || (!isPraTikrar && !isJuz30 && !hasWritten) || !isReEnrollmentStarted || isReEnrollmentDoneByDate,
            testUrl: `/pilih-pasangan?batchId=${batchId}`,
            isEditAction: !isPraTikrar && hasAkad && hasHalaqah && hasPartnerSelection,
            isEditDisabled: isReEnrollmentDoneByDate || isPartnerSubmitted,
            editUrl: `/pilih-pasangan?batchId=${batchId}`,
            editLabel: 'Edit',
            editActiveTitle: 'Ubah Pilihan Halaqah & Pasangan',
            editDisabledTitle: isPartnerSubmitted ? 'Data pilihan Halaqah & Pasangan telah terkirim/disetujui. Hubungi admin untuk mereset status.' : 'Sudah masuk Masa Belajar, halaqah tidak bisa diubah lagi'
          },
          { 
            name: 'Verifikasi', 
            date: formatDateRangeShort(batch?.re_enrollment_date, batch?.opening_class_date), 
            done: isEnrollmentDone, 
            data: isEnrollmentDone ? 'Selesai ✓' : 'Belum terverifikasi', 
            isLocked: !(hasPhase3 && hasPartnerSelection)
          }
        ]
      },
      { 
        id: 4, name: 'Masa Belajar', status: isLearningDoneByDate ? 'completed' : (isReEnrollmentDoneByDate ? 'current' : 'future'), 
        desc: batch?.opening_class_date ? `Aktif s/d ${formatDateIndo(batch.review_week_end_date || '')}` : 'Pekan 1 - 12', 
        icon: <BookOpen className="w-4 h-4" />,
        subPhases: [
          { name: 'Opening Class', date: batch?.opening_class_date ? formatDateShort(batch.opening_class_date) : '', done: isEnrollmentDone && today > new Date(batch?.opening_class_date || ''), data: batch?.opening_class_date ? formatDateIndo(batch.opening_class_date) : '-' },
          { name: 'Jurnal Tikrar', date: formatDateRangeShort(batch?.opening_class_date, batch?.review_week_end_date), done: isEnrollmentDone && percentage >= 80, data: isEnrollmentDone ? `Progres: ${percentage}%` : 'Belum mulai' },
          { name: 'Muraja’ah', date: formatDateRangeShort(batch?.review_week_start_date, batch?.review_week_end_date), done: isLearningDone, data: isLearningDone ? 'Selesai' : (today > (reviewWeekEnd || new Date()) ? 'Berlangsung' : 'Akan datang') }
        ]
      },
      { 
        id: 5, name: 'Kelulusan', status: isGraduationDoneByDate ? 'completed' : (isLearningDoneByDate ? 'current' : 'future'), 
        desc: batch?.graduation_start_date ? formatDateIndo(batch.graduation_start_date) : 'Syahadah & Sertifikat', 
        icon: <Award className="w-4 h-4" />,
        subPhases: [
          { name: 'Ujian Tulis', date: formatDateRangeShort(batch?.final_exam_start_date, batch?.final_exam_end_date), done: !!(hasCompletedFinalWritten || writtenExam), data: hasCompletedFinalWritten ? (finalWrittenScore !== null && finalWrittenScore !== undefined ? `Nilai: ${finalWrittenScore}` : 'Selesai ✓') : (writtenExam ? 'Sudah terdaftar' : 'Belum ujian'), isPortalAction: isFinalExamStarted || isAdmin, isPortalDisabled: !isFinalExamStarted && !isAdmin, isLocked: !isFinalExamStarted && !isAdmin },
          { name: 'Ujian Lisan', date: formatDateRangeShort(batch?.final_exam_start_date, batch?.final_exam_end_date), done: !!oralExam, data: oralExam ? (oralExam.status === 'graded' ? `Nilai: ${oralExam.score_lisan}` : `${formatDateIndo(oralExam.schedule?.exam_date || '')}`) : 'Belum memilih jadwal', isPortalAction: isLearningDone || isAdmin, isPortalDisabled: !isFinalExamStarted },
          { name: 'Penerbitan Syahadah', date: batch?.graduation_start_date ? formatDateShort(batch.graduation_start_date) : '', done: isGraduationDone, data: batch?.graduation_start_date ? formatDateIndo(batch.graduation_start_date) : '-' },
          { name: 'Sertifikat', date: batch?.graduation_start_date ? formatDateShort(batch.graduation_start_date) : '', done: isGraduationDone, data: isGraduationDone ? 'Sudah terbit' : 'Menunggu penerbitan' }
        ]
      },
    ].filter(phase => !(isPraTikrar && phase.id === 5));
  }, [user, isLoading, registrationStatus, batch, percentage, pairingData, finalExams, finalWrittenAttempt, isAdmin, hasPassedAkadQuiz, hasAkad, hasAkadFiles, isAkadSubmitted, hasHalaqah, hasPartnerSelection, hasPhase3, hasPartner, isAlumnus, isJuz30, partnerName, daftarUlangData]);

  useEffect(() => {
    setIsClient(true);
  }, []);

  // Helper to get icon based on type
  const getIconForType = (type: string) => {
    return (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    );
  };

  // Function to parse Indonesian date string
  const parseIndonesianDate = (dateStr: string): Date => {
    if (dateStr.includes('Pekan')) {
      return new Date('2026-01-12');
    }

    const months: { [key: string]: number } = {
      'Januari': 0, 'Februari': 1, 'Maret': 2, 'April': 3, 'Mei': 4, 'Juni': 5,
      'Juli': 6, 'Agustus': 7, 'September': 8, 'Oktober': 9, 'November': 10, 'Desember': 11
    };

    const parts = dateStr.split(' ');
    const day = parseInt(parts[0]);
    const month = months[parts[1]];
    const year = parseInt(parts[2]);

    return new Date(year, month, day);
  };

  // Create timeline data from batch or fallback to hardcoded data
  const baseTimelineData: TimelineItem[] = useMemo(() => {
    if (batch && (batch.registration_start_date || batch.re_enrollment_date || batch.opening_class_date)) {
      const formatDateRange = (start: string | null | undefined, end: string | null | undefined): string => {
        if (!start || !end) return '';
        return `${formatDateIndo(start)} - ${formatDateIndo(end)}`;
      };

      const items: TimelineItem[] = [];

      if (batch.registration_start_date && batch.registration_end_date) {
        items.push({
          id: 1,
          date: formatDateRange(batch.registration_start_date, batch.registration_end_date),
          day: 'Senin - Ahad',
          hijriDate: batch.registration_start_date ? toHijri(batch.registration_start_date) : '6 - 19 Jumadil Akhir 1446',
          title: 'Mendaftar Program',
          description: 'Pendaftaran awal program tahfidz',
          icon: getIconForType('registration'),
          hasSelectionTasks: true,
          startDateIso: batch.registration_start_date,
          endDateIso: batch.registration_end_date
        });
      }

      if (batch.selection_start_date && batch.selection_end_date) {
        items.push({
          id: 2,
          date: formatDateRange(batch.selection_start_date, batch.selection_end_date),
          day: 'Senin - Ahad',
          hijriDate: batch.selection_start_date ? toHijri(batch.selection_start_date) : '20 Jumadil Akhir - 3 Rajab 1446',
          title: 'Seleksi',
          description: 'Proses penilaian dan peninjauan hasil ujian seleksi oleh admin.',
          icon: getIconForType('selection'),
          hasSelectionTasks: false,
          startDateIso: batch.selection_start_date,
          endDateIso: batch.selection_end_date
        });
      }

      if (batch.selection_result_date) {
        items.push({
          id: 3,
          date: formatDateIndo(batch.selection_result_date),
          day: getDayNameIndo(batch.selection_result_date),
          hijriDate: toHijri(batch.selection_result_date),
          title: 'Pengumuman Hasil Seleksi',
          description: 'Pengumuman hasil seleksi.',
          icon: getIconForType('result'),
          hasSelectionTasks: false,
          startDateIso: batch.selection_result_date,
          endDateIso: batch.selection_result_date
        });
      }

      if (batch.re_enrollment_date) {
        items.push({
          id: 4,
          date: formatDateIndo(batch.re_enrollment_date),
          day: getDayNameIndo(batch.re_enrollment_date),
          hijriDate: toHijri(batch.re_enrollment_date),
          title: 'Mendaftar Ulang',
          description: 'Konfirmasi keikutsertaan dan pengumpulan akad daftar ulang.',
          icon: getIconForType('enrollment'),
          startDateIso: batch.re_enrollment_date,
          endDateIso: batch.opening_class_date || batch.re_enrollment_date
        });
      }

      if (batch.opening_class_date) {
        items.push({
          id: 5,
          date: formatDateIndo(batch.opening_class_date),
          day: getDayNameIndo(batch.opening_class_date),
          hijriDate: toHijri(batch.opening_class_date),
          title: 'Kelas Perdana Gabungan',
          description: 'Awal resmi program tahfidz dengan orientasi dan penentuan target.',
          icon: getIconForType('opening'),
          startDateIso: batch.opening_class_date,
          endDateIso: batch.opening_class_date
        });
      }

      return items;
    }
    return [];
  }, [batch]);

  // Calculate timeline status dynamically based on current date and registration status
  const timelineData = useMemo((): TimelineItemWithStatus[] => {
    if (!isClient) {
      return baseTimelineData.map(item => ({ ...item, status: 'future' as const }));
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return baseTimelineData.map((item, index) => {
      if (index === 0 && registrationStatus?.hasRegistered) return { ...item, status: 'completed' as const };
      
      const isSelected = registrationStatus?.selectionStatus === 'selected';
      const isNotSelected = registrationStatus?.selectionStatus === 'not_selected';
      const isWaitlist = registrationStatus?.selectionStatus === 'waitlist';

      if (item.id === 2 && (isSelected || isNotSelected || isWaitlist)) return { ...item, status: 'completed' as const };
      if (item.id === 3 && (isSelected || isNotSelected || isWaitlist)) return { ...item, status: 'completed' as const };

      let startDate = today;
      let endDate = today;

      if (item.startDateIso) {
        startDate = new Date(item.startDateIso);
        startDate.setHours(0, 0, 0, 0);
      } else {
        startDate = parseIndonesianDate(item.date);
        startDate.setHours(0, 0, 0, 0);
      }

      if (item.endDateIso) {
        endDate = new Date(item.endDateIso);
        endDate.setHours(23, 59, 59, 999);
      } else {
        endDate = new Date(startDate.getTime());
        endDate.setHours(23, 59, 59, 999);
      }

      let status: 'completed' | 'current' | 'future' = 'future';
      const todayTime = today.getTime();
      
      if (todayTime > endDate.getTime()) {
        status = 'completed';
      } else if (todayTime >= startDate.getTime() && todayTime <= endDate.getTime()) {
        status = 'current';
      } else if (todayTime < startDate.getTime()) {
        status = 'future';
      }

      // Keep previous completed logic for active phases if user is selected/rejected
      if (status === 'current' && item.id === 2 && (isSelected || isNotSelected || isWaitlist)) {
        status = 'completed';
      }
      if (status === 'current' && item.id === 3 && (isSelected || isNotSelected || isWaitlist)) {
        status = 'completed';
      }

      return {
        ...item,
        status
      };
    });
  }, [isClient, registrationStatus, baseTimelineData]);

  const estimationFinish = useMemo(() => {
    if (batch && batch.graduation_end_date) {
      return { greg: formatDateIndo(batch.graduation_end_date), hijri: toHijri(batch.graduation_end_date) };
    }
    return { greg: '-', hijri: '-' };
  }, [batch]);

  useEffect(() => {
    if (registrationsError && (registrationsError as any).code === 'SESSION_EXPIRED') {
      setHasSessionError(true);
      const timer = setTimeout(() => {
        window.location.href = '/login?redirect=' + encodeURIComponent(window.location.pathname);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [registrationsError]);

  const fetchPairingData = async (currentBatchId: string | null) => {
    if (!user || !currentBatchId) return;
    setIsLoadingPairing(true);
    try {
      const response = await fetch(`/api/user/pairing?batch_id=${currentBatchId}`, { cache: 'no-store' });
      const result = await response.json();
      if (result.success) setPairingData(result.data);
    } catch (error) {
      console.error('Error fetching pairing data:', error);
    } finally {
      setIsLoadingPairing(false);
    }
  };

  const fetchFinalExams = async (currentBatchId: string | null) => {
    if (!currentBatchId) return;
    try {
      const [regResponse, attemptResponse] = await Promise.all([
        fetch(`/api/exams/final-exams/registrations?batch_id=${currentBatchId}`, { cache: 'no-store' }),
        fetch(`/api/exam/attempts?source=final-exam&batchId=${currentBatchId}`, { cache: 'no-store' })
      ]);
      const result = await regResponse.json();
      if (result.success) {
        setFinalExams(Array.isArray(result.data) ? result.data : result.data ? [result.data] : []);
      }
      if (attemptResponse.ok) {
        const attemptResult = await attemptResponse.json();
        setFinalWrittenAttempt(attemptResult.attempt || null);
      }
    } catch (error) {
      console.error('Error fetching final exams:', error);
    }
  };

  useEffect(() => {
    if (batchId && user) {
      fetchPairingData(batchId);
      fetchFinalExams(batchId);
    }
  }, [batchId, user]);

  const handleEditSuccess = () => window.location.reload();

  const getStatusStyles = (status: 'completed' | 'current' | 'future') => {
    switch (status) {
      case 'completed': return { cardBg: 'bg-white', cardBorder: 'border-emerald-100', textColor: 'text-emerald-900', iconBg: 'bg-emerald-100/50', iconColor: 'text-emerald-600', dotColor: 'bg-emerald-500', lineColor: 'bg-emerald-500' };
      case 'current': return { cardBg: 'bg-gradient-to-br from-yellow-50 to-white', cardBorder: 'border-yellow-200 shadow-yellow-100', textColor: 'text-yellow-900', iconBg: 'bg-yellow-100', iconColor: 'text-yellow-600', dotColor: 'bg-yellow-500', lineColor: 'bg-yellow-200' };
      default: return { cardBg: 'bg-gray-50/50', cardBorder: 'border-gray-100 opacity-60', textColor: 'text-gray-400', iconBg: 'bg-gray-100', iconColor: 'text-gray-400', dotColor: 'bg-gray-200', lineColor: 'bg-gray-100' };
    }
  };

  const getPairingTypeLabel = (pairingType: string) => {
    switch (pairingType) {
      case 'self_match': return { label: 'Self Match' };
      case 'family': return { label: 'Family' };
      case 'tarteel': return { label: 'Tarteel' };
      case 'system_match': return { label: 'System Match' };
      default: return { label: pairingType };
    }
  };

  const getTimeSlotLabel = (slotValue: string | undefined) => {
    if (!slotValue) return '-';
    const slotLabels: Record<string, string> = {
      '04-06': '04-06 WIB', '06-09': '06-09 WIB', '09-12': '09-12 WIB', '12-15': '12-15 WIB',
      '15-18': '15-18 WIB', '18-21': '18-21 WIB', '21-24': '21-24 WIB'
    };
    return slotLabels[slotValue] || `${slotValue} WIB`;
  };

  const hasFormPendaftaran = useMemo(() => {
    return !!registrationStatus?.registration?.id;
  }, [registrationStatus]);

  if (hasSessionError) return <div className="p-12 text-center">Sesi berakhir, mengalihkan...</div>;

  if (!isClient) return <div className="flex h-screen items-center justify-center">Loading...</div>;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-6 animate-fadeInUp pb-24">
      {/* 1. HERO CARD PERJALANAN SAYA */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-green-900 to-green-800 p-6 text-white shadow-sm border border-green-800">
        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="bg-white/10 backdrop-blur-md border border-white/20 text-green-200 text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
              Fase Pembelajaran Thalibah
            </span>
            {availableBatches.length > 0 && (
              <div className="relative flex items-center">
                <div className="flex items-center gap-1.5 bg-black/30 border border-white/25 text-white text-xs font-bold rounded-full pl-3 pr-2 py-1.5 backdrop-blur-sm shadow-inner hover:bg-black/40 transition-colors">
                  <Calendar className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="text-[11px] font-semibold text-green-100 hidden sm:inline">Pilih Batch:</span>
                  <select 
                    id="batch-selector"
                    className="bg-transparent text-white text-xs font-bold outline-none cursor-pointer pr-6 appearance-none border-none focus:ring-0 max-w-[210px] sm:max-w-none truncate"
                    value={batchId || ''}
                    onChange={(e) => handleSelectBatch(e.target.value)}
                  >
                    {availableBatches.map(b => (
                      <option key={b.id} value={b.id} className="bg-green-950 text-white font-medium py-1">
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute right-3 flex items-center text-green-200">
                    <svg className="fill-current h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                      <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
                    </svg>
                  </div>
                </div>
              </div>
            )}
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Perjalanan Hafalan <span className="text-emerald-300 italic">Ukhti</span>
            </h1>
            <p className="text-green-100/90 text-xs sm:text-sm mt-1 leading-relaxed">
              Pantau seluruh tahapan pembelajaran, status seleksi, daftar ulang, hingga ujian akhir kelulusan di sini.
            </p>
          </div>

          {/* Banner jika thalibah aktif sedang melihat batch baru yang dibuka */}
          {activeBatch && batchId !== activeBatch.id && userOngoingReg && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3.5 rounded-xl bg-amber-400/20 border border-amber-300/30 text-amber-100 text-xs backdrop-blur-sm">
              <div className="flex items-start sm:items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5 sm:mt-0" />
                <span className="leading-relaxed">
                  Ukhti terdaftar aktif di <strong>{getBatchShortName(activeBatch)}</strong>. Saat ini sedang melihat timeline <strong>{getBatchShortName(batch)}</strong>.
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleSelectBatch(activeBatch.id)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400/30 hover:bg-amber-400/50 text-white font-bold text-xs shadow-sm transition-all self-start sm:self-auto shrink-0 border border-amber-300/30 whitespace-nowrap"
              >
                Lihat {getBatchShortName(activeBatch)} →
              </button>
            </div>
          )}

          {/* Banner jika sedang melihat batch aktif namun pendaftaran batch baru dibuka */}
          {registrationBatch && batchId !== registrationBatch.id && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3.5 rounded-xl bg-emerald-500/20 border border-emerald-300/30 text-emerald-100 text-xs backdrop-blur-sm">
              <div className="flex items-start sm:items-center gap-2.5">
                <Info className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5 sm:mt-0" />
                <span className="leading-relaxed">
                  Menampilkan riwayat <strong>{getBatchShortName(batch)}</strong>. Pendaftaran <strong>{getBatchShortName(registrationBatch)}</strong> telah dibuka!
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleSelectBatch(registrationBatch.id)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-400/30 hover:bg-emerald-400/50 text-white font-bold text-xs shadow-sm transition-all self-start sm:self-auto shrink-0 border border-emerald-300/30 whitespace-nowrap"
              >
                Lihat {getBatchShortName(registrationBatch)} →
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. PROGRESS TRACKER FASE */}
      <Card className="border border-gray-100 shadow-sm rounded-2xl overflow-hidden bg-white">
        <CardHeader className="bg-gray-50/80 border-b border-gray-100 px-5 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-bold text-gray-900 flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-700" />
              Fase Perjalanan Ukhti
            </CardTitle>
            <span className="text-[10px] font-bold text-green-800 bg-green-50 px-2.5 py-1 rounded-full border border-green-200/60 uppercase tracking-wider">
              5 Tahapan Utama
            </span>
          </div>
          <CardDescription className="text-xs text-gray-500 mt-0.5">
            Ikuti seluruh alur tahapan secara runtut hingga menyelesaikan masa belajar dan syahadah.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-5 sm:p-6 space-y-6">
          {phases.map((phase) => (
            <div key={phase.id} className="relative rounded-xl border border-gray-100 bg-gray-50/40 p-4 sm:p-5 transition-all hover:border-gray-200">
              <div className="flex items-center justify-between gap-3 mb-3 pb-3 border-b border-gray-200/60">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 shadow-sm",
                    phase.status === 'completed' 
                      ? "bg-green-700 text-white" 
                      : phase.status === 'current' 
                      ? "bg-amber-400 text-amber-950 font-black" 
                      : "bg-gray-100 text-gray-400"
                  )}>
                    {phase.status === 'completed' ? <CheckCircle className="w-5 h-5" /> : `F${phase.id}`}
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                      Fase {phase.id}
                    </span>
                    <h4 className="text-sm sm:text-base font-bold text-gray-900">
                      {phase.name}
                    </h4>
                  </div>
                </div>
                <span className={cn(
                  "text-[10px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider border",
                  phase.status === 'completed' ? "bg-green-50 text-green-700 border-green-200/60" :
                  phase.status === 'current' ? "bg-amber-50 text-amber-800 border-amber-200/60 font-black" :
                  "bg-gray-50 text-gray-400 border-gray-200/60"
                )}>
                  {phase.status === 'completed' ? 'Selesai' : phase.status === 'current' ? 'Sedang Berjalan' : 'Belum Dimulai'}
                </span>
              </div>

              {/* Sub-phases List */}
              <div className="space-y-2.5 pt-1">
                {phase.subPhases.map((sub, sIdx) => (
                  <div key={sIdx} className="flex items-start justify-between gap-3 p-2.5 rounded-lg bg-white border border-gray-100 text-xs">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <div className="shrink-0 mt-0.5">
                        {sub.done ? (
                          <CheckCircle className="w-4 h-4 text-green-600" />
                        ) : (
                          <Circle className="w-4 h-4 text-gray-300" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-gray-800">{sub.name}</span>
                          {(sub as any).date && (
                            <span className="text-[9px] font-semibold text-green-800 bg-green-50 px-1.5 py-0.5 rounded border border-green-200/50 shrink-0">
                              {(sub as any).date}
                            </span>
                          )}
                          <span className="text-gray-300">—</span>
                          <span className="text-gray-600 break-words flex items-center gap-1">
                            {sub.data}
                            {(() => {
                              const pType = (sub as any).pairingType;
                              if (!pType) return null;
                              if (pType === 'self_match') return (
                                <span title="Mutual Self Match (Jodoh)" className="inline-flex"><Heart className="w-3.5 h-3.5 text-pink-500 fill-pink-500" /></span>
                              );
                              if (pType === 'system_match') return (
                                <span title="System Match" className="inline-flex"><Heart className="w-3.5 h-3.5 text-blue-500 fill-blue-500" /></span>
                              );
                              if (pType === 'tarteel') return (
                                <span title="Tarteel Match" className="inline-flex"><AppWindow className="w-3.5 h-3.5 text-indigo-500" /></span>
                              );
                              if (pType === 'family') return (
                                <span title="Family Match" className="inline-flex"><Users className="w-3.5 h-3.5 text-orange-500" /></span>
                              );
                              return null;
                            })()}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {(sub as any).reviewType && (
                        <button 
                          onClick={() => { 
                            setReviewType((sub as any).reviewType); 
                            setIsReviewModalOpen(true); 
                          }} 
                          className="text-green-700 hover:text-green-900 transition-colors p-1"
                          title={`Review ${sub.name}`}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      )}
                      {(sub as any).isEditAction && (
                        <button
                          disabled={(sub as any).isEditDisabled}
                          onClick={() => router.push((sub as any).editUrl ? `${(sub as any).editUrl}&batchId=${batchId}` : `/pendaftaran/tikrar-tahfidz?batchId=${batchId}`)}
                          className={cn(
                            "flex items-center gap-1 transition-colors px-2 py-1 rounded-md text-[10px] font-bold border",
                            (sub as any).isEditDisabled
                              ? "text-gray-400 bg-gray-50 border-gray-200 cursor-not-allowed opacity-50"
                              : "text-green-700 bg-green-50 border-green-200 hover:bg-green-100"
                          )}
                        >
                          <Edit className="w-3 h-3" />
                          <span>{(sub as any).editLabel || (hasFormPendaftaran ? 'Edit' : 'Daftar')}</span>
                        </button>
                      )}
                      {(sub as any).isTestAction && (
                        <button 
                          disabled={(sub as any).isTestDisabled}
                          onClick={() => router.push((sub as any).testUrl)}
                          className={cn(
                            "transition-all flex items-center gap-1",
                            (sub as any).isTestSecondary
                              ? cn(
                                  "px-2 py-1 rounded-md text-[10px] font-bold border",
                                  (sub as any).isTestDisabled
                                    ? "text-gray-400 bg-gray-50 border-gray-200 cursor-not-allowed opacity-50"
                                    : "text-green-700 bg-green-50 border-green-200 hover:bg-green-100"
                                )
                              : cn(
                                  "px-2.5 py-1 text-white rounded-lg text-[10px] font-black uppercase tracking-wider shadow-sm",
                                  (sub as any).isTestDisabled 
                                    ? "bg-gray-300 cursor-not-allowed text-gray-500" 
                                    : (sub as any).isTestRevision
                                      ? "bg-amber-600 hover:bg-amber-700"
                                      : "bg-green-700 hover:bg-green-800"
                                )
                          )}
                        >
                          {(sub as any).isTestSecondary || (sub as any).isTestRevision ? (
                            <RotateCcw className="w-3 h-3" />
                          ) : (
                            <Play className="w-3 h-3 fill-current" />
                          )}
                          <span>{(sub as any).testLabel || 'Mulai'}</span>
                        </button>
                      )}
                      {(sub as any).isPortalAction && (
                        <button 
                          disabled={(sub as any).isPortalDisabled}
                          onClick={() => setIsExamPortalOpen(true)} 
                          className={cn(
                            "px-2.5 py-1 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors shadow-sm",
                            (sub as any).isPortalDisabled 
                              ? "bg-gray-300 cursor-not-allowed text-gray-500" 
                              : "bg-green-700 hover:bg-green-800"
                          )}
                        >
                          Buka
                        </button>
                      )}
                      {(sub as any).isLocked && (
                        <span className="inline-flex items-center text-gray-400" title={hasFormPendaftaran ? "Ujian Pilihan Ganda (CBT)" : "Silakan isi form pendaftaran terlebih dahulu"}>
                          <Lock className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
      {/* Action Modals */}


      {/* Global Review Modal */}
      <ReviewSubmissionModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        type={reviewType}
        registrationStatus={registrationStatus}
        pairingData={pairingData}
        user={user}
      />

      <FinalExamPortalModal 
        isOpen={isExamPortalOpen}
        onClose={() => setIsExamPortalOpen(false)}
        hariAktual={completedCount || 0}
        percentage={percentage}
        isAdmin={isAdmin}
        batchName={batch?.name || ((batch as any)?.batch_number ? `Batch ${(batch as any).batch_number}` : undefined)}
        batchId={batchId || undefined}
        finalExamStartDate={batch?.final_exam_start_date}
        finalExamEndDate={batch?.final_exam_end_date}
        isMurajaahCompleted={isMurajaahCompleted}
      />
    </div>
  );
}
