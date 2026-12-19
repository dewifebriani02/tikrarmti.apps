'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { toast } from 'sonner';
import { apiRequest } from '@/lib/fetch-wrapper';
import { isSuperAdminUser } from '@/lib/roles';
import { Clock, Sparkles, Lock, Unlock } from 'lucide-react';

import { TikrarTahfidz, TikrarStatsData as TikrarStatsType, TikrarSortOption, TikrarVnStatusFilter } from './types';
import { TikrarStats } from './TikrarStats';
import { TikrarFilters } from './TikrarFilters';
import { TikrarTable } from './TikrarTable';
import { TikrarReviewModal, TikrarBulkConfirmModal, TikrarUnapproveModal, TikrarWithdrawModal } from './TikrarModals';
import { AdminCrudModal } from '@/components/AdminCrudModal';
import { AdminDeleteModal } from '@/components/AdminDeleteModal';
import { useJuzOptions } from '@/hooks/useJuzOptions';
import { useAlumniRegistrationAccess } from '@/hooks/useAlumniRegistrationAccess';

export function TikrarTab({ user }: { user: any }) {
  const { juzOptions } = useJuzOptions();
  const canDelete = isSuperAdminUser(user);

  // State
  const [rawTikrar, setRawTikrar] = useState<TikrarTahfidz[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [batchesLoaded, setBatchesLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isTogglingAlumniWindow, setIsTogglingAlumniWindow] = useState(false);

  // Modals State
  const [selectedRegistration, setSelectedRegistration] = useState<TikrarTahfidz | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showUnapproveModal, setShowUnapproveModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkAction, setBulkAction] = useState<'approve' | 'reject' | null>(null);
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);
  const [bulkRejectionReason, setBulkRejectionReason] = useState('');

  // Filters & Sorting State
  const [filters, setFilters] = useState<{
    search: string;
    batchId: string;
    status: string;
    selectionStatus: string;
    daftarUlangStatus: string;
    vnStatus: TikrarVnStatusFilter;
  }>({
    search: '',
    batchId: 'all',
    status: 'all',
    selectionStatus: 'all',
    daftarUlangStatus: 'all',
    vnStatus: 'all',
  });
  const [sortBy, setSortBy] = useState<TikrarSortOption>('date_desc');

  const activeFilterBatchId = filters.batchId !== 'all' ? filters.batchId : batches[0]?.id;
  const { alumniAccess, refresh: refreshAlumniAccess } = useAlumniRegistrationAccess(activeFilterBatchId);

  const handleToggleAlumniAccess = async (action: 'open' | 'close') => {
    setIsTogglingAlumniWindow(true);
    try {
      const res = await fetch('/api/pendaftaran/alumni-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          batchId: activeFilterBatchId,
          durationHours: 24,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Gagal memperbarui akses khusus alumni');
      }
      toast.success(json.message);
      await refreshAlumniAccess();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memperbarui akses khusus alumni');
    } finally {
      setIsTogglingAlumniWindow(false);
    }
  };

  // Fetch Batches
  const fetchBatches = async () => {
    try {
      const res = await fetch('/api/batches');
      const json = await res.json();
      const loadedBatches = json.data || [];
      setBatches(loadedBatches);

      // Find the currently active batch and set it as default in filters
      const active = loadedBatches.find((b: any) =>
        b.registration_start_date &&
        b.registration_end_date &&
        new Date(b.registration_start_date) <= new Date() &&
        new Date(b.registration_end_date) >= new Date()
      ) || loadedBatches[0]; // fallback to latest batch if no active one

      if (active) {
        setFilters(prev => ({
          ...prev,
          batchId: active.id
        }));
      }
    } catch (e) {
      console.error('Failed to load batches:', e);
    } finally {
      setBatchesLoaded(true);
    }
  };

  // Fetch Tikrar Data (server-side batch/status/selectionStatus)
  const fetchTikrarData = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.batchId !== 'all') params.append('batch_id', filters.batchId);
      if (filters.status !== 'all') params.append('status', filters.status);
      if (filters.selectionStatus !== 'all') params.append('selection_status', filters.selectionStatus);
      params.append('limit', '1000');

      const res = await fetch(`/api/admin/tikrar?${params.toString()}`);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error?.message || errJson.message || 'Gagal memuat data pendaftaran');
      }

      const json = await res.json();
      const data: TikrarTahfidz[] = (json.data?.data || json.data || []) as TikrarTahfidz[];
      setRawTikrar(Array.isArray(data) ? data : []);
    } catch (error: any) {
      toast.error('Gagal mengambil data Tikrar: ' + error.message);
    } finally {
      setIsLoading(false);
    }
  }, [filters.batchId, filters.status, filters.selectionStatus]);

  useEffect(() => {
    fetchBatches();
  }, []);

  useEffect(() => {
    if (batchesLoaded) {
      fetchTikrarData();
    }
  }, [fetchTikrarData, batchesLoaded]);

  const missingVnCount = useMemo(() => {
    return rawTikrar.filter(item => {
      const hasScore =
        item.oral_total_score !== null &&
        item.oral_total_score !== undefined &&
        item.oral_total_score !== '' &&
        Number.isFinite(Number(item.oral_total_score));
      return Boolean(item.oral_file_missing) && !hasScore;
    }).length;
  }, [rawTikrar]);

  // Client-side search, daftar ulang filter, VN filter, and sorting
  const tikrar = useMemo(() => {
    const s = filters.search.trim().toLowerCase();

    const filtered = rawTikrar.filter(item => {
      if (s) {
        const nameMatch = (item.user?.full_name || item.full_name || '').toLowerCase().includes(s);
        const emailMatch = (item.user?.email || '').toLowerCase().includes(s);
        const waMatch = (item.user?.whatsapp || item.wa_phone || '').toLowerCase().includes(s);
        if (!nameMatch && !emailMatch && !waMatch) return false;
      }

      if (filters.daftarUlangStatus !== 'all') {
        const hasSubmitted = (item as any).daftar_ulang_submissions?.some(
          (du: any) => du.status === 'submitted' || du.status === 'approved'
        );
        if (filters.daftarUlangStatus === 'submitted' && !hasSubmitted) return false;
        if (filters.daftarUlangStatus === 'none' && hasSubmitted) return false;
      }

      if (filters.vnStatus !== 'all') {
        const hasScore =
          item.oral_total_score !== null &&
          item.oral_total_score !== undefined &&
          item.oral_total_score !== '' &&
          Number.isFinite(Number(item.oral_total_score));
        const hasSubmission = Boolean(item.oral_submission_url || item.oral_submitted_at);
        const isMissing = Boolean(item.oral_file_missing);

        if (filters.vnStatus === 'graded' && !hasScore) return false;
        if (filters.vnStatus === 'missing_file' && (!isMissing || hasScore)) return false;
        if (filters.vnStatus === 'has_file' && (!hasSubmission || isMissing || hasScore)) return false;
        if (filters.vnStatus === 'no_vn' && (hasSubmission || hasScore)) return false;
      }

      return true;
    });

    const getRegTimestamp = (item: TikrarTahfidz) => {
      const raw = item.submission_date || item.created_at;
      const ms = raw ? new Date(raw).getTime() : 0;
      return Number.isFinite(ms) ? ms : 0;
    };

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === 'date_desc') {
        const diff = getRegTimestamp(b) - getRegTimestamp(a);
        if (diff !== 0) return diff;
      } else if (sortBy === 'date_asc') {
        const diff = getRegTimestamp(a) - getRegTimestamp(b);
        if (diff !== 0) return diff;
      } else if (sortBy === 'name_desc') {
        const nameA = (a.full_name || a.user?.full_name || 'Hamba Allah').toLowerCase();
        const nameB = (b.full_name || b.user?.full_name || 'Hamba Allah').toLowerCase();
        return nameB.localeCompare(nameA, 'id');
      }
      const nameA = (a.full_name || a.user?.full_name || 'Hamba Allah').toLowerCase();
      const nameB = (b.full_name || b.user?.full_name || 'Hamba Allah').toLowerCase();
      return nameA.localeCompare(nameB, 'id');
    });

    return sorted;
  }, [rawTikrar, filters.search, filters.daftarUlangStatus, filters.vnStatus, sortBy]);

  const stats: TikrarStatsType = useMemo(() => {
    const total = tikrar.length;
    const pending = tikrar.filter(t => t.selection_status === 'pending').length;
    const approved = tikrar.filter(t => t.selection_status === 'selected').length;
    const rejected = tikrar.filter(t => t.selection_status === 'not_selected').length;
    return {
      total,
      pending,
      approved,
      rejected,
      selectionPending: pending,
      selected: approved,
    };
  }, [tikrar]);

  // Handlers
  const handleAction = (action: 'review' | 'edit' | 'withdraw' | 'delete' | 'unapprove', data: TikrarTahfidz) => {
    if (action === 'delete' && !canDelete) return;
    setSelectedRegistration(data);
    if (action === 'review') setShowReviewModal(true);
    if (action === 'edit') setShowEditModal(true);
    if (action === 'withdraw') setShowWithdrawModal(true);
    if (action === 'delete') setShowDeleteModal(true);
    if (action === 'unapprove') setShowUnapproveModal(true);
  };

  // Withdrawal replaces deletion for regular admins: keep the row and its history, only mark it.
  const handleWithdrawConfirm = async () => {
    if (!selectedRegistration) return;
    setIsWithdrawing(true);
    try {
      await apiRequest(`/api/admin/tikrar/${selectedRegistration.id}`, {
        method: 'PATCH',
        body: { status: 'withdrawn' },
      });
      toast.success(`${selectedRegistration.full_name || 'Thalibah'} ditandai Mengundurkan Diri`);
      fetchTikrarData();
    } catch (error: any) {
      toast.error('Gagal mengubah status: ' + error.message);
    } finally {
      setIsWithdrawing(false);
      setShowWithdrawModal(false);
      setSelectedRegistration(null);
    }
  };

  // Permanent deletion is restricted to Superadmin only (enforced in both UI and API).
  const handleDeleteConfirm = async () => {
    if (!selectedRegistration || !canDelete) return;
    try {
      await apiRequest(`/api/admin/tikrar/${selectedRegistration.id}`, { method: 'DELETE' });
      toast.success('Pendaftaran berhasil dihapus permanen');
      fetchTikrarData();
      setSelectedRegistration(null);
    } catch (error: any) {
      toast.error('Gagal menghapus: ' + error.message);
      throw error;
    }
  };

  const handleUnapproveConfirm = async (reason: string) => {
    if (!selectedRegistration) return;
    try {
      await apiRequest('/api/admin/tikrar/unapprove', {
        method: 'POST',
        body: { applicationId: selectedRegistration.id, reason },
      });
      toast.success('Persetujuan dibatalkan');
      fetchTikrarData();
    } catch (error: any) {
      toast.error('Gagal membatalkan: ' + error.message);
    } finally {
      setShowUnapproveModal(false);
      setSelectedRegistration(null);
    }
  };

  const handleBulkConfirm = async () => {
    if (selectedIds.length === 0 || !bulkAction) return;
    setIsBulkProcessing(true);
    try {
      await apiRequest('/api/admin/tikrar/bulk-approve', {
        method: 'POST',
        body: {
          ids: selectedIds,
          action: bulkAction,
          rejectionReason: bulkAction === 'reject' ? bulkRejectionReason : undefined,
        },
      });
      toast.success(`${selectedIds.length} pendaftaran berhasil di-${bulkAction}`);
      setSelectedIds([]);
      fetchTikrarData();
    } catch (error: any) {
      toast.error('Gagal memproses massal: ' + error.message);
    } finally {
      setIsBulkProcessing(false);
      setShowBulkModal(false);
      setBulkAction(null);
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const pendingIds = tikrar.filter(t => t.status === 'pending').map(t => t.id);
      setSelectedIds(pendingIds);
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedIds(prev => [...prev, id]);
    } else {
      setSelectedIds(prev => prev.filter(item => item !== id));
    }
  };

  return (
    <div className="space-y-6">
      <TikrarStats stats={stats} isLoading={isLoading} />

      {/* Akses Pendaftaran Khusus Alumni (24 Jam) */}
      <div className="bg-gradient-to-r from-purple-50 via-indigo-50/70 to-emerald-50/60 border border-purple-200/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-purple-700 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Sparkles className="h-5 w-5 text-amber-300" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-black text-gray-900">
                Akses Pendaftaran Khusus Alumni (24 Jam)
              </h4>
              {alumniAccess?.isWindowActive ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-200">
                  <Clock className="h-3 w-3" /> Aktif
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-gray-100 text-gray-600 border border-gray-200">
                  Tidak Aktif
                </span>
              )}
            </div>
            <p className="text-xs text-gray-600 mt-0.5">
              {alumniAccess?.isWindowActive && alumniAccess.expiresAtWib ? (
                <>
                  Alumni dapat mendaftar ke <strong>{alumniAccess.window?.batch_name || 'Batch aktif'}</strong> hingga{' '}
                  <strong className="text-purple-900">{alumniAccess.expiresAtWib}</strong>. Pendaftar umum tetap tertutup.
                </>
              ) : (
                'Aktifkan untuk membuka pendaftaran susulan selama 24 jam khusus bagi Alumni Batch 1–3 yang belum mendaftar.'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {alumniAccess?.isWindowActive ? (
            <button
              type="button"
              onClick={() => handleToggleAlumniAccess('close')}
              disabled={isTogglingAlumniWindow}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-red-50 text-red-700 border border-red-200 text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              {isTogglingAlumniWindow ? 'Memproses...' : 'Tutup Akses'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleToggleAlumniAccess('open')}
              disabled={isTogglingAlumniWindow}
              className="px-3.5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50 cursor-pointer"
            >
              <Unlock className="h-3.5 w-3.5" />
              {isTogglingAlumniWindow ? 'Membuka...' : 'Buka 24 Jam Khusus Alumni'}
            </button>
          )}
        </div>
      </div>

      <TikrarFilters
        batches={batches}
        isLoading={isLoading}
        onFilterChange={setFilters}
        sortBy={sortBy}
        onSortChange={setSortBy}
        onRefresh={fetchTikrarData}
        defaultBatchId={filters.batchId}
        missingVnCount={missingVnCount}
      />

      <TikrarTable
        tikrar={tikrar}
        isLoading={isLoading}
        onAction={handleAction}
        canDelete={canDelete}
        selectedIds={selectedIds}
        onSelectAll={handleSelectAll}
        onSelectOne={handleSelectOne}
        sortBy={sortBy}
        onSortChange={setSortBy}
      />

      {/* Modals */}
      <TikrarReviewModal
        isOpen={showReviewModal}
        onClose={() => setShowReviewModal(false)}
        reviewData={selectedRegistration}
        onRefresh={fetchTikrarData}
        user={user}
      />

      <TikrarUnapproveModal
        isOpen={showUnapproveModal}
        onClose={() => setShowUnapproveModal(false)}
        onConfirm={handleUnapproveConfirm}
        data={selectedRegistration}
        isProcessing={false}
      />

      <TikrarBulkConfirmModal
        isOpen={showBulkModal}
        onClose={() => setShowBulkModal(false)}
        onConfirm={handleBulkConfirm}
        action={bulkAction}
        count={selectedIds.length}
        isProcessing={isBulkProcessing}
        rejectionReason={bulkRejectionReason}
        setRejectionReason={setBulkRejectionReason}
      />

      <TikrarWithdrawModal
        isOpen={showWithdrawModal}
        onClose={() => setShowWithdrawModal(false)}
        onConfirm={handleWithdrawConfirm}
        data={selectedRegistration}
        isProcessing={isWithdrawing}
      />

      {canDelete && (
        <AdminDeleteModal
          isOpen={showDeleteModal}
          onClose={() => {
            setShowDeleteModal(false);
            setSelectedRegistration(null);
          }}
          onConfirm={handleDeleteConfirm}
          title="Hapus Permanen Pendaftaran Tikrar"
          message={`Apakah Ukhti yakin ingin menghapus permanen pendaftaran "${selectedRegistration?.full_name || selectedRegistration?.user?.full_name || 'Thalibah'}" beserta data daftar ulangnya? Untuk thalibah yang mengundurkan diri, gunakan tombol "Mundur" agar riwayat data dan rekap tetap terjaga.`}
        />
      )}

      <AdminCrudModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title="Edit Pendaftaran Tikrar"
        fields={[
          { name: 'full_name', label: 'Full Name', type: 'text', required: true },
          { name: 'status', label: 'Status', type: 'select', options: [
            { value: 'pending', label: 'Pending' },
            { value: 'approved', label: 'Approved' },
            { value: 'rejected', label: 'Rejected' },
            { value: 'withdrawn', label: 'Withdrawn (Mengundurkan Diri)' }
          ] },
          { name: 'selection_status', label: 'Selection Status', type: 'select', options: [
            { value: 'pending', label: 'Pending' },
            { value: 'selected', label: 'Selected' },
            { value: 'not_selected', label: 'Not Selected' },
            { value: 'waitlist', label: 'Waitlist' }
          ] },
          { name: 'chosen_juz', label: 'Juz Penempatan', type: 'select', options:
            juzOptions && juzOptions.length > 0
              ? juzOptions.map(j => ({ value: j.code, label: j.name }))
              : [
                  { value: '1A', label: 'Juz 1A' }, { value: '1B', label: 'Juz 1B' },
                  { value: '28A', label: 'Juz 28A' }, { value: '28B', label: 'Juz 28B' },
                  { value: '29A', label: 'Juz 29A' }, { value: '29B', label: 'Juz 29B' },
                  { value: '30A', label: 'Juz 30A' }, { value: '30B', label: 'Juz 30B' }
                ]
          },
          { name: 'wa_phone', label: 'WhatsApp', type: 'text' },
          { name: 'telegram_phone', label: 'Telegram Phone', type: 'text' },
          { name: 'domicile', label: 'Domisili', type: 'text' },
          { name: 'address', label: 'Alamat Lengkap', type: 'textarea' },
          { name: 'birth_date', label: 'Tanggal Lahir', type: 'date' },
          { name: 'age', label: 'Usia', type: 'number' },
          { name: 'infaq_amount', label: 'Komitmen Infaq', type: 'text' },
          { name: 'timezone', label: 'Zona Waktu', type: 'text' },
          { name: 'main_time_slot', label: 'Waktu Setoran Utama', type: 'text' },
          { name: 'backup_time_slot', label: 'Waktu Setoran Cadangan', type: 'text' },
          { name: 'permission_name', label: 'Nama Pemberi Izin', type: 'text' },
          { name: 'permission_phone', label: 'No. HP Pemberi Izin', type: 'text' },
          { name: 'ready_for_team', label: 'Bersedia Masuk Tim', type: 'select', options: [
            { value: 'ready', label: 'Siap' },
            { value: 'not_ready', label: 'Belum siap' },
            { value: 'considering', label: 'Masih mempertimbangkan' },
            { value: 'infaq', label: 'Infaq bulanan' }
          ] },
          { name: 'motivation', label: 'Motivasi', type: 'textarea' },
          { name: 'questions', label: 'Pertanyaan / Harapan', type: 'textarea' },
          { name: 'understands_program', label: 'Memahami Program', type: 'checkbox' },
          { name: 'understands_commitment', label: 'Memahami Komitmen', type: 'checkbox' },
          { name: 'time_commitment', label: 'Komitmen Waktu', type: 'checkbox' },
          { name: 'tried_simulation', label: 'Mencoba Simulasi', type: 'checkbox' },
          { name: 'no_negotiation', label: 'Tidak Negosiasi', type: 'checkbox' },
          { name: 'no_travel_plans', label: 'Tidak Ada Rencana Safar', type: 'checkbox' },
          { name: 'saved_contact', label: 'Simpan Kontak', type: 'checkbox' },
          { name: 'has_permission', label: 'Punya Izin', type: 'select', options: [
            { value: 'yes', label: 'Ya, sudah diizinkan' },
            { value: 'janda', label: 'Janda (tidak memerlukan izin)' }
          ] },
          { name: 'has_telegram', label: 'Punya Telegram', type: 'checkbox' },
          { name: 'oral_total_score', label: 'Oral Score', type: 'number' },
          { name: 'written_quiz_score', label: 'Written Score', type: 'number' },
        ]}
        initialData={selectedRegistration || {}}
        onSubmit={async (formData) => {
          if (!selectedRegistration) return;
          try {
            await apiRequest(`/api/admin/tikrar/${selectedRegistration.id}`, {
              method: 'PATCH',
              body: formData,
            });
            toast.success('Pendaftaran berhasil diupdate');
            fetchTikrarData();
            setShowEditModal(false);
          } catch (error: any) {
            toast.error('Gagal mengupdate: ' + error.message);
          }
        }}
      />
    </div>
  );
}
