'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Sparkles,
  GraduationCap,
  ShieldCheck,
  Clock,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Crown,
  Edit3,
  Lock,
} from 'lucide-react';
import { useRegistrationBatch } from '@/hooks/useBatches';
import { useAuth } from '@/hooks/useAuth';
import { useMyRegistrations } from '@/hooks/useRegistrations';
import { useFormSettings } from '@/hooks/useFormSettings';
import { useAlumniRegistrationAccess } from '@/hooks/useAlumniRegistrationAccess';
import { canManagePaidClasses } from '@/lib/roles';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PostExamBatchDecisionCard } from '@/components/exam/PostExamBatchDecisionCard';

interface RegistrationHubCardProps {
  className?: string;
  showTitle?: boolean;
  alwaysShow?: boolean;
  showMusyrifah?: boolean;
  showPraTikrar?: boolean;
}

interface MtiEligibilitySummary {
  isAdmin: boolean;
  isAlumni: boolean;
  isRegisteredMuallimahRole: boolean;
  isKaderMuallimah: boolean;
  hasCompletedJuz30: boolean;
  mustChoosePraTikrar: boolean;
  canRegisterMuallimahTikrar: boolean;
  canRegisterHalaqahMuallimahTikrar: boolean;
  canAccessMuallimahPortal: boolean;
}

