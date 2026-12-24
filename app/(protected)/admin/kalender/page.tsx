'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Calendar as CalendarIcon,
  Plus,
  Sparkles,
  Trash2,
  Edit3,
  Eye,
  Loader2,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  ListChecks,
  Save,
  X,
} from 'lucide-react';
import type {
  BatchCalendarSummary,
  CalendarEventRow,
  CalendarEventType,
  CalendarMergedItem,
  CurriculumPhase,
  CurriculumWeekRow,
} from '@/lib/kalender-service';

interface AdminKalenderData {
  todayWib: string;
  batches: BatchCalendarSummary[];
  selectedBatch: BatchCalendarSummary | null;
  curriculumWeeks: CurriculumWeekRow[];
  customEvents: CalendarEventRow[];
  mergedEvents: CalendarMergedItem[];
  currentWeek: CurriculumWeekRow | null;
}

const PHASE_OPTIONS: Array<{ value: CurriculumPhase; label: string }> = [
  { value: 'persiapan', label: 'Persiapan' },
  { value: 'tashih', label: 'Tashih' },
  { value: 'ziyadah', label: 'Ziyadah' },
  { value: 'murojaah', label: "Muroja'ah" },
  { value: 'ujian', label: 'Ujian' },
  { value: 'libur', label: 'Libur' },
  { value: 'kelulusan', label: 'Kelulusan' },
];

const EVENT_TYPE_OPTIONS: Array<{ value: CalendarEventType; label: string }> = [
  { value: 'kbm', label: 'KBM & Kurikulum' },
  { value: 'ujian', label: 'Ujian' },
  { value: 'libur', label: 'Hari Libur' },
  { value: 'infaq', label: 'Infaq Bulanan' },
  { value: 'pendaftaran', label: 'Pendaftaran' },
  { value: 'daftar_ulang', label: 'Daftar Ulang' },
  { value: 'wisuda', label: 'Wisuda' },
  { value: 'kajian', label: 'Kajian' },
  { value: 'lainnya', label: 'Lainnya' },
];

