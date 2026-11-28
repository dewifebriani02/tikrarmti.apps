'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Sparkles,
  User,
  AlertCircle,
  ArrowRight,
  Search,
  Check,
  Phone,
  MessageSquare,
  Bot,
  RotateCcw,
} from 'lucide-react';
import { DevTicketType } from './types';

interface DevTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  ticketToEdit?: DevTicketType | null;
}

interface UserOption {
  id: string;
  full_name: string;
  email: string;
  whatsapp: string;
  student_id_number?: string;
}

interface WhatsAppSourceItem {
  message_id: string;
  phone_number: string;
  sender_name: string;
  user_id?: string | null;
  message_body: string;
  created_at: string;
  needs_admin?: boolean;
  escalation_reason?: string | null;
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

  // Form Fields
  const [title, setTitle] = useState(ticketToEdit?.title || '');
  const [module, setModule] = useState(ticketToEdit?.module || 'Pendaftaran');
  const [priority, setPriority] = useState<DevTicketType['priority']>(
    ticketToEdit?.priority || 'normal'
  );

  // Reporter at Top
  const [reporterUserId, setReporterUserId] = useState<string | null>(ticketToEdit?.reporter_user_id || null);
  const [reporterName, setReporterName] = useState(ticketToEdit?.reporter_name || '');
  const [reporterWa, setReporterWa] = useState(ticketToEdit?.reporter_wa || '');

  // 1 Box for As-Is, 1 Box for To-Be
  const [currentProcess, setCurrentProcess] = useState(
    ticketToEdit?.current_process ||
    ticketToEdit?.current_output ||
    ticketToEdit?.current_input ||
    ''
  );
  const [expectedProcess, setExpectedProcess] = useState(
    ticketToEdit?.expected_process ||
    ticketToEdit?.expected_output ||
    ticketToEdit?.expected_input ||
    ''
  );

