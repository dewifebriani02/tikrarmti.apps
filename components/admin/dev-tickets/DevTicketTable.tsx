'use client';

import React, { useState } from 'react';
import {
  Search,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  Trash2,
  Edit,
  User,
  Check,
  Layers,
} from 'lucide-react';
import { DevTicketType } from './types';

interface DevTicketTableProps {
  tickets: DevTicketType[];
  counts: {
    total: number;
    pending_approval: number;
    approved: number;
    in_progress: number;
    testing: number;
    released: number;
    rejected: number;
    draft: number;
  };
  onSelectTicket: (ticket: DevTicketType) => void;
  onEditTicket: (ticket: DevTicketType) => void;
  onDeleteTicket: (ticket: DevTicketType) => void;
  onQuickApprove: (ticket: DevTicketType) => void;
  selectedStatus: string;
  onStatusChange: (status: string) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isOwner?: boolean;
}

export function DevTicketTable({
  tickets,
  counts,
  onSelectTicket,
  onEditTicket,
  onDeleteTicket,
  onQuickApprove,
  selectedStatus,
  onStatusChange,
  searchQuery,
  onSearchChange,
  isOwner = false,
}: DevTicketTableProps) {
  const STATUS_TABS = [
    { id: 'all', label: 'Semua', count: counts.total },
    { id: 'pending_approval', label: 'Perlu Approval', count: counts.pending_approval, highlight: counts.pending_approval > 0 },
    { id: 'approved', label: 'Approved', count: counts.approved },
    { id: 'in_progress', label: 'In Progress', count: counts.in_progress },
    { id: 'released', label: 'Released', count: counts.released },
    { id: 'rejected', label: 'Ditolak', count: counts.rejected },
  ];

  const getPriorityBadge = (priority: DevTicketType['priority']) => {
    switch (priority) {
      case 'urgent':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700">URGENT</span>;
      case 'high':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800">HIGH</span>;
      case 'normal':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-800">NORMAL</span>;
      case 'low':
        return <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600">LOW</span>;
      default:
        return null;
    }
  };

  const getStatusBadge = (status: DevTicketType['status']) => {
    switch (status) {
      case 'released':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
            <CheckCircle className="w-3 h-3" /> Released
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800">
            <Check className="w-3 h-3" /> Approved
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 animate-pulse">
            <Clock className="w-3 h-3" /> In Progress
          </span>
        );
      case 'pending_approval':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-300">
            <Clock className="w-3 h-3 text-amber-600" /> Perlu Approval
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800">
            <XCircle className="w-3 h-3" /> Ditolak
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-700">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-3">
      {/* Search & Status Tabs Bar */}
      <div className="bg-white rounded-2xl p-3 border border-gray-200 shadow-xs space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Scrollable Status Tabs with integrated counts */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 no-scrollbar">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => onStatusChange(tab.id)}
                className={`whitespace-nowrap px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  selectedStatus === tab.id
                    ? 'bg-emerald-800 text-white shadow-xs'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    selectedStatus === tab.id
                      ? 'bg-emerald-700 text-white'
                      : tab.highlight
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>

          {/* Compact Search */}
          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari tiket / modul..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-gray-200 text-xs focus:ring-1 focus:ring-emerald-500 bg-gray-50 focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* Tickets List */}
      {tickets.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 border border-gray-200 text-center space-y-2">
          <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center mx-auto text-gray-400">
            <Layers className="w-5 h-5" />
          </div>
          <h3 className="text-xs font-bold text-gray-800">Belum ada tiket ditemukan</h3>
          <p className="text-[11px] text-gray-500 max-w-xs mx-auto">
            Klik tombol &quot;+ Buat Tiket&quot; untuk mencatat request baru.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {tickets.map((t) => (
            <div
              key={t.id}
              className="bg-white rounded-2xl p-4 border border-gray-200 hover:border-emerald-300 hover:shadow-xs transition-all space-y-3"
            >
              {/* Header row */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-gray-100 text-gray-700">
                    #{t.ticket_number}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded">
                    {t.module}
                  </span>
                  {getPriorityBadge(t.priority)}
                </div>

                <div className="flex items-center gap-1.5">
                  {getStatusBadge(t.status)}
                </div>
              </div>

              {/* Title */}
              <div>
                <h3
                  onClick={() => onSelectTicket(t)}
                  className="text-sm font-bold text-gray-900 hover:text-emerald-700 cursor-pointer transition-colors leading-snug"
                >
                  {t.title}
                </h3>

                {/* Brief description */}
                {(t.expected_process || t.current_process) && (
                  <p className="text-xs text-gray-600 mt-1 line-clamp-2">
                    {t.expected_process || t.current_process}
                  </p>
                )}
              </div>

              {/* Footer row */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100 text-xs">
                <div className="text-gray-500 text-[11px] truncate">
                  {t.reporter_name ? (
                    <span className="text-slate-700 font-medium">Pelapor: {t.reporter_name}</span>
                  ) : (
                    <span>Admin Request</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {t.status === 'pending_approval' && (
                    <button
                      type="button"
                      onClick={() => onQuickApprove(t)}
                      className="px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-all flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>Approve</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSelectTicket(t)}
                    className="px-2.5 py-1 rounded-lg text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
                  >
                    Detail
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditTicket(t)}
                    className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                    title="Edit"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>

                  {t.status !== 'in_progress' && t.status !== 'released' && (
                    <button
                      type="button"
                      onClick={() => onDeleteTicket(t)}
                      className="p-1 rounded-lg text-red-400 hover:text-red-700 hover:bg-red-50 transition-colors"
                      title="Hapus"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
