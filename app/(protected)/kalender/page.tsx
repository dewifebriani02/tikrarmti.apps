'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Clock,
  Sparkles,
  CheckCircle2,
  Settings,
  Filter,
  Loader2,
  AlertCircle,
  ListChecks,
  GraduationCap,
  HeartHandshake,
  Sun,
} from 'lucide-react';
import type {
  BatchCalendarSummary,
  CalendarEventType,
  CalendarMergedItem,
  CurriculumPhase,
  CurriculumWeekRow,
} from '@/lib/kalender-service';

interface KalenderApiPayload {
  todayWib: string;
  batches: BatchCalendarSummary[];
  selectedBatch: BatchCalendarSummary | null;
  curriculumWeeks: CurriculumWeekRow[];
  mergedEvents: CalendarMergedItem[];
  currentWeek: CurriculumWeekRow | null;
  isAdmin: boolean;
}

interface MonthCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
}

interface WeekEventSegment {
  event: CalendarMergedItem;
  startCol: number; // 0..6
  endCol: number; // 0..6
  span: number; // 1..7
  continuesLeft: boolean;
  continuesRight: boolean;
  clickIso: string;
}

const PHASE_META: Record<
  CurriculumPhase,
  { label: string; bg: string; text: string; border: string; dot: string }
> = {
  persiapan: {
    label: 'Persiapan',
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-200',
    dot: 'bg-slate-500',
  },
  tashih: {
    label: 'Tashih',
    bg: 'bg-teal-50',
    text: 'text-teal-800',
    border: 'border-teal-200',
    dot: 'bg-teal-500',
  },
  ziyadah: {
    label: 'Ziyadah',
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    border: 'border-emerald-200',
    dot: 'bg-emerald-600',
  },
  murojaah: {
    label: "Muroja'ah",
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border-amber-200',
    dot: 'bg-amber-500',
  },
  ujian: {
    label: 'Ujian',
    bg: 'bg-indigo-50',
    text: 'text-indigo-800',
    border: 'border-indigo-200',
    dot: 'bg-indigo-600',
  },
  libur: {
    label: 'Libur',
    bg: 'bg-rose-50',
    text: 'text-rose-800',
    border: 'border-rose-200',
    dot: 'bg-rose-500',
  },
  kelulusan: {
    label: 'Kelulusan',
    bg: 'bg-purple-50',
    text: 'text-purple-800',
    border: 'border-purple-200',
    dot: 'bg-purple-600',
  },
};

const EVENT_TYPE_META: Record<
  CalendarEventType,
  { label: string; badge: string; dot: string; pill: string; bar: string }
> = {
  kbm: {
    label: 'KBM & Kurikulum',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-600',
    pill: 'bg-emerald-100 text-emerald-900',
    bar: 'bg-emerald-100/95 hover:bg-emerald-200/90 text-emerald-950 border-emerald-300/80',
  },
  ujian: {
    label: 'Ujian',
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    dot: 'bg-indigo-600',
    pill: 'bg-indigo-100 text-indigo-900',
    bar: 'bg-indigo-100/95 hover:bg-indigo-200/90 text-indigo-950 border-indigo-300/80',
  },
  libur: {
    label: 'Hari Libur',
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
    dot: 'bg-rose-500',
    pill: 'bg-rose-100 text-rose-900',
    bar: 'bg-rose-100/95 hover:bg-rose-200/90 text-rose-950 border-rose-300/80',
  },
  infaq: {
    label: 'Infaq Bulanan',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
    pill: 'bg-amber-100 text-amber-900',
    bar: 'bg-amber-100/95 hover:bg-amber-200/90 text-amber-950 border-amber-300/80',
  },
  pendaftaran: {
    label: 'Pendaftaran',
    badge: 'bg-sky-50 text-sky-800 border-sky-200',
    dot: 'bg-sky-500',
    pill: 'bg-sky-100 text-sky-900',
    bar: 'bg-sky-100/95 hover:bg-sky-200/90 text-sky-950 border-sky-300/80',
  },
  daftar_ulang: {
    label: 'Daftar Ulang',
    badge: 'bg-teal-50 text-teal-800 border-teal-200',
    dot: 'bg-teal-500',
    pill: 'bg-teal-100 text-teal-900',
    bar: 'bg-teal-100/95 hover:bg-teal-200/90 text-teal-950 border-teal-300/80',
  },
  wisuda: {
    label: 'Wisuda',
    badge: 'bg-purple-50 text-purple-800 border-purple-200',
    dot: 'bg-purple-600',
    pill: 'bg-purple-100 text-purple-900',
    bar: 'bg-purple-100/95 hover:bg-purple-200/90 text-purple-950 border-purple-300/80',
  },
  kajian: {
    label: 'Kajian',
    badge: 'bg-orange-50 text-orange-800 border-orange-200',
    dot: 'bg-orange-500',
    pill: 'bg-orange-100 text-orange-900',
    bar: 'bg-orange-100/95 hover:bg-orange-200/90 text-orange-950 border-orange-300/80',
  },
  lainnya: {
    label: 'Lainnya',
    badge: 'bg-gray-100 text-gray-700 border-gray-200',
    dot: 'bg-gray-500',
    pill: 'bg-gray-100 text-gray-800',
    bar: 'bg-gray-100 hover:bg-gray-200 text-gray-900 border-gray-300/80',
  },
};

const DAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Ahd'];

function formatDateId(iso: string, opts?: Intl.DateTimeFormatOptions): string {
  if (!iso) return '-';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
    ...opts,
  });
}

function formatRangeId(start: string, end: string): string {
  if (!start) return '-';
  if (!end || start === end) return formatDateId(start);
  const [sy, sm] = start.split('-');
  const [ey, em] = end.split('-');
  if (sy === ey && sm === em) {
    const startDay = Number(start.split('-')[2]);
    return `${startDay} – ${formatDateId(end)}`;
  }
  return `${formatDateId(start)} – ${formatDateId(end)}`;
}

function getCalendarBarLabel(
  title: string,
  span: number,
  selectedBatchName?: string | null
): string {
  if (span >= 3 || !selectedBatchName) return title;
  const escaped = selectedBatchName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stripped = title.replace(new RegExp(`\\s*${escaped}\\s*$`, 'i'), '').trim();
  return stripped.length >= 4 ? stripped : title;
}

export default function KalenderMtiPage() {
  const [data, setData] = useState<KalenderApiPayload | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'monthly' | 'curriculum' | 'agenda'>('monthly');
  const [categoryFilter, setCategoryFilter] = useState<CalendarEventType | 'all'>('all');
  const [onlyUpcoming, setOnlyUpcoming] = useState<boolean>(true);

  const [viewYear, setViewYear] = useState<number>(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => new Date().getMonth());
  const [selectedDate, setSelectedDate] = useState<string>('');

  const fetchKalender = async (batchId?: string) => {
    setLoading(true);
    setError(null);
    try {
      const qs = batchId ? `?batch_id=${encodeURIComponent(batchId)}` : '';
      const res = await fetch(`/api/kalender${qs}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || json?.message || 'Gagal memuat kalender MTI');
      }
      const payload = json.data as KalenderApiPayload;
      setData(payload);
      if (payload.selectedBatch && !batchId) {
        setSelectedBatchId(payload.selectedBatch.id);
      }
      if (!selectedDate && payload.todayWib) {
        setSelectedDate(payload.todayWib);
        const [y, m] = payload.todayWib.split('-').map(Number);
        setViewYear(y);
        setViewMonth(m - 1);
      }
    } catch (err: any) {
      setError(err?.message || 'Terjadi kesalahan saat memuat kalender.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKalender();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleBatchChange = (newBatchId: string) => {
    setSelectedBatchId(newBatchId);
    fetchKalender(newBatchId);
  };

  const todayWib = data?.todayWib || '';
  const curriculumWeeks = data?.curriculumWeeks || [];
  const mergedEvents = data?.mergedEvents || [];
  const currentWeek = data?.currentWeek || null;

  // Compute monthly grid cells (Monday-first) grouped into week rows of 7 days
  const monthWeeks = useMemo(() => {
    const firstDayUtc = new Date(Date.UTC(viewYear, viewMonth, 1));
    const startOffset = (firstDayUtc.getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

    const cells: MonthCell[] = [];
    for (let i = 0; i < totalCells; i++) {
      const dayNum = i - startOffset + 1;
      const dt = new Date(Date.UTC(viewYear, viewMonth, dayNum));
      const iso = dt.toISOString().slice(0, 10);
      cells.push({
        iso,
        day: dt.getUTCDate(),
        inCurrentMonth: dt.getUTCMonth() === viewMonth,
      });
    }

    const weeks: Array<{
      days: MonthCell[];
      lanes: WeekEventSegment[][];
    }> = [];

    for (let rowStart = 0; rowStart < cells.length; rowStart += 7) {
      const days = cells.slice(rowStart, rowStart + 7);
      const weekStart = days[0].iso;
      const weekEnd = days[6].iso;

      const segments: WeekEventSegment[] = [];
      for (const ev of mergedEvents) {
        if (ev.end_date < weekStart || ev.start_date > weekEnd) continue;
        const clampedStart = ev.start_date < weekStart ? weekStart : ev.start_date;
        const clampedEnd = ev.end_date > weekEnd ? weekEnd : ev.end_date;
        const startCol = Math.max(
          0,
          days.findIndex((d) => d.iso === clampedStart)
        );
        const endColIdx = days.findIndex((d) => d.iso === clampedEnd);
        const endCol = endColIdx === -1 ? 6 : endColIdx;
        const span = Math.max(1, endCol - startCol + 1);

        segments.push({
          event: ev,
          startCol,
          endCol,
          span,
          continuesLeft: ev.start_date < weekStart,
          continuesRight: ev.end_date > weekEnd,
          clickIso: clampedStart,
        });
      }

      // Multi-day spanning events first (longest span on top), then earlier start date
      segments.sort((a, b) => {
        if (b.span !== a.span) return b.span - a.span;
        if (a.startCol !== b.startCol) return a.startCol - b.startCol;
        return a.event.title.localeCompare(b.event.title);
      });

      const lanes: WeekEventSegment[][] = [];
      for (const seg of segments) {
        let placed = false;
        for (const lane of lanes) {
          const overlaps = lane.some(
            (existing) => !(seg.endCol < existing.startCol || seg.startCol > existing.endCol)
          );
          if (!overlaps) {
            lane.push(seg);
            placed = true;
            break;
          }
        }
        if (!placed) {
          lanes.push([seg]);
        }
      }

      weeks.push({ days, lanes });
    }

    return weeks;
  }, [viewYear, viewMonth, mergedEvents]);

  const monthLabel = useMemo(() => {
    const dt = new Date(Date.UTC(viewYear, viewMonth, 1));
    return dt.toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }, [viewYear, viewMonth]);

  const getEventsForDate = (iso: string) =>
    mergedEvents.filter((ev) => iso >= ev.start_date && iso <= ev.end_date);

  const getWeekForDate = (iso: string) =>
    curriculumWeeks.find((w) => iso >= w.start_date && iso <= w.end_date) || null;

  const selectedDateEvents = useMemo(
    () => (selectedDate ? getEventsForDate(selectedDate) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedDate, mergedEvents]
  );

  const selectedDateWeek = useMemo(
    () => (selectedDate ? getWeekForDate(selectedDate) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedDate, curriculumWeeks]
  );

  const filteredAgenda = useMemo(() => {
    return mergedEvents.filter((ev) => {
      if (categoryFilter !== 'all' && ev.event_type !== categoryFilter) return false;
      if (onlyUpcoming && todayWib && ev.end_date < todayWib) return false;
      return true;
    });
  }, [mergedEvents, categoryFilter, onlyUpcoming, todayWib]);

  const nextUpcomingEvent = useMemo(() => {
    if (!todayWib) return null;
    return mergedEvents.find((ev) => ev.end_date >= todayWib) || null;
  }, [mergedEvents, todayWib]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    if (!todayWib) return;
    const [y, m] = todayWib.split('-').map(Number);
    setViewYear(y);
    setViewMonth(m - 1);
    setSelectedDate(todayWib);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header & Batch Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold mb-2">
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>Kalender Akademik &amp; Kurikulum MTI</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
            Kalender Kurikulum MTI
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Pantau pekan belajar 13 pekan, jadwal ujian, hari libur, serta agenda penting Markaz Tikrar Indonesia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data?.batches && data.batches.length > 0 && (
            <select
              value={selectedBatchId || data.selectedBatch?.id || ''}
              onChange={(e) => handleBatchChange(e.target.value)}
              aria-label="Pilih Batch"
              className="px-3.5 py-2 text-sm font-medium bg-white border border-gray-300 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500 text-gray-800"
            >
              {data.batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} {b.status === 'ongoing' ? '(Berjalan)' : b.status === 'open' ? '(Buka)' : ''}
                </option>
              ))}
            </select>
          )}

          {data?.isAdmin && (
            <Link
              href="/admin/kalender"
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl shadow-xs transition-colors"
            >
              <Settings className="w-4 h-4" />
              <span>Kelola Kalender</span>
            </Link>
          )}
        </div>
      </div>

      {/* Loading & Error States */}
      {loading && (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 flex flex-col items-center justify-center gap-3 text-gray-500">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
          <p className="text-sm font-medium">Memuat jadwal kurikulum MTI...</p>
        </div>
      )}

      {!loading && error && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 flex items-start gap-3 text-rose-800">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-sm">Gagal memuat kalender</p>
            <p className="text-xs mt-1">{error}</p>
          </div>
        </div>
      )}

      {!loading && !error && data && (
        <>
          {/* Hero: Pekan Kurikulum Berjalan */}
          <div className="rounded-2xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 text-white p-5 sm:p-6 shadow-md">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-xs font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    {currentWeek ? `Pekan ${currentWeek.week_number} Sedang Berjalan` : 'Info Kurikulum Hari Ini'}
                  </span>
                  {todayWib && (
                    <span className="text-emerald-100/90">
                      Hari ini: {formatDateId(todayWib, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                    </span>
                  )}
                </div>

                {currentWeek ? (
                  <>
                    <h2 className="text-xl sm:text-2xl font-bold leading-snug">
                      {currentWeek.title}
                    </h2>
                    <p className="text-sm text-emerald-100">
                      Periode: <strong className="text-white">{formatRangeId(currentWeek.start_date, currentWeek.end_date)}</strong>
                    </p>
                    <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
                      {currentWeek.target_hafalan && (
                        <div className="bg-white/10 rounded-xl px-3.5 py-2.5 border border-white/10">
                          <p className="text-[11px] uppercase tracking-wider text-emerald-200 font-semibold">
                            Target Hafalan
                          </p>
                          <p className="text-sm text-white mt-0.5">{currentWeek.target_hafalan}</p>
                        </div>
                      )}
                      {currentWeek.materi_fokus && (
                        <div className="bg-white/10 rounded-xl px-3.5 py-2.5 border border-white/10">
                          <p className="text-[11px] uppercase tracking-wider text-emerald-200 font-semibold">
                            Fokus Pekan Ini
                          </p>
                          <p className="text-sm text-white mt-0.5">{currentWeek.materi_fokus}</p>
                        </div>
                      )}
                    </div>
                  </>
                ) : nextUpcomingEvent ? (
                  <>
                    <h2 className="text-lg sm:text-xl font-bold">
                      Agenda Terdekat: {nextUpcomingEvent.title}
                    </h2>
                    <p className="text-sm text-emerald-100">
                      {formatRangeId(nextUpcomingEvent.start_date, nextUpcomingEvent.end_date)}
                      {nextUpcomingEvent.description ? ` — ${nextUpcomingEvent.description}` : ''}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-emerald-100">
                    Belum ada jadwal pekan kurikulum aktif untuk batch {data.selectedBatch?.name || 'ini'}.
                  </p>
                )}
              </div>

              <div className="flex sm:flex-row md:flex-col gap-2 shrink-0">
                <div className="bg-white/10 border border-white/15 rounded-xl px-4 py-3 text-center min-w-[130px]">
                  <p className="text-[11px] text-emerald-200 uppercase font-semibold">Total Pekan</p>
                  <p className="text-2xl font-bold mt-0.5">{curriculumWeeks.length}</p>
                  <p className="text-[11px] text-emerald-100/80">Kurikulum MTI</p>
                </div>
                <div className="bg-white/10 border border-white/15 rounded-xl px-4 py-3 text-center min-w-[130px]">
                  <p className="text-[11px] text-emerald-200 uppercase font-semibold">Agenda Tercatat</p>
                  <p className="text-2xl font-bold mt-0.5">{mergedEvents.length}</p>
                  <p className="text-[11px] text-emerald-100/80">{data.selectedBatch?.name || 'Batch'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 border-b border-gray-200 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('monthly')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                activeTab === 'monthly'
                  ? 'border-emerald-600 text-emerald-800'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              <CalendarIcon className="w-4 h-4" />
              <span>Kalender Bulanan</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('curriculum')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                activeTab === 'curriculum'
                  ? 'border-emerald-600 text-emerald-800'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Kurikulum 13 Pekan ({curriculumWeeks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('agenda')}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                activeTab === 'agenda'
                  ? 'border-emerald-600 text-emerald-800'
                  : 'border-transparent text-gray-500 hover:text-gray-800'
              }`}
            >
              <ListChecks className="w-4 h-4" />
              <span>Daftar Agenda ({mergedEvents.length})</span>
            </button>
          </div>

          {/* TAB 1: KALENDER BULANAN */}
          {activeTab === 'monthly' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Monthly Grid with Spanning Week Event Bars */}
              <div className="lg:col-span-8 xl:col-span-9 bg-white rounded-2xl border border-gray-200 shadow-2xs overflow-hidden">
                <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-gray-100 bg-gray-50/70">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={goPrevMonth}
                      className="p-2 rounded-lg hover:bg-white border border-transparent hover:border-gray-200 text-gray-700 transition-colors"
                      aria-label="Bulan sebelumnya"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <h3 className="text-base sm:text-lg font-bold text-gray-900 capitalize min-w-[160px] text-center">
                      {monthLabel}
                    </h3>
                    <button
                      type="button"
                      onClick={goNextMonth}
                      className="p-2 rounded-lg hover:bg-white border border-transparent hover:border-gray-200 text-gray-700 transition-colors"
                      aria-label="Bulan berikutnya"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={goToday}
                    className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                  >
                    Hari Ini
                  </button>
                </div>

                {/* Day Headers */}
                <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50/60">
                  {DAY_HEADERS.map((d) => (
                    <div
                      key={d}
                      className="py-2.5 text-center text-[11px] font-bold uppercase tracking-wider text-gray-500"
                    >
                      {d}
                    </div>
                  ))}
                </div>

                {/* Week Rows */}
                <div className="divide-y divide-gray-200">
                  {monthWeeks.map((week, weekIdx) => (
                    <div
                      key={week.days[0]?.iso || weekIdx}
                      className="relative min-h-[78px] sm:min-h-[104px]"
                    >
                      {/* Background Clickable Day Columns */}
                      <div className="grid grid-cols-7 absolute inset-0 divide-x divide-gray-100">
                        {week.days.map((cell) => {
                          const dayEvents = getEventsForDate(cell.iso);
                          const isSelected = cell.iso === selectedDate;
                          const hasHoliday = dayEvents.some((e) => e.event_type === 'libur');

                          return (
                            <button
                              key={cell.iso}
                              type="button"
                              onClick={() => setSelectedDate(cell.iso)}
                              aria-label={`Pilih tanggal ${formatDateId(cell.iso)}`}
                              className={`w-full h-full text-left transition-colors focus:outline-none ${
                                !cell.inCurrentMonth
                                  ? 'bg-gray-50/75'
                                  : hasHoliday
                                  ? 'bg-rose-50/35'
                                  : 'bg-white'
                              } ${
                                isSelected
                                  ? 'ring-2 ring-inset ring-emerald-600 bg-emerald-50/45 z-10'
                                  : 'hover:bg-emerald-50/25'
                              }`}
                            />
                          );
                        })}
                      </div>

                      {/* Foreground Layer: Date Numbers + Spanning Event Bars */}
                      <div className="relative z-10 pointer-events-none">
                        {/* Top Date Header Row */}
                        <div className="grid grid-cols-7">
                          {week.days.map((cell) => {
                            const dayEvents = getEventsForDate(cell.iso);
                            const dayWeek = getWeekForDate(cell.iso);
                            const isToday = cell.iso === todayWib;
                            const hasHoliday = dayEvents.some((e) => e.event_type === 'libur');

                            return (
                              <div
                                key={cell.iso}
                                className="px-1.5 sm:px-2 pt-1.5 pb-1 flex items-center justify-between gap-1"
                              >
                                <span
                                  className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-semibold ${
                                    isToday
                                      ? 'bg-emerald-600 text-white shadow-2xs'
                                      : !cell.inCurrentMonth
                                      ? 'text-gray-400'
                                      : hasHoliday
                                      ? 'text-rose-700'
                                      : 'text-gray-800'
                                  }`}
                                >
                                  {cell.day}
                                </span>
                                {dayWeek && cell.inCurrentMonth && (
                                  <span className="hidden sm:inline text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded">
                                    P{dayWeek.week_number}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {/* Mobile (< sm): Compact Dots per Day */}
                        <div className="grid grid-cols-7 sm:hidden pb-2">
                          {week.days.map((cell) => {
                            const dayEvents = getEventsForDate(cell.iso);
                            return (
                              <div
                                key={cell.iso}
                                className="px-1.5 flex flex-wrap gap-1 min-h-[16px]"
                              >
                                {dayEvents.slice(0, 4).map((ev) => (
                                  <span
                                    key={ev.id}
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      EVENT_TYPE_META[ev.event_type]?.dot || 'bg-gray-400'
                                    }`}
                                  />
                                ))}
                              </div>
                            );
                          })}
                        </div>

                        {/* Desktop/Tablet (sm+): Spanning Horizontal Event Bars (No Mid-Word Truncation) */}
                        {week.lanes.length > 0 && (
                          <div className="hidden sm:flex flex-col gap-1 px-1 pb-2">
                            {week.lanes.map((lane, laneIdx) => (
                              <div
                                key={laneIdx}
                                className="grid grid-cols-7 gap-x-1 items-stretch"
                              >
                                {lane.map((seg) => {
                                  const meta =
                                    EVENT_TYPE_META[seg.event.event_type] ||
                                    EVENT_TYPE_META.lainnya;
                                  const displayTitle = getCalendarBarLabel(
                                    seg.event.title,
                                    seg.span,
                                    data.selectedBatch?.name
                                  );
                                  const radiusClass =
                                    seg.continuesLeft && seg.continuesRight
                                      ? 'rounded-none'
                                      : seg.continuesLeft
                                      ? 'rounded-r-md rounded-l-none'
                                      : seg.continuesRight
                                      ? 'rounded-l-md rounded-r-none'
                                      : 'rounded-md';

                                  return (
                                    <button
                                      key={`${seg.event.id}-${weekIdx}-${seg.startCol}`}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedDate(seg.clickIso);
                                      }}
                                      title={`${seg.event.title} (${formatRangeId(
                                        seg.event.start_date,
                                        seg.event.end_date
                                      )})`}
                                      style={{
                                        gridColumn: `${seg.startCol + 1} / span ${seg.span}`,
                                      }}
                                      className={`pointer-events-auto text-left border px-2 py-1 text-[11px] font-semibold leading-snug whitespace-normal break-words transition-colors flex items-start gap-1.5 ${radiusClass} ${meta.bar}`}
                                    >
                                      <span
                                        className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1 ${meta.dot}`}
                                      />
                                      <span className="min-w-0">
                                        {seg.continuesLeft ? '‹ ' : ''}
                                        {displayTitle}
                                        {seg.continuesRight ? ' ›' : ''}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Legend */}
                <div className="px-4 py-3 bg-gray-50/60 border-t border-gray-100 flex flex-wrap gap-3 text-xs text-gray-600">
                  {(['kbm', 'ujian', 'libur', 'infaq', 'pendaftaran', 'daftar_ulang', 'wisuda'] as CalendarEventType[]).map(
                    (type) => (
                      <div key={type} className="inline-flex items-center gap-1.5">
                        <span className={`w-2.5 h-2.5 rounded-full ${EVENT_TYPE_META[type].dot}`} />
                        <span>{EVENT_TYPE_META[type].label}</span>
                      </div>
                    )
                  )}
                </div>
              </div>

              {/* Selected Date Detail Panel */}
              <div className="lg:col-span-4 xl:col-span-3 bg-white rounded-2xl border border-gray-200 shadow-2xs p-5 space-y-4 h-fit">
                <div className="border-b border-gray-100 pb-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    Detail Tanggal
                  </p>
                  <h3 className="text-lg font-bold text-gray-900 mt-0.5">
                    {selectedDate
                      ? formatDateId(selectedDate, {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })
                      : 'Pilih tanggal di kalender'}
                  </h3>
                </div>

                {selectedDateWeek && (
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-emerald-900">
                        Kurikulum Pekan {selectedDateWeek.week_number}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                          PHASE_META[selectedDateWeek.phase].bg
                        } ${PHASE_META[selectedDateWeek.phase].text} ${
                          PHASE_META[selectedDateWeek.phase].border
                        }`}
                      >
                        {PHASE_META[selectedDateWeek.phase].label}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-gray-900">{selectedDateWeek.title}</p>
                    {selectedDateWeek.target_hafalan && (
                      <p className="text-xs text-gray-700">
                        <span className="font-semibold">Target:</span> {selectedDateWeek.target_hafalan}
                      </p>
                    )}
                    {selectedDateWeek.materi_fokus && (
                      <p className="text-xs text-gray-600">{selectedDateWeek.materi_fokus}</p>
                    )}
                  </div>
                )}

                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Agenda pada Tanggal Ini ({selectedDateEvents.length})
                  </p>
                  {selectedDateEvents.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-gray-200 p-5 text-center text-xs text-gray-500">
                      Tidak ada agenda khusus pada tanggal ini.
                    </div>
                  ) : (
                    selectedDateEvents.map((ev) => {
                      const meta = EVENT_TYPE_META[ev.event_type] || EVENT_TYPE_META.lainnya;
                      return (
                        <div
                          key={ev.id}
                          className="rounded-xl border border-gray-200 p-3.5 space-y-1.5 hover:border-emerald-300 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${meta.badge}`}>
                              {meta.label}
                            </span>
                            {ev.start_time && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-gray-500">
                                <Clock className="w-3 h-3" />
                                {ev.start_time}
                                {ev.end_time ? `–${ev.end_time}` : ''} WIB
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm font-bold text-gray-900">{ev.title}</h4>
                          <p className="text-xs text-gray-500">
                            {formatRangeId(ev.start_date, ev.end_date)}
                            {ev.target_juz ? ` • Khusus ${ev.target_juz}` : ''}
                          </p>
                          {ev.description && (
                            <p className="text-xs text-gray-600 leading-relaxed">{ev.description}</p>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: KURIKULUM 13 PEKAN */}
          {activeTab === 'curriculum' && (
            <div className="space-y-4">
              {curriculumWeeks.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center space-y-2">
                  <BookOpen className="w-8 h-8 text-gray-400 mx-auto" />
                  <h3 className="text-base font-bold text-gray-800">
                    Jadwal 13 Pekan Belum Dipublikasikan
                  </h3>
                  <p className="text-sm text-gray-500 max-w-md mx-auto">
                    Admin MTI belum menyusun jadwal kurikulum pekanan untuk{' '}
                    {data.selectedBatch?.name || 'batch ini'}.
                  </p>
                  {data.isAdmin && (
                    <div className="pt-2">
                      <Link
                        href="/admin/kalender"
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl"
                      >
                        <Settings className="w-4 h-4" />
                        <span>Generate 13 Pekan di Admin</span>
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {curriculumWeeks.map((week) => {
                    const phaseMeta = PHASE_META[week.phase] || PHASE_META.ziyadah;
                    const isCurrent = currentWeek?.id === week.id;
                    const isPast = Boolean(todayWib && week.end_date < todayWib);

                    return (
                      <div
                        key={week.id}
                        className={`rounded-2xl border p-4 sm:p-5 transition-all ${
                          isCurrent
                            ? 'bg-emerald-50/70 border-emerald-400 shadow-sm ring-1 ring-emerald-300'
                            : isPast
                            ? 'bg-gray-50/60 border-gray-200 opacity-85'
                            : 'bg-white border-gray-200 hover:border-emerald-300'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                          <div className="flex items-start gap-3.5">
                            <div
                              className={`w-11 h-11 rounded-xl flex flex-col items-center justify-center shrink-0 font-bold ${
                                isCurrent
                                  ? 'bg-emerald-600 text-white'
                                  : isPast
                                  ? 'bg-gray-200 text-gray-600'
                                  : 'bg-emerald-100 text-emerald-900'
                              }`}
                            >
                              <span className="text-[10px] uppercase leading-none">Pekan</span>
                              <span className="text-base leading-tight">{week.week_number}</span>
                            </div>

                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-base font-bold text-gray-900">{week.title}</h3>
                                <span
                                  className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${phaseMeta.bg} ${phaseMeta.text} ${phaseMeta.border}`}
                                >
                                  {phaseMeta.label}
                                </span>
                                {isCurrent && (
                                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white">
                                    Sedang Berjalan
                                  </span>
                                )}
                                {isPast && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                    Selesai
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-medium text-gray-500">
                                {formatRangeId(week.start_date, week.end_date)}
                              </p>
                              {week.target_hafalan && (
                                <p className="text-sm text-gray-800 pt-1">
                                  <span className="font-semibold text-emerald-800">Target: </span>
                                  {week.target_hafalan}
                                </p>
                              )}
                              {week.materi_fokus && (
                                <p className="text-xs text-gray-600 leading-relaxed">
                                  {week.materi_fokus}
                                </p>
                              )}
                              {week.notes && (
                                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-2">
                                  Catatan: {week.notes}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: DAFTAR AGENDA */}
          {activeTab === 'agenda' && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 mr-1">
                    <Filter className="w-3.5 h-3.5" />
                    Kategori:
                  </span>
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                      categoryFilter === 'all'
                        ? 'bg-emerald-700 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    Semua
                  </button>
                  {(Object.keys(EVENT_TYPE_META) as CalendarEventType[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCategoryFilter(key)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                        categoryFilter === key
                          ? 'bg-emerald-700 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {EVENT_TYPE_META[key].label}
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={onlyUpcoming}
                    onChange={(e) => setOnlyUpcoming(e.target.checked)}
                    className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Hanya yang akan datang</span>
                </label>
              </div>

              {/* Agenda Cards */}
              {filteredAgenda.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-sm text-gray-500">
                  Tidak ada agenda yang cocok dengan filter ini.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredAgenda.map((ev) => {
                    const meta = EVENT_TYPE_META[ev.event_type] || EVENT_TYPE_META.lainnya;
                    const isOngoing = Boolean(
                      todayWib && todayWib >= ev.start_date && todayWib <= ev.end_date
                    );

                    return (
                      <div
                        key={ev.id}
                        className={`bg-white rounded-2xl border p-4 sm:p-5 space-y-2 transition-colors ${
                          isOngoing
                            ? 'border-emerald-400 bg-emerald-50/30 shadow-xs'
                            : 'border-gray-200 hover:border-emerald-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${meta.badge}`}
                          >
                            {ev.event_type === 'ujian' && <GraduationCap className="w-3 h-3" />}
                            {ev.event_type === 'infaq' && <HeartHandshake className="w-3 h-3" />}
                            {ev.event_type === 'libur' && <Sun className="w-3 h-3" />}
                            <span>{meta.label}</span>
                          </span>
                          {isOngoing && (
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                              Berlangsung
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-bold text-gray-900">{ev.title}</h3>
                        <p className="text-xs font-medium text-emerald-800 flex items-center gap-1.5">
                          <CalendarIcon className="w-3.5 h-3.5" />
                          <span>{formatRangeId(ev.start_date, ev.end_date)}</span>
                          {ev.start_time && (
                            <span className="text-gray-500">
                              • {ev.start_time}
                              {ev.end_time ? `–${ev.end_time}` : ''} WIB
                            </span>
                          )}
                        </p>
                        {ev.target_juz && (
                          <p className="text-xs text-indigo-700 font-medium">
                            Target: {ev.target_juz}
                          </p>
                        )}
                        {ev.description && (
                          <p className="text-xs text-gray-600 leading-relaxed">{ev.description}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