  // User search dropdown state
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userOptions, setUserOptions] = useState<UserOption[]>([]);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // WhatsApp Import Modal state
  const [showWaImportModal, setShowWaImportModal] = useState(false);
  const [waSources, setWaSources] = useState<WhatsAppSourceItem[]>([]);
  const [loadingWaSources, setLoadingWaSources] = useState(false);
  const [waSearchQuery, setWaSearchQuery] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowUserDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Search users debounce
  useEffect(() => {
    if (!showUserDropdown) return;
    const timer = setTimeout(async () => {
      setIsSearchingUsers(true);
      try {
        const res = await fetch(`/api/admin/dev-tickets/users?q=${encodeURIComponent(userSearchQuery.trim())}`);
        const data = await res.json();
        if (res.ok && data.success) {
          setUserOptions(data.data || []);
        }
      } catch (e) {
        console.warn('Gagal mencari user:', e);
      } finally {
        setIsSearchingUsers(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [userSearchQuery, showUserDropdown]);

  // Fetch WhatsApp incoming messages
  const fetchWaSources = async (q = '') => {
    setLoadingWaSources(true);
    try {
      const res = await fetch(`/api/admin/dev-tickets/whatsapp-sources?q=${encodeURIComponent(q.trim())}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setWaSources(data.data || []);
      }
    } catch (e) {
      console.warn('Gagal memuat pesan WA:', e);
    } finally {
      setLoadingWaSources(false);
    }
  };

  const handleOpenWaImport = () => {
    setShowWaImportModal(true);
    fetchWaSources();
  };

  const handleImportWaMessage = (item: WhatsAppSourceItem) => {
    // Fill reporter
    setReporterUserId(item.user_id || null);
    setReporterName(item.sender_name);
    setReporterWa(item.phone_number);

    // Fill current condition with message body
    setCurrentProcess(item.message_body);

    // Auto suggest title if empty
    if (!title) {
      const firstLine = item.message_body.split(/\r?\n/)[0].substring(0, 70);
      setTitle(`Laporan dari ${item.sender_name}: ${firstLine}`);
    }

    setShowWaImportModal(false);
  };

  const handleSelectUser = (user: UserOption) => {
    setReporterUserId(user.id);
    setReporterName(user.full_name);
    setReporterWa(user.whatsapp || '');
    setShowUserDropdown(false);
  };

  const handleClearReporter = () => {
    setReporterUserId(null);
    setReporterName('');
    setReporterWa('');
  };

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
        current_input: null,
        current_process: currentProcess.trim(),
        current_output: null,
        expected_input: null,
        expected_process: expectedProcess.trim(),
        expected_output: null,
        reporter_user_id: reporterUserId,
        reporter_name: reporterName.trim() || null,
        reporter_wa: reporterWa.trim() || null,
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
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 pb-20 sm:pb-4 bg-black/70 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden my-auto border border-gray-200 flex flex-col max-h-[82vh] sm:max-h-[88vh]">
        {/* Header */}
        <div className="bg-emerald-900 px-5 py-3.5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-emerald-800 rounded-lg">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {isEdit ? `Edit Tiket #${ticketToEdit?.ticket_number}` : 'Form Request Fitur / Bugfix'}
              </h2>
              <p className="text-[11px] text-emerald-200">
                Spesifikasi Kondisi Sekarang (As-Is) vs Kondisi Diharapkan (To-Be)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!isEdit && (
              <button
                type="button"
                onClick={handleOpenWaImport}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700/80 hover:bg-emerald-600 text-white border border-emerald-500/40 transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                title="Tarik keluhan thalibah dari WhatsApp Bot / Inbox"
              >
                <Bot className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden sm:inline">Tarik dari Chat WA</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1 text-emerald-200 hover:text-white rounded-lg hover:bg-emerald-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form id="dev-ticket-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 1. DATA PELAPOR DI BAGIAN ATAS */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
              <div className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-slate-700" />
                <h3 className="text-xs font-bold text-slate-900">
                  Data Thalibah / User Pelapor (Opsional)
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenWaImport}
                  className="text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Bot className="w-3 h-3 text-emerald-600" />
                  <span>Ambil dari WA Bot</span>
                </button>
                {reporterName && (
                  <button
                    type="button"
                    onClick={handleClearReporter}
                    className="text-[11px] text-gray-500 hover:text-red-600 flex items-center gap-0.5"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Nama Thalibah Searchable */}
              <div className="relative" ref={dropdownRef}>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Pilih / Cari Nama Thalibah
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={reporterName}
                    onChange={(e) => {
                      setReporterName(e.target.value);
                      setUserSearchQuery(e.target.value);
                      setShowUserDropdown(true);
                    }}
                    onFocus={() => {
                      setUserSearchQuery(reporterName || '');
                      setShowUserDropdown(true);
                    }}
                    placeholder="Ketik nama atau pilih database..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:ring-1 focus:ring-emerald-500 bg-white"
                  />
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                {/* Dropdown Options */}
                {showUserDropdown && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-30 max-h-48 overflow-y-auto">
                    {isSearchingUsers ? (
                      <div className="p-3 text-[11px] text-gray-500 text-center">
                        Mencari di database thalibah...
                      </div>
                    ) : userOptions.length === 0 ? (
                      <div className="p-3 text-[11px] text-gray-500 text-center">
                        Tidak ada di database. Tetap dapat diketik manual.
                      </div>
                    ) : (
                      userOptions.map((u) => (
                        <div
                          key={u.id}
                          onClick={() => handleSelectUser(u)}
                          className="px-3 py-2 hover:bg-emerald-50 cursor-pointer border-b border-gray-50 last:border-b-0 flex items-center justify-between text-xs"
                        >
                          <div>
                            <div className="font-semibold text-gray-800">{u.full_name}</div>
                            <div className="text-[10px] text-gray-500">{u.email || '-'}</div>
                          </div>
                          {u.whatsapp && (
                            <span className="text-[10px] text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded font-mono">
                              {u.whatsapp}
                            </span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* No WhatsApp Pelapor */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  No. WhatsApp Pelapor
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={reporterWa}
                    onChange={(e) => setReporterWa(e.target.value)}
                    placeholder="Otomatis terisi saat memilih nama thalibah"
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:ring-1 focus:ring-emerald-500 bg-white font-mono"
                  />
                  <Phone className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>
          </div>

          {/* 2. JUDUL REQUEST, MODUL & PRIORITAS */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Judul Request / Masalah <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Pisahkan formulir pendaftaran Pra-Tikrar untuk pilihan metode (Nuroniyah / Iqra)"
                required
                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:ring-1 focus:ring-emerald-500 text-gray-900 font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Modul Terkait</label>
                <select
                  value={module}
                  onChange={(e) => setModule(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:ring-1 focus:ring-emerald-500 bg-white"
                >
                  {MODULE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Prioritas</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs focus:ring-1 focus:ring-emerald-500 bg-white"
                >
                  <option value="urgent">🔴 Urgent (Kritis)</option>
                  <option value="high">🟠 High (Prioritas Tinggi)</option>
                  <option value="normal">🟢 Normal (Standar)</option>
                  <option value="low">⚪ Low (Penyempurnaan Kecil)</option>
                </select>
              </div>
            </div>
          </div>

          {/* 3. SATU KOTAK KONDISI SEKARANG (AS-IS) & SATU KOTAK KONDISI DIHARAPKAN (TO-BE) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* 1 Kotak Kondisi Sekarang */}
            <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/80 space-y-1.5">
              <div className="flex items-center gap-1.5 border-b border-amber-200/80 pb-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                <h3 className="text-xs font-bold text-amber-900 uppercase tracking-wide">
                  Kondisi Sekarang (As-Is)
                </h3>
              </div>
              <textarea
                rows={4}
                value={currentProcess}
                onChange={(e) => setCurrentProcess(e.target.value)}
                placeholder="Ceritakan kondisi atau kendala saat ini. (Misal: User mengeluhkan progres laporan hilang karena tombol terblokir jadwal, atau form pendaftaran pra tikrar belum ada pilihan metode belajar)..."
                className="w-full p-2.5 rounded-lg border border-amber-200 text-xs focus:ring-1 focus:ring-amber-500 bg-white leading-relaxed"
              />
            </div>

            {/* 1 Kotak Kondisi yang Diharapkan */}
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
              <div className="flex items-center gap-1.5 border-b border-emerald-200 pb-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                <h3 className="text-xs font-bold text-emerald-900 uppercase tracking-wide">
                  Kondisi yang Diharapkan (To-Be)
                </h3>
              </div>
              <textarea
                rows={4}
                value={expectedProcess}
                onChange={(e) => setExpectedProcess(e.target.value)}
                placeholder="Jelaskan perubahan yang diinginkan. (Misal: Tombol setoran tetap terbuka untuk yang sudah punya progres, atau pendaftaran pra tikrar menampilkan opsi metode Nuroniyah, Iqra Firdaus, Metode Asy Syafi'i)..."
                className="w-full p-2.5 rounded-lg border border-emerald-200 text-xs focus:ring-1 focus:ring-emerald-500 bg-white leading-relaxed"
              />
            </div>
          </div>
        </form>

        {/* Footer (Clean, High z-index, Always Visible Above Bottom Navbar) */}
        <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-200 shrink-0">
          <div className="text-[11px] text-gray-500 mb-2.5 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
            <span>Tiket baru akan masuk status <strong>Pending Approval</strong> Owner.</span>
          </div>
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-gray-700 bg-white border border-gray-300 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              form="dev-ticket-form"
              disabled={loading}
              className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-800 hover:bg-emerald-900 shadow-md transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
            >
              {loading ? (
                <span>Menyimpan...</span>
              ) : (
                <>
                  <span>{isEdit ? 'Simpan Perubahan' : 'Ajukan Tiket'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* MODAL PENARIKAN CHAT WHATSAPP MASUK */}
      {showWaImportModal && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs">
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh]">
            <div className="bg-emerald-800 px-5 py-3.5 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Bot className="w-4 h-4 text-amber-300" />
                <div>
                  <h3 className="text-sm font-bold">Pilih Chat Masuk dari WhatsApp</h3>
                  <p className="text-[10px] text-emerald-200">
                    Klik chat dari thalibah untuk otomatis mengisi data pelapor &amp; kondisi keluhan
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowWaImportModal(false)}
                className="p-1 text-emerald-200 hover:text-white rounded-lg hover:bg-emerald-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search filter in WA modal */}
            <div className="p-3 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={waSearchQuery}
                  onChange={(e) => setWaSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') fetchWaSources(waSearchQuery);
                  }}
                  placeholder="Cari kata kunci pesan atau nama..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-gray-200 text-xs bg-white"
                />
              </div>
              <button
                type="button"
                onClick={() => fetchWaSources(waSearchQuery)}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold text-emerald-800 bg-emerald-100 hover:bg-emerald-200"
              >
                Cari
              </button>
            </div>

            {/* WA Messages List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {loadingWaSources ? (
                <div className="p-8 text-center text-xs text-gray-500">
                  Memuat riwayat chat masuk...
                </div>
              ) : waSources.length === 0 ? (
                <div className="p-8 text-center text-xs text-gray-500">
                  Tidak ada chat masuk yang sesuai kriteria.
                </div>
              ) : (
                waSources.map((item) => (
                  <div
                    key={item.message_id}
                    onClick={() => handleImportWaMessage(item)}
                    className="p-3 rounded-xl border border-gray-200 hover:border-emerald-500 hover:bg-emerald-50/50 cursor-pointer transition-all space-y-1.5 group"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-gray-900 group-hover:text-emerald-800">
                          {item.sender_name}
                        </span>
                        <span className="text-[10px] text-gray-500 font-mono">
                          {item.phone_number}
                        </span>
                        {item.needs_admin && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 text-amber-800">
                            Perlu Tindak Lanjut
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-gray-400">
                        {new Date(item.created_at).toLocaleString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <p className="text-xs text-gray-700 line-clamp-3 bg-white p-2 rounded-lg border border-gray-100 group-hover:border-emerald-200">
                      {item.message_body}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
