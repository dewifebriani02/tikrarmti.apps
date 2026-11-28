'use client';

import React, { useState, useEffect } from 'react';
import { X, Settings, Clock, MessageSquare, ShieldCheck, Check, AlertCircle, RefreshCw } from 'lucide-react';
import { DevPipelineConfig } from './types';

interface DevPipelineConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  currentConfig?: DevPipelineConfig | null;
}

export function DevPipelineConfigModal({
  isOpen,
  onClose,
  onSaved,
  currentConfig,
}: DevPipelineConfigModalProps) {
  const [cronHour, setCronHour] = useState(currentConfig?.cron_hour ?? 19);
  const [cronMinute, setCronMinute] = useState(currentConfig?.cron_minute ?? 0);
  const [autoRunEnabled, setAutoRunEnabled] = useState(currentConfig?.auto_run_enabled ?? true);
  const [reportGroupName, setReportGroupName] = useState(
    currentConfig?.report_group_name || 'MTI Aplikasi & Pelaporan'
  );
  const [reportGroupId, setReportGroupId] = useState(currentConfig?.report_group_id || '');
  const [approverEmails, setApproverEmails] = useState(
    (currentConfig?.approver_emails || ['dewifebriani@gmail.com']).join(', ')
  );

  const [availableGroups, setAvailableGroups] = useState<Array<{ groupId: string; name: string }>>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetchGroups();
    }
  }, [isOpen]);

  const fetchGroups = async () => {
    setLoadingGroups(true);
    try {
      const res = await fetch('/api/admin/dev-tickets/config?fetch_groups=true');
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.data?.groups)) {
        setAvailableGroups(data.data.groups);
      }
    } catch (err) {
      console.warn('Gagal memuat grup WA:', err);
    } finally {
      setLoadingGroups(false);
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const parsedEmails = approverEmails
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);

      const payload: DevPipelineConfig = {
        cron_hour: Number(cronHour),
        cron_minute: Number(cronMinute),
        auto_run_enabled: autoRunEnabled,
        report_group_name: reportGroupName.trim(),
        report_group_id: reportGroupId.trim(),
        approver_emails: parsedEmails.length > 0 ? parsedEmails : ['dewifebriani@gmail.com'],
      };

      const res = await fetch('/api/admin/dev-tickets/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal menyimpan pengaturan');
      }

      setSuccessMsg('Pengaturan pipeline berhasil disimpan!');
      setTimeout(() => {
        onSaved();
        onClose();
      }, 700);
    } catch (err: any) {
      setErrorMsg(err.message || 'Terjadi kesalahan sistem');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl overflow-hidden my-8 border border-emerald-100 flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-teal-900 px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-700/60 rounded-xl border border-emerald-500/30">
              <Settings className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Pengaturan Autonomous Pipeline</h2>
              <p className="text-xs text-emerald-200 mt-0.5">
                Konfigurasi jadwal auto-run & grup laporan rilis WhatsApp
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
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-sm flex items-center gap-2">
              <Check className="w-4 h-4 flex-shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Auto Run Schedule */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-700" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Jadwal Otomatisasi (Cron Scheduler)
                </span>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoRunEnabled}
                  onChange={(e) => setAutoRunEnabled(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Auto-run Aktif</span>
              </label>
            </div>

            <p className="text-xs text-slate-600">
              Sistem akan otomatis memeriksa tiket yang berstatus <strong>Approved</strong> setiap hari pada jam berikut untuk diproses hingga rilis.
            </p>

            <div className="flex items-center gap-3">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Jam (WIB)</label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={cronHour}
                  onChange={(e) => setCronHour(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold bg-white"
                />
              </div>
              <span className="text-lg font-bold text-slate-400 mt-5">:</span>
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Menit</label>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={cronMinute}
                  onChange={(e) => setCronMinute(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm font-bold bg-white"
                />
              </div>
            </div>
          </div>

          {/* WhatsApp Group Setting */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-700" />
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Grup WhatsApp Laporan Rilis
                </span>
              </div>
              <button
                type="button"
                onClick={fetchGroups}
                disabled={loadingGroups}
                className="text-xs text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${loadingGroups ? 'animate-spin' : ''}`} />
                <span>Muat Ulang Grup</span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Grup WhatsApp
              </label>
              <input
                type="text"
                value={reportGroupName}
                onChange={(e) => setReportGroupName(e.target.value)}
                placeholder="MTI Aplikasi & Pelaporan"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ID Grup WhatsApp (berakhiran @g.us)
              </label>
              {availableGroups.length > 0 ? (
                <div className="space-y-1.5">
                  <select
                    value={reportGroupId}
                    onChange={(e) => {
                      setReportGroupId(e.target.value);
                      const sel = availableGroups.find((g) => g.groupId === e.target.value);
                      if (sel) setReportGroupName(sel.name);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  >
                    <option value="">-- Pilih dari Grup WatZap atau Input Manual --</option>
                    {availableGroups.map((g) => (
                      <option key={g.groupId} value={g.groupId}>
                        {g.name} ({g.groupId})
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={reportGroupId}
                    onChange={(e) => setReportGroupId(e.target.value)}
                    placeholder="Atau ketik ID grup manual jika sudah ada"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-[11px] font-mono bg-white"
                  />
                </div>
              ) : (
                <input
                  type="text"
                  value={reportGroupId}
                  onChange={(e) => setReportGroupId(e.target.value)}
                  placeholder="Contoh: 12036302839281928@g.us (opsional, dicari otomatis jika kosong)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-mono bg-white"
                />
              )}
              <p className="text-[11px] text-slate-500 mt-1">
                Jika dikosongkan, sistem akan otomatis mencocokkan grup bernama <strong>&quot;MTI Aplikasi &amp; Pelaporan&quot;</strong> dari WatZap API.
              </p>
            </div>
          </div>

          {/* Approver Email */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Otoritas Approval (Owner)
              </span>
            </div>
            <input
              type="text"
              value={approverEmails}
              onChange={(e) => setApproverEmails(e.target.value)}
              placeholder="dewifebriani@gmail.com"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium bg-white"
            />
            <p className="text-[11px] text-slate-500">
              Hanya akun di atas yang dapat menyetujui (Approve) atau menolak (Reject) tiket request admin.
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl text-xs font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-100 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md transition-all flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>Simpan Pengaturan</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
