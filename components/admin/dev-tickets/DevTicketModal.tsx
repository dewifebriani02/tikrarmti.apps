'use client';

import React, { useState } from 'react';
import { X, Sparkles, Send, User, AlertCircle, FileText, ArrowRight, MessageSquare } from 'lucide-react';
import { DevTicketType } from './types';

interface DevTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  ticketToEdit?: DevTicketType | null;
}

const MODULE_OPTIONS = [
  'Pendaftaran',
  'Seleksi & Ujian',
  'Murojaah & Jurnal',
  'Presensi & Halaqah',
  'WhatsApp & Notifikasi',
  'Keuangan & Infaq',
  'Dashboard & Profil',
  'Umum / Core System',
];

export function DevTicketModal({
  isOpen,
  onClose,
  onSuccess,
  ticketToEdit,
}: DevTicketModalProps) {
  const isEdit = Boolean(ticketToEdit);

  const [title, setTitle] = useState(ticketToEdit?.title || '');
  const [module, setModule] = useState(ticketToEdit?.module || 'Pendaftaran');
  const [priority, setPriority] = useState<DevTicketType['priority']>(
    ticketToEdit?.priority || 'normal'
  );

  // As-Is
  const [currentInput, setCurrentInput] = useState(ticketToEdit?.current_input || '');
  const [currentProcess, setCurrentProcess] = useState(ticketToEdit?.current_process || '');
  const [currentOutput, setCurrentOutput] = useState(ticketToEdit?.current_output || '');

  // To-Be
  const [expectedInput, setExpectedInput] = useState(ticketToEdit?.expected_input || '');
  const [expectedProcess, setExpectedProcess] = useState(ticketToEdit?.expected_process || '');
  const [expectedOutput, setExpectedOutput] = useState(ticketToEdit?.expected_output || '');

  // Reporter
  const [reporterName, setReporterName] = useState(ticketToEdit?.reporter_name || '');
  const [reporterWa, setReporterWa] = useState(ticketToEdit?.reporter_wa || '');
  const [reporterNotes, setReporterNotes] = useState(ticketToEdit?.reporter_notes || '');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Judul request / tiket wajib diisi');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      const payload = {
        title: title.trim(),
        module,
        priority,
        current_input: currentInput,
        current_process: currentProcess,
        current_output: currentOutput,
        expected_input: expectedInput,
        expected_process: expectedProcess,
        expected_output: expectedOutput,
        reporter_name: reporterName.trim() || null,
        reporter_wa: reporterWa.trim() || null,
        reporter_notes: reporterNotes.trim() || null,
      };

      const url = isEdit
        ? `/api/admin/dev-tickets/${ticketToEdit!.id}`
        : '/api/admin/dev-tickets';
      const method = isEdit ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal menyimpan tiket request');
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Terjadi kesalahan sistem');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden my-8 border border-emerald-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-teal-900 px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-700/60 rounded-xl border border-emerald-500/30">
              <Sparkles className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="text-xl font-bold">
                {isEdit ? `Edit Tiket #${ticketToEdit?.ticket_number}` : 'Form Request Fitur / Bugfix Admin'}
              </h2>
              <p className="text-xs text-emerald-200 mt-0.5">
                Pencatatan spesifikasi As-Is vs To-Be untuk otomatisasi Autonomous AI pipeline
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-emerald-200 hover:text-white rounded-lg hover:bg-emerald-700/50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Basic Info */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-800 mb-1">
                Judul Permintaan / Request <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Pisahkan formulir pendaftaran Pra-Tikrar untuk pilihan metode (Nuroniyah / Iqra)"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all font-medium text-gray-900"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-1">Modul Terkait</label>
                <select
                  value={module}
                  onChange={(e) => setModule(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white"
                >
                  {MODULE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-800 mb-1">Prioritas</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white"
                >
                  <option value="urgent">🔴 Urgent (Kritis / Mengganggu Jadwal)</option>
                  <option value="high">🟠 High (Prioritas Tinggi)</option>
                  <option value="normal">🟢 Normal (Standar)</option>
                  <option value="low">⚪ Low (Penyempurnaan Kecil)</option>
                </select>
              </div>
            </div>
          </div>

          {/* 2-Columns: As-Is vs To-Be */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
            {/* Column 1: Kondisi Sekarang (As-Is) */}
            <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80 space-y-3">
              <div className="flex items-center gap-2 border-b border-amber-200 pb-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                <h3 className="text-sm font-bold text-amber-900 uppercase tracking-wider">
                  1. Kondisi Sekarang (As-Is)
                </h3>
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-950 mb-1">
                  Input Sekarang
                </label>
                <textarea
                  rows={2}
                  value={currentInput}
                  onChange={(e) => setCurrentInput(e.target.value)}
                  placeholder="Data apa yang saat ini dimasukkan user / form? (Misal: User hanya bisa pilih juz 30 di pra tikrar)"
                  className="w-full px-3 py-2 rounded-lg border border-amber-200 text-xs focus:ring-2 focus:ring-amber-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-950 mb-1">
                  Proses Sekarang
                </label>
                <textarea
                  rows={3}
                  value={currentProcess}
                  onChange={(e) => setCurrentProcess(e.target.value)}
                  placeholder="Bagaimana alur/proses sistem saat ini berjalan?"
                  className="w-full px-3 py-2 rounded-lg border border-amber-200 text-xs focus:ring-2 focus:ring-amber-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-amber-950 mb-1">
                  Output Sekarang
                </label>
                <textarea
                  rows={2}
                  value={currentOutput}
                  onChange={(e) => setCurrentOutput(e.target.value)}
                  placeholder="Hasil atau tampilan apa yang sekarang muncul / terjadi?"
                  className="w-full px-3 py-2 rounded-lg border border-amber-200 text-xs focus:ring-2 focus:ring-amber-500 bg-white"
                />
              </div>
            </div>

            {/* Column 2: Kondisi yang Diharapkan (To-Be) */}
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
              <div className="flex items-center gap-2 border-b border-emerald-200 pb-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
                <h3 className="text-sm font-bold text-emerald-900 uppercase tracking-wider">
                  2. Kondisi yang Diharapkan (To-Be)
                </h3>
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-950 mb-1">
                  Input yang Diharapkan
                </label>
                <textarea
                  rows={2}
                  value={expectedInput}
                  onChange={(e) => setExpectedInput(e.target.value)}
                  placeholder="Data apa yang diharapkan bisa dipilih/diinput user? (Misal: Pilihan metode Nuroniyah / Iqra)"
                  className="w-full px-3 py-2 rounded-lg border border-emerald-200 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-950 mb-1">
                  Proses yang Diharapkan
                </label>
                <textarea
                  rows={3}
                  value={expectedProcess}
                  onChange={(e) => setExpectedProcess(e.target.value)}
                  placeholder="Bagaimana logika sistem seharusnya memproses request ini?"
                  className="w-full px-3 py-2 rounded-lg border border-emerald-200 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-emerald-950 mb-1">
                  Output yang Diharapkan
                </label>
                <textarea
                  rows={2}
                  value={expectedOutput}
                  onChange={(e) => setExpectedOutput(e.target.value)}
                  placeholder="Tampilan / notifikasi / hasil akhir yang diharapkan muncul setelah update."
                  className="w-full px-3 py-2 rounded-lg border border-emerald-200 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>
            </div>
          </div>

          {/* Section: Pelapor Terkait */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <User className="w-4 h-4 text-slate-700" />
              <h3 className="text-sm font-bold text-slate-900">
                User / Thalibah Pelapor (Opsional)
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  Nama Thalibah / Pelapor
                </label>
                <input
                  type="text"
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="Misal: Riri Wulandari / Husna"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  No. WhatsApp Pelapor
                </label>
                <input
                  type="text"
                  value={reporterWa}
                  onChange={(e) => setReporterWa(e.target.value)}
                  placeholder="Contoh: 08123456789 atau 628123456789"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-800 mb-1">
                Catatan / Keluhan Awal Pelapor
              </label>
              <textarea
                rows={2}
                value={reporterNotes}
                onChange={(e) => setReporterNotes(e.target.value)}
                placeholder="Salin keluhan atau pesan chat asli dari thalibah jika ada..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
              />
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
          <div className="text-xs text-gray-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400"></span>
            Tiket baru akan masuk status <strong>Pending Approval</strong> Owner.
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl text-sm font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-100 transition-colors"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className="px-5 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 shadow-md transition-all flex items-center gap-2"
            >
              {loading ? (
                <span>Menyimpan...</span>
              ) : (
                <>
                  <span>{isEdit ? 'Simpan Perubahan' : 'Ajukan Tiket'}</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
