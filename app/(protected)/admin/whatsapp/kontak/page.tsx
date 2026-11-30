'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle2, XCircle, Copy, Search } from 'lucide-react';

interface Item {
  userId: string;
  fullName: string;
  whatsapp: string;
  batchId: string;
  batchName: string;
  group: 'peserta' | 'calon';
  saved: boolean;
  savedAt: string | null;
}

interface BatchOption {
  id: string;
  name: string;
}

interface Summary {
  total: number;
  saved: number;
  notSaved: number;
  peserta: { total: number; saved: number };
  calon: { total: number; saved: number };
}

type StatusFilter = 'all' | 'saved' | 'not_saved';
type GroupFilter = 'all' | 'peserta' | 'calon';

export default function WaContactStatusPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [batches, setBatches] = useState<BatchOption[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [batchId, setBatchId] = useState('');
  const [status, setStatus] = useState<StatusFilter>('not_saved');
  const [group, setGroup] = useState<GroupFilter>('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/whatsapp/contact-status${batchId ? `?batchId=${encodeURIComponent(batchId)}` : ''}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Gagal memuat');
      setItems(json.data.items || []);
      setBatches(json.data.batches || []);
      setSummary(json.data.summary || null);
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat data');
    } finally {
      setLoading(false);
    }
  }, [batchId]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (status === 'saved' && !i.saved) return false;
      if (status === 'not_saved' && i.saved) return false;
      if (group !== 'all' && i.group !== group) return false;
      if (q && !i.fullName.toLowerCase().includes(q) && !i.whatsapp.includes(q)) return false;
      return true;
    });
  }, [items, status, group, search]);

  const toggle = async (item: Item) => {
    try {
      const res = await fetch('/api/admin/whatsapp/contact-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: item.userId, saved: !item.saved }),
      });
      if (!res.ok) throw new Error();
      toast.success(item.saved ? 'Ditandai belum menyimpan' : 'Ditandai sudah menyimpan');
      load();
    } catch {
      toast.error('Gagal memperbarui status');
    }
  };

  const copyNames = async () => {
    const text = filtered.map((i) => `${i.fullName} - ${i.whatsapp}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${filtered.length} baris disalin`);
    } catch {
      toast.error('Gagal menyalin');
    }
  };

  const pill = (label: string, active: boolean, onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
        active ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
      <div>
        <Link href="/admin/whatsapp" className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke WhatsApp
        </Link>
        <h1 className="text-xl font-black text-gray-900">Status Simpan Nomor WhatsApp MTI</h1>
        <p className="mt-1 text-xs text-gray-600">
          Peserta dan calon peserta mencentang sendiri di dasbor bahwa mereka sudah menyimpan nomor MTI. Pesan massal
          sebaiknya hanya dikirim ke yang sudah menyimpan, supaya nomor tidak diblokir.
        </p>
      </div>

      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Total', value: summary.total, cls: 'border-gray-200' },
            { label: 'Sudah menyimpan', value: summary.saved, cls: 'border-emerald-200 text-emerald-800' },
            { label: 'Belum menyimpan', value: summary.notSaved, cls: 'border-rose-200 text-rose-800' },
            {
              label: 'Peserta / Calon (sudah)',
              value: `${summary.peserta.saved}/${summary.peserta.total} · ${summary.calon.saved}/${summary.calon.total}`,
              cls: 'border-sky-200 text-sky-800',
            },
          ].map((c) => (
            <div key={c.label} className={`rounded-2xl border bg-white p-3.5 ${c.cls}`}>
              <div className="text-[11px] font-bold uppercase tracking-wide text-gray-500">{c.label}</div>
              <div className="mt-1 text-xl font-black">{c.value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          {pill('Belum menyimpan', status === 'not_saved', () => setStatus('not_saved'))}
          {pill('Sudah menyimpan', status === 'saved', () => setStatus('saved'))}
          {pill('Semua', status === 'all', () => setStatus('all'))}
          <span className="mx-1 h-5 w-px bg-gray-200" />
          {pill('Peserta + calon', group === 'all', () => setGroup('all'))}
          {pill('Peserta', group === 'peserta', () => setGroup('peserta'))}
          {pill('Calon peserta', group === 'calon', () => setGroup('calon'))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-xs"
          >
            <option value="">Semua batch aktif</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <div className="relative min-w-[180px] flex-1">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau nomor..."
              className="w-full rounded-lg border border-gray-200 py-2 pl-8 pr-3 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={copyNames}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            <Copy className="h-3.5 w-3.5" /> Salin daftar ({filtered.length})
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        {loading ? (
          <p className="p-6 text-center text-xs text-gray-500">Memuat data...</p>
        ) : filtered.length === 0 ? (
          <p className="p-6 text-center text-xs text-gray-500">Tidak ada data yang cocok.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {filtered.map((i) => (
              <li key={`${i.userId}-${i.batchId}`} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-gray-900">{i.fullName}</div>
                  <div className="truncate text-xs text-gray-500">
                    {i.whatsapp} · {i.batchName} ·{' '}
                    <span className={i.group === 'peserta' ? 'text-emerald-700' : 'text-amber-700'}>
                      {i.group === 'peserta' ? 'Peserta' : 'Calon peserta'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggle(i)}
                  title="Klik untuk menandai manual"
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ${
                    i.saved
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  {i.saved ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                  {i.saved ? 'Sudah' : 'Belum'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