export function RegistrationHubCard({
  className = '',
  showTitle = true,
  alwaysShow = false,
  showMusyrifah,
  showPraTikrar,
}: RegistrationHubCardProps) {
  const { user } = useAuth();
  const { registrationBatch, isLoading: batchLoading } = useRegistrationBatch();
  const { registrations } = useMyRegistrations();
  const { settings: formSettings } = useFormSettings();
  const { alumniAccess } = useAlumniRegistrationAccess(registrationBatch?.id);

  const [isRegisteredMuallimah, setIsRegisteredMuallimah] = useState(false);
  const [isRegisteredMusyrifah, setIsRegisteredMusyrifah] = useState(false);
  const [mtiEligibility, setMtiEligibility] = useState<MtiEligibilitySummary | null>(null);

  const userRoles = user?.roles?.length
    ? user.roles
    : user?.primaryRole
    ? [user.primaryRole]
    : [];
  const isAdmin = userRoles.includes('admin') || userRoles.includes('super_admin');
  const canOpenPaidClasses = canManagePaidClasses(userRoles);

  // Dynamic publication status from switchboard, with prop override capability if passed
  const isPraTikrarActive = typeof showPraTikrar === 'boolean' ? showPraTikrar : Boolean(formSettings.pra_tikrar);
  const isMusyrifahActive = typeof showMusyrifah === 'boolean' ? showMusyrifah : Boolean(formSettings.musyrifah);
  const isTikrarActive = Boolean(formSettings.tikrar_tahfidz);
  const isKelasBerbayarActive = Boolean(formSettings.kelas_berbayar);

  // Check registration period
  const isRegistrationOpen = useMemo(() => {
    if (!registrationBatch) return false;
    const now = new Date();

    const getDeadline = (dateStr?: string | null) => {
      if (!dateStr) return null;
      const match = dateStr.match(/^(\d{4}-\d{2}-\d{2})/);
      return match ? new Date(`${match[1]}T23:59:59+07:00`) : new Date(dateStr);
    };

    const getStartDate = (dateStr?: string | null) => {
      if (!dateStr) return null;
      const match = dateStr.match(/^(\d{4}-\d{2}-\d{2})/);
      return match ? new Date(`${match[1]}T00:00:00+07:00`) : new Date(dateStr);
    };

    const regStart = getStartDate(registrationBatch.registration_start_date);
    const regEnd = getDeadline(registrationBatch.registration_end_date);

    if (regEnd) {
      if (regStart) {
        return now >= regStart && now <= regEnd;
      }
      return now <= regEnd;
    }

    return registrationBatch.status === 'open';
  }, [registrationBatch]);

  const isAlumniSpecialWindowOpen = Boolean(!isRegistrationOpen && alumniAccess?.isAllowedByAlumniWindow);
  const isEffectivelyOpenForUser = isRegistrationOpen || isAlumniSpecialWindowOpen;

  // Rule #6: Alumni who haven't completed Juz 30 in MTI may ONLY choose Pra-Tikrar unless Admin overrides
  const mustChoosePraTikrar = Boolean(mtiEligibility?.mustChoosePraTikrar && !isAdmin);

  const canRegisterTikrar = isEffectivelyOpenForUser && isTikrarActive && !mustChoosePraTikrar;
  const canRegisterPraTikrar = isEffectivelyOpenForUser && (isPraTikrarActive || mustChoosePraTikrar);
  // Rules #4 & #5: Mu'allimah registration is closed to outsiders; only Grup Kader Mu'allimah / registered Mu'allimah / Admin
  const canAccessMuallimahPortal = Boolean(
    mtiEligibility?.canAccessMuallimahPortal || isAdmin || isRegisteredMuallimah
  );
  const canRegisterMuallimah = isRegistrationOpen && canAccessMuallimahPortal;
  const canRegisterMusyrifah = isRegistrationOpen && isMusyrifahActive;

  // Days remaining calculation
  const deadlineInfo = useMemo(() => {
    if (!registrationBatch?.registration_end_date) return null;
    const match = registrationBatch.registration_end_date.match(/^(\d{4}-\d{2}-\d{2})/);
    const dateStr = match ? match[1] : registrationBatch.registration_end_date;
    const deadlineWIB = new Date(`${dateStr}T23:59:59+07:00`);
    const now = new Date();

    const diffDays = Math.ceil((deadlineWIB.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    const formattedDate = deadlineWIB.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Asia/Jakarta'
    });

    return {
      formattedDate,
      diffDays: diffDays >= 0 ? diffDays : 0,
      isLastDay: diffDays === 0
    };
  }, [registrationBatch]);

  // Check thalibah registrations in the registration batch
  const hasRegisteredTikrar = useMemo(() => {
    if (!registrationBatch?.id || !registrations.length) return false;
    return registrations.some(
      reg =>
        reg.batch_id === registrationBatch.id &&
        reg.program?.name?.toLowerCase().includes('tahfidz') &&
        !reg.program?.name?.toLowerCase().includes('pra') &&
        ['approved', 'pending'].includes(reg.status)
    );
  }, [registrationBatch?.id, registrations]);

  const hasRegisteredPraTikrar = useMemo(() => {
    if (!registrationBatch?.id || !registrations.length) return false;
    return registrations.some(
      reg =>
        reg.batch_id === registrationBatch.id &&
        (reg.program?.name?.toLowerCase().includes('pra-tikrar') ||
         reg.program?.name?.toLowerCase().includes('pra tikrar')) &&
        ['approved', 'pending'].includes(reg.status)
    );
  }, [registrationBatch?.id, registrations]);

  // Fetch role status + MTI eligibility summary
  useEffect(() => {
    if (!user?.id || !registrationBatch?.id) {
      setIsRegisteredMuallimah(false);
      setIsRegisteredMusyrifah(false);
      setMtiEligibility(null);
      return;
    }

    let isMounted = true;

    async function loadRegistrationEligibility() {
      try {
        const [rolesRes, eligRes] = await Promise.all([
          fetch(`/api/pendaftaran/roles-status?batch_id=${registrationBatch!.id}`),
          fetch(`/api/pendaftaran/eligibility-summary?batch_id=${registrationBatch!.id}`, {
            cache: 'no-store',
          }),
        ]);

        if (rolesRes.ok) {
          const json = await rolesRes.json();
          if (isMounted && json?.data) {
            setIsRegisteredMuallimah(Boolean(json.data.isRegisteredMuallimah));
            setIsRegisteredMusyrifah(Boolean(json.data.isRegisteredMusyrifah));
          }
        }

        if (eligRes.ok) {
          const eligJson = await eligRes.json();
          if (isMounted && eligJson?.data?.eligibility) {
            setMtiEligibility(eligJson.data.eligibility);
          }
        }
      } catch (err) {
        console.error('Error checking registration eligibility:', err);
      }
    }

    loadRegistrationEligibility();

    return () => {
      isMounted = false;
    };
  }, [user?.id, registrationBatch?.id]);

  // Don't render if still loading batch, or no batch exists, or registration is closed (and not alumni window) and alwaysShow is false
  if (batchLoading || !registrationBatch || (!isEffectivelyOpenForUser && !alwaysShow)) {
    return null;
  }

  const batchId = registrationBatch.id;

  return (
    <div className={`mb-6 sm:mb-8 space-y-4 ${className}`}>
      {/* Rule #1 & #2: Allow alumni who completed final exam to view/switch Cuti ↔ Lanjut during registration */}
      <PostExamBatchDecisionCard targetBatchId={batchId} compact />

      <Card className="rounded-2xl sm:rounded-[2.5rem] border-none shadow-xl sm:shadow-2xl shadow-emerald-950/15 overflow-hidden bg-white ring-1 ring-emerald-900/10">
        <CardContent className="p-0">

          {/* Header Banner Hub - Minimalist & Compact */}
          <div className="bg-gradient-to-br from-emerald-900 via-teal-900 to-green-950 p-4 sm:p-6 md:p-8 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl -z-0 pointer-events-none"></div>
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-amber-400/10 rounded-full blur-2xl -z-0 pointer-events-none"></div>

            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-6">
              <div className="space-y-2 sm:space-y-3 max-w-2xl">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full text-[10px] sm:text-xs font-black shadow-md uppercase tracking-wider ${
                    isRegistrationOpen
                      ? 'bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-950'
                      : isAlumniSpecialWindowOpen
                      ? 'bg-gradient-to-r from-purple-400 to-amber-300 text-purple-950'
                      : 'bg-stone-700/80 text-stone-200 border border-stone-600'
                  }`}>
                    {isEffectivelyOpenForUser ? <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> : <AlertCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5" />}
                    {isRegistrationOpen
                      ? 'Pendaftaran Dibuka'
                      : isAlumniSpecialWindowOpen
                      ? 'Akses Khusus Alumni (24 Jam)'
                      : 'Pendaftaran Ditutup'}
                  </span>
                  <span className="px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold bg-white/15 text-emerald-100 backdrop-blur-sm border border-white/10">
                    {registrationBatch.name}
                  </span>
                </div>

                {showTitle && (
                  <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-tight leading-tight">
                    Pintu Khidmat &amp; Belajar <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-emerald-200">Al-Qur&apos;an</span>
                  </h2>
                )}

                <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed font-medium">
                  {isRegistrationOpen
                    ? 'Silakan pilih jalur di bawah ini sesuai tujuan dan peran Ukhti. Setiap program memiliki formulir, komitmen waktu, serta tahapan seleksi yang berbeda.'
                    : isAlumniSpecialWindowOpen
                    ? `Alhamdulillah! Pendaftaran susulan Tikrar Tahfidz dibuka khusus bagi Alumni MTI selama 24 jam hingga ${alumniAccess?.expiresAtWib || 'batas waktu berakhir'}.`
                    : 'Pendaftaran baru untuk batch ini telah ditutup. Jika Ukhti sudah terdaftar, Ukhti tetap dapat melihat atau mengedit data pendaftaran.'}
                </p>
              </div>

              {isAlumniSpecialWindowOpen && alumniAccess?.expiresAtWib ? (
                <div className="bg-purple-950/50 backdrop-blur-md border border-purple-300/30 rounded-xl sm:rounded-2xl p-2.5 sm:p-4 md:p-5 flex-shrink-0 text-left md:text-right space-y-0.5 sm:space-y-1 shadow-inner">
                  <p className="text-[9px] sm:text-[10px] uppercase font-extrabold tracking-widest text-amber-300 flex items-center md:justify-end gap-1">
                    <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    Batas Akses Alumni
                  </p>
                  <p className="text-xs sm:text-sm font-black text-white tracking-wide">
                    {alumniAccess.expiresAtWib}
                  </p>
                  <span className="inline-block text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/30">
                    ⏳ Khusus Alumni 24 Jam
                  </span>
                </div>
              ) : deadlineInfo && (
                <div className="bg-black/25 backdrop-blur-md border border-white/15 rounded-xl sm:rounded-2xl p-2.5 sm:p-4 md:p-5 flex-shrink-0 text-left md:text-right space-y-0.5 sm:space-y-1 shadow-inner">
                  <p className="text-[9px] sm:text-[10px] uppercase font-extrabold tracking-widest text-emerald-300 flex items-center md:justify-end gap-1">
                    <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    {isRegistrationOpen ? 'Batas Pendaftaran' : 'Pendaftaran Berakhir'}
                  </p>
                  <p className="text-sm sm:text-base md:text-lg font-black text-white tracking-wide">
                    {deadlineInfo.formattedDate}
                  </p>
                  <span className={`inline-block text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    !isRegistrationOpen
                      ? 'bg-rose-500/25 text-rose-200 border border-rose-400/30'
                      : deadlineInfo.diffDays <= 3
                      ? 'bg-rose-500/25 text-rose-200 border border-rose-400/30'
                      : 'bg-amber-400/20 text-amber-200 border border-amber-300/30'
                  }`}>
                    {!isRegistrationOpen
                      ? 'Ditutup'
                      : deadlineInfo.diffDays === 0
                      ? 'Hari Terakhir!'
                      : `⏳ Sisa ${deadlineInfo.diffDays} hari lagi`}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Cards Section */}
          <div className="p-4 sm:p-6 md:p-8 bg-gradient-to-b from-stone-50/50 to-white">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">

              {/* 1. Tikrar Tahfidz */}
              <div className={`bg-white border-2 rounded-2xl p-5 sm:p-6 shadow-sm transition-all duration-200 flex flex-col justify-between group ${
                mustChoosePraTikrar && !hasRegisteredTikrar
                  ? 'border-gray-200 opacity-85'
                  : 'border-amber-200/80 hover:border-amber-400 hover:shadow-md'
              }`}>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-11 h-11 bg-amber-100 rounded-xl flex items-center justify-center text-amber-700 shadow-inner group-hover:scale-105 transition-transform shrink-0">
                      <BookOpen className="w-6 h-6" />
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-emerald-100/80 text-emerald-800">
                        Thalibah
                      </span>
                      <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        {isAlumniSpecialWindowOpen ? 'Khusus Alumni' : 'Program Utama'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-gray-900 group-hover:text-amber-800 transition-colors">
                      Thalibah Tikrar Tahfidz
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-600 mt-1 leading-relaxed">
                      Hafalan Al-Qur&apos;an intensif metode 40x pengulangan (Juz 1, 2, 27, 28, 29, 30) dengan sistem pasangan setoran.
                    </p>
                  </div>

                  {mustChoosePraTikrar && !hasRegisteredTikrar && (
                    <div className="p-3 rounded-xl bg-fuchsia-50 border border-fuchsia-200 text-[11px] text-fuchsia-900 leading-relaxed flex items-start gap-2">
                      <Lock className="w-3.5 h-3.5 text-fuchsia-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Khusus Alumni Tuntas Juz 30 MTI:</strong> Karena Juz 30 di MTI belum tuntas, silakan pilih program <strong>Pra-Tikrar</strong> (kecuali ada izin/override Admin).
                      </span>
                    </div>
                  )}

                  <div className="text-[11px] font-medium text-gray-500 pt-2 border-t border-gray-100 flex flex-wrap gap-x-3 gap-y-1">
                    <span>⏱ Durasi: <strong className="text-gray-700">13 Pekan</strong></span>
                    <span>•</span>
                    <span>💰 Biaya: <strong className="text-emerald-700 font-bold">GRATIS</strong></span>
                  </div>
                </div>

                <div className="pt-5">
                  {hasRegisteredTikrar ? (
                    <div className="space-y-2">
                      <Button
                        disabled
                        className="w-full bg-emerald-50 text-emerald-700 border border-emerald-300 font-bold py-2.5 rounded-xl cursor-default flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Sudah Terdaftar
                      </Button>
                      <Link href={`/pendaftaran/tikrar-tahfidz?batchId=${batchId}&edit=true`} className="block">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full border-amber-300 text-amber-800 hover:bg-amber-50 font-bold rounded-xl text-xs gap-1.5"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit Data / Jadwal / Juz
                        </Button>
                      </Link>
                    </div>
                  ) : mustChoosePraTikrar ? (
                    <Button
                      disabled
                      className="w-full bg-gray-100 text-gray-500 font-bold py-2.5 rounded-xl cursor-not-allowed flex items-center justify-center gap-1.5"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Diarahkan ke Pra-Tikrar
                    </Button>
                  ) : canRegisterTikrar ? (
                    <Link href={`/pendaftaran/tikrar-tahfidz?batchId=${batchId}`} className="block">
                      <Button className="w-full bg-gradient-to-r from-amber-600 via-yellow-600 to-amber-700 hover:from-amber-700 hover:via-yellow-700 hover:to-amber-800 text-white font-bold py-2.5 rounded-xl shadow-md shadow-amber-900/10 hover:shadow-lg transition-all flex items-center justify-center gap-1.5">
                        {isAlumniSpecialWindowOpen ? 'Daftar Tikrar Tahfidz (Khusus Alumni)' : 'Daftar Tikrar Tahfidz'}
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </Link>
                  ) : (
                    <Button
                      disabled
                      className="w-full bg-gray-100 text-gray-500 font-bold py-2.5 rounded-xl cursor-not-allowed flex items-center justify-center gap-1.5"
                    >
                      {!isTikrarActive ? 'Pendaftaran Belum Dibuka' : 'Pendaftaran Ditutup'}
                    </Button>
                  )}
                </div>
              </div>

              {/* 2. Pra-Tikrar */}
              {(isPraTikrarActive || hasRegisteredPraTikrar || mustChoosePraTikrar) && (
                <div className="bg-white border-2 border-fuchsia-200/80 hover:border-fuchsia-400 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between group">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-11 h-11 bg-fuchsia-100 rounded-xl flex items-center justify-center text-fuchsia-700 shadow-inner group-hover:scale-105 transition-transform shrink-0">
                        <Sparkles className="w-6 h-6" />
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-emerald-100/80 text-emerald-800">
                          Thalibah
                        </span>
                        <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-fuchsia-50 text-fuchsia-800 border border-fuchsia-200">
                          {mustChoosePraTikrar ? 'Direkomendasikan' : 'Tahsin Dasar'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-gray-900 group-hover:text-fuchsia-800 transition-colors">
                        Thalibah Pra-Tikrar
                      </h3>
                      <div className="flex flex-wrap gap-1 mt-1.5 mb-1">
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-fuchsia-50 text-fuchsia-800 border border-fuchsia-200">(Nuroniyah)</span>
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-fuchsia-50 text-fuchsia-800 border border-fuchsia-200">(Iqra Firdaus)</span>
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-fuchsia-50 text-fuchsia-800 border border-fuchsia-200">(Metode Asy Syafi&apos;i)</span>
                      </div>
                      <p className="text-xs sm:text-sm text-gray-600 mt-1 leading-relaxed">
                        Perbaikan bacaan dasar Al-Qur&apos;an (Tahsin: Nuroniyah, Iqra Firdaus, Metode Asy Syafi&apos;i) &amp; pembekalan makhraj huruf sebelum melanjutkan ke program hafalan.
                      </p>
                    </div>

                    <div className="text-[11px] font-medium text-gray-500 pt-2 border-t border-gray-100 flex flex-wrap gap-x-3 gap-y-1">
                      <span>🎯 Target: <strong className="text-gray-700">Juz 30</strong></span>
                      <span>•</span>
                      <span>🎙 Seleksi: <strong className="text-gray-700">Tes Lisan</strong></span>
                    </div>
                  </div>

                  <div className="pt-5">
                    {hasRegisteredPraTikrar ? (
                      <div className="space-y-2">
                        <Button
                          disabled
                          className="w-full bg-emerald-50 text-emerald-700 border border-emerald-300 font-bold py-2.5 rounded-xl cursor-default flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          Sudah Terdaftar
                        </Button>
                        <Link href={`/pendaftaran/pra-tikrar?batchId=${batchId}&edit=true`} className="block">
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full border-fuchsia-300 text-fuchsia-800 hover:bg-fuchsia-50 font-bold rounded-xl text-xs gap-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit Data Pendaftaran
                          </Button>
                        </Link>
                      </div>
                    ) : canRegisterPraTikrar ? (
                      <Link href={`/pendaftaran/pra-tikrar?batchId=${batchId}`} className="block">
                        <Button className="w-full bg-gradient-to-r from-fuchsia-700 to-purple-800 hover:from-fuchsia-800 hover:to-purple-900 text-white font-bold py-2.5 rounded-xl shadow-md shadow-fuchsia-900/10 hover:shadow-lg transition-all flex items-center justify-center gap-1.5">
                          Daftar Pra-Tikrar
                          <ChevronRight className="w-4 h-4" />
                        </Button>
                      </Link>
                    ) : (
                      <Button
                        disabled
                        className="w-full bg-gray-100 text-gray-500 font-bold py-2.5 rounded-xl cursor-not-allowed flex items-center justify-center gap-1.5"
                      >
                        Pendaftaran Ditutup
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {/* 3. Mu'allimah — Rules #4 & #5: Tertutup untuk pihak luar; hanya tampil untuk Grup Kader / Mu'allimah terdaftar / Admin */}
              {canAccessMuallimahPortal && (
              <div className="bg-white border-2 border-emerald-200/80 hover:border-emerald-400 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between group">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="w-11 h-11 bg-emerald-100 rounded-xl flex items-center justify-center text-emerald-800 shadow-inner group-hover:scale-105 transition-transform shrink-0">
                      <GraduationCap className="w-6 h-6" />
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {mtiEligibility?.isKaderMuallimah && (
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-emerald-600 text-white">
                          Grup Kader
                        </span>
                      )}
                      {mtiEligibility?.canRegisterHalaqahMuallimahTikrar && !mtiEligibility.isAdmin && (
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800">
                          Senior Non-Alumni
                        </span>
                      )}
                      <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                        Internal MTI
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-gray-900 group-hover:text-emerald-800 transition-colors">
                      Mu&apos;allimah (Guru Penguji)
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-600 mt-1 leading-relaxed">
                      Khusus internal MTI (Grup Kader Mu&apos;allimah &amp; Mu&apos;allimah terdaftar) untuk menyimak setoran, menguji pekanan, dan mentashih bacaan thalibah.
                    </p>
                  </div>

                  <div className="text-[11px] font-medium text-gray-500 pt-2 border-t border-gray-100">
                    📝 Formulir: <strong className="text-gray-700">Profil &amp; Akad Komitmen Mengajar</strong>
                  </div>
                </div>

                <div className="pt-5">
                  {isRegisteredMuallimah ? (
                    <div className="space-y-2">
                      <Button
                        disabled
                        className="w-full bg-emerald-50 text-emerald-700 border border-emerald-300 font-bold py-2.5 rounded-xl cursor-default flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Sudah Terdaftar
                      </Button>
                      <Link href={`/pendaftaran/muallimah?batchId=${batchId}&edit=true`} className="block">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full border-emerald-300 text-emerald-800 hover:bg-emerald-50 font-bold rounded-xl text-xs gap-1.5"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit Data &amp; Jadwal Mengajar
                        </Button>
                      </Link>
                    </div>
                  ) : canRegisterMuallimah ? (
                    <Link href={`/pendaftaran/muallimah?batchId=${batchId}`} className="block">
                      <Button className="w-full bg-gradient-to-r from-emerald-700 to-green-800 hover:from-emerald-800 hover:to-green-900 text-white font-bold py-2.5 rounded-xl shadow-md shadow-emerald-950/10 hover:shadow-lg transition-all flex items-center justify-center gap-1.5">
                        Daftar Sebagai Mu&apos;allimah
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </Link>
                  ) : (
                    <Button
                      disabled
                      className="w-full bg-gray-100 text-gray-500 font-bold py-2.5 rounded-xl cursor-not-allowed flex items-center justify-center gap-1.5"
                    >
                      Pendaftaran Ditutup
                    </Button>
                  )}
                </div>
              </div>
              )}

              {/* 4. Musyrifah / Raisah */}
              {(isMusyrifahActive || isRegisteredMusyrifah) && (
                <div className="bg-white border-2 border-blue-200/80 hover:border-blue-400 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between group">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-11 h-11 bg-blue-100 rounded-xl flex items-center justify-center text-blue-800 shadow-inner group-hover:scale-105 transition-transform shrink-0">
                        <ShieldCheck className="w-6 h-6" />
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-teal-100/80 text-teal-800">
                          Tim Pengajar
                        </span>
                        <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                          Manajerial Halaqah
                        </span>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-gray-900 group-hover:text-blue-800 transition-colors">
                        Musyrifah / Raisah
                      </h3>
                      <p className="text-xs sm:text-sm text-gray-600 mt-1 leading-relaxed">
                        Pendamping halaqah, pemantau kedisiplinan setoran pasangan, dan koordinator grup belajar thalibah.
                      </p>
                    </div>

                    <div className="text-[11px] font-medium text-gray-500 pt-2 border-t border-gray-100">
                      🎯 Fokus: <strong className="text-gray-700">Pelatihan Leadership &amp; Manajemen MTI</strong>
                    </div>
                  </div>

                  <div className="pt-5">
                    {isRegisteredMusyrifah ? (
                      <div className="space-y-2">
                        <Button
                          disabled
                          className="w-full bg-emerald-50 text-emerald-700 border border-emerald-300 font-bold py-2.5 rounded-xl cursor-default flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          Sudah Terdaftar
                        </Button>
                        <Link href={`/pendaftaran/musyrifah?batchId=${batchId}&edit=true`} className="block">
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full border-blue-300 text-blue-800 hover:bg-blue-50 font-bold rounded-xl text-xs gap-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Edit Data Pendaftaran
                          </Button>
                        </Link>
                      </div>
                    ) : canRegisterMusyrifah ? (
                      <Link href={`/pendaftaran/musyrifah?batchId=${batchId}`} className="block">
                        <Button className="w-full bg-gradient-to-r from-blue-700 to-indigo-800 hover:from-blue-800 hover:to-indigo-900 text-white font-bold py-2.5 rounded-xl shadow-md shadow-blue-900/10 hover:shadow-lg transition-all flex items-center justify-center gap-1.5">
                          Daftar Sebagai Musyrifah
                          <ChevronRight className="w-4 h-4" />
                        </Button>
                      </Link>
                    ) : (
                      <Button
                        disabled
                        className="w-full bg-gray-100 text-gray-500 font-bold py-2.5 rounded-xl cursor-not-allowed flex items-center justify-center gap-1.5"
                      >
                        Pendaftaran Ditutup
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {/* 5. Bimbingan Khusus & Kelas Berbayar Mu'allimah */}
              {isKelasBerbayarActive && (
                <div className="bg-white border-2 border-indigo-200/80 hover:border-indigo-400 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between group">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-11 h-11 bg-indigo-100 rounded-xl flex items-center justify-center text-indigo-700 shadow-inner group-hover:scale-105 transition-transform shrink-0">
                        <Crown className="w-6 h-6" />
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-indigo-100/80 text-indigo-800">
                          Bimbingan Khusus
                        </span>
                        <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200">
                          Kelas Eksklusif Mu&apos;allimah
                        </span>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-gray-900 group-hover:text-indigo-800 transition-colors">
                        Kelas Berbayar Resmi Mu&apos;allimah MTI
                      </h3>
                      <p className="text-xs sm:text-sm text-gray-600 mt-1 leading-relaxed">
                        Bimbingan intensif talaqqi tahsin &amp; karantina hafalan kelompok kecil (5–15 thalibah) bersama Mu&apos;allimah terverifikasi MTI.
                      </p>
                    </div>

                    <div className="text-[11px] font-medium text-gray-500 pt-2 border-t border-gray-100 flex flex-wrap gap-x-3 gap-y-1">
                      <span>💎 Kurikulum: <strong className="text-gray-700">Disetujui MTI</strong></span>
                      <span>•</span>
                      <span>👥 Ruang: <strong className="text-gray-700">Zoom Cloud MTI</strong></span>
                    </div>
                  </div>

                  <div className="pt-5 space-y-2">
                    <Link href="/pendaftaran/kelas-berbayar" className="block">
                      <Button className="w-full bg-gradient-to-r from-indigo-700 to-purple-800 hover:from-indigo-800 hover:to-purple-900 text-white font-bold py-2.5 rounded-xl shadow-md shadow-indigo-900/10 hover:shadow-lg transition-all flex items-center justify-center gap-1.5">
                        Lihat Daftar Kelas, Edit &amp; Mendaftar
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </Link>

                    {canOpenPaidClasses && (
                      <Link href="/muallimah/kelas-berbayar" className="block">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full border-emerald-300 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100 font-bold rounded-xl text-xs gap-1.5"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                          Ajukan Buka Kelas Berbayar (Khusus Mu&apos;allimah)
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              )}

            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default RegistrationHubCard;
