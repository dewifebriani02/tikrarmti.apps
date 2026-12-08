'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Search,
  RefreshCw,
  Download,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  ClipboardCheck,
  Award,
  Loader2,
  Users,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { AdminExamAttemptDetailModal } from '@/components/admin/AdminExamAttemptDetailModal';

interface ExamResultRow {
  id: string;
  user_id: string;
  registration_id: string | null;
  exam_type: 'final-exam' | 'selection';
  juz_number: number;
  status: string;
  score: number;
  total_questions: number;
  correct_answers: number;
  wrong_answers: number;
  passing_score: number;
  passed: boolean | null;
  started_at: string | null;
  submitted_at: string | null;
  created_at: string;
  participant: {
    full_name: string;
    email: string | null;
    whatsapp: string | null;
  };
  batch_id: string | null;
  batch_name: string | null;
  chosen_juz: string | null;
  confirmed_chosen_juz: string | null;
  effective_juz: string | null;
}

interface ResultsSummary {
  total: number;
  submitted: number;
  in_progress: number;
  passed_count: number;
  failed_count: number;
  average_score: number;
}

export function AdminExamResultsTab() {
  const [items, setItems] = useState<ExamResultRow[]>([]);
  const [summary, setSummary] = useState<ResultsSummary>({
    total: 0,
    submitted: 0,
    in_progress: 0,
    passed_count: 0,
    failed_count: 0,
    average_score: 0,
  });
  const [availableJuz, setAvailableJuz] = useState<number[]>([]);
  const [batches, setBatches] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [batchId, setBatchId] = useState('all');
  const [examType, setExamType] = useState('all');
  const [juzNumber, setJuzNumber] = useState('all');
  const [status, setStatus] = useState('submitted');
  const [passedFilter, setPassedFilter] = useState('all');

  // Detail modal
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const fetchBatches = async () => {
      try {
        const res = await fetch('/api/admin/batches');
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setBatches(json.data);
        }
      } catch (e) {
        console.error('Failed to fetch batches:', e);
      }
    };
    fetchBatches();
  }, []);

  const fetchResults = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (batchId !== 'all') params.set('batch_id', batchId);
      if (examType !== 'all') params.set('exam_type', examType);
      if (juzNumber !== 'all') params.set('juz_number', juzNumber);
      if (status !== 'all') params.set('status', status);
      if (passedFilter !== 'all') params.set('passed', passedFilter);
      if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());

      const res = await fetch(`/api/admin/exams/results?${params.toString()}`);
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setItems(json.data.items || []);
        setSummary(
          json.data.summary || {
            total: 0,
            submitted: 0,
            in_progress: 0,
            passed_count: 0,
            failed_count: 0,
            average_score: 0,
          }
        );
        if (Array.isArray(json.data.available_juz)) {
          setAvailableJuz(json.data.available_juz);
        }
      } else {
        toast.error(json.error || 'Gagal memuat hasil ujian thalibah');
      }
    } catch (e) {
      toast.error('Terjadi kesalahan saat memuat data');
    } finally {
      setLoading(false);
    }
  }, [batchId, examType, juzNumber, status, passedFilter, debouncedSearch]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const formatDateTime = (iso?: string | null) => {
    if (!iso) return '-';
    return (
      new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Jakarta',
      }).format(new Date(iso)) + ' WIB'
    );
  };

  const handleExportCsv = () => {
    if (items.length === 0) {
      toast.error('Tidak ada data untuk diekspor');
      return;
    }

    const headers = [
      'Nama Thalibah',
      'WhatsApp',
      'Email',
      'Batch',
      'Jenis Ujian',
      'Juz Soal',
      'Target Juz',
      'Nilai (%)',
      'Benar',
      'Salah',
      'Total Soal',
      'KKM (%)',
      'Kelulusan',
      'Status Attempt',
      'Waktu Submit',
    ];

    const escapeCsv = (val: unknown) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const rows = items.map((r) => [
      r.participant.full_name,
      r.participant.whatsapp || '',
      r.participant.email || '',
      r.batch_name || '',
      r.exam_type === 'final-exam' ? 'Ujian Akhir Tulisan' : 'Ujian Seleksi / Daftar Ulang',
      `Juz ${r.juz_number}`,
      r.effective_juz || '',
      r.status === 'submitted' ? r.score : '',
      r.correct_answers,
      r.wrong_answers,
      r.total_questions,
      r.passing_score,
      r.passed === true ? 'Lulus' : r.passed === false ? 'Belum Lulus' : 'Belum Submit',
      r.status,
      r.submitted_at ? formatDateTime(r.submitted_at) : '',
    ]);

    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hasil-ujian-thalibah-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${items.length} baris berhasil diekspor ke CSV`);
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="rounded-2xl border-gray-100 shadow-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Total Hasil Ujian
              </p>
              <p className="text-3xl font-black text-gray-900 mt-1">{summary.total}</p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                {summary.submitted} submit • {summary.in_progress} berlangsung
              </p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-green-50 text-green-800 flex items-center justify-center">
              <ClipboardCheck className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-gray-100 shadow-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Lulus</p>
              <p className="text-3xl font-black text-emerald-700 mt-1">{summary.passed_count}</p>
              <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">
                {summary.submitted > 0
                  ? `${Math.round((summary.passed_count / summary.submitted) * 100)}% tingkat kelulusan`
                  : '-'}
              </p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-gray-100 shadow-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Belum Lulus
              </p>
              <p className="text-3xl font-black text-red-600 mt-1">{summary.failed_count}</p>
              <p className="text-[11px] text-gray-500 mt-0.5">Di bawah KKM batch</p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center">
              <XCircle className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-gray-100 shadow-sm">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Rata-Rata Nilai
              </p>
              <p className="text-3xl font-black text-blue-700 mt-1">
                {summary.submitted > 0 ? `${summary.average_score}%` : '-'}
              </p>
              <p className="text-[11px] text-gray-500 mt-0.5">Dari ujian yang sudah submit</p>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters Toolbar */}
      <Card className="rounded-3xl border border-gray-100 bg-white shadow-sm">
        <CardContent className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Cari nama thalibah, nomor WA, email, atau juz..."
                className="pl-10 rounded-xl border-gray-200 h-10"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={fetchResults}
                disabled={loading}
                className="rounded-xl h-10 border-gray-200 font-semibold"
              >
                <RefreshCw className={cn('w-4 h-4 mr-1.5', loading && 'animate-spin')} />
                Refresh
              </Button>
              <Button
                type="button"
                onClick={handleExportCsv}
                disabled={loading || items.length === 0}
                className="rounded-xl h-10 bg-green-900 hover:bg-green-800 text-white font-semibold"
              >
                <Download className="w-4 h-4 mr-1.5" />
                Export CSV
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            <Select value={batchId} onValueChange={setBatchId}>
              <SelectTrigger className="rounded-xl border-gray-200 bg-white h-10 text-xs font-semibold">
                <SelectValue placeholder="Semua Batch" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Batch</SelectItem>
                {batches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={examType} onValueChange={setExamType}>
              <SelectTrigger className="rounded-xl border-gray-200 bg-white h-10 text-xs font-semibold">
                <SelectValue placeholder="Jenis Ujian" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Jenis Ujian</SelectItem>
                <SelectItem value="final-exam">Ujian Akhir Tulisan</SelectItem>
                <SelectItem value="selection">Ujian Seleksi / Daftar Ulang</SelectItem>
              </SelectContent>
            </Select>

            <Select value={juzNumber} onValueChange={setJuzNumber}>
              <SelectTrigger className="rounded-xl border-gray-200 bg-white h-10 text-xs font-semibold">
                <SelectValue placeholder="Semua Juz" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Juz Soal</SelectItem>
                {availableJuz.map((j) => (
                  <SelectItem key={j} value={String(j)}>
                    Juz {j}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={passedFilter} onValueChange={setPassedFilter}>
              <SelectTrigger className="rounded-xl border-gray-200 bg-white h-10 text-xs font-semibold">
                <SelectValue placeholder="Kelulusan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kelulusan</SelectItem>
                <SelectItem value="passed">Lulus</SelectItem>
                <SelectItem value="failed">Belum Lulus</SelectItem>
              </SelectContent>
            </Select>

            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="rounded-xl border-gray-200 bg-white h-10 text-xs font-semibold">
                <SelectValue placeholder="Status Attempt" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="submitted">Sudah Submit</SelectItem>
                <SelectItem value="in_progress">Sedang Mengerjakan</SelectItem>
                <SelectItem value="all">Semua Status</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Results Table */}
      <Card className="rounded-3xl border border-gray-100 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center text-gray-500">
            <Loader2 className="w-10 h-10 text-green-900 animate-spin mb-3" />
            <p className="text-sm font-semibold">Memuat hasil ujian thalibah...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="py-20 text-center px-4">
            <Users className="w-14 h-14 mx-auto text-gray-200 mb-3" />
            <p className="font-bold text-gray-600">Tidak ada hasil ujian yang cocok dengan filter.</p>
            <p className="text-xs text-gray-400 mt-1">
              Coba ubah filter batch, jenis ujian, atau kata kunci pencarian.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/80 text-[11px] font-black uppercase tracking-wider text-gray-500">
                  <th className="py-3.5 px-4">Thalibah</th>
                  <th className="py-3.5 px-4">Jenis &amp; Batch</th>
                  <th className="py-3.5 px-4">Juz</th>
                  <th className="py-3.5 px-4 text-center">Nilai &amp; Rincian</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4">Waktu Submit</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {items.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-green-50/30 transition-colors group"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-gray-900 leading-tight">
                        {row.participant.full_name}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {row.participant.whatsapp || row.participant.email || '-'}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-col items-start gap-1">
                        <span
                          className={cn(
                            'px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide',
                            row.exam_type === 'final-exam'
                              ? 'bg-blue-50 text-blue-800 border border-blue-100'
                              : 'bg-purple-50 text-purple-800 border border-purple-100'
                          )}
                        >
                          {row.exam_type === 'final-exam' ? 'Ujian Akhir Tulisan' : 'Seleksi / Daftar Ulang'}
                        </span>
                        {row.batch_name && (
                          <span className="text-xs font-medium text-gray-600">
                            {row.batch_name}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-gray-900">Soal Juz {row.juz_number}</div>
                      {row.effective_juz && (
                        <div className="text-xs text-gray-500 mt-0.5">
                          Target: <span className="font-semibold text-gray-700">{row.effective_juz}</span>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {row.status === 'submitted' ? (
                        <div>
                          <div
                            className={cn(
                              'text-lg font-black leading-none',
                              row.passed ? 'text-emerald-700' : 'text-red-600'
                            )}
                          >
                            {row.score}%
                          </div>
                          <div className="text-[11px] text-gray-500 mt-1">
                            <span className="text-emerald-700 font-bold">{row.correct_answers}</span> benar •{' '}
                            <span className="text-red-600 font-bold">{row.wrong_answers}</span> salah
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-amber-700 font-semibold">Belum submit</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      {row.status !== 'submitted' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          <Clock className="w-3 h-3" /> Mengerjakan
                        </span>
                      ) : row.passed ? (
                        <div className="flex flex-col items-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" /> Lulus
                          </span>
                          <span className="text-[10px] text-gray-400 mt-0.5">
                            KKM {row.passing_score}%
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200">
                            <XCircle className="w-3 h-3" /> Belum Lulus
                          </span>
                          <span className="text-[10px] text-gray-400 mt-0.5">
                            KKM {row.passing_score}%
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs text-gray-600 whitespace-nowrap">
                      {formatDateTime(row.submitted_at || row.started_at)}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => setSelectedAttemptId(row.id)}
                        className="rounded-xl bg-green-900 hover:bg-green-800 text-white text-xs font-bold h-8 px-3 shadow-sm"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1.5" />
                        Lihat Detail
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Shared Detail Modal */}
      <AdminExamAttemptDetailModal
        attemptId={selectedAttemptId}
        onClose={() => setSelectedAttemptId(null)}
      />
    </div>
  );
}
