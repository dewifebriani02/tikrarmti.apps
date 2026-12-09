'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { 
  Award, 
  Check,
  CheckCircle2, 
  Clock, 
  Flame, 
  ShieldCheck, 
  Sparkles, 
  Users, 
  Mic, 
  Compass, 
  Plus, 
  RotateCcw, 
  Info, 
  Calendar,
  Layers,
  ChevronRight,
  BookOpen,
  MessageCircle,
  AlertTriangle,
  RefreshCw,
  Lock,
  Bell,
  BellOff,
  Pencil
} from 'lucide-react';
import { MurojaahMethod, MurojaahSegment, Murojaah40xLog, Murojaah40xProgress } from '@/types/database';
import { MurojaahCommunityDirectory } from './MurojaahCommunityDirectory';
import { MurojaahEnrollModal } from './MurojaahEnrollModal';
import { calculateMurojaahDebt, getWibDateString } from '@/lib/murojaah';

interface Murojaah40xTabProps {
  isAlumni?: boolean;
}

const METHOD_OPTIONS: { id: MurojaahMethod; label: string; desc: string; icon: any }[] = [
  { 
    id: 'pasangan', 
    label: 'Pasangan Tikrar', 
    desc: 'Setoran saling simak bersama partner via Zoom / WA Call / Tatap Muka',
    icon: Users
  },
  { 
    id: 'tarteel', 
    label: 'Tarteel AI', 
    desc: 'Evaluasi mandiri hafalan melalui aplikasi Tarteel',
    icon: Mic
  },
  { 
    id: 'sholat', 
    label: 'Dibaca Saat Sholat', 
    desc: 'Melantunkan hafalan dalam sholat fardhu, dhuha, atau qiyamul lail',
    icon: Compass
  },
  { 
    id: 'aktifitas_lain', 
    label: 'Sambil Aktifitas Lain', 
    desc: 'Murojaah di sela kesibukan (memasak, beres-beres, menyetir, dll)',
    icon: Flame
  }
];

const METHOD_LABEL: Record<string, string> = {
  pasangan: 'Pasangan Tikrar',
  tarteel: 'Tarteel AI',
  sholat: 'Dibaca Saat Sholat',
  aktifitas_lain: 'Aktifitas Lain'
};

