'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Plus,
  Settings,
  RefreshCw,
  Play,
  ShieldCheck,
  CheckCircle,
  AlertCircle,
  Check,
  Bot,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { DevTicketType, DevPipelineConfig } from '@/components/admin/dev-tickets/types';
import { DevTicketTable } from '@/components/admin/dev-tickets/DevTicketTable';
import { DevTicketModal } from '@/components/admin/dev-tickets/DevTicketModal';
import { DevTicketDetailModal } from '@/components/admin/dev-tickets/DevTicketDetailModal';
import { DevPipelineConfigModal } from '@/components/admin/dev-tickets/DevPipelineConfigModal';

export default function AdminDevTicketsPage() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState<DevTicketType[]>([]);
  const [counts, setCounts] = useState({
    total: 0,
    pending_approval: 0,
    approved: 0,
    in_progress: 0,
    testing: 0,
    released: 0,
    rejected: 0,
    draft: 0,
  });
  const [config, setConfig] = useState<DevPipelineConfig | null>(null);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Filters
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [ticketToEdit, setTicketToEdit] = useState<DevTicketType | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<DevTicketType | null>(null);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);

  // Runner state
  const [runningPipeline, setRunningPipeline] = useState(false);

  const isOwner =
    user?.email?.toLowerCase().trim() === 'dewifebriani@gmail.com' ||
    user?.role === 'owner' ||
    user?.role === 'superadmin';

  useEffect(() => {
    fetchTickets();
  }, [selectedStatus]);

  const fetchTickets = async () => {
    setLoading(true);
    try {
      let url = `/api/admin/dev-tickets?status=${selectedStatus}`;
      if (searchQuery.trim()) {
        url += `&q=${encodeURIComponent(searchQuery.trim())}`;
      }

      const res = await fetch(url);
      const data = await res.json();

      if (res.ok && data.success) {
        setTickets(data.data.tickets || []);
        setCounts(data.data.counts || {});
        setConfig(data.data.config || null);
      } else {
        setErrorMsg(data.error || 'Gagal memuat daftar tiket');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Terjadi kesalahan sistem');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickApprove = async (ticket: DevTicketType) => {
    try {
      const res = await fetch(`/api/admin/dev-tickets/${ticket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'approve',
          approval_notes: 'Disetujui via Quick Approve',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setNotification({
          type: 'success',
          message: `Tiket #${ticket.ticket_number} berhasil di-Approve!`,
        });
        fetchTickets();
      } else {
        setNotification({
          type: 'error',
          message: data.error || 'Gagal approve tiket',
        });
      }
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Kesalahan sistem',
      });
    }
  };

  const handleDeleteTicket = async (ticket: DevTicketType) => {
    if (!confirm(`Hapus tiket #${ticket.ticket_number} - "${ticket.title}"?`)) return;

    try {
      const res = await fetch(`/api/admin/dev-tickets/${ticket.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setNotification({
          type: 'success',
          message: `Tiket #${ticket.ticket_number} berhasil dihapus.`,
        });
        fetchTickets();
      } else {
        setNotification({
          type: 'error',
          message: data.error || 'Gagal menghapus tiket',
        });
      }
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Kesalahan sistem',
      });
    }
  };

  const handleManualRun = async () => {
    setRunningPipeline(true);
    setNotification(null);
    try {
      const res = await fetch('/api/cron/dev-tickets-runner');
      const data = await res.json();
      if (res.ok && data.success) {
        setNotification({
          type: 'success',
          message: `${data.message} (${data.approved_count ?? 0} tiket siap dikerjakan)`,
        });
        fetchTickets();
      } else {
        setNotification({
          type: 'error',
          message: data.error || 'Pemeriksaan pipeline selesai.',
        });
      }
    } catch (err: any) {
      setNotification({
        type: 'error',
        message: err.message || 'Gagal menjalankan pipeline',
      });
    } finally {
      setRunningPipeline(false);
    }
  };

  // Filter local tickets if search query is applied without pressing enter
  const filteredTickets = tickets.filter((t) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      t.title.toLowerCase().includes(q) ||
      t.module.toLowerCase().includes(q) ||
      (t.reporter_name && t.reporter_name.toLowerCase().includes(q)) ||
      (t.current_process && t.current_process.toLowerCase().includes(q)) ||
      (t.expected_process && t.expected_process.toLowerCase().includes(q))
    );
  });

  return (
    <div className="min-h-screen bg-slate-50/60 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        {/* Banner Alert if any */}
        {notification && (
          <div
            className={`p-4 rounded-2xl flex items-center justify-between text-sm shadow-sm ${
              notification.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-red-50 border border-red-200 text-red-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {notification.type === 'success' ? (
                <Check className="w-5 h-5 flex-shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-600" />
              )}
              <span>{notification.message}</span>
            </div>
            <button
              onClick={() => setNotification(null)}
              className="text-gray-400 hover:text-gray-600"
            >
              &times;
            </button>
          </div>
        )}

        {/* Header Hero */}
        <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
          <div className="absolute right-0 top-0 translate-x-10 -translate-y-10 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
          
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-800/80 text-emerald-200 text-xs font-semibold border border-emerald-600/40">
                <Bot className="w-4 h-4 text-emerald-300" />
                <span>Autonomous AI Pipeline • Markaz Tikrar Indonesia</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Request Fitur & Tiket Autonomous AI
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
                Catat kebutuhan sistem dari admin & keluhan thalibah dengan spesifikasi input, proses, dan output (As-Is vs To-Be). Tiket yang telah di-approve Owner akan dikerjakan AI berkala tiap jam 19.00 WIB hingga rilis & laporan WhatsApp.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setIsConfigModalOpen(true)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 border border-white/20 text-white backdrop-blur-md transition-all flex items-center gap-2"
              >
                <Settings className="w-4 h-4 text-emerald-300" />
                <span>Pengaturan Pipeline</span>
              </button>

              <button
                type="button"
                onClick={handleManualRun}
                disabled={runningPipeline}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-emerald-700/80 hover:bg-emerald-600/90 border border-emerald-500/40 text-white backdrop-blur-md transition-all flex items-center gap-2"
                title="Cek tiket approved sekarang"
              >
                <Play className={`w-4 h-4 text-amber-300 ${runningPipeline ? 'animate-spin' : ''}`} />
                <span>{runningPipeline ? 'Memeriksa...' : 'Cek Tiket Approved'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTicketToEdit(null);
                  setIsCreateModalOpen(true);
                }}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 shadow-lg transition-all flex items-center gap-2 transform active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>+ Buat Request Tiket</span>
              </button>
            </div>
          </div>

          {/* Config Summary Pill */}
          {config && (
            <div className="mt-6 pt-4 border-t border-white/10 flex flex-wrap items-center gap-4 text-xs text-emerald-200/90">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                <span>Jadwal Auto-run: <strong>{String(config.cron_hour).padStart(2, '0')}:{String(config.cron_minute).padStart(2, '0')} WIB</strong></span>
              </div>
              <span>•</span>
              <div>
                <span>Grup Laporan: <strong>{config.report_group_name}</strong></span>
              </div>
              <span>•</span>
              <div>
                <span>Approver: <strong>dewifebriani@gmail.com</strong></span>
              </div>
            </div>
          )}
        </div>

        {/* Main Content Table */}
        <DevTicketTable
          tickets={filteredTickets}
          counts={counts}
          onSelectTicket={(t) => setSelectedTicket(t)}
          onEditTicket={(t) => {
            setTicketToEdit(t);
            setIsCreateModalOpen(true);
          }}
          onDeleteTicket={handleDeleteTicket}
          onQuickApprove={handleQuickApprove}
          selectedStatus={selectedStatus}
          onStatusChange={setSelectedStatus}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          isOwner={isOwner}
        />

        {/* Modals */}
        <DevTicketModal
          isOpen={isCreateModalOpen}
          onClose={() => {
            setIsCreateModalOpen(false);
            setTicketToEdit(null);
          }}
          onSuccess={() => {
            setNotification({
              type: 'success',
              message: 'Tiket berhasil disimpan!',
            });
            fetchTickets();
          }}
          ticketToEdit={ticketToEdit}
        />

        <DevTicketDetailModal
          isOpen={Boolean(selectedTicket)}
          onClose={() => setSelectedTicket(null)}
          ticket={selectedTicket}
          onUpdated={() => {
            fetchTickets();
            // Refresh currently viewed ticket detail
            if (selectedTicket) {
              fetch(`/api/admin/dev-tickets/${selectedTicket.id}`)
                .then((r) => r.json())
                .then((d) => {
                  if (d.success) setSelectedTicket(d.data);
                });
            }
          }}
          currentUserEmail={user?.email}
          isOwner={isOwner}
        />

        <DevPipelineConfigModal
          isOpen={isConfigModalOpen}
          onClose={() => setIsConfigModalOpen(false)}
          onSaved={() => {
            setNotification({
              type: 'success',
              message: 'Pengaturan pipeline berhasil diperbarui!',
            });
            fetchTickets();
          }}
          currentConfig={config}
        />
      </div>
    </div>
  );
}
