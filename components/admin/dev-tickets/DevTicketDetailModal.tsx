'use client';

import React, { useState } from 'react';
import {
  X,
  CheckCircle,
  XCircle,
  Clock,
  Send,
  MessageSquare,
  ShieldCheck,
  FileCode,
  ExternalLink,
  RefreshCw,
  Sparkles,
  User,
  AlertCircle,
  Check,
  ChevronRight,
  Rocket,
} from 'lucide-react';
import { DevTicketType } from './types';

interface DevTicketDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticket: DevTicketType | null;
  onUpdated: () => void;
  currentUserEmail?: string;
  isOwner?: boolean;
}

export function DevTicketDetailModal({
  isOpen,
  onClose,
  ticket,
  onUpdated,
  currentUserEmail,
  isOwner = false,
}: DevTicketDetailModalProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Approval state
  const [approvalNotes, setApprovalNotes] = useState('');

  // Release state
  const [showReleaseForm, setShowReleaseForm] = useState(false);
  const [releaseSummary, setReleaseSummary] = useState(ticket?.expected_output || '');
  const [releaseFiles, setReleaseFiles] = useState('');
  const [releaseCommit, setReleaseCommit] = useState('');
  const [sendGroupWa, setSendGroupWa] = useState(true);
  const [sendReporterWa, setSendReporterWa] = useState(false);

  // Reporter chat draft state
  const [chatDraft, setChatDraft] = useState(ticket?.reporter_chat_draft || '');
  const [isEditingDraft, setIsEditingDraft] = useState(false);

  if (!isOpen || !ticket) return null;

  const handleApprove = async () => {
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch(`/api/admin/dev-tickets/${ticket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'approve',
          approval_notes: approvalNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal menyetujui tiket');
      }
      setSuccessMsg(data.message || 'Tiket berhasil disetujui!');
      onUpdated();
    } catch (err: any) {
      setErrorMsg(err.message || 'Terjadi kesalahan sistem');
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch(`/api/admin/dev-tickets/${ticket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reject',
          approval_notes: approvalNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal menolak tiket');
      }
      setSuccessMsg(data.message || 'Tiket berhasil ditolak.');
      onUpdated();
    } catch (err: any) {
      setErrorMsg(err.message || 'Terjadi kesalahan sistem');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDraft = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/dev-tickets/${ticket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_chat_draft',
          reporter_chat_draft: chatDraft,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setIsEditingDraft(false);
        setSuccessMsg('Draft pesan tersimpan!');
        onUpdated();
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menyimpan draft');
    } finally {
      setLoading(false);
    }
  };

  const handleSendReporterWa = async () => {
    if (!ticket.reporter_wa) {
      setErrorMsg('Nomor WhatsApp pelapor tidak tersedia');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch(`/api/admin/dev-tickets/${ticket.id}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send_reporter_chat',
          reporter_chat_draft: chatDraft,
          reporter_wa: ticket.reporter_wa,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal mengirim WhatsApp ke pelapor');
      }
      setSuccessMsg('Pesan WhatsApp berhasil dikirim ke pelapor!');
      onUpdated();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal mengirim pesan');
    } finally {
      setLoading(false);
    }
  };

  const handleSendGroupReport = async () => {
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch(`/api/admin/dev-tickets/${ticket.id}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send_group_report',
          summary: ticket.execution_summary || ticket.expected_output || ticket.title,
          files_changed: ticket.execution_files_changed,
          commit_hash: ticket.git_commit_hash,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal mengirim laporan ke grup');
      }
      setSuccessMsg('Laporan rilis berhasil dikirim ke grup WhatsApp MTI Aplikasi & Pelaporan!');
      onUpdated();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal mengirim laporan grup');
    } finally {
      setLoading(false);
    }
  };

  const handleRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch(`/api/admin/dev-tickets/${ticket.id}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'release',
          summary: releaseSummary,
          files_changed: releaseFiles,
          commit_hash: releaseCommit,
          send_wa_group: sendGroupWa,
          send_reporter_chat: sendReporterWa,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gagal menandai tiket rilis');
      }
      setSuccessMsg('Tiket berhasil dirilis dan status telah diperbarui!');
      setShowReleaseForm(false);
      onUpdated();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal merilis tiket');
    } finally {
      setLoading(false);
    }
  };

  const cleanWaNumber = (phone?: string | null) => {
    if (!phone) return '';
    let p = phone.replace(/[^0-9]/g, '');
    if (p.startsWith('0')) p = '62' + p.substring(1);
    return p;
  };

  const waLink = ticket.reporter_wa
    ? `https://wa.me/${cleanWaNumber(ticket.reporter_wa)}?text=${encodeURIComponent(
        chatDraft || ticket.reporter_chat_draft || ''
      )}`
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden my-8 border border-emerald-100 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-teal-900 px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-700/80 text-amber-300 font-mono text-xs font-bold border border-emerald-500/30">
              #{ticket.ticket_number}
            </span>
            <div>
              <h2 className="text-lg font-bold line-clamp-1">{ticket.title}</h2>
              <div className="flex items-center gap-2 text-xs text-emerald-200 mt-0.5">
                <span>Modul: {ticket.module}</span>
                <span>•</span>
                <span className="capitalize">Prioritas: {ticket.priority}</span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-emerald-200 hover:text-white rounded-lg hover:bg-emerald-700/50 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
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

          {/* Status Bar */}
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-gray-500">Status Tiket:</span>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide ${
                  ticket.status === 'released'
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : ticket.status === 'approved'
                    ? 'bg-blue-100 text-blue-800 border border-blue-300'
                    : ticket.status === 'in_progress'
                    ? 'bg-amber-100 text-amber-800 border border-amber-300 animate-pulse'
                    : ticket.status === 'rejected'
                    ? 'bg-red-100 text-red-800 border border-red-300'
                    : 'bg-yellow-100 text-yellow-800 border border-yellow-300'
                }`}
              >
                {ticket.status.replace('_', ' ')}
              </span>
            </div>

            <div className="text-xs text-gray-500">
              Dibuat oleh: <strong>{ticket.created_by_name || 'Admin MTI'}</strong> •{' '}
              {new Date(ticket.created_at).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </div>
          </div>

          {/* As-Is vs To-Be Specifications */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* As-Is */}
            <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-3">
              <div className="flex items-center gap-2 border-b border-amber-200 pb-2">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                  Kondisi Sekarang (As-Is)
                </h4>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-amber-900 uppercase">Input:</span>
                <p className="text-xs text-gray-800 mt-0.5 whitespace-pre-wrap bg-white p-2 rounded border border-amber-100">
                  {ticket.current_input || '-'}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-amber-900 uppercase">Proses:</span>
                <p className="text-xs text-gray-800 mt-0.5 whitespace-pre-wrap bg-white p-2 rounded border border-amber-100">
                  {ticket.current_process || '-'}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-amber-900 uppercase">Output:</span>
                <p className="text-xs text-gray-800 mt-0.5 whitespace-pre-wrap bg-white p-2 rounded border border-amber-100">
                  {ticket.current_output || '-'}
                </p>
              </div>
            </div>

            {/* To-Be */}
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-3">
              <div className="flex items-center gap-2 border-b border-emerald-200 pb-2">
                <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                <h4 className="text-xs font-bold text-emerald-900 uppercase tracking-wider">
                  Kondisi yang Diharapkan (To-Be)
                </h4>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-emerald-900 uppercase">Input:</span>
                <p className="text-xs text-gray-800 mt-0.5 whitespace-pre-wrap bg-white p-2 rounded border border-emerald-100">
                  {ticket.expected_input || '-'}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-emerald-900 uppercase">Proses:</span>
                <p className="text-xs text-gray-800 mt-0.5 whitespace-pre-wrap bg-white p-2 rounded border border-emerald-100">
                  {ticket.expected_process || '-'}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-emerald-900 uppercase">Output:</span>
                <p className="text-xs text-gray-800 mt-0.5 whitespace-pre-wrap bg-white p-2 rounded border border-emerald-100">
                  {ticket.expected_output || '-'}
                </p>
              </div>
            </div>
          </div>

          {/* Owner Approval Section */}
          {ticket.status === 'pending_approval' && (
            <div className="p-5 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-amber-700" />
                  <h4 className="text-sm font-bold text-amber-950">
                    Persetujuan Owner (dewifebriani@gmail.com)
                  </h4>
                </div>
                <span className="text-xs text-amber-800 bg-amber-200/60 px-2 py-0.5 rounded font-medium">
                  Approval Wajib Sebelum Dikerjakan AI
                </span>
              </div>

              <p className="text-xs text-amber-900">
                Autonomous AI Agent hanya akan mengerjakan tiket yang telah disetujui (Approved) oleh Owner secara otomatis pada jam rilis yang dijadwalkan (atau instant run).
              </p>

              <div>
                <label className="block text-xs font-semibold text-amber-950 mb-1">
                  Catatan Persetujuan / Penolakan (Opsional)
                </label>
                <input
                  type="text"
                  value={approvalNotes}
                  onChange={(e) => setApprovalNotes(e.target.value)}
                  placeholder="Contoh: Disetujui untuk rilis malam ini selaras codebase pendaftaran"
                  className="w-full px-3 py-2 rounded-lg border border-amber-300 text-xs focus:ring-2 focus:ring-amber-500 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleReject}
                  disabled={loading}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-red-700 bg-white border border-red-300 hover:bg-red-50 transition-colors flex items-center gap-1.5"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Tolak Tiket</span>
                </button>
                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={loading}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md transition-all flex items-center gap-1.5"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>Setujui (Approve) Tiket</span>
                </button>
              </div>
            </div>
          )}

          {/* Approved Info */}
          {ticket.status !== 'pending_approval' && ticket.status !== 'draft' && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">Persetujuan Owner:</span>
                <span className="text-slate-600">
                  {ticket.approved_at
                    ? `Disetujui pada ${new Date(ticket.approved_at).toLocaleString('id-ID')}`
                    : 'Belum disetujui'}
                </span>
              </div>
              {ticket.approval_notes && (
                <p className="text-xs text-slate-800 bg-white p-2 rounded border border-slate-200">
                  Catatan: <em>{ticket.approval_notes}</em>
                </p>
              )}
            </div>
          )}

          {/* Pelapor & WhatsApp Japri Section */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-slate-700" />
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Pelapor Terkait & Chat WhatsApp
                </h4>
              </div>
              {ticket.reporter_chat_status === 'sent' && (
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Check className="w-3 h-3" /> WA Japri Terkirim
                </span>
              )}
            </div>

            {ticket.reporter_name || ticket.reporter_wa ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-gray-500">Nama Pelapor:</span>
                    <p className="font-semibold text-gray-800">{ticket.reporter_name || '-'}</p>
                  </div>
                  <div>
                    <span className="text-gray-500">No. WhatsApp:</span>
                    <p className="font-semibold text-gray-800">{ticket.reporter_wa || '-'}</p>
                  </div>
                </div>

                {ticket.reporter_notes && (
                  <div>
                    <span className="text-xs text-gray-500">Keluhan Asli Pelapor:</span>
                    <p className="text-xs text-gray-700 bg-white p-2.5 rounded-lg border border-gray-200 mt-1 italic">
                      &quot;{ticket.reporter_notes}&quot;
                    </p>
                  </div>
                )}

                {/* Draft Chat */}
                <div className="space-y-1.5 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-gray-700">
                      Draft Pesan WhatsApp ke Pelapor:
                    </span>
                    {!isEditingDraft ? (
                      <button
                        type="button"
                        onClick={() => setIsEditingDraft(true)}
                        className="text-xs text-emerald-600 hover:text-emerald-700 font-medium"
                      >
                        Edit Pesan
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSaveDraft}
                        disabled={loading}
                        className="text-xs text-emerald-700 font-bold hover:underline"
                      >
                        Simpan Perubahan Draft
                      </button>
                    )}
                  </div>

                  {isEditingDraft ? (
                    <textarea
                      rows={5}
                      value={chatDraft}
                      onChange={(e) => setChatDraft(e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-emerald-300 text-xs font-sans focus:ring-2 focus:ring-emerald-500 bg-white"
                    />
                  ) : (
                    <div className="p-3 bg-white rounded-xl border border-gray-200 text-xs text-gray-800 whitespace-pre-wrap font-sans">
                      {chatDraft || ticket.reporter_chat_draft || 'Belum ada draft chat.'}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={handleSendReporterWa}
                      disabled={loading || !ticket.reporter_wa}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition-colors flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Kirim Otomatis via WatZap</span>
                    </button>

                    {waLink && (
                      <a
                        href={waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 transition-colors flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Buka di WhatsApp Web</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-gray-500 italic">
                Tiket ini adalah request internal sistem (tidak terhubung ke user/thalibah tertentu).
              </p>
            )}
          </div>

          {/* Deployment & Execution Log Section */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center gap-2">
                <Rocket className="w-4 h-4 text-indigo-700" />
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Eksekusi & Laporan Rilis (MTI Aplikasi & Pelaporan)
                </h4>
              </div>
              {ticket.wa_group_report_status === 'sent' && (
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Check className="w-3 h-3" /> Laporan Grup Terkirim
                </span>
              )}
            </div>

            {ticket.execution_summary && (
              <div className="space-y-1 text-xs">
                <span className="font-semibold text-gray-600">Ringkasan Pengerjaan:</span>
                <p className="p-2.5 bg-white rounded-lg border border-gray-200 text-gray-800 whitespace-pre-wrap">
                  {ticket.execution_summary}
                </p>
              </div>
            )}

            {ticket.execution_files_changed && (
              <div className="space-y-1 text-xs">
                <span className="font-semibold text-gray-600">File yang Dimodifikasi:</span>
                <p className="p-2.5 bg-white rounded-lg border border-gray-200 text-gray-800 font-mono text-[11px] whitespace-pre-wrap">
                  {ticket.execution_files_changed}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={handleSendGroupReport}
                disabled={loading}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 transition-colors flex items-center gap-1.5"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Kirim/Ulang Laporan ke Grup WA MTI</span>
              </button>

              {ticket.status !== 'released' && (
                <button
                  type="button"
                  onClick={() => setShowReleaseForm(!showReleaseForm)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center gap-1.5"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span>{showReleaseForm ? 'Tutup Form Rilis' : 'Tandai Selesai & Rilis (Release)'}</span>
                </button>
              )}
            </div>

            {/* Release Form */}
            {showReleaseForm && (
              <form onSubmit={handleRelease} className="p-4 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-3 mt-3">
                <h5 className="text-xs font-bold text-indigo-950 uppercase tracking-wide">
                  Konfirmasi Rilis ke Production
                </h5>
                <div>
                  <label className="block text-xs font-semibold text-indigo-950 mb-1">
                    Ringkasan Pengerjaan
                  </label>
                  <textarea
                    rows={2}
                    value={releaseSummary}
                    onChange={(e) => setReleaseSummary(e.target.value)}
                    required
                    placeholder="Contoh: Berhasil memisahkan pendaftaran pra tikrar untuk metode Nuroniyah dan Iqra..."
                    className="w-full p-2 rounded-lg border border-indigo-200 text-xs bg-white"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-indigo-950 mb-1">
                      File Perubahan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={releaseFiles}
                      onChange={(e) => setReleaseFiles(e.target.value)}
                      placeholder="lib/pendaftaran/registration-service.ts, ..."
                      className="w-full p-2 rounded-lg border border-indigo-200 text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-indigo-950 mb-1">
                      Commit Hash (Opsional)
                    </label>
                    <input
                      type="text"
                      value={releaseCommit}
                      onChange={(e) => setReleaseCommit(e.target.value)}
                      placeholder="contoh: 91390428"
                      className="w-full p-2 rounded-lg border border-indigo-200 text-xs bg-white"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1">
                  <label className="flex items-center gap-2 text-xs text-indigo-950 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendGroupWa}
                      onChange={(e) => setSendGroupWa(e.target.checked)}
                      className="rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Kirim laporan otomatis ke WhatsApp Group <strong>MTI Aplikasi & Pelaporan</strong></span>
                  </label>

                  {ticket.reporter_wa && (
                    <label className="flex items-center gap-2 text-xs text-indigo-950 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sendReporterWa}
                        onChange={(e) => setSendReporterWa(e.target.checked)}
                        className="rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>Kirim update ke pelapor ({ticket.reporter_name})</span>
                    </label>
                  )}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-700 hover:bg-indigo-800 shadow-md transition-all flex items-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    <span>Konfirmasi Rilis & Kirim Laporan</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
          <div className="text-xs text-gray-500">
            ID Tiket: <span className="font-mono text-gray-700">{ticket.id}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-100 transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