export function Murojaah40xTab({ isAlumni = true }: Murojaah40xTabProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [activeSegment, setActiveSegment] = useState<MurojaahSegment>('primary');
  const [activeMainTab, setActiveMainTab] = useState<'tracker' | 'komunitas' | 'panduan'>('tracker');
  
  // Modal states
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<Murojaah40xLog | null>(null);
  const [isEnrollModalOpen, setIsEnrollModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedRoundDetails, setSelectedRoundDetails] = useState<Murojaah40xLog | null>(null);
  const [isWarriorModalOpen, setIsWarriorModalOpen] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [restricted, setRestricted] = useState(false);

  // Form states
  const [selectedMethods, setSelectedMethods] = useState<MurojaahMethod[]>(['pasangan']);
  const [logDate, setLogDate] = useState<string>(() => getWibDateString(new Date()));
  const [logNotes, setLogNotes] = useState('');

  const fetchData = useCallback(async (targetJuz?: string) => {
    try {
      setLoading(true);
      const url = targetJuz 
        ? `/api/alumni/murojaah-40x?juz_code=${targetJuz}` 
        : '/api/alumni/murojaah-40x';
      const res = await fetch(url);
      const json = await res.json();
      if (res.ok && json.success) {
        setData(json.data);
      } else if (res.status === 403 && json.restricted) {
        setRestricted(true);
      } else {
        toast.error(json.error || 'Gagal memuat progres murojaah');
      }
    } catch (err: any) {
      console.error('Error fetching murojaah 40x data:', err);
      toast.error('Terjadi kesalahan saat mengambil data murojaah');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const toggleMethod = (methodId: MurojaahMethod) => {
    setSelectedMethods(prev => {
      if (prev.includes(methodId)) {
        if (prev.length === 1) {
          toast.error('Pilih minimal 1 metode murojaah');
          return prev;
        }
        return prev.filter(m => m !== methodId);
      } else {
        return [...prev, methodId];
      }
    });
  };

  const handleOpenLogModal = (targetRound?: number) => {
    if (wajib_murojaah?.is_locked) {
      toast.error(wajib_murojaah.reason || 'Program Murojaah 40x terkunci sebelum Murojaah Wajib Pekan 11 tuntas.');
      return;
    }
    if (isSlotRequired) {
      toast.info("Silakan daftar / atur jam luang simak terlebih dahulu sebelum mengisi presensi Muroja'ah 40x.");
      setIsEnrollModalOpen(true);
      return;
    }
    setEditingLog(null);
    setSelectedMethods(['pasangan']);
    setLogDate(getWibDateString(new Date()));
    setLogNotes('');
    setIsLogModalOpen(true);
  };

  const handleOpenEditModal = (log: Murojaah40xLog) => {
    setEditingLog(log);
    setSelectedMethods(log.methods?.length ? [...log.methods] : ['pasangan']);
    setLogDate(getWibDateString(log.completed_at));
    setLogNotes(log.notes || '');
    setIsLogModalOpen(true);
  };

  const handleSaveLog = async () => {
    if (!data?.progress?.id) return;
    if (selectedMethods.length === 0) {
      toast.error('Pilih minimal satu metode murojaah');
      return;
    }
    if (!logDate) {
      toast.error('Tanggal murojaah wajib diisi');
      return;
    }

    try {
      setSubmitting(true);
      if (editingLog) {
        const res = await fetch('/api/alumni/murojaah-40x', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            log_id: editingLog.id,
            methods: selectedMethods,
            completed_at: logDate,
            notes: logNotes
          })
        });

        const json = await res.json();
        if (res.ok && json.success) {
          toast.success(json.message);
          setIsLogModalOpen(false);
          setEditingLog(null);
          fetchData(juz_info?.code);
        } else {
          toast.error(json.error || 'Gagal memperbarui putaran murojaah');
        }
        return;
      }

      const res = await fetch('/api/alumni/murojaah-40x', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          progress_id: data.progress.id,
          juz_segment: activeSegment,
          methods: selectedMethods,
          completed_at: logDate,
          notes: logNotes
        })
      });

      const json = await res.json();
      if (res.ok && json.success) {
        toast.success(json.message);
        setIsLogModalOpen(false);
        if (json.data?.warrior_awarded) {
          setIsWarriorModalOpen(true);
        }
        fetchData(juz_info?.code);
      } else {
        toast.error(json.error || 'Gagal mencatat putaran murojaah');
      }
    } catch (err: any) {
      console.error('Error saving murojaah 40x log:', err);
      toast.error(editingLog ? 'Terjadi kesalahan saat memperbarui putaran' : 'Terjadi kesalahan saat mencatat putaran');
    } finally {
      setSubmitting(false);
    }
  };

  const [isTogglingReminder, setIsTogglingReminder] = useState(false);

  const handleToggleReminder = async () => {
    if (!data?.progress?.id) return;
    const currentVal = data.progress.is_reminder_active ?? true;
    const nextVal = !currentVal;

    try {
      setIsTogglingReminder(true);
      const res = await fetch('/api/alumni/murojaah-40x', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          progress_id: data.progress.id,
          is_reminder_active: nextVal,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        toast.success(json.message);
        fetchData();
      } else {
        toast.error(json.error || 'Gagal mengubah preferensi pengingat');
      }
    } catch (err: any) {
      toast.error('Terjadi kesalahan jaringan');
    } finally {
      setIsTogglingReminder(false);
    }
  };

  const handleUndoLastRound = async () => {
    if (!data?.progress?.id) return;
    if (!confirm(`Batalkan pencatatan putaran terakhir untuk ${activeSegment === 'primary' ? 'Juz Utama' : 'Bagian A'}?`)) {
      return;
    }

    try {
      setUndoing(true);
      const res = await fetch(`/api/alumni/murojaah-40x?progress_id=${data.progress.id}&segment=${activeSegment}`, {
        method: 'DELETE'
      });
      const json = await res.json();
      if (res.ok && json.success) {
        toast.success(json.message);
        fetchData();
      } else {
        toast.error(json.error || 'Gagal membatalkan putaran');
      }
    } catch (err: any) {
      console.error('Error undoing last round:', err);
      toast.error('Terjadi kesalahan saat membatalkan');
    } finally {
      setUndoing(false);
    }
  };





  if (loading && !data) {
    return (
      <div className="py-24 text-center space-y-3">
        <div className="w-10 h-10 border-3 border-emerald-800 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-gray-500 font-medium">Memuat data Murojaah 40x...</p>
      </div>
    );
  }

  if (restricted) {
    return (
      <div className="bg-white border border-emerald-100 rounded-2xl p-8 text-center space-y-3 shadow-sm">
        <div className="text-4xl">🛡️</div>
        <h2 className="text-lg font-bold text-emerald-900">Muraja&apos;ah 40x belum dibuka untuk umum</h2>
        <p className="text-sm text-gray-600 max-w-md mx-auto">
          Saat ini fitur Muraja&apos;ah 40x dan Murojaah Warrior khusus untuk thalibah, alumni, dan muallimah MTI.
          Insya Allah akan dibuka untuk umum setelah alur infaq siap.
        </p>
      </div>
    );
  }

  const { 
    progress, 
    primary_logs = [], 
    part_a_logs = [], 
    warrior, 
    juz_info, 
    all_enrolled_juz = [], 
    wajib_murojaah,
    is_active_batch_thalibah,
    is_free_eligible,
    needs_time_slot
  } = data || {};

  const hasOngoingProgress = (progress?.total_completed ?? 0) > 0 || (primary_logs?.length ?? 0) > 0 || (part_a_logs?.length ?? 0) > 0;
  const isSlotRequired = !hasOngoingProgress && Boolean(needs_time_slot ?? (!is_active_batch_thalibah && !progress?.time_slot_main));
  const currentLogs: Murojaah40xLog[] = activeSegment === 'primary' ? primary_logs : part_a_logs;
  const currentCompletedCount = currentLogs.length;

  // Calculate today's logs & debt for current segment (WIB / Asia/Jakarta)
  const todayDateStr = getWibDateString(new Date());
  const currentSegmentTodayLogs = currentLogs.filter(l => {
    const compDate = getWibDateString(l.completed_at);
    return compDate === todayDateStr;
  });

  const firstLogDate = currentLogs.length > 0 ? currentLogs[0].completed_at : progress?.started_at;
  const activeDebt = calculateMurojaahDebt({
    startedAt: firstLogDate || new Date(),
    totalCompleted: currentCompletedCount,
    todayLogsCount: currentSegmentTodayLogs.length,
  });


  const nextRoundNumber = currentCompletedCount + 1;
  const isSegmentCompleted = currentCompletedCount >= 40;
  const percentage = Math.round((currentCompletedCount / 40) * 100);

  // Map rounds 1..40 to existing logs
  const logsMap = new Map<number, Murojaah40xLog>();
  currentLogs.forEach(l => logsMap.set(l.round_number, l));

  return (
    <div className="space-y-4 animate-fadeIn">
      {/* 1. MINIMALIST HEADER & PROGRESS SUMMARY */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-4 sm:p-5 space-y-3.5">
        {/* Top Row: Title + Juz Pill + Ganti Porsi */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-gray-900">
                Muraja'ah 40x
              </h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/70 text-xs font-bold">
                1/2 Juz {activeSegment === 'primary' ? (juz_info?.code || '30A') : (juz_info?.optional_part_a_code || '30A')}
              </span>
              {progress?.is_free_extension && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                  Free Extension
                </span>
              )}
            </div>

            {/* Subtle inline metadata: Warrior status + optional valid time slot */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-gray-500">
              <span className={cn(
                "inline-flex items-center gap-1 font-medium",
                warrior?.has_badge
                  ? "text-amber-700"
                  : warrior?.is_expired
                    ? "text-gray-500"
                    : "text-emerald-700"
              )}>
                <span aria-hidden="true">{warrior?.has_badge ? '🏆' : '🛡️'}</span>
                {warrior?.has_badge
                  ? 'Murojaah Warrior Diraih'
                  : warrior?.is_expired
                    ? 'Warrior 20 hari terlampaui'
                    : `Warrior Hari ${warrior?.days_elapsed || 1}/20 · Sisa ${warrior?.days_remaining || 0} hr`}
              </span>
              {progress?.time_slot_main_label && progress.time_slot_main_label.trim() !== '-' && (
                <>
                  <span className="text-gray-300">•</span>
                  <span className="inline-flex items-center gap-1 text-gray-500">
                    <Clock className="w-3 h-3 text-gray-400" />
                    {progress.time_slot_main_label}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsEnrollModalOpen(true)}
            className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-gray-200 bg-gray-50/70 hover:bg-gray-100 text-gray-700 font-semibold text-xs transition-colors"
            title="Ganti atau tambah porsi juz murojaah"
          >
            <RefreshCw className="w-3.5 h-3.5 text-gray-500" />
            <span>Ganti Porsi</span>
          </button>
        </div>

        {/* Slim Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-gray-500 font-medium">
              {activeSegment === 'primary' ? 'Progres Juz Utama' : 'Bagian A (Opsional)'}
            </span>
            <span className="font-bold text-gray-900 tabular-nums">
              {currentCompletedCount} / 40 putaran
              <span className="text-emerald-700 font-semibold ml-1.5">({percentage}%)</span>
            </span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
            <div
              className="bg-emerald-600 h-full rounded-full transition-all duration-500"
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>

        {/* Compact Daily Target, Debt, WA Reminder & Primary CTA */}
        {!isSegmentCompleted ? (
          <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-gray-600">
              <span className="inline-flex items-center gap-1.5">
                <span className={cn(
                  "w-1.5 h-1.5 rounded-full",
                  activeDebt.todayCount >= 2 ? "bg-emerald-500" : "bg-amber-500"
                )} />
                <span>
                  Hari ini <strong className="text-gray-900">{activeDebt.todayCount}/2</strong>
                </span>
              </span>

              <span className="text-gray-300">·</span>

              <span>
                Hutang:{ ' ' }
                <strong className={cn(
                  "tabular-nums",
                  activeDebt.totalDebt > 0 ? "text-rose-600" : "text-emerald-700"
                )}>
                  {activeDebt.totalDebt} putaran
                </strong>
              </span>

              <span className="text-gray-300 hidden sm:inline">·</span>

              <button
                type="button"
                disabled={isTogglingReminder}
                onClick={handleToggleReminder}
                className={cn(
                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border transition-colors",
                  (progress?.is_reminder_active ?? true)
                    ? "bg-emerald-50/70 text-emerald-700 border-emerald-200/80 hover:bg-emerald-100/70"
                    : "bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100"
                )}
                title="Klik untuk menyalakan/mematikan pengingat WhatsApp 16.30 WIB"
              >
                {(progress?.is_reminder_active ?? true) ? (
                  <Bell className="w-3 h-3" />
                ) : (
                  <BellOff className="w-3 h-3" />
                )}
                <span>WA 16.30 {(progress?.is_reminder_active ?? true) ? 'Aktif' : 'Off'}</span>
              </button>
            </div>

            <Button
              size="sm"
              onClick={() => handleOpenLogModal(nextRoundNumber)}
              disabled={isSegmentCompleted || wajib_murojaah?.is_locked}
              className={cn(
                "rounded-xl text-xs font-semibold px-4 h-9 gap-1.5 shadow-none transition-colors w-full sm:w-auto shrink-0",
                wajib_murojaah?.is_locked
                  ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                  : isSlotRequired
                    ? "bg-amber-600 hover:bg-amber-700 text-white"
                    : "bg-emerald-700 hover:bg-emerald-800 text-white"
              )}
            >
              {wajib_murojaah?.is_locked ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Terkunci</span>
                </>
              ) : isSlotRequired ? (
                <>
                  <Clock className="w-3.5 h-3.5" />
                  <span>Atur Jam Luang Simak</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Setor Putaran ke-{nextRoundNumber}</span>
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="pt-2.5 border-t border-gray-100 flex items-center gap-2 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Alhamdulillah, target 40 putaran telah tuntas!</span>
          </div>
        )}
      </div>

      {/* WARRIOR 20-DAY WINDOW PASSED NOTICE (COMPACT, NON-BLOCKING) */}
      {warrior?.is_expired && !isSegmentCompleted && (
        <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-900">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Batas 20 hari Warrior terlampaui. Ukhti tetap bisa lanjut hingga 40/40.</span>
          </div>
          <button
            type="button"
            onClick={() => setIsEnrollModalOpen(true)}
            className="text-xs font-semibold text-amber-800 hover:text-amber-950 underline underline-offset-2 self-start sm:self-auto shrink-0"
          >
            Mulai Siklus Baru
          </button>
        </div>
      )}

      {/* TIME SLOT REQUIRED WARNING BANNER (NON-BATCH) */}
      {isSlotRequired && !isSegmentCompleted && (
        <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 text-amber-950">
            <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-950">Atur Jam Luang Simak</span>
              <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                Tentukan jam luang setoran (7 slot WIB) terlebih dahulu sebelum mengisi presensi Muroja'ah 40x.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => setIsEnrollModalOpen(true)}
            className="bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold shrink-0 shadow-none h-8"
          >
            Atur Jam Luang &rarr;
          </Button>
        </div>
      )}

      {/* WAJIB MUROJAAH LOCKED WARNING BANNER */}
      {wajib_murojaah?.is_locked && (
        <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 text-amber-950">
            <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-amber-950">Murojaah 40x Terkunci Sementara</span>
                <span className="bg-amber-200/80 text-amber-900 font-bold text-[10px] px-2 py-0.5 rounded-full">
                  {wajib_murojaah.wajib_completed}/{wajib_murojaah.wajib_total} Wajib Tuntas
                </span>
              </div>
              <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                Tuntaskan <strong>Murojaah Wajib Pekan 11 (M1 s.d. M7)</strong> di Jurnal Harian terlebih dahulu sebelum membuka porsi Murojaah 40x.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            asChild
            className="bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold shrink-0 shadow-none h-8"
          >
            <a href="/jurnal-harian">Isi Murojaah Wajib &rarr;</a>
          </Button>
        </div>
      )}

      {/* 2. MAIN 3-TABS NAVIGATION: Tracker vs Komunitas Simak vs Panduan */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-gray-100/90 rounded-xl border border-gray-200/70">
        <button
          type="button"
          onClick={() => setActiveMainTab('tracker')}
          className={`py-2 px-2 sm:px-3 rounded-lg font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 ${
            activeMainTab === 'tracker'
              ? 'bg-white text-emerald-900 shadow-sm'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-700 shrink-0" />
          <span className="truncate">Presensi</span>
          <span className="hidden sm:inline-block px-1.5 py-0.5 bg-emerald-50 text-emerald-800 text-[10px] rounded-full font-bold">
            {currentCompletedCount}/40
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMainTab('komunitas')}
          className={`py-2 px-2 sm:px-3 rounded-lg font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 ${
            activeMainTab === 'komunitas'
              ? 'bg-white text-emerald-900 shadow-sm'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-700 shrink-0" />
          <span className="truncate">Komunitas</span>
          <span className="hidden sm:inline-block px-1.5 py-0.5 bg-indigo-50 text-indigo-700 text-[9px] rounded-full font-semibold">
            7 Slot
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMainTab('panduan')}
          className={`py-2 px-2 sm:px-3 rounded-lg font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 ${
            activeMainTab === 'panduan'
              ? 'bg-white text-emerald-900 shadow-sm'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-700 shrink-0" />
          <span className="truncate">Panduan</span>
        </button>
      </div>

      {/* TAB 1: TRACKER 40 PUTARAN (PRESENSI JURNAL HARIAN - 2 KOTAK PER HARI DENGAN CEKLIST) */}
      {activeMainTab === 'tracker' && (
        <div className="space-y-6">
          {/* Segment Switcher (For Part B Participants: Opsi Murojaah 1 Juz Lengkap A+B) */}
          {juz_info?.is_part_b && (
            <div className="space-y-2 max-w-xl">
              <div className="bg-emerald-50/90 border border-emerald-200/80 rounded-2xl p-3 flex items-center gap-2.5 text-xs">
                <span className="p-1.5 rounded-xl bg-emerald-100 text-emerald-800 shrink-0">
                  <Sparkles className="w-4 h-4 text-emerald-700" />
                </span>
                <div>
                  <span className="font-extrabold text-emerald-950 block">
                    Opsi Murojaah 1 Juz Lengkap (Bagian A + B)
                  </span>
                  <p className="text-[11px] text-emerald-800/80">
                    Khusus peserta Paket B, Ukhti dapat memurojaah Bagian A ({juz_info.optional_part_a_code}) secara opsional untuk menyempurnakan murojaah 1 juz penuh.
                  </p>
                </div>
              </div>

              <div className="bg-gray-100 p-1.5 rounded-2xl flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSegment('primary')}
                  className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${
                    activeSegment === 'primary'
                      ? 'bg-white text-emerald-900 shadow-md border border-gray-200/60'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  <BookOpen className="w-4 h-4 text-emerald-700" />
                  <span>Juz Utama ({juz_info.code})</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    activeSegment === 'primary' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-600'
                  }`}>
                    {primary_logs.length}/40 {primary_logs.length >= 40 ? '✓' : ''}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSegment('part_a_optional')}
                  className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${
                    activeSegment === 'part_a_optional'
                      ? 'bg-white text-emerald-900 shadow-md border border-gray-200/60'
                      : 'text-gray-500 hover:text-gray-900'
                  }`}
                >
                  <Layers className="w-4 h-4 text-emerald-700" />
                  <span>Bagian A ({juz_info.optional_part_a_code}) • Opsional 1 Juz</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    activeSegment === 'part_a_optional' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-600'
                  }`}>
                    {part_a_logs.length}/40 {part_a_logs.length >= 40 ? '✓' : ''}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Action Bar & Summary Header (Mirip Header Jurnal Harian) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-gray-100 shadow-sm">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-xs shadow-inner">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-gray-900 text-sm sm:text-base leading-tight">
                    Presensi Jurnal Muraja'ah 40x
                  </h3>
                  <p className="text-[11px] text-gray-500">
                    20 Hari Tantangan • 2 Kotak Putaran per Hari
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {currentCompletedCount > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={undoing}
                  onClick={handleUndoLastRound}
                  className="border-gray-200 text-gray-600 hover:text-rose-600 hover:border-rose-200 rounded-xl text-xs gap-1.5 h-9"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Batalkan Terakhir</span>
                </Button>
              )}

              {!isSegmentCompleted && (
                <Button
                  onClick={() => handleOpenLogModal(nextRoundNumber)}
                  disabled={wajib_murojaah?.is_locked}
                  className={cn(
                    "rounded-xl shadow-md font-bold text-xs px-4 h-9 gap-1.5 transition-all",
                    wajib_murojaah?.is_locked
                      ? "bg-gray-200 text-gray-500 cursor-not-allowed shadow-none"
                      : isSlotRequired
                        ? "bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/10"
                        : "bg-emerald-800 hover:bg-emerald-700 text-white shadow-emerald-800/10"
                  )}
                >
                  {wajib_murojaah?.is_locked ? (
                    <>
                      <Lock className="w-3.5 h-3.5 text-gray-500" />
                      <span>Terkunci</span>
                    </>
                  ) : isSlotRequired ? (
                    <>
                      <Clock className="w-3.5 h-3.5 text-white" />
                      <span>Atur Jam Luang Simak</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Ceklist Putaran {nextRoundNumber}</span>
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* LIST 20 HARI: PERSIS JURNAL HARIAN DENGAN 2 KOTAK CEKLIST PER HARI */}
          <div className="space-y-4">
            {Array.from({ length: 20 }, (_, idx) => {
              const dayIndex = idx + 1;
              const round1Num = (dayIndex - 1) * 2 + 1;
              const round2Num = (dayIndex - 1) * 2 + 2;
              const log1 = logsMap.get(round1Num);
              const log2 = logsMap.get(round2Num);
              const completedCount = (log1 ? 1 : 0) + (log2 ? 1 : 0);
              const isCurrentDay = (round1Num === nextRoundNumber || round2Num === nextRoundNumber) && !isSegmentCompleted;

              const renderChecklistBox = (roundNum: number, slotIndex: 1 | 2) => {
                const log = logsMap.get(roundNum);
                const isCompleted = !!log;
                const isNext = roundNum === nextRoundNumber && !isSegmentCompleted;
                const isLatest = roundNum === currentCompletedCount;

                // 1. KOTAK SUDAH DICEKLIST (COMPLETED)
                if (isCompleted) {
                  return (
                    <div
                      key={roundNum}
                      className="p-4 rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 shadow-xs transition-all flex flex-col justify-between gap-3 text-emerald-950"
                    >
                      {/* Box Header */}
                      <div className="flex items-center justify-between pb-2 border-b border-emerald-200/80">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded-md">
                            Sesi {slotIndex}
                          </span>
                          <span className="text-xs font-black text-emerald-950">
                            Putaran ke-{roundNum}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                          <Calendar className="w-3 h-3 text-emerald-600" />
                          <span>
                            {new Date(`${getWibDateString(log.completed_at)}T00:00:00+07:00`).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              timeZone: 'Asia/Jakarta'
                            })}
                          </span>
                        </div>
                      </div>

                      {/* Checklist Item: Centang Hijau */}
                      <div className="flex items-start gap-3 p-3 rounded-xl bg-white/90 border border-emerald-200 shadow-2xs">
                        <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                          <Check className="w-4 h-4 stroke-[3]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="font-extrabold text-xs text-emerald-950 block">
                            Sudah Muraja'ah (Tuntas)
                          </span>
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {log.methods.map((m) => (
                              <span
                                key={m}
                                className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800"
                              >
                                {METHOD_LABEL[m] || m}
                              </span>
                            ))}
                          </div>
                          {log.notes && (
                            <p className="text-[10px] text-emerald-800 italic mt-1.5 line-clamp-2">
                              "{log.notes}"
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Box Footer Actions */}
                      <div className="flex items-center justify-between pt-1 text-[11px]">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setSelectedRoundDetails(log)}
                            className="font-bold text-emerald-700 hover:text-emerald-900 hover:underline flex items-center gap-1"
                          >
                            <span>Rincian</span>
                            <ChevronRight className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(log)}
                            className="font-bold text-amber-700 hover:text-amber-900 hover:underline flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        </div>

                        {isLatest && (
                          <button
                            type="button"
                            disabled={undoing}
                            onClick={handleUndoLastRound}
                            className="text-[10px] font-bold text-rose-600 hover:text-rose-800 hover:underline"
                          >
                            Batalkan
                          </button>
                        )}
                      </div>
                    </div>
                  );
                }

                // 2. KOTAK SIAP DICEKLIST (ACTIVE ROUND)
                if (isNext) {
                  if (wajib_murojaah?.is_locked) {
                    return (
                      <div
                        key={roundNum}
                        className="p-4 rounded-2xl border border-gray-200 bg-gray-50/80 text-gray-500 flex flex-col justify-between gap-3 select-none"
                      >
                        <div className="flex items-center justify-between pb-2 border-b border-gray-200">
                          <span className="text-[10px] font-black uppercase tracking-wider bg-gray-200 text-gray-600 px-2 py-0.5 rounded-md">
                            Sesi {slotIndex}
                          </span>
                          <span className="text-xs font-bold text-gray-600">
                            Putaran ke-{roundNum}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 p-3 rounded-xl border border-dashed border-gray-200 bg-white">
                          <Lock className="w-5 h-5 text-gray-400 shrink-0" />
                          <div>
                            <span className="text-xs font-bold text-gray-500 block">Terkunci</span>
                            <span className="text-[10px] text-gray-400">Selesaikan Murojaah Wajib Pekan 11</span>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  if (isSlotRequired) {
                    return (
                      <div
                        key={roundNum}
                        className="p-4 rounded-2xl border-2 border-amber-400 bg-amber-50/40 shadow-sm flex flex-col justify-between gap-3 animate-fadeIn"
                      >
                        <div className="flex items-center justify-between pb-2 border-b border-amber-200/70">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-black uppercase tracking-wider bg-amber-200 text-amber-900 px-2 py-0.5 rounded-md">
                              Sesi {slotIndex}
                            </span>
                            <span className="text-xs font-black text-gray-900">
                              Putaran ke-{roundNum}
                            </span>
                          </div>
                          <span className="text-[10px] font-black uppercase tracking-wider bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full">
                            Perlu Atur Jam Luang
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenLogModal(roundNum)}
                          className="group w-full text-left flex items-start gap-3 p-3 rounded-xl border-2 border-amber-300 bg-white hover:bg-amber-50 hover:border-amber-400 transition-all cursor-pointer shadow-xs active:scale-[0.99]"
                        >
                          <div className="w-6 h-6 rounded-lg border-2 border-amber-500 bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 mt-0.5 transition-all shadow-inner">
                            <Clock className="w-3.5 h-3.5 stroke-[2.5]" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <span className="font-black text-xs text-amber-950 group-hover:text-amber-900 block">
                              Atur Jam Luang Simak
                            </span>
                            <span className="text-[10px] text-amber-800/80">
                              Daftar &amp; tentukan jam luang simak untuk membuka presensi
                            </span>
                          </div>
                          <ChevronRight className="w-4 h-4 text-amber-700 group-hover:translate-x-0.5 transition-transform mt-0.5" />
                        </button>

                        <p className="text-[10px] text-amber-700/80 text-center font-medium">
                          Khusus non-batch Tikrar Tahfidz wajib atur jam luang simak terlebih dahulu
                        </p>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={roundNum}
                      className="p-4 rounded-2xl border-2 border-emerald-500 bg-white shadow-md ring-4 ring-emerald-500/10 flex flex-col justify-between gap-3 animate-fadeIn"
                    >
                      {/* Box Header */}
                      <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-md">
                            Sesi {slotIndex}
                          </span>
                          <span className="text-xs font-black text-gray-900">
                            Putaran ke-{roundNum}
                          </span>
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full animate-pulse">
                          Siap Diisi
                        </span>
                      </div>

                      {/* Interactive Checklist Item (Mirip Ceklist Presensi Jurnal) */}
                      <button
                        type="button"
                        onClick={() => handleOpenLogModal(roundNum)}
                        className="group w-full text-left flex items-start gap-3 p-3 rounded-xl border-2 border-emerald-400 bg-emerald-50/50 hover:bg-emerald-100/70 hover:border-emerald-600 transition-all cursor-pointer shadow-xs active:scale-[0.99]"
                      >
                        <div className="w-6 h-6 rounded-lg border-2 border-emerald-600 bg-white group-hover:bg-emerald-600 group-hover:text-white flex items-center justify-center shrink-0 mt-0.5 transition-all shadow-inner">
                          <Check className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity stroke-[3]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="font-black text-xs text-gray-900 group-hover:text-emerald-950 block">
                            Ceklist Sudah Muraja'ah
                          </span>
                          <span className="text-[10px] text-gray-500 group-hover:text-emerald-800">
                            Klik di sini untuk mengisi presensi putaran ke-{roundNum}
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-emerald-600 group-hover:translate-x-0.5 transition-transform mt-0.5" />
                      </button>

                      {/* Helper Info */}
                      <p className="text-[10px] text-gray-400 text-center font-medium">
                        Target 1/2 Juz • Pilihan metode saat ceklist
                      </p>
                    </div>
                  );
                }

                // 3. KOTAK BELUM TERBUKA (FUTURE ROUNDS)
                return (
                  <div
                    key={roundNum}
                    className="p-4 rounded-2xl border border-gray-200/80 bg-gray-50/60 text-gray-400 flex flex-col justify-between gap-3 select-none opacity-75"
                  >
                    {/* Box Header */}
                    <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-gray-100 text-gray-500 px-2 py-0.5 rounded-md">
                          Sesi {slotIndex}
                        </span>
                        <span className="text-xs font-semibold text-gray-500">
                          Putaran ke-{roundNum}
                        </span>
                      </div>
                      <span className="text-[10px] font-medium text-gray-400">
                        Belum Terbuka
                      </span>
                    </div>

                    {/* Disabled Checklist Item */}
                    <div
                      onClick={() => toast.info(`Selesaikan putaran ke-${nextRoundNumber} terlebih dahulu.`)}
                      className="flex items-start gap-3 p-3 rounded-xl border border-dashed border-gray-200 bg-gray-100/50 cursor-not-allowed"
                    >
                      <div className="w-6 h-6 rounded-lg border-2 border-gray-300 bg-gray-50 flex items-center justify-center shrink-0 mt-0.5 text-gray-300">
                        <Lock className="w-3 h-3" />
                      </div>
                      <div>
                        <span className="font-bold text-xs text-gray-400 block">Belum Terbuka</span>
                        <span className="text-[10px] text-gray-400">Menunggu putaran sebelumnya tuntas</span>
                      </div>
                    </div>

                    <p className="text-[10px] text-gray-400 text-center font-normal">
                      Akan terbuka secara berurutan
                    </p>
                  </div>
                );
              };

              return (
                <Card
                  key={dayIndex}
                  className={cn(
                    "border rounded-2xl overflow-hidden transition-all",
                    isCurrentDay
                      ? "bg-amber-50/25 border-amber-300 ring-2 ring-amber-300/40 shadow-sm"
                      : completedCount === 2
                      ? "bg-white border-emerald-100 shadow-sm"
                      : "bg-white border-gray-100 shadow-sm"
                  )}
                >
                  <CardContent className="p-4 sm:p-5 space-y-4">
                    {/* Day Header (Persis Jurnal Harian) */}
                    <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                      <div className="flex items-center gap-2.5">
                        <div className={cn(
                          "w-7 h-7 rounded-xl flex items-center justify-center font-black text-xs text-white shadow-sm",
                          completedCount === 2 
                            ? "bg-emerald-600" 
                            : isCurrentDay 
                            ? "bg-amber-500" 
                            : "bg-gray-400"
                        )}>
                          {dayIndex}
                        </div>
                        <div>
                          <h4 className="text-xs sm:text-sm font-black text-gray-900 leading-tight">
                            Porsi Target Hari ke-{dayIndex}
                          </h4>
                          <p className="text-[10px] text-gray-400 font-medium">
                            Target Putaran {round1Num} &amp; {round2Num}
                          </p>
                        </div>
                        {isCurrentDay && (
                          <span className="text-[10px] bg-amber-100 text-amber-900 font-extrabold px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                            <Sparkles className="w-3 h-3 text-amber-600" /> Porsi Berjalan
                          </span>
                        )}
                      </div>

                      {/* Day Completion Badge */}
                      {completedCount === 2 ? (
                        <span className="text-[10px] sm:text-xs bg-emerald-100 text-emerald-800 font-black px-3 py-1 rounded-full flex items-center gap-1 shadow-2xs">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> 2/2 Selesai
                        </span>
                      ) : completedCount === 1 ? (
                        <span className="text-[10px] sm:text-xs bg-amber-100 text-amber-800 font-black px-3 py-1 rounded-full flex items-center gap-1 shadow-2xs">
                          <Clock className="w-3.5 h-3.5 text-amber-600" /> 1/2 Selesai
                        </span>
                      ) : (
                        <span className="text-[10px] sm:text-xs bg-gray-100 text-gray-500 font-bold px-2.5 py-1 rounded-full">
                          0/2 Putaran
                        </span>
                      )}
                    </div>

                    {/* DUA KOTAK PER HARI (KOTAK 1 & KOTAK 2) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                      {renderChecklistBox(round1Num, 1)}
                      {renderChecklistBox(round2Num, 2)}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Legend / Status Panduan */}
          <div className="flex flex-wrap items-center justify-center gap-6 pt-4 text-xs font-medium text-gray-500">
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-md bg-emerald-600 flex items-center justify-center text-white">
                <Check className="w-3 h-3 stroke-[3]" />
              </div>
              <span>Sudah Diceklist</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-md bg-white border-2 border-emerald-500" />
              <span>Siap Diisi (Hari Berjalan)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 rounded-md bg-gray-100 border border-gray-300" />
              <span>Belum Terbuka</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: KOMUNITAS PASANGAN SIMAK (7 SLOT WIB) */}
      {activeMainTab === 'komunitas' && (
        <MurojaahCommunityDirectory 
          myProfile={{
            full_name: progress?.user?.full_name,
            juz_code: juz_info?.code,
            time_slot_main: progress?.time_slot_main,
            time_slot_main_label: progress?.time_slot_main_label
          }}
          onOpenEnrollModal={() => setIsEnrollModalOpen(true)}
        />
      )}

      {/* TAB 3: PANDUAN & KETENTUAN */}
      {activeMainTab === 'panduan' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="border-0 shadow-sm rounded-2xl bg-white p-6 space-y-4">
            <h4 className="font-extrabold text-sm text-gray-900 uppercase tracking-wide flex items-center gap-2">
              <Flame className="w-4 h-4 text-emerald-800" />
              4 Opsi Metode Murojaah 1/2 Juz
            </h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              Ukhti dapat memilih kombinasi metode sesuai kelonggaran waktu dan sarana yang tersedia:
            </p>
            <div className="space-y-3">
              {METHOD_OPTIONS.map(m => (
                <div key={m.id} className="flex items-start gap-3 p-3 rounded-xl bg-gray-50 border border-gray-100 text-xs">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                    <m.icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h5 className="font-bold text-gray-800">{m.label}</h5>
                    <p className="text-gray-500 mt-0.5 leading-normal">{m.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="border-0 shadow-sm rounded-2xl bg-white p-6 space-y-4">
            <h4 className="font-extrabold text-sm text-gray-900 uppercase tracking-wide flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-500" />
              Ketentuan Badge &amp; Syarat Naik Juz
            </h4>
            <ul className="space-y-3 text-xs text-gray-600 leading-relaxed">
              <li className="flex gap-2.5">
                <span className="w-2 h-2 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                <span>
                  <strong>Murojaah Warrior:</strong> Khusus thalibah yang menyelesaikan 40 putaran 1/2 juz dalam <strong>≤ 20 hari</strong> sejak porsi diaktifkan.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="w-2 h-2 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                <span>
                  <strong>Reward Warrior:</strong> Berhak mendapatkan <strong>Free Extension</strong> untuk melanjutkan ke porsi berikutnya secara bebas biaya infaq.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="w-2 h-2 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                <span>
                  <strong>Kelulusan Naik Juz:</strong> Menuntaskan 40x putaran merupakan salah satu syarat utama untuk dapat mendaftar ke porsi juz berikutnya.
                </span>
              </li>
            </ul>
          </Card>
        </div>
      )}

      {/* MODAL INPUT PRESENSI / EDIT PUTARAN */}
      <Dialog
        open={isLogModalOpen}
        onOpenChange={(open) => {
          setIsLogModalOpen(open);
          if (!open) setEditingLog(null);
        }}
      >
        <DialogContent className="max-w-md w-[92vw] sm:w-full max-h-[82vh] max-h-[82dvh] flex flex-col gap-0 p-0 rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl bg-white border border-gray-100 z-[200]">
          <DialogHeader className="p-4 sm:p-6 pb-3 border-b border-gray-100 shrink-0 bg-white">
            <DialogTitle className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
              <div className={cn(
                "w-8 h-8 rounded-xl flex items-center justify-center shrink-0",
                editingLog ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
              )}>
                {editingLog ? <Pencil className="w-4 h-4" /> : <Check className="w-4 h-4 stroke-[3]" />}
              </div>
              <span className="truncate">
                {editingLog
                  ? `Edit Putaran ke-${editingLog.round_number}`
                  : `Presensi Muraja'ah — Putaran ke-${nextRoundNumber}`}
              </span>
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-500">
              {editingLog ? (
                <>
                  Porsi {editingLog.juz_segment === 'primary' ? `Juz Utama (${juz_info?.code})` : `Bagian A (${juz_info?.optional_part_a_code})`} • Perbarui metode, tanggal, atau catatan putaran
                </>
              ) : (
                <>
                  Porsi {activeSegment === 'primary' ? `Juz Utama (${juz_info?.code})` : `Bagian A (${juz_info?.optional_part_a_code})`} • Tandai kehadiran dan metode yang digunakan
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-4 overscroll-contain touch-pan-y">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-gray-700">Tanggal Muroja'ah</Label>
              <input
                type="date"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs font-bold text-gray-700">
                Metode yang Digunakan <span className="text-rose-500">*</span>
              </Label>
              <div className="space-y-2">
                {METHOD_OPTIONS.map(m => {
                  const isChecked = selectedMethods.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMethod(m.id)}
                      className={`w-full p-2.5 sm:p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
                        isChecked 
                          ? 'border-emerald-600 bg-emerald-50/60 shadow-xs' 
                          : 'border-gray-200 hover:border-gray-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isChecked ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-500'
                        }`}>
                          <m.icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className={`text-xs font-bold ${isChecked ? 'text-emerald-900' : 'text-gray-800'}`}>
                            {m.label}
                          </div>
                          <div className="text-[10px] text-gray-500 line-clamp-1">
                            {m.desc}
                          </div>
                        </div>
                      </div>
                      <div className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ml-2 ${
                        isChecked ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-gray-300 bg-white'
                      }`}>
                        {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-gray-700">Catatan Tambahan (Opsional)</Label>
              <Textarea
                placeholder="Misal: Selesai disimak partner ukhti Aisyah / dibaca saat qiyamul lail..."
                rows={2}
                value={logNotes}
                onChange={(e) => setLogNotes(e.target.value)}
                className="text-xs rounded-xl border-gray-200 resize-none"
              />
            </div>
          </div>

          <DialogFooter className="p-3.5 sm:p-5 border-t border-gray-200 bg-white sm:bg-gray-50/95 shrink-0 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pb-5 sm:pb-5">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsLogModalOpen(false);
                setEditingLog(null);
              }}
              className="rounded-xl text-xs font-medium text-gray-600 px-4 h-11 sm:h-10 border-gray-200 hover:bg-gray-100"
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={submitting}
              onClick={handleSaveLog}
              className="bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-bold px-6 h-12 sm:h-10 shadow-lg active:scale-95 transition-all w-full sm:w-auto"
            >
              {submitting
                ? 'Menyimpan...'
                : editingLog
                  ? '✓ Simpan Perubahan'
                  : `✓ Simpan Putaran ke-${nextRoundNumber}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL DETAIL PUTARAN */}
      <Dialog open={!!selectedRoundDetails} onOpenChange={(open) => !open && setSelectedRoundDetails(null)}>
        <DialogContent className="max-w-sm w-[92vw] sm:w-full max-h-[82vh] max-h-[82dvh] flex flex-col gap-0 p-0 rounded-2xl overflow-hidden shadow-2xl bg-white border border-gray-100 z-[200]">
          <DialogHeader className="p-4 sm:p-5 border-b border-gray-100 shrink-0 bg-white">
            <DialogTitle className="text-base font-bold text-gray-900 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              Putaran ke-{selectedRoundDetails?.round_number}
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-500">
              Segmen: {selectedRoundDetails?.juz_segment === 'primary' ? 'Juz Utama' : 'Bagian A (Opsional)'}
            </DialogDescription>
          </DialogHeader>

          {selectedRoundDetails && (
            <div className="p-4 sm:p-5 space-y-4 flex-1 min-h-0 overflow-y-auto text-xs overscroll-contain touch-pan-y">
              <div className="bg-gray-50 p-3 rounded-xl border border-gray-100 flex items-center justify-between">
                <span className="text-gray-500">Tanggal Selesai:</span>
                <span className="font-bold text-gray-800">
                  {new Date(`${getWibDateString(selectedRoundDetails.completed_at)}T00:00:00+07:00`).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                    timeZone: 'Asia/Jakarta'
                  })}
                </span>
              </div>

              <div className="space-y-1.5">
                <span className="font-bold text-gray-700">Metode yang Digunakan:</span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedRoundDetails.methods.map((m) => {
                    const found = METHOD_OPTIONS.find(opt => opt.id === m);
                    return (
                      <span key={m} className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-semibold text-[11px]">
                        {found?.label || m}
                      </span>
                    );
                  })}
                </div>
              </div>

              {selectedRoundDetails.notes && (
                <div className="space-y-1">
                  <span className="font-bold text-gray-700">Catatan:</span>
                  <p className="p-3 bg-gray-50 rounded-xl text-gray-600 italic">
                    "{selectedRoundDetails.notes}"
                  </p>
                </div>
              )}
            </div>
          )}

          <DialogFooter className="p-3.5 sm:p-4 border-t border-gray-100 bg-gray-50/95 shrink-0 flex flex-col-reverse sm:flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSelectedRoundDetails(null)}
              className="w-full sm:flex-1 rounded-xl text-xs h-10 border-gray-200"
            >
              Tutup
            </Button>
            {selectedRoundDetails && (
              <Button
                type="button"
                onClick={() => {
                  const target = selectedRoundDetails;
                  setSelectedRoundDetails(null);
                  handleOpenEditModal(target);
                }}
                className="w-full sm:flex-1 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold h-10 gap-1.5"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit Putaran</span>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL SELEBRASI WARRIOR */}
      <Dialog open={isWarriorModalOpen} onOpenChange={setIsWarriorModalOpen}>
        <DialogContent className="max-w-md w-[92vw] sm:w-full max-h-[85dvh] overflow-y-auto rounded-3xl p-6 text-center space-y-4 z-[200]">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 to-yellow-500 text-amber-950 flex items-center justify-center text-4xl mx-auto shadow-xl shadow-amber-500/20 animate-bounce">
            🏆
          </div>

          <div className="space-y-2">
            <span className="bg-amber-100 text-amber-900 font-extrabold text-xs px-3 py-1 rounded-full uppercase tracking-wider">
              Pencapaian Luar Biasa!
            </span>
            <h3 className="text-2xl font-black text-gray-900">
              Selamat, Ukhti adalah Murojaah Warrior!
            </h3>
            <p className="text-xs text-gray-600 leading-relaxed max-w-sm mx-auto">
              MasyaAllah Tabarakallah! Ukhti berhasil menuntaskan 40 putaran 1/2 juz dalam waktu <strong>kurang dari 20 hari</strong>. Ukhti kini berhak melanjutkan ke porsi berikutnya secara <strong>Bebas Biaya</strong>!
            </p>
          </div>

          <Button
            onClick={() => setIsWarriorModalOpen(false)}
            className="w-full bg-gradient-to-r from-emerald-800 to-teal-700 hover:from-emerald-700 hover:to-teal-600 text-white rounded-xl font-bold text-sm py-5 shadow-lg"
          >
            Alhamdulillah, Terima Kasih!
          </Button>
        </DialogContent>
      </Dialog>

      {/* MODAL ENROLLMENT / GANTI PORSI */}
      <MurojaahEnrollModal
        isOpen={isEnrollModalOpen}
        onClose={() => setIsEnrollModalOpen(false)}
        onSuccess={() => fetchData()}
        currentJuzCode={juz_info?.code || '30A'}
        currentTimeSlotMain={progress?.time_slot_main}
        currentTimeSlotBackup={progress?.time_slot_backup}
        isFreeEligible={data?.is_free_eligible ?? true}
        isFreeExtension={warrior?.free_extension_unlocked || false}
      />
    </div>
  );
}
