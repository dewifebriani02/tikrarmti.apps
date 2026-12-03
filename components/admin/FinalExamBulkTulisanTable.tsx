'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'react-hot-toast';

export interface BulkRegistration {
  id: string;
  score_tulisan: number | null;
  feedback: string | null;
  user: { full_name: string };
  schedule?: { batch?: { name: string } };
}

interface Props {
  registrations: BulkRegistration[];
  onSaved: () => void;
}

/**
 * Input nilai ujian tulisan manual (Batch 1 & 2) dalam bentuk tabel urut abjad.
 * Admin bisa langsung mengetik nilai semua peserta (Enter/panah bawah pindah baris)
 * lalu menyimpan sekaligus. Hanya baris yang berubah yang dikirim.
 */
export function FinalExamBulkTulisanTable({ registrations, onSaved }: Props) {
  const rows = useMemo(
    () =>
      [...registrations].sort((a, b) =>
        (a.user.full_name || '').localeCompare(b.user.full_name || '', 'id', { sensitivity: 'base' })
      ),
    [registrations]
  );

  // id -> teks input; hanya berisi baris yang sudah diedit
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const original = (r: BulkRegistration) => (r.score_tulisan === null ? '' : String(r.score_tulisan));
  const valueOf = (r: BulkRegistration) => (r.id in edits ? edits[r.id] : original(r));

  const isInvalid = (v: string) => {
    if (v.trim() === '') return false;
    const n = Number(v);
    return Number.isNaN(n) || n < 0 || n > 100;
  };

  const changedRows = rows.filter((r) => r.id in edits && edits[r.id].trim() !== '' && edits[r.id] !== original(r));
  const invalidCount = rows.filter((r) => r.id in edits && isInvalid(edits[r.id])).length;

  const focusRow = (index: number) => {
    const el = inputRefs.current[index];
    if (el) {
      el.focus();
      el.select();
    }
  };

  const handleSaveAll = async () => {
    if (invalidCount > 0) {
      toast.error('Ada nilai di luar rentang 0-100. Perbaiki dulu.');
      return;
    }
    if (changedRows.length === 0) {
      toast('Belum ada nilai yang diubah');
      return;
    }
    setSaving(true);
    let ok = 0;
    const failed: string[] = [];
    for (const r of changedRows) {
      try {
        const res = await fetch('/api/exams/final-exams/registrations/grade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            registration_id: r.id,
            score_tulisan: Number(edits[r.id]),
            feedback: r.feedback || '',
          }),
        });
        const json = await res.json();
        if (res.ok && json.success) ok++;
        else failed.push(r.user.full_name);
      } catch {
        failed.push(r.user.full_name);
      }
    }
    setSaving(false);
    if (ok > 0) toast.success(`${ok} nilai tersimpan`);
    if (failed.length > 0) toast.error(`Gagal menyimpan: ${failed.join(', ')}`);
    // Sisakan hanya baris gagal agar bisa dicoba lagi
    setEdits((prev) => {
      const next: Record<string, string> = {};
      for (const r of changedRows) {
        if (failed.includes(r.user.full_name)) next[r.id] = prev[r.id];
      }
      return next;
    });
    if (ok > 0) onSaved();
  };

  if (rows.length === 0) {
    return (
      <div className="text-center p-16 bg-white rounded-3xl border border-gray-100 shadow-sm">
        <p className="text-gray-400 font-bold">Tidak ada peserta ditemukan.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-gray-100 bg-blue-50/40">
        <div>
          <h4 className="text-sm font-black text-blue-950">Input Nilai Ujian Tulisan (urut abjad)</h4>
          <p className="text-[11px] text-gray-500">
            Ketik nilai 0-100 langsung di kolom. Tekan Enter atau panah bawah untuk pindah ke nama berikutnya.
          </p>
        </div>
        <Button
          onClick={handleSaveAll}
          disabled={saving || changedRows.length === 0}
          className="rounded-xl bg-green-900 hover:bg-green-800 text-white font-bold"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
          Simpan {changedRows.length > 0 ? `${changedRows.length} Nilai` : 'Semua'}
        </Button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-[10px] uppercase tracking-widest text-gray-500">
            <tr>
              <th className="text-left px-4 py-2 w-12">No</th>
              <th className="text-left px-4 py-2">Nama Peserta</th>
              <th className="text-left px-4 py-2 hidden sm:table-cell">Batch</th>
              <th className="text-left px-4 py-2 w-36">Nilai Tulisan</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const v = valueOf(r);
              const dirty = r.id in edits && edits[r.id] !== original(r);
              return (
                <tr key={r.id} className={dirty ? 'bg-amber-50/60' : i % 2 ? 'bg-gray-50/40' : ''}>
                  <td className="px-4 py-1.5 text-gray-400 text-xs">{i + 1}</td>
                  <td className="px-4 py-1.5 font-semibold text-gray-900">{r.user.full_name}</td>
                  <td className="px-4 py-1.5 text-xs text-gray-500 hidden sm:table-cell">
                    {r.schedule?.batch?.name || '-'}
                  </td>
                  <td className="px-4 py-1.5">
                    <Input
                      ref={(el) => {
                        inputRefs.current[i] = el;
                      }}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={100}
                      placeholder="-"
                      value={v}
                      aria-label={`Nilai tulisan ${r.user.full_name}`}
                      className={`h-9 w-28 font-bold ${isInvalid(v) ? 'border-red-400 bg-red-50' : 'border-blue-200'}`}
                      onChange={(e) => setEdits((prev) => ({ ...prev, [r.id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'ArrowDown') {
                          e.preventDefault();
                          focusRow(i + 1);
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          focusRow(i - 1);
                        }
                      }}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
