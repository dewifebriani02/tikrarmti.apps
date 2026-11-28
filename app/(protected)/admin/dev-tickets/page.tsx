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
    <div className="min-h-screen bg-slate-50/70 pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 space-y-4">
        {/* Banner Alert if any */}
        {notification && (
          <div
            className={`p-3.5 rounded-xl flex items-center justify-between text-xs sm:text-sm shadow-xs ${
              notification.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-red-50 border border-red-200 text-red-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {notification.type === 'success' ? (
                <Check className="w-4 h-4 flex-shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
              )}
              <span>{notification.message}</span>
            </div>
            <button
              onClick={() => setNotification(null)}
              className="text-gray-400 hover:text-gray-600 font-bold px-1"
            >
              &times;
            </button>
          </div>
        )}

        {/* Compact Clean Header */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-gray-900 tracking-tight">
                Request Fitur & Tiket AI
              </h1>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                Auto 19.00 WIB
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-0.5">
              Daftar kebutuhan sistem & keluhan thalibah yang diproses otomatis setelah di-approve.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setIsConfigModalOpen(true)}
              className="p-2 rounded-xl text-gray-600 bg-gray-100 hover:bg-gray-200 hover:text-gray-900 transition-colors"
              title="Pengaturan Pipeline & Grup WA"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleManualRun}
              disabled={runningPipeline}
              className="p-2 rounded-xl text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors"
              title="Cek Tiket Approved Sekarang"
            >
              <Play className={`w-4 h-4 ${runningPipeline ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                setTicketToEdit(null);
                setIsCreateModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-800 hover:bg-emerald-900 shadow-xs transition-all flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Buat Tiket</span>
            </button>
          </div>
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
