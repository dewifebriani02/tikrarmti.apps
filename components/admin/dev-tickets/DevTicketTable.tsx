'use client';

import React, { useState } from 'react';
import {
  Search,
  Filter,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  Trash2,
  Edit,
  ArrowRight,
  User,
  Sparkles,
  Rocket,
  Check,
  AlertCircle,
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

const STATUS_TABS = [
  { id: 'all', label: 'Semua Tiket' },
  { id: 'pending_approval', label: 'Menunggu Approval' },
  { id: 'approved', label: 'Disetujui (Approved)' },
  { id: 'in_progress', label: 'Dalam Pengerjaan' },
  { id: 'released', label: 'Sudah Dirilis' },
  { id: 'rejected', label: 'Ditolak' },
];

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
  const getPriorityBadge = (priority: DevTicketType['priority']) => {
    switch (priority) {
      case 'urgent':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700 border border-red-200">URGENT</span>;
      case 'high':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200">HIGH</span>;
      case 'normal':
        return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-700 border border-emerald-200">NORMAL</span>;
      case 'low':
        return <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-gray-100 text-gray-600 border border-gray-200">LOW</span>;
      default:
        return null;
    }
  };

  const getStatusBadge = (status: DevTicketType['status']) => {
    switch (status) {
      case 'released':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle className="w-3 h-3" /> Released
          </span>
        );
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-300">
            <Check className="w-3 h-3" /> Approved
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
            <Clock className="w-3 h-3" /> In Progress
          </span>
        );
      case 'pending_approval':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-yellow-100 text-yellow-800 border border-yellow-300">
            <Clock className="w-3 h-3" /> Menunggu Approval
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-300">
            <XCircle className="w-3 h-3" /> Ditolak
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div
          onClick={() => onStatusChange('all')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            selectedStatus === 'all'
              ? 'bg-emerald-50/90 border-emerald-500 shadow-sm ring-1 ring-emerald-500'
              : 'bg-white border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="text-xs font-semibold text-gray-500">Total Tiket</div>
          <div className="text-2xl font-bold text-gray-900 mt-1">{counts.total}</div>
        </div>

        <div
          onClick={() => onStatusChange('pending_approval')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            selectedStatus === 'pending_approval'
              ? 'bg-yellow-50/90 border-yellow-500 shadow-sm ring-1 ring-yellow-500'
              : 'bg-white border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="text-xs font-semibold text-yellow-700">Perlu Approval</div>
          <div className="text-2xl font-bold text-yellow-900 mt-1">{counts.pending_approval}</div>
        </div>

        <div
          onClick={() => onStatusChange('approved')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            selectedStatus === 'approved'
              ? 'bg-blue-50/90 border-blue-500 shadow-sm ring-1 ring-blue-500'
              : 'bg-white border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="text-xs font-semibold text-blue-700">Siap Dikerjakan</div>
          <div className="text-2xl font-bold text-blue-900 mt-1">{counts.approved}</div>
        </div>

        <div
          onClick={() => onStatusChange('in_progress')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            selectedStatus === 'in_progress'
              ? 'bg-amber-50/90 border-amber-500 shadow-sm ring-1 ring-amber-500'
              : 'bg-white border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="text-xs font-semibold text-amber-700">Dalam Pengerjaan</div>
          <div className="text-2xl font-bold text-amber-900 mt-1">{counts.in_progress}</div>
        </div>

        <div
          onClick={() => onStatusChange('released')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer col-span-2 sm:col-span-1 ${
            selectedStatus === 'released'
              ? 'bg-emerald-50/90 border-emerald-600 shadow-sm ring-1 ring-emerald-600'
              : 'bg-white border-gray-200 hover:border-gray-300'
          }`}
        >
          <div className="text-xs font-semibold text-emerald-700">Selesai / Released</div>
          <div className="text-2xl font-bold text-emerald-900 mt-1">{counts.released}</div>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="bg-white rounded-2xl p-4 border border-gray-200 space-y-3 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => onStatusChange(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  selectedStatus === tab.id
                    ? 'bg-emerald-800 text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Bar */}
          <div className="relative min-w-[260px]">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari tiket, modul, pelapor..."
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-gray-200 text-xs focus:ring-2 focus:ring-emerald-500 bg-gray-50 focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* Tickets List */}
      {tickets.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 border border-gray-200 text-center space-y-3">
          <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto text-gray-400">
            <Layers className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-gray-800">Belum ada tiket ditemukan</h3>
          <p className="text-xs text-gray-500 max-w-sm mx-auto">
            Gunakan tombol &quot;+ Buat Request Tiket&quot; untuk mencatat permintaan fitur atau perbaikan dari admin/pelapor.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => (
            <div
              key={t.id}
              className="bg-white rounded-2xl p-5 border border-gray-200 hover:border-emerald-300 hover:shadow-md transition-all space-y-4"
            >
              {/* Row Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-lg bg-gray-100 text-gray-800 border border-gray-200">
                    #{t.ticket_number}
                  </span>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-100">
                    {t.module}
                  </span>
                  {getPriorityBadge(t.priority)}
                </div>

                <div className="flex items-center gap-2">
                  {getStatusBadge(t.status)}
                  <span className="text-[11px] text-gray-400">
                    {new Date(t.created_at).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </span>
                </div>
              </div>

              {/* Title & Specs */}
              <div>
                <h3
                  onClick={() => onSelectTicket(t)}
                  className="text-base font-bold text-gray-900 hover:text-emerald-700 cursor-pointer transition-colors"
                >
                  {t.title}
                </h3>

                {/* As-Is vs To-Be short preview */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
                  <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200/70 text-xs space-y-1">
                    <span className="text-[10px] font-bold text-amber-900 uppercase">Kondisi Sekarang:</span>
                    <p className="text-gray-700 line-clamp-2">
                      {t.current_process || t.current_output || t.current_input || '-'}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200/70 text-xs space-y-1">
                    <span className="text-[10px] font-bold text-emerald-900 uppercase">Kondisi Diharapkan:</span>
                    <p className="text-gray-700 line-clamp-2">
                      {t.expected_process || t.expected_output || t.expected_input || '-'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Footer row: Reporter + Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-gray-100">
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  {t.reporter_name ? (
                    <span className="flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-lg">
                      <User className="w-3.5 h-3.5 text-slate-500" />
                      Pelapor: <strong>{t.reporter_name}</strong>
                    </span>
                  ) : (
                    <span className="text-gray-400 italic">Request Internal Admin</span>
                  )}
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  {/* Quick Approve Button for Owner when pending */}
                  {t.status === 'pending_approval' && (
                    <button
                      type="button"
                      onClick={() => onQuickApprove(t)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition-all flex items-center gap-1"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSelectTicket(t)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Detail</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditTicket(t)}
                    className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                    title="Edit Tiket"
                  >
                    <Edit className="w-4 h-4" />
                  </button>

                  {t.status !== 'in_progress' && t.status !== 'released' && (
                    <button
                      type="button"
                      onClick={() => onDeleteTicket(t)}
                      className="p-1.5 rounded-xl text-red-400 hover:text-red-700 hover:bg-red-50 transition-colors"
                      title="Hapus Tiket"
                    >
                      <Trash2 className="w-4 h-4" />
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