export default function AdminKalenderPage() {
  const [data, setData] = useState<AdminKalenderData | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<'weeks' | 'events'>('weeks');

  // 1-click 13-week generator state
  const [genStartDate, setGenStartDate] = useState<string>('');

  // Week form modal state
  const [weekModalOpen, setWeekModalOpen] = useState(false);
  const [editingWeekId, setEditingWeekId] = useState<string | null>(null);
  const [weekForm, setWeekForm] = useState({
    week_number: 1,
    title: '',
    phase: 'ziyadah' as CurriculumPhase,
    start_date: '',
    end_date: '',
    target_hafalan: '',
    materi_fokus: '',
    notes: '',
    is_published: true,
  });

  // Event form modal state
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventForm, setEventForm] = useState({
    batch_id: '',
    title: '',
    description: '',
    event_type: 'kbm' as CalendarEventType,
    start_date: '',
    end_date: '',
    start_time: '',
    end_time: '',
    target_juz: '',
    is_published: true,
  });

  const loadData = async (batchId?: string) => {
    setLoading(true);
    try {
      const qs = batchId ? `?batch_id=${encodeURIComponent(batchId)}` : '';
      const res = await fetch(`/api/admin/kalender${qs}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || json?.message || 'Gagal memuat kalender admin');
      }
      const payload = json.data as AdminKalenderData;
      setData(payload);
      if (payload.selectedBatch) {
        if (!batchId) setSelectedBatchId(payload.selectedBatch.id);
        setGenStartDate(
          payload.selectedBatch.first_week_start_date ||
            payload.selectedBatch.opening_class_date ||
            payload.selectedBatch.start_date ||
            payload.todayWib
        );
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Gagal memuat data.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const currentBatchId = selectedBatchId || data?.selectedBatch?.id || '';

  const handleBatchChange = (batchId: string) => {
    setSelectedBatchId(batchId);
    setFeedback(null);
    loadData(batchId);
  };

  const handleGenerate13Weeks = async () => {
    if (!currentBatchId || !genStartDate) {
      setFeedback({ type: 'error', text: 'Pilih batch dan tanggal mulai Pekan 1 terlebih dahulu.' });
      return;
    }
    if (
      data &&
      data.curriculumWeeks.length > 0 &&
      !confirm(
        'Template 13 pekan akan memperbarui pekan 1–13 untuk batch ini berdasarkan tanggal mulai baru. Lanjutkan?'
      )
    ) {
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/kalender', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate_13_weeks',
          batch_id: currentBatchId,
          start_date: genStartDate,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || 'Gagal membuat template 13 pekan');
      }
      setFeedback({
        type: 'success',
        text: json.data?.message || 'Template 13 Pekan Kurikulum MTI berhasil dibuat!',
      });
      await loadData(currentBatchId);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Gagal generate 13 pekan.' });
    } finally {
      setSaving(false);
    }
  };

  const openNewWeekModal = () => {
    const nextNum = (data?.curriculumWeeks?.length || 0) + 1;
    setEditingWeekId(null);
    setWeekForm({
      week_number: Math.min(nextNum, 30),
      title: `Pekan ${nextNum} — `,
      phase: 'ziyadah',
      start_date: data?.todayWib || '',
      end_date: data?.todayWib || '',
      target_hafalan: '',
      materi_fokus: '',
      notes: '',
      is_published: true,
    });
    setWeekModalOpen(true);
  };

  const openEditWeekModal = (week: CurriculumWeekRow) => {
    setEditingWeekId(week.id);
    setWeekForm({
      week_number: week.week_number,
      title: week.title,
      phase: week.phase,
      start_date: week.start_date,
      end_date: week.end_date,
      target_hafalan: week.target_hafalan || '',
      materi_fokus: week.materi_fokus || '',
      notes: week.notes || '',
      is_published: week.is_published,
    });
    setWeekModalOpen(true);
  };

  const handleSaveWeek = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const method = editingWeekId ? 'PATCH' : 'POST';
      const body = editingWeekId
        ? { resource: 'week', id: editingWeekId, ...weekForm }
        : { resource: 'week', batch_id: currentBatchId, ...weekForm };

      const res = await fetch('/api/admin/kalender', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || 'Gagal menyimpan pekan kurikulum');
      }
      setWeekModalOpen(false);
      setFeedback({ type: 'success', text: json.data?.message || 'Pekan kurikulum tersimpan.' });
      await loadData(currentBatchId);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Gagal menyimpan pekan.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWeek = async (week: CurriculumWeekRow) => {
    if (!confirm(`Hapus Pekan ${week.week_number} (${week.title})?`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/kalender?resource=week&id=${encodeURIComponent(week.id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || 'Gagal menghapus pekan');
      }
      setFeedback({ type: 'success', text: 'Pekan kurikulum dihapus.' });
      await loadData(currentBatchId);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Gagal menghapus pekan.' });
    } finally {
      setSaving(false);
    }
  };

  const openNewEventModal = () => {
    setEditingEventId(null);
    setEventForm({
      batch_id: currentBatchId,
      title: '',
      description: '',
      event_type: 'kbm',
      start_date: data?.todayWib || '',
      end_date: data?.todayWib || '',
      start_time: '',
      end_time: '',
      target_juz: '',
      is_published: true,
    });
    setEventModalOpen(true);
  };

  const openEditEventModal = (ev: CalendarEventRow) => {
    setEditingEventId(ev.id);
    setEventForm({
      batch_id: ev.batch_id || '',
      title: ev.title,
      description: ev.description || '',
      event_type: ev.event_type,
      start_date: ev.start_date,
      end_date: ev.end_date,
      start_time: ev.start_time || '',
      end_time: ev.end_time || '',
      target_juz: ev.target_juz || '',
      is_published: ev.is_published,
    });
    setEventModalOpen(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const method = editingEventId ? 'PATCH' : 'POST';
      const body = editingEventId
        ? {
            resource: 'event',
            id: editingEventId,
            ...eventForm,
            batch_id: eventForm.batch_id || null,
          }
        : {
            resource: 'event',
            ...eventForm,
            batch_id: eventForm.batch_id || null,
          };

      const res = await fetch('/api/admin/kalender', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || 'Gagal menyimpan agenda');
      }
      setEventModalOpen(false);
      setFeedback({ type: 'success', text: json.data?.message || 'Agenda kalender tersimpan.' });
      await loadData(currentBatchId);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Gagal menyimpan agenda.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEvent = async (ev: CalendarEventRow) => {
    if (!confirm(`Hapus agenda "${ev.title}"?`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/kalender?resource=event&id=${encodeURIComponent(ev.id)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || 'Gagal menghapus agenda');
      }
      setFeedback({ type: 'success', text: 'Agenda kalender dihapus.' });
      await loadData(currentBatchId);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err?.message || 'Gagal menghapus agenda.' });
    } finally {
      setSaving(false);
    }
  };

  const autoSyncedMilestones = (data?.mergedEvents || []).filter((e) => e.source !== 'custom');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold mb-2">
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>Admin Kurikulum MTI</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Kelola Kalender Kurikulum</h1>
          <p className="text-sm text-gray-600 mt-1">
            Atur jadwal 13 pekan kurikulum, hari libur, ujian, dan agenda khusus untuk seluruh pengguna MTI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data?.batches && data.batches.length > 0 && (
            <select
              value={currentBatchId}
              onChange={(e) => handleBatchChange(e.target.value)}
              className="px-3.5 py-2 text-sm font-medium bg-white border border-gray-300 rounded-xl shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {data.batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} {b.status ? `(${b.status})` : ''}
                </option>
              ))}
            </select>
          )}
          <Link
            href="/kalender"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors"
          >
            <Eye className="w-4 h-4" />
            <span>Lihat Tampilan Peserta</span>
          </Link>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="p-1 opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 1-Click 13 Weeks Generator */}
      <div className="rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>Generator Cepat Template 13 Pekan MTI</span>
          </div>
          <p className="text-xs sm:text-sm text-gray-700">
            Otomatis membuat Pekan 1 (Tashih), Pekan 2–11 (Ziyadah Halaman 1–10), Pekan 12 (Muroja&apos;ah), dan Pekan 13 (Ujian Akhir) untuk batch terpilih.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-gray-700 whitespace-nowrap">
              Mulai Pekan 1:
            </label>
            <input
              type="date"
              value={genStartDate}
              onChange={(e) => setGenStartDate(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <button
            type="button"
            disabled={saving || !currentBatchId || !genStartDate}
            onClick={handleGenerate13Weeks}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-xl shadow-xs transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>Generate 13 Pekan</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center justify-between border-b border-gray-200 gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('weeks')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'weeks'
                ? 'border-emerald-600 text-emerald-800'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Kurikulum Pekanan ({data?.curriculumWeeks.length || 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('events')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'events'
                ? 'border-emerald-600 text-emerald-800'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <ListChecks className="w-4 h-4" />
            <span>Agenda & Hari Libur Custom ({data?.customEvents.length || 0})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={activeTab === 'weeks' ? openNewWeekModal : openNewEventModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 mb-1 text-xs sm:text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl shadow-2xs transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>{activeTab === 'weeks' ? 'Tambah Pekan' : 'Tambah Agenda'}</span>
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 flex items-center justify-center gap-2 text-gray-500">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
          <span className="text-sm">Memuat data kalender...</span>
        </div>
      ) : activeTab === 'weeks' ? (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-2xs">
          {!data?.curriculumWeeks.length ? (
            <div className="p-10 text-center text-sm text-gray-500">
              Belum ada pekan kurikulum untuk batch ini. Klik <strong>Generate 13 Pekan</strong> di atas atau <strong>Tambah Pekan</strong>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3">Pekan</th>
                    <th className="px-4 py-3">Judul & Target</th>
                    <th className="px-4 py-3">Fase</th>
                    <th className="px-4 py-3">Tanggal</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.curriculumWeeks.map((week) => (
                    <tr key={week.id} className="hover:bg-gray-50/70">
                      <td className="px-4 py-3 font-bold text-emerald-800 whitespace-nowrap">
                        Pekan {week.week_number}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-900">{week.title}</p>
                        {week.target_hafalan && (
                          <p className="text-xs text-gray-600 mt-0.5">{week.target_hafalan}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 capitalize text-xs font-semibold text-gray-700">
                        {week.phase}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap">
                        {week.start_date} s/d {week.end_date}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                            week.is_published
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {week.is_published ? 'Publik' : 'Draft'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditWeekModal(week)}
                          className="p-1.5 text-gray-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg mr-1"
                          title="Edit Pekan"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteWeek(week)}
                          className="p-1.5 text-gray-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                          title="Hapus Pekan"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Custom Events Table */}
          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-2xs">
            {!data?.customEvents.length ? (
              <div className="p-10 text-center text-sm text-gray-500">
                Belum ada agenda atau hari libur custom. Klik <strong>Tambah Agenda</strong> untuk menambahkan.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500 border-b border-gray-200">
                    <tr>
                      <th className="px-4 py-3">Agenda</th>
                      <th className="px-4 py-3">Kategori</th>
                      <th className="px-4 py-3">Tanggal & Jam</th>
                      <th className="px-4 py-3">Cakupan</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.customEvents.map((ev) => (
                      <tr key={ev.id} className="hover:bg-gray-50/70">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-gray-900">{ev.title}</p>
                          {ev.description && (
                            <p className="text-xs text-gray-600 mt-0.5 line-clamp-1">
                              {ev.description}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold capitalize text-gray-700">
                          {ev.event_type.replace('_', ' ')}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap">
                          {ev.start_date}
                          {ev.end_date !== ev.start_date ? ` s/d ${ev.end_date}` : ''}
                          {ev.start_time ? ` (${ev.start_time})` : ''}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-600">
                          {ev.batch_id ? 'Batch ini' : 'Semua Batch'}
                          {ev.target_juz ? ` • ${ev.target_juz}` : ''}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              ev.is_published
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {ev.is_published ? 'Publik' : 'Draft'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEditEventModal(ev)}
                            className="p-1.5 text-gray-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg mr-1"
                            title="Edit Agenda"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(ev)}
                            className="p-1.5 text-gray-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                            title="Hapus Agenda"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Auto-Synced Milestones Reference */}
          <div className="bg-gray-50 rounded-2xl border border-gray-200 p-4 sm:p-5 space-y-2.5">
            <h3 className="text-sm font-bold text-gray-800">
              Agenda Otomatis dari Pengaturan Batch & Siklus Infaq ({autoSyncedMilestones.length})
            </h3>
            <p className="text-xs text-gray-600">
              Item berikut otomatis tampil di <code>/kalender</code> berdasarkan tanggal di menu{' '}
              <Link href="/admin/batch-program" className="text-emerald-700 underline font-semibold">
                Batch & Program
              </Link>{' '}
              dan siklus infaq bulanan tanggal 1–10.
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
              {autoSyncedMilestones.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-gray-200 px-3 py-2 text-xs"
                >
                  <p className="font-semibold text-gray-900 truncate">{item.title}</p>
                  <p className="text-gray-500 mt-0.5">
                    {item.start_date}
                    {item.end_date !== item.start_date ? ` s/d ${item.end_date}` : ''}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add/Edit Curriculum Week */}
      {weekModalOpen && (
        <div className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-lg font-bold text-gray-900">
                {editingWeekId ? 'Edit Pekan Kurikulum' : 'Tambah Pekan Kurikulum'}
              </h2>
              <button
                type="button"
                onClick={() => setWeekModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveWeek} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Nomor Pekan
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    required
                    value={weekForm.week_number}
                    onChange={(e) =>
                      setWeekForm((f) => ({ ...f, week_number: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Fase</label>
                  <select
                    value={weekForm.phase}
                    onChange={(e) =>
                      setWeekForm((f) => ({ ...f, phase: e.target.value as CurriculumPhase }))
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                  >
                    {PHASE_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Judul Pekan</label>
                <input
                  type="text"
                  required
                  value={weekForm.title}
                  onChange={(e) => setWeekForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Contoh: Pekan 2 — Ziyadah Halaman 1"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Tanggal Mulai
                  </label>
                  <input
                    type="date"
                    required
                    value={weekForm.start_date}
                    onChange={(e) => setWeekForm((f) => ({ ...f, start_date: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Tanggal Selesai
                  </label>
                  <input
                    type="date"
                    required
                    value={weekForm.end_date}
                    onChange={(e) => setWeekForm((f) => ({ ...f, end_date: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Target Hafalan
                </label>
                <input
                  type="text"
                  value={weekForm.target_hafalan}
                  onChange={(e) => setWeekForm((f) => ({ ...f, target_hafalan: e.target.value }))}
                  placeholder="Contoh: Halaman 1 (1/4 halaman × 4 hari, tikrar 40x)"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Materi & Fokus
                </label>
                <textarea
                  rows={2}
                  value={weekForm.materi_fokus}
                  onChange={(e) => setWeekForm((f) => ({ ...f, materi_fokus: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Catatan Khusus (Opsional)
                </label>
                <input
                  type="text"
                  value={weekForm.notes}
                  onChange={(e) => setWeekForm((f) => ({ ...f, notes: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700">
                <input
                  type="checkbox"
                  checked={weekForm.is_published}
                  onChange={(e) => setWeekForm((f) => ({ ...f, is_published: e.target.checked }))}
                  className="rounded border-gray-300 text-emerald-600"
                />
                <span>Publikasikan ke seluruh pengguna</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWeekModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Simpan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add/Edit Custom Event */}
      {eventModalOpen && (
        <div className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-lg font-bold text-gray-900">
                {editingEventId ? 'Edit Agenda Kalender' : 'Tambah Agenda / Hari Libur'}
              </h2>
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Judul Agenda
                </label>
                <input
                  type="text"
                  required
                  value={eventForm.title}
                  onChange={(e) => setEventForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Contoh: Libur Idul Fitri / Kajian Akbar MTI"
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Kategori</label>
                  <select
                    value={eventForm.event_type}
                    onChange={(e) =>
                      setEventForm((f) => ({
                        ...f,
                        event_type: e.target.value as CalendarEventType,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                  >
                    {EVENT_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Cakupan</label>
                  <select
                    value={eventForm.batch_id}
                    onChange={(e) => setEventForm((f) => ({ ...f, batch_id: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                  >
                    <option value="">Semua Batch (Global)</option>
                    {data?.batches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Tanggal Mulai
                  </label>
                  <input
                    type="date"
                    required
                    value={eventForm.start_date}
                    onChange={(e) => setEventForm((f) => ({ ...f, start_date: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Tanggal Selesai
                  </label>
                  <input
                    type="date"
                    required
                    value={eventForm.end_date}
                    onChange={(e) => setEventForm((f) => ({ ...f, end_date: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Jam Mulai
                  </label>
                  <input
                    type="text"
                    placeholder="08:00"
                    value={eventForm.start_time}
                    onChange={(e) => setEventForm((f) => ({ ...f, start_time: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Jam Selesai
                  </label>
                  <input
                    type="text"
                    placeholder="10:00"
                    value={eventForm.end_time}
                    onChange={(e) => setEventForm((f) => ({ ...f, end_time: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Target Juz
                  </label>
                  <input
                    type="text"
                    placeholder="Opsional"
                    value={eventForm.target_juz}
                    onChange={(e) => setEventForm((f) => ({ ...f, target_juz: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Deskripsi</label>
                <textarea
                  rows={3}
                  value={eventForm.description}
                  onChange={(e) => setEventForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700">
                <input
                  type="checkbox"
                  checked={eventForm.is_published}
                  onChange={(e) => setEventForm((f) => ({ ...f, is_published: e.target.checked }))}
                  className="rounded border-gray-300 text-emerald-600"
                />
                <span>Publikasikan ke seluruh pengguna</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEventModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Simpan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
