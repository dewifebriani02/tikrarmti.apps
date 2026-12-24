'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  CheckCircle2,
  ShieldCheck,
  Users,
  Sparkles,
  Loader2,
  RefreshCw,
  UserCheck,
  Unlock,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface KaderCandidate {
  id: string;
  full_name: string | null;
  nama_kunyah: string | null;
  email: string | null;
  whatsapp: string | null;
  role: string | null;
  roles: string[] | null;
  is_kader_muallimah: boolean;
  admin_allow_tikrar_without_juz30: boolean;
  is_alumni: boolean;
  is_registered_muallimah: boolean;
  past_batches: string | null;
  last_juz: string | null;
}

interface KaderStats {
  total: number;
  kaderCount: number;
  alumniCount: number;
  muallimahNonAlumniCount: number;
  overrideJuz30Count: number;
}

type FilterMode = 'all' | 'kader' | 'alumni' | 'muallimah_non_alumni' | 'override_juz30';

export function MuallimahKaderTab() {
  const [users, setUsers] = useState<KaderCandidate[]>([]);
  const [stats, setStats] = useState<KaderStats>({
    total: 0,
    kaderCount: 0,
    alumniCount: 0,
    muallimahNonAlumniCount: 0,
    overrideJuz30Count: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkSaving, setBulkSaving] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (filter !== 'all') qs.set('filter', filter);

      const res = await fetch(`/api/admin/muallimah/kader?${qs.toString()}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || json?.error || 'Gagal memuat data');
      }
      const payload = json.data || json;
      setUsers(payload.users || []);
      if (payload.stats) setStats(payload.stats);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memuat daftar Grup Kader Mu\'allimah');
    } finally {
      setLoading(false);
    }
  }, [search, filter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchData]);

  const toggleFlag = async (
    userId: string,
    field: 'is_kader_muallimah' | 'admin_allow_tikrar_without_juz30',
    nextValue: boolean
  ) => {
    setSavingId(`${userId}:${field}`);
    try {
      const res = await fetch('/api/admin/muallimah/kader', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, [field]: nextValue }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || json?.error || 'Gagal menyimpan');
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, [field]: nextValue } : u))
      );
      setStats((prev) => {
        if (field === 'is_kader_muallimah') {
          return { ...prev, kaderCount: prev.kaderCount + (nextValue ? 1 : -1) };
        }
        return {
          ...prev,
          overrideJuz30Count: prev.overrideJuz30Count + (nextValue ? 1 : -1),
        };
      });

      toast.success(
        field === 'is_kader_muallimah'
          ? nextValue
            ? 'Ditambahkan ke Grup Kader Mu\'allimah'
            : 'Dihapus dari Grup Kader Mu\'allimah'
          : nextValue
          ? 'Override Tikrar tanpa Juz 30 diaktifkan'
          : 'Override Tikrar tanpa Juz 30 dinonaktifkan'
      );
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memperbarui status');
    } finally {
      setSavingId(null);
    }
  };

  const handleBulkKader = async (value: boolean) => {
    if (selectedIds.length === 0) return;
    setBulkSaving(true);
    try {
      const res = await fetch('/api/admin/muallimah/kader', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_ids: selectedIds,
          is_kader_muallimah: value,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || json?.error || 'Gagal memperbarui massal');
      }
      toast.success(
        `${selectedIds.length} peserta berhasil ${value ? 'dimasukkan ke' : 'dikeluarkan dari'} Grup Kader Mu'allimah`
      );
      setSelectedIds([]);
      fetchData();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memperbarui massal');
    } finally {
      setBulkSaving(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === users.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(users.map((u) => u.id));
    }
  };

  return (
    <div className="space-y-5">
      {/* Info Banner */}
      <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50/60 to-white p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
              <ShieldCheck className="h-4 w-4" />
              Kontrol Akses Eksklusif MTI
            </div>
            <h2 className="text-base sm:text-lg font-bold text-gray-900">
              Grup Kader Mu&apos;allimah &amp; Override Akses Kelas
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 max-w-3xl leading-relaxed">
              Centang <strong>Grup Kader Mu&apos;allimah</strong> agar alumni/mu&apos;allimah terpilih dapat melihat dan mendaftar pada form{' '}
              <strong>Mu&apos;allimah Tikrar Tahfidz</strong> (pendaftaran Mu&apos;allimah tertutup untuk umum/pihak luar). Anda juga dapat mengaktifkan{' '}
              <strong>Override Juz 30</strong> bagi alumni yang diizinkan memilih Tikrar Tahfidz walau belum menyelesaikan Juz 30 di MTI.
            </p>
          </div>
          <button
            onClick={fetchData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-white text-emerald-700 text-xs font-semibold hover:bg-emerald-50 transition-colors shrink-0 self-start"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            Muat Ulang
          </button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          onClick={() => setFilter('kader')}
          className={cn(
            'text-left p-4 rounded-2xl border transition-all bg-white',
            filter === 'kader'
              ? 'border-emerald-500 ring-2 ring-emerald-500/20'
              : 'border-gray-200 hover:border-emerald-300'
          )}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
            <span>Grup Kader Mu&apos;allimah</span>
            <Sparkles className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1 text-2xl font-black text-gray-900">{stats.kaderCount}</p>
          <p className="text-[11px] text-gray-500">Boleh daftar Mu&apos;allimah Tikrar</p>
        </button>

        <button
          onClick={() => setFilter('muallimah_non_alumni')}
          className={cn(
            'text-left p-4 rounded-2xl border transition-all bg-white',
            filter === 'muallimah_non_alumni'
              ? 'border-indigo-500 ring-2 ring-indigo-500/20'
              : 'border-gray-200 hover:border-indigo-300'
          )}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-indigo-700">
            <span>Mu&apos;allimah Senior (Non-Alumni)</span>
            <UserCheck className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-1 text-2xl font-black text-gray-900">{stats.muallimahNonAlumniCount}</p>
          <p className="text-[11px] text-gray-500">Akses Halaqah &apos;Mu&apos;allimah Tikrar&apos;</p>
        </button>

        <button
          onClick={() => setFilter('alumni')}
          className={cn(
            'text-left p-4 rounded-2xl border transition-all bg-white',
            filter === 'alumni'
              ? 'border-amber-500 ring-2 ring-amber-500/20'
              : 'border-gray-200 hover:border-amber-300'
          )}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-amber-700">
            <span>Total Alumni Internal</span>
            <Users className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-1 text-2xl font-black text-gray-900">{stats.alumniCount}</p>
          <p className="text-[11px] text-gray-500">Kandidat potensial Kader</p>
        </button>

        <button
          onClick={() => setFilter('override_juz30')}
          className={cn(
            'text-left p-4 rounded-2xl border transition-all bg-white',
            filter === 'override_juz30'
              ? 'border-purple-500 ring-2 ring-purple-500/20'
              : 'border-gray-200 hover:border-purple-300'
          )}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-purple-700">
            <span>Override Juz 30 Aktif</span>
            <Unlock className="h-4 w-4 text-purple-600" />
          </div>
          <p className="mt-1 text-2xl font-black text-gray-900">{stats.overrideJuz30Count}</p>
          <p className="text-[11px] text-gray-500">Boleh Tikrar walau belum Juz 30</p>
        </button>
      </div>

      {/* Filter + Search + Bulk Action Bar */}
      <div className="bg-white rounded-2xl border border-gray-200 p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="h-4 w-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, kunyah, email, atau WhatsApp..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {(
            [
              ['all', 'Semua'],
              ['kader', 'Kader'],
              ['alumni', 'Alumni'],
              ['muallimah_non_alumni', 'Senior Non-Alumni'],
              ['override_juz30', 'Override Juz 30'],
            ] as [FilterMode, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors',
                filter === key
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Bulk Toolbar */}
      {selectedIds.length > 0 && (
        <div className="bg-emerald-900 text-white rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <span className="text-xs sm:text-sm font-semibold">
            {selectedIds.length} peserta dipilih
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleBulkKader(true)}
              disabled={bulkSaving}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-bold transition-colors disabled:opacity-50"
            >
              + Masukkan ke Grup Kader
            </button>
            <button
              onClick={() => handleBulkKader(false)}
              disabled={bulkSaving}
              className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              Keluarkan dari Kader
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs">
        {loading ? (
          <div className="flex items-center justify-center py-14 text-gray-500 gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-600" />
            <span className="text-sm font-medium">Memuat data internal MTI...</span>
          </div>
        ) : users.length === 0 ? (
          <div className="text-center py-14 text-gray-500 text-sm">
            Tidak ada data yang cocok dengan filter pencarian.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      checked={selectedIds.length === users.length && users.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                    />
                  </th>
                  <th className="py-3 px-3">Peserta / Mu&apos;allimah</th>
                  <th className="py-3 px-3">Status MTI</th>
                  <th className="py-3 px-3">Riwayat Batch &amp; Juz</th>
                  <th className="py-3 px-3 text-center">Grup Kader Mu&apos;allimah (#4)</th>
                  <th className="py-3 px-3 text-center">Override Tikrar Juz 30 (#6)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {users.map((u) => {
                  const savingKader = savingId === `${u.id}:is_kader_muallimah`;
                  const savingOverride =
                    savingId === `${u.id}:admin_allow_tikrar_without_juz30`;

                  return (
                    <tr
                      key={u.id}
                      className={cn(
                        'hover:bg-gray-50/70 transition-colors',
                        u.is_kader_muallimah && 'bg-emerald-50/25'
                      )}
                    >
                      <td className="py-3 pl-4 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(u.id)}
                          onChange={() => toggleSelect(u.id)}
                          className="rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-gray-900 leading-snug">
                          {u.full_name || 'Tanpa Nama'}
                          {u.nama_kunyah && (
                            <span className="ml-1.5 text-xs font-normal text-gray-500">
                              ({u.nama_kunyah})
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5 flex flex-wrap gap-x-2">
                          <span>{u.email || '-'}</span>
                          {u.whatsapp && <span>&bull; {u.whatsapp}</span>}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap gap-1.5">
                          {u.is_alumni && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                              Alumni
                            </span>
                          )}
                          {u.is_registered_muallimah && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-100 text-indigo-800">
                              Mu&apos;allimah
                            </span>
                          )}
                          {u.is_registered_muallimah && !u.is_alumni && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-teal-100 text-teal-800">
                              Non-Alumni (#5)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-xs text-gray-700 font-medium">
                          {u.past_batches || '-'}
                        </div>
                        {u.last_juz && (
                          <div className="text-[11px] text-gray-500 mt-0.5">
                            Juz terakhir: <strong>{u.last_juz}</strong>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          disabled={savingKader}
                          onClick={() =>
                            toggleFlag(u.id, 'is_kader_muallimah', !u.is_kader_muallimah)
                          }
                          className={cn(
                            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold transition-all border',
                            u.is_kader_muallimah
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs hover:bg-emerald-700'
                              : 'bg-white text-gray-600 border-gray-300 hover:border-emerald-400 hover:text-emerald-700'
                          )}
                        >
                          {savingKader ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          <span>{u.is_kader_muallimah ? 'Kader Aktif' : 'Jadikan Kader'}</span>
                        </button>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          disabled={savingOverride}
                          onClick={() =>
                            toggleFlag(
                              u.id,
                              'admin_allow_tikrar_without_juz30',
                              !u.admin_allow_tikrar_without_juz30
                            )
                          }
                          className={cn(
                            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all border',
                            u.admin_allow_tikrar_without_juz30
                              ? 'bg-purple-600 text-white border-purple-600 hover:bg-purple-700'
                              : 'bg-white text-gray-600 border-gray-300 hover:border-purple-400 hover:text-purple-700'
                          )}
                        >
                          {savingOverride ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Unlock className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {u.admin_allow_tikrar_without_juz30 ? 'Diizinkan' : 'Default'}
                          </span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
