'use client';

import { withAhad } from '@/lib/utils/day-name';
import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import toast, { Toaster } from 'react-hot-toast';
import {
  Users,
  BookOpen,
  GraduationCap,
  FileText,
  BarChart3,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  Clock,
  Eye,
  Calendar,
  Plus,
  Edit,
  Trash2,
  X,
  ChevronDown,
  ArrowUpDown,
  Shield,
  Ban,
  LayoutGrid,
  Search,
  Filter,
  MessageSquare,
  ChevronRight,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  UserCheck,
  ClipboardList,
  Minus,
  Lock,
  ShieldCheck,
  ShieldAlert,
  Check,
  CheckCheck,
  ArrowLeft,
  LayoutList,
  Copy,
  ClipboardCheck,
  Zap
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { parseBlokField } from '@/lib/blok';
import { HalaqahSummaryTab } from './components/HalaqahSummaryTab';
import { KurikulumTab } from './components/KurikulumTab';
import { AdminRekapChatDisiplinModal } from '@/components/AdminRekapChatDisiplinModal';
import { AutoEvaluateSPModal } from '@/components/AutoEvaluateSPModal';

function Pagination({ 
  currentPage, 
  totalPages, 
  onPageChange 
}: { 
  currentPage: number; 
  totalPages: number; 
  onPageChange: (page: number) => void 
}) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-8 px-2">
      <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
        Halaman <span className="text-gray-900">{currentPage}</span> Dari <span className="text-gray-900">{totalPages}</span>
      </div>
      
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onPageChange(1)}
          disabled={currentPage === 1}
          className="p-2 rounded-xl border border-gray-100 bg-white text-gray-500 hover:text-green-900 hover:bg-green-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-sm"
          title="Halaman Pertama"
        >
          <ChevronsLeft className="w-4 h-4" />
        </button>
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="p-2 rounded-xl border border-gray-100 bg-white text-gray-500 hover:text-green-900 hover:bg-green-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-sm"
          title="Sebelumnya"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        
        <div className="flex items-center gap-1 px-2">
          {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
            let pageNum;
            if (totalPages <= 5) {
              pageNum = i + 1;
            } else if (currentPage <= 3) {
              pageNum = i + 1;
            } else if (currentPage >= totalPages - 2) {
              pageNum = totalPages - 4 + i;
            } else {
              pageNum = currentPage - 2 + i;
            }
            
            return (
              <button
                key={pageNum}
                onClick={() => onPageChange(pageNum)}
                className={cn(
                  "w-8 h-8 rounded-lg text-xs font-bold transition-all shadow-sm",
                  currentPage === pageNum 
                    ? "bg-green-900 text-white shadow-green-900/20" 
                    : "bg-white border border-gray-100 text-gray-500 hover:bg-green-50 hover:text-green-900"
                )}
              >
                {pageNum}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="p-2 rounded-xl border border-gray-100 bg-white text-gray-500 hover:text-green-900 hover:bg-green-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-sm"
          title="Selanjutnya"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          onClick={() => onPageChange(totalPages)}
          disabled={currentPage === totalPages}
          className="p-2 rounded-xl border border-gray-100 bg-white text-gray-500 hover:text-green-900 hover:bg-green-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-sm"
          title="Halaman Terakhir"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// --- Modals ---

// --- Interfaces ---

interface JurnalEntry {
  id: string;
  user_id: string;
  tanggal_jurnal: string;
  tanggal_setor: string;
  juz_code: string | null;
  blok: string | null;
  pekan: number | null;
  tashih_completed: boolean;
  rabth_completed: boolean;
  murajaah_count: number;
  simak_murattal_count: number;
  tikrar_bi_an_nadzar_completed: boolean;
  tasmi_record_count: number;
  simak_record_completed: boolean;
  tikrar_bi_al_ghaib_count: number;
  tafsir_completed: boolean;
  menulis_completed: boolean;
  total_duration_minutes: number;
  catatan_tambahan: string | null;
  created_at: string;
  updated_at: string;
  user?: {
    id: string;
    full_name: string | null;
    nama_kunyah: string | null;
    whatsapp: string | null;
    email: string | null;
    is_blacklisted?: boolean;
  };
}

interface JurnalUserEntry {
  user_id: string;
  daftar_ulang_status?: string;
  halaqah_name?: string | null;
  submitted_at?: string;
  reviewed_at?: string;
  confirmed_chosen_juz?: string | null;
  user?: {
    id: string;
    full_name: string | null;
    nama_kunyah: string | null;
    whatsapp: string | null;
    email: string | null;
    is_blacklisted?: boolean;
  };
  weekly_status: Array<{
    week_number: number;
    total_blocks: number;
    completed_blocks: number;
    is_completed: boolean;
    blocks: Array<{
      block_code: string;
      week_number: number;
      part: string;
      start_page: number;
      end_page: number;
      is_completed: boolean;
      jurnal_count: number;
    }>;
    sp_info?: {
      sp_level: number;
      status: string;
      issued_at: string;
      reason: string;
      is_blacklisted: boolean;
      sp_type?: string;
    } | null;
  }>;
  summary?: {
    total_blocks: number;
    completed_blocks: number;
    pending_blocks: number;
    completion_percentage: number;
    completion_percentage_target?: number;
    target_blocks?: number;
    current_week?: number;
  };
  jurnal_count: number;
  jurnal_records: JurnalEntry[];
  sp_summary?: {
    sp_level: number;
    week_number: number;
    issued_at: string;
    reason: string;
    is_blacklisted: boolean;
    total_active_sp: number;
    sp_type?: string;
  } | null;
}

interface TashihEntry {
  user_id: string;
  confirmed_chosen_juz: string | null;
  user?: {
    id: string;
    full_name: string | null;
    nama_kunyah: string | null;
    whatsapp: string | null;
    email: string | null;
    is_blacklisted?: boolean;
  };
  weekly_status: Array<{
    week_number: number;
    total_blocks: number;
    completed_blocks: number;
    is_completed: boolean;
    blocks: Array<{
      block_code: string;
      week_number: number;
      is_completed: boolean;
      tashih_count: number;
    }>;
  }>;
  summary: {
    total_blocks: number;
    completed_blocks: number;
    pending_blocks: number;
    completion_percentage: number;
    completion_percentage_target?: number;
    target_blocks?: number;
    current_week?: number;
  };
  has_tashih: boolean;
  tashih_records: any[];
  sp_summary?: {
    sp_level: number;
    week_number: number;
    issued_at: string;
    reason: string;
    is_blacklisted: boolean;
    total_active_sp: number;
    sp_type?: string;
  } | null;
  latest_tashih: {
    waktu_tashih: string;
    blok: string;
  } | null;
}

// --- Main Page Component ---

export default function PresensiJurnalPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-green-900"></div>
      </div>
    }>
      <PresensiJurnalContent />
    </Suspense>
  );
}

function PresensiJurnalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<'presensi' | 'jurnal' | 'sp' | 'blacklist' | 'dropout' | 'halaqah' | 'kurikulum'>('jurnal');
  const [rekapChatModalOpen, setRekapChatModalOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [jurnalEntries, setJurnalEntries] = useState<JurnalUserEntry[]>([]);
  const [tashihEntries, setTashihEntries] = useState<TashihEntry[]>([]);
  const [spEntries, setSpEntries] = useState<any[]>([]);
  const [spStats, setSpStats] = useState<any>(null);
  const [spLevelFilter, setSpLevelFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  useEffect(() => {
    setIsMounted(true);
  }, []);
  const [selectedBlok, setSelectedBlok] = useState<string>('all');
  const [rowsPerPage, setRowsPerPage] = useState<number>(20);
  const [availableBloks, setAvailableBloks] = useState<string[]>([]);
  const [currentWeek, setCurrentWeek] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pagination, setPagination] = useState<{
    totalCount: number;
    page: number;
    limit: number;
    totalPages: number;
    stats?: {
      total_active_thalibah: number;
      total_approved_thalibah: number;
      total_dropout: number;
      total_resign: number;
      total_blacklist: number;
      total_sp?: number;
      overall_avg_progress: number;
    };
  } | null>(null);
  
  const [selectedBlockRecords, setSelectedBlockRecords] = useState<{
    user: any;
    blockCode: string;
    records: any[];
    type: 'presensi' | 'jurnal';
  } | null>(null);
  
  const [isInputModalOpen, setIsInputModalOpen] = useState(false);
  const [isIssueSPModalOpen, setIsIssueSPModalOpen] = useState(false);
  const [isAutoEvaluateModalOpen, setIsAutoEvaluateModalOpen] = useState(false);
  const [spTarget, setSpTarget] = useState<{
    user: any;
    weekNumber: number;
  } | null>(null);
  const [inputTarget, setInputTarget] = useState<{
    user: any;
    blockCode: string;
    type: 'presensi' | 'jurnal';
  } | null>(null);
  const [muallimahList, setMuallimahList] = useState<any[]>([]);
  const [batchList, setBatchList] = useState<{id: string; name: string; status: string}[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');


  const handleDropout = async (thalibahId: string, batchId: string, name: string) => {
    if (!batchId) {
      toast.error('Batch tidak ditemukan untuk thalibah ini');
      return;
    }
    if (!window.confirm(`Apakah Ukhti yakin ingin melakukan Dropout (DO) pada thalibah ${name}? Ini akan memindahkan data ke Tab DO.`)) return;

    try {
      setDataLoading(true);
      const response = await fetch('/api/musyrifah/dropout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ thalibah_id: thalibahId, batch_id: batchId })
      });
      
      if (response.ok) {
        toast.success(`${name} berhasil di-DO`);
        loadData();
      } else {
        const result = await response.json();
        toast.error(result.error?.message || result.error || 'Gagal melakukan DO');
      }
    } catch (error) {
      toast.error('Terjadi kesalahan saat DO');
    } finally {
      setDataLoading(false);
    }
  };

  const handleResign = async (thalibahId: string, batchId: string, name: string) => {
    if (!batchId) {
      toast.error('Batch tidak ditemukan untuk thalibah ini');
      return;
    }
    if (!window.confirm(`Apakah Ukhti yakin thalibah ${name} Mengundurkan Diri? Ini akan mengubah status dan memindahkan data.`)) return;

    try {
      setDataLoading(true);
      const response = await fetch('/api/musyrifah/resign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ thalibah_id: thalibahId, batch_id: batchId })
      });
      
      if (response.ok) {
        toast.success(`${name} berhasil Mengundurkan Diri`);
        loadData();
      } else {
        const result = await response.json();
        toast.error(result.error?.message || result.error || 'Gagal mengubah status');
      }
    } catch (error) {
      toast.error('Terjadi kesalahan saat memproses');
    } finally {
      setDataLoading(false);
    }
  };

  const handleDeleteRecord = async (id: string, type: 'presensi' | 'jurnal') => {
    if (!window.confirm('Apakah Ukhti yakin ingin menghapus record ini? Tindakan ini tidak dapat dibatalkan.')) return;
    
    try {
      const endpoint = type === 'presensi' ? `/api/musyrifah/tashih?id=${id}` : `/api/musyrifah/jurnal?id=${id}`;
      const response = await fetch(endpoint, { method: 'DELETE' });
      
      if (response.ok) {
        toast.success('Record berhasil dihapus');
        setSelectedBlockRecords(null);
        loadData();
      } else {
        const result = await response.json();
        toast.error(result.error?.message || result.error || 'Gagal menghapus record');
      }
    } catch (error) {
      toast.error('Terjadi kesalahan saat menghapus');
    }
  };

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'jurnal' || tab === 'presensi' || tab === 'sp' || tab === 'blacklist' || tab === 'dropout' || tab === 'halaqah' || tab === 'kurikulum') {
      setActiveTab(tab as 'presensi' | 'jurnal' | 'sp' | 'blacklist' | 'dropout' | 'halaqah' | 'kurikulum');
    }
  }, [searchParams]);

  // Load batch list on mount
  useEffect(() => {
    if (user && !authLoading) {
      const loadBatches = async () => {
        try {
          const response = await fetch('/api/batches');
          if (response.ok) {
            const result = await response.json();
            const data = result.data;
            if (data && data.length > 0) {
              setBatchList(data);
              // Default ke batch open pertama jika belum dipilih
              if (!selectedBatchId) {
                const activeBatch = data.find((b: any) => b.status === 'ongoing') || data.find((b: any) => b.status === 'open') || data[0];
                if (activeBatch) setSelectedBatchId(activeBatch.id);
              }
            }
          } else {
            console.error('Error fetching batches:', await response.text());
          }
        } catch (error) {
          console.error('Error loading batches:', error);
        }
      };
      loadBatches();
    }
  }, [user, authLoading]);

  useEffect(() => {
    if (user && !authLoading && selectedBatchId) {
      loadData();
      if (activeTab === 'presensi') {
        loadMuallimah();
      }
    }
  }, [user, authLoading, activeTab, selectedBlok, spLevelFilter, currentPage, rowsPerPage, selectedBatchId]);

  // Debounced search
  useEffect(() => {
    if (!user || authLoading) return;
    
    const handler = setTimeout(() => {
      if (currentPage === 1) {
        loadData();
      } else {
        setCurrentPage(1);
      }
    }, 500);

    return () => clearTimeout(handler);
  }, [searchQuery]);

  const loadMuallimah = async () => {
    try {
      if (selectedBatchId) {
        const response = await fetch(`/api/muallimah/list?batch_id=${selectedBatchId}`);
        if (response.ok) {
          const result = await response.json();
          setMuallimahList(result.data || []);
        }
      }
    } catch (error) {
      console.error('Error loading muallimah:', error);
    }
  };

  const loadData = async () => {
    setDataLoading(true);
    try {
      const searchParam = searchQuery ? `&search=${encodeURIComponent(searchQuery)}` : '';
      const limitParam = `&limit=${rowsPerPage}`;
      const pageParam = `&page=${currentPage}`;
      
      const batchParam = selectedBatchId && selectedBatchId !== 'all' ? `&batch_id=${selectedBatchId}` : '';
      
      if (activeTab === 'sp') {
        const levelParam = spLevelFilter !== 'all' ? `&sp_level=${spLevelFilter}` : '';
        const response = await fetch(`/api/musyrifah/sp?${pageParam}${limitParam}${searchParam}${batchParam}${levelParam}`);
        if (response.ok) {
          const result = await response.json();
          const entries = result.data?.entries || [];
          const meta = result.data?.meta || null;
          const stats = result.data?.stats || null;
          
          setSpEntries(entries);
          setSpStats(stats);
          setPagination({
            totalCount: meta?.totalCount ?? entries.length,
            page: meta?.page ?? currentPage,
            limit: meta?.limit ?? rowsPerPage,
            totalPages: meta?.totalPages ?? 1,
            stats: {
              total_active_thalibah: pagination?.stats?.total_active_thalibah || 0,
              total_approved_thalibah: pagination?.stats?.total_approved_thalibah || 0,
              total_dropout: pagination?.stats?.total_dropout || 0,
              total_resign: pagination?.stats?.total_resign || 0,
              total_blacklist: pagination?.stats?.total_blacklist || 0,
              total_sp: stats?.total_sp ?? entries.length,
              overall_avg_progress: pagination?.stats?.overall_avg_progress || 0,
            }
          });
        }
      } else if (activeTab === 'jurnal' || activeTab === 'dropout' || activeTab === 'kurikulum') {
        const typeParam = activeTab === 'dropout' ? '&status=dropout&is_dropout=true' : '';
        const response = await fetch(`/api/musyrifah/jurnal?blok=${selectedBlok}${pageParam}${typeParam}${limitParam}${searchParam}${batchParam}`);
        if (response.ok) {
          const result = await response.json();
          const entries = result.data?.entries || [];
          const meta = result.data?.meta || null;
          
          setJurnalEntries(entries);
          setPagination(meta);
          
          if (result.data?.availableBloks) setAvailableBloks(result.data.availableBloks);
          if (result.data?.currentWeek) {
            setCurrentWeek(result.data.currentWeek);
          }
        }
      } else {
        const typeParam = activeTab === 'blacklist' ? '&is_blacklisted=true' : '';
        const response = await fetch(`/api/musyrifah/tashih?blok=${selectedBlok}${pageParam}${typeParam}${limitParam}${searchParam}${batchParam}`);
        if (response.ok) {
          const result = await response.json();
          const entries = result.data?.entries || [];
          const meta = result.data?.meta || null;
          
          setTashihEntries(entries);
          setPagination(meta);
          
          if (result.data?.availableBloks) setAvailableBloks(result.data.availableBloks);
          if (result.data?.currentWeek) setCurrentWeek(result.data.currentWeek);
        }
      }
    } catch (error) {
      console.error('Error loading data:', error);
      toast.error('Gagal memuat data');
    } finally {
      setDataLoading(false);
    }
  };

  const loadJurnal = async () => {
    const response = await fetch(`/api/musyrifah/jurnal?blok=${selectedBlok}&page=${currentPage}`);
    if (response.ok) {
      const result = await response.json();
      const entries = result.data?.entries || [];
      const meta = result.data?.meta || null;
      
      setJurnalEntries(entries);
      setPagination(meta);
      
      if (result.data?.availableBloks) setAvailableBloks(result.data.availableBloks);
      if (result.data?.currentWeek) {
        setCurrentWeek(result.data.currentWeek);
      }
    }
  };

  const loadTashih = async () => {
    const response = await fetch(`/api/musyrifah/tashih?blok=${selectedBlok}&page=${currentPage}`);
    if (response.ok) {
      const result = await response.json();
      const entries = result.data?.entries || [];
      const meta = result.data?.meta || null;
      
      setTashihEntries(entries);
      setPagination(meta);
      
      if (result.data?.availableBloks) setAvailableBloks(result.data.availableBloks);
      if (result.data?.currentWeek) setCurrentWeek(result.data.currentWeek);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/50 pb-20">
      <Toaster position="top-right" />
      
      {/* Header Section */}
      <div className="bg-white border border-gray-100 rounded-2xl mb-6 shadow-sm overflow-hidden">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4">
            <div className="flex items-center gap-3 sm:gap-4">
              <button
                onClick={() => router.push('/dashboard')}
                className="p-2 sm:p-2.5 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-all border border-gray-100 hover:border-gray-200 flex-shrink-0"
                title="Kembali ke Dashboard"
              >
                <ArrowLeft className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
              <div>
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-green-600 uppercase tracking-[0.2em] mb-0.5">
                  <ShieldCheck className="h-3 w-3" />
                  <span>Musyrifah Console</span>
                </div>
                <h1 className="text-lg sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
                  <span>Presensi & Jurnal</span>
                  <span className="px-2 py-0.5 rounded-lg bg-green-50 text-green-700 text-[10px] sm:text-xs font-bold border border-green-100 whitespace-nowrap">
                    Console v2.0
                  </span>
                </h1>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto justify-end">
              <Link
                href="/jurnal-harian"
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 hover:text-emerald-900 font-bold text-xs sm:text-sm border border-emerald-200/80 hover:border-emerald-300 shadow-sm transition-all active:scale-95"
                title="Buka Pratinjau Tampilan Jurnal Harian Thalibah"
              >
                <BookOpen className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                <span>📖 Pratinjau Jurnal Harian</span>
              </Link>
              <button
                onClick={() => setRekapChatModalOpen(true)}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-green-700 hover:from-emerald-700 hover:to-green-800 text-white font-bold text-xs sm:text-sm shadow-md shadow-green-900/10 hover:shadow-lg transition-all active:scale-95"
                title="Buka Template Rekap Chat WhatsApp Evaluasi Pekanan"
              >
                <MessageSquare className="w-4 h-4 flex-shrink-0" />
                <span>📋 Template Rekap Chat WA</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="max-w-[1600px] mx-auto relative z-10">
        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mb-6">
          {/* Total Thalibah (Approved) Card */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between transition-all duration-300 hover:shadow-md hover:-translate-y-1 group">
            <div className="space-y-1">
              <p className="text-xs sm:text-sm font-bold text-gray-500 tracking-tight group-hover:text-gray-900 transition-colors">
                Total Thalibah
              </p>
              <h3 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
                {pagination?.stats?.total_approved_thalibah || 0}
              </h3>
            </div>
            <div className="p-3 sm:p-4 rounded-xl text-white bg-green-500 shadow-lg shadow-green-200 transition-transform duration-300 group-hover:scale-110">
              <UserCheck className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
          </div>

          {/* Total SP Aktif Card */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('sp');
              setSpLevelFilter('all');
              setCurrentPage(1);
              router.push('/presensi-jurnal?tab=sp', { scroll: false });
            }}
            className={cn(
              "bg-white p-4 sm:p-5 rounded-2xl border shadow-sm flex items-center justify-between transition-all duration-300 hover:shadow-md hover:-translate-y-1 group text-left cursor-pointer",
              activeTab === 'sp' ? "border-amber-400 ring-2 ring-amber-400/20 bg-amber-50/20" : "border-gray-100 hover:border-amber-200"
            )}
          >
            <div className="space-y-1">
              <p className="text-xs sm:text-sm font-bold text-gray-500 tracking-tight group-hover:text-amber-800 transition-colors">
                Total SP Aktif
              </p>
              <h3 className="text-2xl sm:text-3xl font-black text-amber-600 tracking-tight">
                {pagination?.stats?.total_sp ?? spStats?.total_sp ?? 0}
              </h3>
            </div>
            <div className="p-3 sm:p-4 rounded-xl text-white bg-amber-500 shadow-lg shadow-amber-200 transition-transform duration-300 group-hover:scale-110">
              <AlertTriangle className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
          </button>

          {/* Total Blacklist Card */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between transition-all duration-300 hover:shadow-md hover:-translate-y-1 group">
            <div className="space-y-1">
              <p className="text-xs sm:text-sm font-bold text-gray-500 tracking-tight group-hover:text-gray-900 transition-colors">
                Total Blacklist
              </p>
              <h3 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
                {pagination?.stats?.total_blacklist || 0}
              </h3>
            </div>
            <div className="p-3 sm:p-4 rounded-xl text-white bg-rose-700 shadow-lg shadow-rose-200 transition-transform duration-300 group-hover:scale-110">
              <Ban className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
          </div>

          {/* Total Dropout Card */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between transition-all duration-300 hover:shadow-md hover:-translate-y-1 group">
            <div className="space-y-1">
              <p className="text-xs sm:text-sm font-bold text-gray-500 tracking-tight group-hover:text-gray-900 transition-colors">
                Total Dropout
              </p>
              <h3 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
                {pagination?.stats?.total_dropout || 0}
              </h3>
            </div>
            <div className="p-3 sm:p-4 rounded-xl text-white bg-orange-700 shadow-lg shadow-orange-200 transition-transform duration-300 group-hover:scale-110">
              <Shield className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
          </div>

          {/* Total Mengundurkan Diri Card */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center justify-between transition-all duration-300 hover:shadow-md hover:-translate-y-1 group col-span-2 lg:col-span-1">
            <div className="space-y-1">
              <p className="text-xs sm:text-sm font-bold text-gray-500 tracking-tight group-hover:text-gray-900 transition-colors">
                Total Resign
              </p>
              <h3 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
                {pagination?.stats?.total_resign || 0}
              </h3>
            </div>
            <div className="p-3 sm:p-4 rounded-xl text-white bg-gray-500 shadow-lg shadow-gray-200 transition-transform duration-300 group-hover:scale-110">
              <ClipboardList className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
          </div>
        </div>

        {/* Navigation Tabs - Smooth Horizontal Scroll on Mobile */}
        <div className="flex p-1 sm:p-1.5 bg-white shadow-sm border border-gray-100 rounded-xl sm:rounded-2xl mb-5 sm:mb-6 w-full overflow-x-auto hide-scrollbar gap-1">
          <button
            onClick={() => {
              setActiveTab('kurikulum');
              setCurrentPage(1);
              router.push('/presensi-jurnal?tab=kurikulum', { scroll: false });
            }}
            className={cn(
              "flex-shrink-0 sm:flex-1 flex items-center justify-center gap-1.5 py-2 sm:py-2.5 px-3 rounded-lg sm:rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 whitespace-nowrap",
              activeTab === 'kurikulum'
                ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
                : "text-gray-500 hover:text-amber-600 hover:bg-amber-50"
            )}
          >
            <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
            <span>Kurikulum</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('halaqah');
              setCurrentPage(1);
              router.push('/presensi-jurnal?tab=halaqah', { scroll: false });
            }}
            className={cn(
              "flex-shrink-0 sm:flex-1 flex items-center justify-center gap-1.5 py-2 sm:py-2.5 px-3 rounded-lg sm:rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 whitespace-nowrap",
              activeTab === 'halaqah'
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                : "text-gray-500 hover:text-indigo-600 hover:bg-indigo-50"
            )}
          >
            <LayoutList className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
            <span className="hidden sm:inline">Per Kelas Halaqah</span>
            <span className="sm:hidden">Halaqah</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('jurnal');
              setCurrentPage(1);
              router.push('/presensi-jurnal?tab=jurnal', { scroll: false });
            }}
            className={cn(
              "flex-shrink-0 sm:flex-1 flex items-center justify-center gap-1.5 py-2 sm:py-2.5 px-3 rounded-lg sm:rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 whitespace-nowrap",
              activeTab === 'jurnal'
                ? "bg-green-900 text-white shadow-md shadow-green-900/20"
                : "text-gray-500 hover:text-green-900 hover:bg-green-50"
            )}
          >
            <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
            <span className="hidden sm:inline">Jurnal Harian</span>
            <span className="sm:hidden">Jurnal</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('presensi');
              setCurrentPage(1);
              router.push('/presensi-jurnal?tab=presensi', { scroll: false });
            }}
            className={cn(
              "flex-shrink-0 sm:flex-1 flex items-center justify-center gap-1.5 py-2 sm:py-2.5 px-3 rounded-lg sm:rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 whitespace-nowrap",
              activeTab === 'presensi'
                ? "bg-green-900 text-white shadow-md shadow-green-900/20"
                : "text-gray-500 hover:text-green-900 hover:bg-green-50"
            )}
          >
            <UserCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
            <span className="hidden sm:inline">Presensi (Tashih)</span>
            <span className="sm:hidden">Tashih</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('sp');
              setSpLevelFilter('all');
              setCurrentPage(1);
              router.push('/presensi-jurnal?tab=sp', { scroll: false });
            }}
            className={cn(
              "flex-shrink-0 sm:flex-1 flex items-center justify-center gap-1.5 py-2 sm:py-2.5 px-3 rounded-lg sm:rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 whitespace-nowrap relative",
              activeTab === 'sp'
                ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
                : "text-gray-500 hover:text-amber-600 hover:bg-amber-50"
            )}
          >
            <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
            <span className="hidden sm:inline">Surat Peringatan (SP)</span>
            <span className="sm:hidden">SP</span>
            {(pagination?.stats?.total_sp ?? spStats?.total_sp ?? 0) > 0 && (
              <span className={cn(
                "px-1.5 py-0.2 text-[10px] font-black rounded-full ml-1",
                activeTab === 'sp' ? "bg-white text-amber-700" : "bg-amber-100 text-amber-700"
              )}>
                {pagination?.stats?.total_sp ?? spStats?.total_sp}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setActiveTab('blacklist');
              router.push('/presensi-jurnal?tab=blacklist', { scroll: false });
            }}
            className={cn(
              "flex-shrink-0 sm:flex-1 flex items-center justify-center gap-1.5 py-2 sm:py-2.5 px-3 rounded-lg sm:rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 whitespace-nowrap",
              activeTab === 'blacklist'
                ? "bg-rose-700 text-white shadow-md shadow-rose-900/20"
                : "text-gray-500 hover:text-rose-700 hover:bg-rose-50"
            )}
          >
            <Ban className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
            <span>Blacklist</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('dropout');
              router.push('/presensi-jurnal?tab=dropout', { scroll: false });
            }}
            className={cn(
              "flex-shrink-0 sm:flex-1 flex items-center justify-center gap-1.5 py-2 sm:py-2.5 px-3 rounded-lg sm:rounded-xl font-bold text-xs sm:text-sm transition-all duration-300 whitespace-nowrap",
              activeTab === 'dropout'
                ? "bg-orange-700 text-white shadow-md shadow-orange-900/20"
                : "text-gray-500 hover:text-orange-700 hover:bg-orange-50"
            )}
          >
            <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 flex-shrink-0" />
            <span className="hidden sm:inline">DO & Resign</span>
            <span className="sm:hidden">DO/Resign</span>
          </button>
        </div>

        {/* Filter & Search Headers (Only for non-halaqah/kurikulum tabs) */}
        {activeTab !== 'halaqah' && activeTab !== 'kurikulum' && (
          <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-gray-100 shadow-sm mb-6">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2.5 sm:gap-3 items-end">
              {/* Cari Thalibah - Full width on mobile */}
              <div className="col-span-2 sm:flex-1 sm:min-w-[240px] flex flex-col gap-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-1">Cari Thalibah</label>
                <div className="relative group">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 group-focus-within:text-green-900 transition-colors" />
                  <input
                    type="text"
                    placeholder="Nama Thalibah atau Kunyah..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="bg-gray-50/80 border border-gray-100 rounded-xl pl-9 pr-3 py-2 text-xs sm:text-sm font-semibold text-gray-700 w-full focus:ring-2 focus:ring-green-900/20 focus:bg-white transition-all outline-none"
                  />
                </div>
              </div>

              {/* Batch - col-span-1 on mobile */}
              <div className="col-span-1 sm:min-w-[170px] flex flex-col gap-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-1">Batch</label>
                <select
                  value={selectedBatchId}
                  onChange={(e) => {
                    setSelectedBatchId(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="bg-green-50/80 border border-green-200 text-green-900 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold w-full focus:ring-2 focus:ring-green-900/20 transition-all cursor-pointer outline-none"
                >
                  <option value="all">Semua Batch</option>
                  {batchList.map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name} {b.status === 'open' ? '(Aktif)' : b.status === 'closed' ? '(Selesai)' : `(${b.status})`}
                    </option>
                  ))}
                </select>
              </div>
              
              {/* Tampilkan - col-span-1 on mobile */}
              <div className="col-span-1 sm:min-w-[110px] flex flex-col gap-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-1">Tampilkan</label>
                <select
                  value={rowsPerPage}
                  onChange={(e) => {
                    setRowsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="bg-gray-50/80 border border-gray-100 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-gray-700 w-full focus:ring-2 focus:ring-green-900/20 focus:bg-white transition-all outline-none cursor-pointer"
                >
                  <option value={10}>10 Baris</option>
                  <option value={20}>20 Baris</option>
                  <option value={50}>50 Baris</option>
                  <option value={100}>100 Baris</option>
                </select>
              </div>

              {/* Tingkat SP / Filter Blok */}
              {activeTab === 'sp' ? (
                <div className="col-span-2 sm:col-span-1 sm:min-w-[160px] flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-1">Tingkat SP</label>
                  <select
                    value={spLevelFilter}
                    onChange={(e) => {
                      setSpLevelFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold w-full focus:ring-2 focus:ring-amber-500/20 transition-all cursor-pointer outline-none"
                  >
                    <option value="all">Semua Level ({spStats?.total_sp ?? pagination?.stats?.total_sp ?? 0})</option>
                    <option value="1">SP 1 ({spStats?.count_sp1 ?? 0})</option>
                    <option value="2">SP 2 ({spStats?.count_sp2 ?? 0})</option>
                    <option value="3">SP 3 ({spStats?.count_sp3 ?? 0})</option>
                    <option value="4">DO Sementara ({spStats?.count_do ?? 0})</option>
                    <option value="5">Blacklist ({spStats?.count_blacklist ?? 0})</option>
                  </select>
                </div>
              ) : (
                <div className="col-span-1 sm:min-w-[140px] flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-1">Filter Blok</label>
                  <select
                    value={selectedBlok}
                    onChange={(e) => {
                      setSelectedBlok(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="bg-gray-50/80 border border-gray-100 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-gray-700 w-full focus:ring-2 focus:ring-green-900/20 transition-all cursor-pointer outline-none"
                  >
                    <option value="all">Semua Blok</option>
                    {availableBloks.map(b => (
                      <option key={b} value={b}>Blok {b}</option>
                    ))}
                  </select>
                </div>
              )}

              {activeTab === 'jurnal' && (
                <div className="col-span-1 sm:min-w-[140px] flex flex-col gap-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-1">Pekan Aktif</label>
                  <div className="flex items-center bg-green-50 border border-green-100 rounded-xl h-[38px] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setCurrentWeek(w => Math.max(1, w - 1))}
                      className="px-2 h-full text-green-700 hover:bg-green-100 transition-colors text-base font-bold"
                      title="Pekan sebelumnya"
                    >‹</button>
                    <span className="flex-1 text-xs font-bold text-green-900 text-center">
                      Pekan {currentWeek}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurrentWeek(w => w + 1)}
                      className="px-2 h-full text-green-700 hover:bg-green-100 transition-colors text-base font-bold"
                      title="Pekan berikutnya"
                    >›</button>
                  </div>
                </div>
              )}

              {/* Refresh Button */}
              <div className="col-span-2 sm:col-span-1 flex justify-end">
                <button 
                  onClick={loadData}
                  className="w-full sm:w-auto p-2 sm:p-2.5 bg-gray-50 hover:bg-green-50 text-gray-600 hover:text-green-900 border border-gray-200 rounded-xl transition-all flex items-center justify-center gap-1.5"
                  title="Refresh Data"
                >
                  <ArrowUpDown className={cn("w-4 h-4 transition-transform duration-500", dataLoading && "rotate-180")} />
                  <span className="sm:hidden text-xs font-bold">Refresh Data</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="relative">
          {dataLoading ? (
             <div className="bg-white/60 backdrop-blur-md rounded-3xl p-20 flex flex-col items-center justify-center border border-white shadow-xl animate-pulse">
                <div className="w-16 h-16 border-4 border-green-900/20 border-t-green-900 rounded-full animate-spin mb-4" />
                <p className="text-green-900/60 font-bold uppercase tracking-widest text-xs">Sinkronisasi Data...</p>
             </div>
          ) : (
            <div className="space-y-6">
              {activeTab === 'kurikulum' ? (
                <KurikulumTab currentWeek={currentWeek} />
              ) : activeTab === 'halaqah' ? (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-2.5 sm:p-6">
                  <HalaqahSummaryTab batchId={selectedBatchId} />
                </div>
              ) : activeTab === 'sp' ? (
                <SPTabSimple
                  selectedBatchId={selectedBatchId}
                  entries={spEntries}
                  stats={spStats}
                  levelFilter={spLevelFilter}
                  onLevelFilterChange={(lvl) => {
                    setSpLevelFilter(lvl);
                    setCurrentPage(1);
                  }}
                  onRefresh={loadData}
                  onPageChange={setCurrentPage}
                  pagination={pagination}
                  onIssueSP={(user: any, week: number) => {
                    setSpTarget({ user, weekNumber: week });
                    setIsIssueSPModalOpen(true);
                  }}
                  onOpenAutoEvaluate={() => setIsAutoEvaluateModalOpen(true)}
                />
              ) : activeTab === 'dropout' ? (
                <JurnalTabSimple
                  selectedBatchId={selectedBatchId}
                  selectedBlok={selectedBlok} 
                  entries={jurnalEntries} 
                  currentWeek={currentWeek}
                  onRefresh={loadData}
                  onPageChange={setCurrentPage}
                  pagination={pagination}
                  onShowRecords={(user: any, blockCode: string, records: any[]) => {
                    setSelectedBlockRecords({ user, blockCode, records, type: 'jurnal' });
                  }}
                  onIssueSP={(user: any, week: number) => {
                    setSpTarget({ user, weekNumber: week });
                    setIsIssueSPModalOpen(true);
                  }}
                  onDropout={handleDropout}
                  onResign={handleResign}
                  emptyMessage="Tidak ada thalibah dalam daftar DO/Resign."
                />
              ) : activeTab === 'blacklist' ? (
                <TashihTabSimple 
                  selectedBatchId={selectedBatchId}
                  entries={tashihEntries} 
                  currentWeek={currentWeek}
                  onRefresh={loadData}
                  onPageChange={setCurrentPage}
                  pagination={pagination}
                  onShowRecords={(user: any, blockCode: string, records: any[]) => {
                    setSelectedBlockRecords({ user, blockCode, records, type: 'presensi' });
                  }}
                  onIssueSP={(user: any, week: number) => {
                    setSpTarget({ user, weekNumber: week });
                    setIsIssueSPModalOpen(true);
                  }}
                  onDropout={handleDropout}
                  onResign={handleResign}
                  emptyMessage={{
                    title: "Tidak Ada Thalibah Blacklist",
                    description: "Belum ada thalibah yang terdaftar dalam daftar hitam (blacklist)."
                  }}
                />
              ) : activeTab === 'presensi' ? (
                <TashihTabSimple 
                  selectedBatchId={selectedBatchId}
                  entries={tashihEntries} 
                  currentWeek={currentWeek}
                  onRefresh={loadData}
                  onPageChange={setCurrentPage}
                  pagination={pagination}
                  onShowRecords={(user: any, blockCode: string, records: any[]) => {
                    setSelectedBlockRecords({ user, blockCode, records, type: 'presensi' });
                  }}
                  onIssueSP={(user: any, week: number) => {
                    setSpTarget({ user, weekNumber: week });
                    setIsIssueSPModalOpen(true);
                  }}
                  onDropout={handleDropout}
                  onResign={handleResign}
                />
              ) : (
                <JurnalTabSimple
                  selectedBatchId={selectedBatchId}
                  selectedBlok={selectedBlok} 
                  entries={jurnalEntries} 
                  currentWeek={currentWeek}
                  onRefresh={loadData}
                  onPageChange={setCurrentPage}
                  pagination={pagination}
                  onShowRecords={(user: any, blockCode: string, records: any[]) => {
                    setSelectedBlockRecords({ user, blockCode, records, type: 'jurnal' });
                  }}
                  onIssueSP={(user: any, week: number) => {
                    setSpTarget({ user, weekNumber: week });
                    setIsIssueSPModalOpen(true);
                  }}
                  onDropout={handleDropout}
                  onResign={handleResign}
                />
              )}
            </div>
          )}
        </div>

        {/* Detailed Record Modal */}
        {selectedBlockRecords && (
          <div className="fixed inset-0 bg-green-900/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-fadeIn">
            <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-lg overflow-hidden border border-white animate-fadeInScale">
              <div className="bg-gradient-to-r from-green-900 to-emerald-900 p-6 text-white flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-bold">Detail {selectedBlockRecords.type === 'presensi' ? 'Tashih' : 'Jurnal'}</h3>
                  <p className="text-white/60 text-[10px] font-bold uppercase tracking-widest mt-1">
                    {selectedBlockRecords.user?.full_name} • Blok {selectedBlockRecords.blockCode}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setSelectedBlockRecords(null)}
                    className="p-2 hover:bg-white/10 rounded-full transition-all"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
              
              <div className="p-6 max-h-[60vh] overflow-y-auto scrollbar-hide space-y-4">
                {selectedBlockRecords.records.length === 0 ? (
                  <div className="text-center py-8">
                    <AlertCircle className="w-12 h-12 text-gray-200 mx-auto mb-3" />
                    <p className="text-gray-400 font-bold uppercase tracking-widest text-[10px]">Tidak ada record ditemukan</p>
                  </div>
                ) : (
                  selectedBlockRecords.records.map((record, idx) => (
                    <div key={record.id || idx} className="bg-gray-50 rounded-2xl p-5 border border-gray-100 flex justify-between items-start group">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3 h-3 text-green-700" />
                          <span className="text-xs font-bold text-gray-900">
                             {new Date(record.tanggal_setor || record.waktu_tashih || record.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })}
                          </span>
                        </div>
                        {selectedBlockRecords.type === 'presensi' ? (
                          <div className="space-y-1">
                             <div className="text-[10px] text-gray-500 font-medium">Ustadzah: <span className="font-bold text-gray-700">{record.nama_pemeriksa || '-'}</span></div>
                             {record.halaqah_names && (
                               <div className="text-[9px] text-indigo-900 bg-indigo-50/80 p-1.5 rounded-lg border border-indigo-100 font-medium">
                                 <span className="font-bold">Sesi / Halaqah: </span>{record.halaqah_names}
                               </div>
                             )}
                             <div className="text-[10px] text-gray-500 font-medium">Kesalahan: <span className="font-bold text-red-600">{record.jumlah_kesalahan_tajwid || 0}</span></div>
                             {record.catatan_tambahan && <div className="text-[10px] text-gray-500 italic mt-2 border-l-2 border-green-200 pl-2">"{record.catatan_tambahan}"</div>}
                          </div>
                        ) : (
                          <div className="space-y-1">
                             <div className="flex flex-wrap gap-1">
                                {record.rabth_completed && <span className="text-[8px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded-md font-bold uppercase">Rabth</span>}
                                {record.murajaah_count > 0 && <span className="text-[8px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-md font-bold uppercase">Murajaah</span>}
                                {record.tikrar_bi_al_ghaib_count > 0 && <span className="text-[8px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-md font-bold uppercase">Ghaib</span>}
                             </div>
                             {record.catatan_tambahan && <div className="text-[10px] text-gray-500 italic mt-2 border-l-2 border-green-200 pl-2">"{record.catatan_tambahan}"</div>}
                          </div>
                        )}
                      </div>
                      <button 
                        onClick={() => handleDeleteRecord(record.id, selectedBlockRecords.type)}
                        className="p-2.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-xl transition-all"
                        title="Hapus Record"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
              
              <div className="p-6 bg-gray-50 border-t border-gray-100 flex justify-end">
                 <button 
                  onClick={() => setSelectedBlockRecords(null)}
                  className="px-6 py-2.5 bg-white border border-gray-200 text-gray-700 rounded-xl font-bold text-xs hover:bg-gray-100 transition-all"
                 >
                   Tutup
                 </button>
              </div>
            </div>
          </div>
        )}

        {/* Admin Input Modal */}
        {isInputModalOpen && inputTarget && (
          <InputRecordModal 
            target={inputTarget}
            onClose={() => {
              setIsInputModalOpen(false);
              setInputTarget(null);
            }}
            onSuccess={() => {
              setIsInputModalOpen(false);
              setInputTarget(null);
              loadData();
            }}
            muallimahList={muallimahList}
          />
        )}

        {/* SP Issue Modal */}
        {isIssueSPModalOpen && spTarget && (
          <IssueSPModal 
            target={spTarget}
            batchId={selectedBatchId}
            onClose={() => {
              setIsIssueSPModalOpen(false);
              setSpTarget(null);
            }}
            onSuccess={() => {
              setIsIssueSPModalOpen(false);
              setSpTarget(null);
              loadData();
            }}
          />
        )}

        {/* Auto Evaluate SP Modal */}
        <AutoEvaluateSPModal
          isOpen={isAutoEvaluateModalOpen}
          onClose={() => setIsAutoEvaluateModalOpen(false)}
          batchId={selectedBatchId}
          defaultWeek={currentWeek > 1 ? currentWeek - 1 : 7}
          onSuccess={loadData}
        />

        {/* WhatsApp Weekly Evaluation Rekap Chat Modal */}
        <AdminRekapChatDisiplinModal
          isOpen={rekapChatModalOpen}
          onClose={() => setRekapChatModalOpen(false)}
          defaultBatchId={selectedBatchId}
        />
      </div>
      
      <EffectHandler 
        onOpenModal={(detail) => {
          setInputTarget(detail);
          setIsInputModalOpen(true);
        }} 
      />
      
      <style dangerouslySetInnerHTML={{ __html: `
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes fadeInScale { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        .animate-fadeIn { animation: fadeIn 0.3s ease-out forwards; }
        .animate-fadeInScale { animation: fadeInScale 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }
      `}} />
    </div>
  );
}

function EffectHandler({ onOpenModal }: { onOpenModal: (detail: any) => void }) {
  useEffect(() => {
    const handler = (e: any) => onOpenModal(e.detail);
    window.addEventListener('open-input-modal', handler);
    return () => window.removeEventListener('open-input-modal', handler);
  }, [onOpenModal]);
  return null;
}

function SPStatusBadge({ summary }: { summary: any }) {
  if (!summary) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-100">
        <CheckCircle className="w-2.5 h-2.5" />
        Aktif
      </span>
    );
  }
  
  const isBlacklist = summary.is_blacklisted === true || summary.is_blacklisted === 'true' || summary.sp_type === 'blacklist';
  const level = Number(summary.sp_level) || 1;

  if (isBlacklist) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-600 text-white text-[10px] font-bold uppercase tracking-tight shadow-sm border border-rose-700" title={summary.reason || 'Blacklisted'}>
        <Ban className="w-2.5 h-2.5" />
        Blacklisted
      </span>
    );
  }

  if (summary.sp_type === 'permanent_do') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-orange-700 text-white text-[10px] font-bold uppercase tracking-tight shadow-sm border border-orange-800" title={summary.reason || 'DO Permanen'}>
        <Shield className="w-2.5 h-2.5" />
        DO Perm{summary.week_number ? ` (P${summary.week_number})` : ''}
      </span>
    );
  }

  if (summary.sp_type === 'temporary_do') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-orange-600 text-white text-[10px] font-bold uppercase tracking-tight shadow-sm border border-orange-700" title={summary.reason || 'DO Sementara'}>
        <Shield className="w-2.5 h-2.5" />
        DO Sem{summary.week_number ? ` (P${summary.week_number})` : ''}
      </span>
    );
  }

  if (level === 3) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-red-600 text-white text-[10px] font-extrabold uppercase tracking-tight shadow-sm border border-red-700 ring-2 ring-red-200" title={`SP 3 di Pekan ${summary.week_number || '-'}${summary.reason ? `: ${summary.reason}` : ''}`}>
        <AlertTriangle className="w-2.5 h-2.5" />
        SP 3{summary.week_number ? ` (P${summary.week_number})` : ''}
      </span>
    );
  }

  if (level === 2) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500 text-white text-[10px] font-extrabold uppercase tracking-tight shadow-sm border border-amber-600 ring-2 ring-amber-200" title={`SP 2 di Pekan ${summary.week_number || '-'}${summary.reason ? `: ${summary.reason}` : ''}`}>
        <AlertTriangle className="w-2.5 h-2.5" />
        SP 2{summary.week_number ? ` (P${summary.week_number})` : ''}
      </span>
    );
  }

  if (level === 1) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-yellow-400 text-yellow-950 text-[10px] font-extrabold uppercase tracking-tight shadow-sm border border-yellow-500 ring-2 ring-yellow-200" title={`SP 1 di Pekan ${summary.week_number || '-'}${summary.reason ? `: ${summary.reason}` : ''}`}>
        <AlertTriangle className="w-2.5 h-2.5" />
        SP 1{summary.week_number ? ` (P${summary.week_number})` : ''}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-100">
      <CheckCircle className="w-2.5 h-2.5" />
      Aktif
    </span>
  );
}

// --- sub components ---

interface SPTabProps {
  selectedBatchId: string;
  entries: any[];
  stats: any;
  levelFilter: string;
  onLevelFilterChange: (lvl: string) => void;
  onRefresh: () => void;
  pagination: any;
  onPageChange: (page: number) => void;
  onIssueSP?: (user: any, week: number) => void;
  onOpenAutoEvaluate?: () => void;
}

function SPTabSimple({
  selectedBatchId,
  entries,
  stats,
  levelFilter,
  onLevelFilterChange,
  onRefresh,
  pagination,
  onPageChange,
  onIssueSP,
  onOpenAutoEvaluate
}: SPTabProps) {
  const [selectedSPModal, setSelectedSPModal] = useState<any | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const getReasonLabel = (reason: string) => {
    switch (reason) {
      case 'tidak_lapor_jurnal': return 'Tidak Lapor Jurnal (Ghaib)';
      case 'tidak_lapor_tashih': return 'Tidak Lapor Tashih';
      case 'laporan_tidak_lengkap': return 'Laporan Tidak Lengkap';
      case 'pelanggaran_adab': return 'Pelanggaran Adab/Etika';
      default: return reason || 'Tidak Memenuhi Target Evaluasi';
    }
  };

  const getCleanPhone = (phone?: string) => {
    if (!phone) return '';
    let p = phone.replace(/[^0-9]/g, '');
    if (p.startsWith('0')) p = '62' + p.substring(1);
    return p;
  };

  const generateWAText = (entry: any) => {
    const name = entry.full_name || entry.nama_kunyah || 'Ukhti';
    const level = entry.sp_level;
    const week = entry.week_number;
    const reasonText = getReasonLabel(entry.reason);
    
    let text = `*SURAT PERINGATAN (SP ${level}) - MARKAZ TIKRAR*\n\n`;
    text += `Assalamu’alaikum warahmatullah wabarakatuh, Ukhti *${name}*.\n\n`;
    text += `Semoga Ukhti selalu dalam lindungan Allah ﷻ. Kami menginformasikan bahwa berdasarkan hasil evaluasi kedisiplinan pada *Pekan ${week}*, Ukhti menerima *Surat Peringatan ke-${level} (SP${level})* dengan rincian:\n\n`;
    text += `📌 *Alasan:* ${reasonText}\n`;
    if (entry.notes) {
      text += `📝 *Catatan:* ${entry.notes}\n`;
    }
    text += `\n`;

    if (level === 1) {
      text += `Mohon Ukhti segera menuntaskan kewajiban laporan harian & setoran tashih agar hafalan tetap terjaga dan mutqin.\n\n`;
    } else if (level === 2) {
      text += `⚠️ Ini adalah *Peringatan Kedua (SP2)*. Mohon tingkatkan komitmen dan kedisiplinan agar tidak berlanjut ke SP3 (Drop Out).\n\n`;
    } else if (level >= 3) {
      if (entry.sp_type === 'permanent_do') {
        text += `🛑 Mengingat ini adalah SP3, status Ukhti dinyatakan *Drop Out Permanen* dari program ini.\n\n`;
      } else {
        text += `🛑 Mengingat ini adalah SP3, status Ukhti dinyatakan *Drop Out Sementara*. Ukhti dapat mendaftar kembali di batch berikutnya.\n\n`;
      }
    }

    text += `Jazakumullahu khayran wa barakallahu feekum.\n_Admin & Musyrifah Markaz Tikrar_`;
    return text;
  };

  const handleSendWA = (entry: any) => {
    const phone = getCleanPhone(entry.whatsapp);
    const text = generateWAText(entry);
    
    navigator.clipboard.writeText(text);
    toast.success('Format Pesan SP disalin ke clipboard!');

    if (phone) {
      const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
      window.open(url, '_blank');
    } else {
      toast('Nomor WhatsApp tidak tersedia, pesan telah disalin.', { icon: '📋' });
    }
  };

  const handleCancelSP = async (entry: any) => {
    const name = entry.full_name || 'Thalibah ini';
    if (!window.confirm(`Apakah Ukhti yakin ingin mencabut / membatalkan Surat Peringatan (SP ${entry.sp_level}) untuk ${name}?`)) {
      return;
    }

    try {
      setActionLoadingId(entry.id);
      const res = await fetch(`/api/musyrifah/sp?id=${entry.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        toast.success(`SP untuk ${name} berhasil dibatalkan`);
        onRefresh();
      } else {
        const err = await res.json();
        toast.error(err.error?.message || err.error || 'Gagal membatalkan SP');
      }
    } catch (e) {
      toast.error('Terjadi kesalahan saat membatalkan SP');
    } finally {
      setActionLoadingId(null);
    }
  };

  const filterChips = [
    { key: 'all', label: 'Semua SP', count: stats?.total_sp ?? entries.length, color: 'bg-gray-100 text-gray-700 hover:bg-gray-200' },
    { key: '1', label: 'SP 1', count: stats?.count_sp1 ?? 0, color: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-200 border-yellow-300' },
    { key: '2', label: 'SP 2', count: stats?.count_sp2 ?? 0, color: 'bg-amber-100 text-amber-800 hover:bg-amber-200 border-amber-300' },
    { key: '3', label: 'SP 3', count: stats?.count_sp3 ?? 0, color: 'bg-rose-100 text-rose-800 hover:bg-rose-200 border-rose-300' },
    { key: '5', label: 'Blacklist', count: stats?.count_blacklist ?? 0, color: 'bg-red-950 text-white hover:bg-red-900 border-red-900' },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Quick Level Filter Badges */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-1 sm:pb-0">
          <span className="text-[10px] sm:text-xs font-bold text-gray-400 uppercase tracking-wider mr-1 flex-shrink-0">Tingkat:</span>
          {filterChips.map(chip => {
            const isActive = levelFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => onLevelFilterChange(chip.key)}
                className={cn(
                  "px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border flex-shrink-0 whitespace-nowrap",
                  isActive
                    ? "bg-green-900 text-white border-green-900 shadow-md shadow-green-900/10 scale-105"
                    : `${chip.color} border-transparent`
                )}
              >
                <span>{chip.label}</span>
                <span className={cn(
                  "px-1.5 py-0.2 rounded-full text-[10px] font-black",
                  isActive ? "bg-white/20 text-white" : "bg-black/10 text-inherit"
                )}>
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
          {onOpenAutoEvaluate && (
            <button
              type="button"
              onClick={onOpenAutoEvaluate}
              className="w-full sm:w-auto px-4 py-2 bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 hover:from-amber-600 hover:to-amber-800 text-white font-black text-xs rounded-xl shadow-md shadow-amber-500/20 transition-all flex items-center justify-center gap-2 scale-100 hover:scale-[1.02] active:scale-95"
            >
              <Zap className="w-3.5 h-3.5 text-amber-100 animate-pulse" />
              <span>Auto-Evaluasi & Terbitkan SP</span>
            </button>
          )}

          <div className="text-[11px] sm:text-xs text-gray-500 font-semibold text-center sm:text-right">
            Menampilkan <strong className="text-gray-900">{entries.length}</strong> dari <strong className="text-gray-900">{pagination?.totalCount || entries.length}</strong> thalibah
          </div>
        </div>
      </div>

      {/* Main Content List / Table */}
      {entries.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 sm:p-16 text-center shadow-xl border border-gray-100">
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4 border border-emerald-100">
            <CheckCircle className="w-8 h-8 sm:w-10 sm:h-10" />
          </div>
          <h3 className="text-lg sm:text-xl font-black text-gray-900 mb-1">Alhamdulillah, Tidak Ada Surat Peringatan</h3>
          <p className="text-gray-500 text-xs sm:text-sm max-w-md mx-auto">
            {levelFilter !== 'all'
              ? `Tidak ditemukan thalibah dengan filter tingkat SP ini pada batch yang dipilih.`
              : `Seluruh thalibah pada batch ini disiplin dan belum memiliki catatan Surat Peringatan aktif.`}
          </p>
        </div>
      ) : (
        <>
          {/* MOBILE VIEW: Responsive Cards (block lg:hidden) */}
          <div className="block lg:hidden space-y-3">
            {entries.map((entry) => {
              const level = entry.sp_level || 1;
              const isDo = entry.sp_type?.includes('do') || level >= 4;
              const isBlacklist = entry.is_blacklisted || entry.sp_type === 'blacklist';
              const phoneClean = getCleanPhone(entry.whatsapp);

              return (
                <div key={entry.id} className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm space-y-3">
                  {/* Top Bar: Name & SP Level Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={cn(
                        "w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shadow-sm flex-shrink-0 text-white",
                        isBlacklist
                          ? "bg-red-950"
                          : isDo
                          ? "bg-purple-700"
                          : level === 3
                          ? "bg-rose-600"
                          : level === 2
                          ? "bg-amber-600"
                          : "bg-yellow-500 text-yellow-950"
                      )}>
                        {(entry.full_name || 'T').charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-gray-900 text-sm truncate">
                          {entry.full_name || 'Nama Tidak Tersedia'}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500">
                          {entry.confirmed_chosen_juz && (
                            <span>Juz {entry.confirmed_chosen_juz}</span>
                          )}
                          {entry.halaqah_name && (
                            <span>• {entry.halaqah_name}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <span className={cn(
                        "px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase tracking-tight shadow-xs border flex items-center gap-1",
                        isBlacklist
                          ? "bg-red-950 text-white border-red-900"
                          : isDo
                          ? "bg-purple-700 text-white border-purple-800"
                          : level === 3
                          ? "bg-rose-600 text-white border-rose-700"
                          : level === 2
                          ? "bg-amber-500 text-white border-amber-600"
                          : "bg-yellow-400 text-yellow-950 border-yellow-500"
                      )}>
                        <AlertTriangle className="w-2.5 h-2.5" />
                        {isBlacklist ? 'BLACKLIST' : isDo ? 'DROP OUT' : `SP ${level}`}
                      </span>
                      <span className="text-[10px] font-bold text-gray-500 bg-gray-100 px-1.5 py-0.2 rounded">
                        Pekan {entry.week_number || '-'}
                      </span>
                    </div>
                  </div>

                  {/* Reason & Notes */}
                  <div className="bg-gray-50/80 rounded-xl p-2.5 border border-gray-100 space-y-1">
                    <p className="font-bold text-gray-800 text-xs">
                      {getReasonLabel(entry.reason)}
                    </p>
                    {entry.notes && (
                      <p className="text-[11px] text-gray-600 italic">
                        "{entry.notes}"
                      </p>
                    )}
                  </div>

                  {/* Footer & Action Buttons */}
                  <div className="flex items-center justify-between pt-1 border-t border-gray-50 text-xs">
                    <span className={cn(
                      "px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase border",
                      entry.status === 'active'
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : "bg-gray-100 text-gray-600 border-gray-200"
                    )}>
                      {entry.status === 'active' ? 'Aktif' : 'Selesai'}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSendWA(entry)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center gap-1 border border-emerald-200"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Kirim WA</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedSPModal(entry)}
                        className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200"
                        title="Lihat Surat SP"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={actionLoadingId === entry.id}
                        onClick={() => handleCancelSP(entry)}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 disabled:opacity-50"
                        title="Batalkan SP"
                      >
                        {actionLoadingId === entry.id ? (
                          <div className="w-3.5 h-3.5 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* DESKTOP VIEW: Table (hidden lg:block) */}
          <div className="hidden lg:block bg-white rounded-3xl shadow-xl shadow-green-900/5 border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-100 text-[11px] font-black text-gray-400 uppercase tracking-wider">
                    <th className="py-4 px-6">Thalibah</th>
                    <th className="py-4 px-4 text-center">Tingkat SP & Pekan</th>
                    <th className="py-4 px-6">Alasan & Catatan</th>
                    <th className="py-4 px-4">Diterbitkan</th>
                    <th className="py-4 px-4 text-center">Status</th>
                    <th className="py-4 px-6 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {entries.map((entry) => {
                    const level = entry.sp_level || 1;
                    const isDo = entry.sp_type?.includes('do') || level >= 4;
                    const isBlacklist = entry.is_blacklisted || entry.sp_type === 'blacklist';
                    const phoneClean = getCleanPhone(entry.whatsapp);

                    return (
                      <tr key={entry.id} className="hover:bg-amber-50/20 transition-colors group">
                        {/* Thalibah Info */}
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <div className={cn(
                              "w-10 h-10 rounded-2xl flex items-center justify-center font-black text-sm shadow-sm flex-shrink-0 text-white",
                              isBlacklist
                                ? "bg-red-950"
                                : isDo
                                ? "bg-purple-700"
                                : level === 3
                                ? "bg-rose-600"
                                : level === 2
                                ? "bg-amber-600"
                                : "bg-yellow-500 text-yellow-950"
                            )}>
                              {(entry.full_name || 'T').charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-gray-900 group-hover:text-green-950 transition-colors truncate">
                                  {entry.full_name || 'Nama Tidak Tersedia'}
                                </span>
                                {entry.nama_kunyah && (
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-extrabold border border-emerald-100 whitespace-nowrap">
                                    {entry.nama_kunyah}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 mt-0.5">
                                {entry.whatsapp && (
                                  <a
                                    href={`https://wa.me/${phoneClean}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-green-700 hover:text-green-800 font-semibold hover:underline flex items-center gap-1"
                                    title="Chat WhatsApp"
                                  >
                                    <span>📱 {entry.whatsapp}</span>
                                  </a>
                                )}
                                {entry.confirmed_chosen_juz && (
                                  <span className="text-gray-400 font-medium">
                                    Juz {entry.confirmed_chosen_juz}
                                  </span>
                                )}
                                {entry.halaqah_name && (
                                  <span className="text-gray-400 font-medium">
                                    • {entry.halaqah_name}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Tingkat SP & Pekan */}
                        <td className="py-4 px-4 text-center">
                          <div className="inline-flex flex-col items-center gap-1">
                            <span className={cn(
                              "px-3 py-1 rounded-xl text-xs font-black uppercase tracking-tight shadow-sm border flex items-center gap-1",
                              isBlacklist
                                ? "bg-red-950 text-white border-red-900"
                                : isDo
                                ? "bg-purple-700 text-white border-purple-800"
                                : level === 3
                                ? "bg-rose-600 text-white border-rose-700"
                                : level === 2
                                ? "bg-amber-500 text-white border-amber-600"
                                : "bg-yellow-400 text-yellow-950 border-yellow-500"
                            )}>
                              <AlertTriangle className="w-3 h-3" />
                              {isBlacklist ? 'BLACKLIST' : isDo ? 'DROP OUT' : `SP ${level}`}
                            </span>
                            <span className="text-[11px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">
                              Pekan {entry.week_number || '-'}
                            </span>
                          </div>
                        </td>

                        {/* Alasan & Catatan */}
                        <td className="py-4 px-6 max-w-xs">
                          <div className="space-y-1">
                            <p className="font-bold text-gray-800 text-xs sm:text-sm">
                              {getReasonLabel(entry.reason)}
                            </p>
                            {entry.notes && (
                              <p className="text-xs text-gray-500 line-clamp-2 italic bg-gray-50 p-1.5 rounded-lg border border-gray-100">
                                "{entry.notes}"
                              </p>
                            )}
                            {entry.udzur_type && (
                              <div className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                                <span>Udzur: {entry.udzur_type}</span>
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Diterbitkan */}
                        <td className="py-4 px-4">
                          <div className="space-y-0.5">
                            <p className="text-xs font-bold text-gray-800">
                              {entry.issued_at
                                ? new Date(entry.issued_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
                                : '-'}
                            </p>
                            <p className="text-[11px] text-gray-400 font-medium truncate max-w-[140px]">
                              Oleh: {entry.issued_by_name || 'Admin/Musyrifah'}
                            </p>
                          </div>
                        </td>

                        {/* Status */}
                        <td className="py-4 px-4 text-center">
                          <span className={cn(
                            "px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide border",
                            entry.status === 'active'
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : entry.status === 'resolved'
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-gray-100 text-gray-600 border-gray-200"
                          )}>
                            {entry.status === 'active' ? 'Aktif' : entry.status === 'resolved' ? 'Selesai' : 'Dibatalkan'}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="py-4 px-6 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Send WhatsApp Warning */}
                            <button
                              type="button"
                              onClick={() => handleSendWA(entry)}
                              className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition-all active:scale-95 shadow-sm border border-emerald-100"
                              title="Kirim / Salin Pesan Peringatan WhatsApp"
                            >
                              <MessageSquare className="w-4 h-4" />
                            </button>

                            {/* View Official Letter */}
                            <button
                              type="button"
                              onClick={() => setSelectedSPModal(entry)}
                              className="p-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition-all active:scale-95 shadow-sm border border-indigo-100"
                              title="Lihat Surat Peringatan Resmi"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {/* Cancel / Revoke SP */}
                            <button
                              type="button"
                              disabled={actionLoadingId === entry.id}
                              onClick={() => handleCancelSP(entry)}
                              className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 transition-all active:scale-95 shadow-sm border border-rose-100 disabled:opacity-50"
                              title="Batalkan / Cabut Surat Peringatan"
                            >
                              {actionLoadingId === entry.id ? (
                                <div className="w-4 h-4 border-2 border-rose-600 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <Trash2 className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="p-4 border-t border-gray-100 bg-gray-50/50 flex justify-between items-center rounded-2xl bg-white shadow-sm border">
          <span className="text-xs text-gray-500 font-semibold">
            Halaman {pagination.page} dari {pagination.totalPages}
          </span>
          <Pagination
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={onPageChange}
          />
        </div>
      )}

      {/* Official Surat Peringatan Preview Modal */}
      {selectedSPModal && (
        <SuratPeringatanDetailModal
          entry={selectedSPModal}
          onClose={() => setSelectedSPModal(null)}
          onSendWA={() => handleSendWA(selectedSPModal)}
        />
      )}
    </div>
  );
}

function SuratPeringatanDetailModal({
  entry,
  onClose,
  onSendWA
}: {
  entry: any;
  onClose: () => void;
  onSendWA: () => void;
}) {
  const level = entry.sp_level || 1;
  const isDo = entry.sp_type?.includes('do') || level >= 4;
  const isBlacklist = entry.is_blacklisted || entry.sp_type === 'blacklist';
  const spNumber = `SP/${level}/MTI/${entry.batch_name?.replace(/[^a-zA-Z0-9]/g, '') || 'B3'}/${entry.week_number || 1}/${(entry.id || '0000').slice(0, 5).toUpperCase()}`;

  const handleCopyLetter = () => {
    const text = `SURAT PERINGATAN RESMI MARKAZ TIKRAR\nNomor: ${spNumber}\n\nKepada: ${entry.full_name || 'Thalibah'}\nTingkat: SP ${level} (Pekan ${entry.week_number})\nAlasan: ${entry.reason}\nCatatan: ${entry.notes || '-'}\nTanggal: ${new Date(entry.issued_at || Date.now()).toLocaleDateString('id-ID')}\n\nMarkaz Tikrar Indonesia`;
    navigator.clipboard.writeText(text);
    toast.success('Ringkasan surat disalin!');
  };

  return (
    <div className="fixed inset-0 bg-green-950/60 backdrop-blur-sm z-[110] flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-2xl overflow-hidden border border-white flex flex-col max-h-[90vh] animate-fadeInScale">
        {/* Header Modal */}
        <div className={cn(
          "p-6 text-white flex justify-between items-center",
          isBlacklist
            ? "bg-gradient-to-r from-red-950 to-neutral-900"
            : isDo
            ? "bg-gradient-to-r from-purple-900 to-indigo-950"
            : level === 3
            ? "bg-gradient-to-r from-rose-800 to-red-900"
            : level === 2
            ? "bg-gradient-to-r from-amber-700 to-orange-800"
            : "bg-gradient-to-r from-yellow-600 to-amber-700"
        )}>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-white/10 rounded-2xl backdrop-blur-md">
              <AlertTriangle className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight">
                {isBlacklist ? 'Surat Blacklist' : isDo ? 'Surat Drop Out' : `Surat Peringatan ke-${level} (SP${level})`}
              </h3>
              <p className="text-white/80 text-xs font-medium">
                No: {spNumber}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-full transition-colors text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Letter Body Preview */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-6 bg-amber-50/10">
          {/* Official Letterhead */}
          <div className="text-center border-b-2 border-gray-200 pb-4">
            <h2 className="text-lg sm:text-xl font-black text-green-950 tracking-wider">
              MARKAZ TIKRAR INDONESIA
            </h2>
            <p className="text-xs text-gray-500 font-semibold uppercase tracking-widest mt-0.5">
              Sistem Pembinaan Disiplin & Evaluasi Tahfidz
            </p>
          </div>

          {/* Thalibah Details Box */}
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-3">
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-gray-400 font-bold uppercase tracking-wider block">Nama Thalibah</span>
                <span className="text-gray-900 font-black text-sm">{entry.full_name || '-'}</span>
                {entry.nama_kunyah && (
                  <span className="text-emerald-700 font-semibold block text-xs">({entry.nama_kunyah})</span>
                )}
              </div>
              <div>
                <span className="text-gray-400 font-bold uppercase tracking-wider block">Target Juz & Halaqah</span>
                <span className="text-gray-800 font-bold">Juz {entry.confirmed_chosen_juz || '-'}</span>
                <span className="text-gray-500 block text-[11px]">{entry.halaqah_name || 'Halaqah Tashih'}</span>
              </div>
              <div>
                <span className="text-gray-400 font-bold uppercase tracking-wider block">Pekan Evaluasi</span>
                <span className="text-gray-900 font-extrabold text-sm">Pekan {entry.week_number || '-'}</span>
              </div>
              <div>
                <span className="text-gray-400 font-bold uppercase tracking-wider block">Tanggal Dikeluarkan</span>
                <span className="text-gray-800 font-bold">
                  {entry.issued_at
                    ? withAhad(new Date(entry.issued_at).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))
                    : '-'}
                </span>
              </div>
            </div>
          </div>

          {/* Reason & Content */}
          <div className="space-y-3 text-xs sm:text-sm text-gray-700 leading-relaxed">
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <span className="text-amber-900 font-bold block mb-1">
                ⚠️ Uraian Pelanggaran / Indikasi:
              </span>
              <p className="text-amber-950 font-semibold">
                {entry.reason === 'tidak_lapor_jurnal' ? 'Tidak Lapor Jurnal Harian (Ghaib)' :
                 entry.reason === 'tidak_lapor_tashih' ? 'Tidak Menghadiri / Melaporkan Tashih' :
                 entry.reason === 'laporan_tidak_lengkap' ? 'Laporan Jurnal / Tashih Tidak Lengkap' :
                 entry.reason}
              </p>
              {entry.notes && (
                <p className="text-amber-800 mt-2 text-xs italic bg-white/60 p-2 rounded-xl">
                  Catatan: {entry.notes}
                </p>
              )}
            </div>

            <div className="space-y-2 text-gray-600">
              <p className="font-semibold text-gray-800">Ketentuan & Tindak Lanjut:</p>
              <ul className="list-disc pl-5 space-y-1 text-xs">
                <li>Thalibah diwajibkan segera mengonfirmasi alasan udzur atau segera melengkapi kekurangan laporan pekanan kepada Musyrifah.</li>
                <li>Akumulasi 3 kali Surat Peringatan (SP 3) akan berkonsekuensi pada status <strong>Drop Out (DO)</strong> dari program Markaz Tikrar.</li>
                <li>Kedisiplinan dan istiqomah adalah syarat mutlak keberhasilan hafalan Al-Qur'an.</li>
              </ul>
            </div>
          </div>

          {/* Signature info */}
          <div className="flex justify-end pt-4 border-t border-gray-100 text-xs">
            <div className="text-center space-y-8">
              <p className="text-gray-500 font-medium">
                Penerbit Peringatan,
              </p>
              <div>
                <p className="font-black text-gray-900">
                  {entry.issued_by_name || 'Admin & Tim Kedisiplinan MTI'}
                </p>
                <p className="text-[10px] text-gray-400 font-semibold uppercase">
                  Markaz Tikrar Indonesia
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-6 bg-gray-50 border-t border-gray-100 flex flex-wrap gap-3 justify-end items-center">
          <button
            type="button"
            onClick={handleCopyLetter}
            className="px-4 py-2.5 rounded-xl bg-white border border-gray-200 text-gray-700 font-bold text-xs hover:bg-gray-100 transition-all flex items-center gap-2"
          >
            <Copy className="w-4 h-4" />
            <span>Salin Ringkasan</span>
          </button>
          
          <button
            type="button"
            onClick={onSendWA}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-900/10 transition-all flex items-center gap-2 active:scale-95"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Kirim via WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold text-xs transition-all"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

interface TashihTabProps {
  selectedBatchId: string;
  entries: TashihEntry[];
  currentWeek: number;
  onRefresh: () => void;
  onShowRecords: (user: any, blockCode: string, records: any[]) => void;
  onIssueSP: (user: any, week: number) => void;
  onDropout: (userId: string, batchId: string, name: string) => void;
  onResign: (userId: string, batchId: string, name: string) => void;
  pagination: any;
  onPageChange: (page: number) => void;
  emptyMessage?: { title: string; description: string };
}

function TashihTabSimple({ selectedBatchId, entries, currentWeek, onRefresh, onShowRecords, onIssueSP, onDropout, onResign, pagination, onPageChange, emptyMessage }: TashihTabProps) {
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  const toggleRow = (userId: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(userId)) newExpanded.delete(userId);
    else newExpanded.add(userId);
    setExpandedRows(newExpanded);
  };

  const allWeeks = Array.from(new Set(entries.flatMap(e => e.weekly_status.map(w => w.week_number)))).sort((a, b) => a - b);

  if (entries.length === 0) return (
    <div className="bg-white rounded-3xl p-16 text-center shadow-xl border border-gray-100">
      <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
        <UserCheck className="w-10 h-10 text-gray-300" />
      </div>
      <p className="text-gray-500 max-w-sm mx-auto">{emptyMessage?.description || 'Thalibah Ukhti belum memiliki catatan tashih.'}</p>
    </div>
  );

  return (
    <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
      {/* Mobile Card View (< lg) */}
      <div className="lg:hidden p-3 space-y-3">
        {entries.map((entry: any) => (
          <div key={entry.user_id} className="bg-white rounded-2xl p-3.5 border border-gray-100 shadow-sm space-y-3">
            {/* Header: User avatar + Full Name + Kunyah + WhatsApp + Juz */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-green-100 to-emerald-100 flex items-center justify-center text-green-900 font-bold shrink-0 text-sm">
                  {entry.user?.full_name?.charAt(0) || 'T'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-gray-900 truncate">{entry.user?.full_name}</div>
                  <div className="text-[10px] text-gray-400 font-medium truncate">
                    {entry.user?.nama_kunyah ? `${entry.user.nama_kunyah} • ` : ''}{entry.user?.whatsapp || '-'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-100">
                  Juz {entry.confirmed_chosen_juz || '-'}
                </span>
                <SPStatusBadge summary={entry.sp_summary} />
              </div>
            </div>

            {/* Progress Bar & Percentages */}
            <div className="bg-gray-50/70 p-2.5 rounded-xl border border-gray-100 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Progress Target</span>
                <span className={cn(
                  "font-black text-xs",
                  (entry.summary?.completion_percentage_target || 0) >= 100 ? "text-emerald-700" :
                  (entry.summary?.completion_percentage_target || 0) >= 70 ? "text-amber-600" : "text-rose-600"
                )}>
                  {entry.summary?.completion_percentage_target || 0}% <span className="text-[10px] font-normal text-gray-400">(Total: {entry.summary?.completion_percentage || 0}%)</span>
                </span>
              </div>
              <div className="h-2 bg-gray-200/70 rounded-full overflow-hidden">
                <div 
                  className={cn(
                    "h-full transition-all duration-700",
                    (entry.summary?.completion_percentage_target || 0) >= 100 ? "bg-emerald-500" :
                    (entry.summary?.completion_percentage_target || 0) >= 70 ? "bg-amber-400" : "bg-rose-500"
                  )} 
                  style={{ width: `${Math.min(100, entry.summary?.completion_percentage_target || 0)}%` }} 
                />
              </div>
            </div>

            {/* Weekly Status Bubbles on Mobile (horizontal scrollable row) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 hide-scrollbar">
              {allWeeks.map(p => {
                const wObj = entry.weekly_status?.find((w: any) => w.week_number === p);
                const weekWithSP = wObj ? {
                  ...wObj,
                  sp_info: wObj.sp_info || (entry.sp_summary?.week_number === p ? entry.sp_summary : null)
                } : (entry.sp_summary?.week_number === p ? { week_number: p, total_blocks: 0, completed_blocks: 0, sp_info: entry.sp_summary } : null);

                return (
                  <div key={p} className="flex flex-col items-center shrink-0">
                    <span className="text-[9px] font-bold text-gray-400 mb-0.5">P{p}</span>
                    <WeekBubble week={weekWithSP} />
                  </div>
                );
              })}
            </div>

            {/* Mobile Actions Toolbar */}
            <div className="flex items-center gap-1.5 pt-1 border-t border-gray-50 flex-wrap">
              {entry.user?.whatsapp && (
                <button 
                  onClick={() => {
                    const phone = entry.user.whatsapp.replace(/[^0-9]/g, '').replace(/^0/, '62');
                    const message = `Assalamu'alaikum Warahmatullahi Wabarakatuh, Ukhti *${entry.user.full_name}*.\n\nSemoga Ukhti selalu dalam penjagaan Allah ﷻ. Aamiin.\n\nSekadar menyapa dan bersilaturahmi terkait pembinaan Tilawah/Tahfizh Ukhti di Tikrar MTI.\n\nSangat senang jika kita bisa ngobrol sejenak.\n\nJazaakumullah khayran.\nBarakallahu fiikum.`;
                    window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(message)}`, '_blank');
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-600 hover:text-white transition-all text-[10px] font-bold"
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>Chat</span>
                </button>
              )}
              <button 
                onClick={() => onIssueSP({ ...entry.user, sp_summary: entry.sp_summary }, currentWeek)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-600 hover:text-white transition-all font-bold text-[10px]"
              >
                <AlertTriangle className="w-3 h-3" />
                <span>SP</span>
              </button>
              <button
                onClick={() => onDropout(entry.user_id, selectedBatchId || '', entry.user?.full_name || 'Thalibah')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-700 hover:text-white transition-all font-bold text-[10px]"
              >
                <Shield className="w-3 h-3" />
                <span>DO</span>
              </button>
              <button
                onClick={() => onResign(entry.user_id, selectedBatchId || '', entry.user?.full_name || 'Thalibah')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-50 text-gray-700 border border-gray-200 hover:bg-gray-700 hover:text-white transition-all font-bold text-[10px]"
              >
                <ClipboardList className="w-3 h-3" />
                <span>Resign</span>
              </button>
              <button 
                onClick={() => toggleRow(entry.user_id)} 
                className={cn(
                  "flex-1 flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg transition-all border font-bold text-[10px]",
                  expandedRows.has(entry.user_id)
                    ? "bg-green-600 text-white border-green-700"
                    : "bg-green-50 text-green-700 border-green-200 hover:bg-green-600 hover:text-white"
                )}
              >
                {expandedRows.has(entry.user_id) ? <ChevronDown className="w-3.5 h-3.5 rotate-180" /> : <Eye className="w-3 h-3" />}
                <span>{expandedRows.has(entry.user_id) ? 'Tutup' : 'Lihat'}</span>
              </button>
            </div>

            {/* Expanded weekly blocks on mobile */}
            {expandedRows.has(entry.user_id) && (
              <div className="pt-2 border-t border-gray-100 space-y-2.5">
                {entry.weekly_status.slice(0, 10).map((week: any) => (
                  <div key={week.week_number} className="bg-gray-50/70 rounded-xl p-2.5 border border-gray-100">
                    <div className="flex justify-between items-center mb-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold text-gray-500 uppercase">Pekan {week.week_number}</span>
                        {week.sp_info && (
                          <span className={cn(
                            "px-1.5 py-0.2 rounded text-[8px] font-black uppercase text-white",
                            week.sp_info.sp_level === 3 ? "bg-red-600" : week.sp_info.sp_level === 2 ? "bg-amber-500" : "bg-yellow-500"
                          )}>
                            SP {week.sp_info.sp_level}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-bold text-green-700">{week.completed_blocks}/4</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {week.blocks.map((block: any, blockIdx: number) => {
                        const todayDay = new Date().getDay() || 7;
                        const currentWeekNum = entry.summary?.current_week || 1;
                        const isLocked = !block.is_completed && (week.week_number > currentWeekNum || (week.week_number === currentWeekNum && todayDay < (blockIdx + 1)));

                        return (
                          <button 
                            key={block.block_code} 
                            disabled={isLocked}
                            onClick={() => {
                              if (isLocked) return;
                              const records = entry.tashih_records ? entry.tashih_records.filter((r: any) => {
                                const bloks = parseBlokField(r.blok);
                                return bloks.includes(block.block_code);
                              }) : [];
                              if (block.is_completed) {
                                onShowRecords(entry.user, block.block_code, records);
                              } else {
                                window.dispatchEvent(new CustomEvent('open-input-modal', { detail: { user: entry.user, blockCode: block.block_code, type: 'presensi' } }));
                              }
                            }}
                            className={cn(
                              "p-1.5 rounded-lg border text-center transition-all flex flex-col items-center justify-center min-h-[42px] font-bold shadow-xs",
                              block.is_completed 
                                ? "bg-green-600 border-green-700 text-white" 
                                : isLocked
                                  ? "bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed"
                                  : block.tashih_count > 0
                                    ? "bg-yellow-400 border-yellow-500 text-yellow-950"
                                    : "bg-red-500 border-red-600 text-white"
                            )}
                          >
                            <div className="text-[10px] font-bold">{block.block_code?.startsWith("H") ? block.block_code.slice(1) : block.block_code}</div>
                            <div className="text-[7px] uppercase">{block.is_completed ? 'Sudah' : (isLocked ? 'Lock' : 'Input')}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Desktop Table View (>= lg) */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-100">
          <thead>
            <tr className="bg-gray-50/50">
              <th className="px-6 py-4 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest cursor-pointer hover:text-green-900 transition-colors group">
                <div className="flex items-center gap-1">
                  Thalibah
                  <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </th>
              <th className="px-6 py-4 text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest">Status / SP</th>
              <th className="px-6 py-4 text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest">Juz</th>
              <th className="px-6 py-4 text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest">Progress</th>
              {allWeeks.map(p => (
                <th key={p} className="px-4 py-4 text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest border-l border-gray-100/50">P{p}</th>
              ))}
              <th className="px-6 py-4 text-right text-[10px] font-bold text-gray-400 uppercase tracking-widest">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {entries.map((entry: any) => (
              <React.Fragment key={entry.user_id}>
                <tr className={cn("hover:bg-green-50/30 transition-colors group", expandedRows.has(entry.user_id) && "bg-green-50/20")}>
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-100 to-emerald-100 flex items-center justify-center text-green-900 font-bold">
                        {entry.user?.full_name?.charAt(0) || 'T'}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-gray-900">{entry.user?.full_name}</div>
                        <div className="flex flex-col leading-tight">
                          <div className="text-[10px] text-gray-400 font-medium tracking-tighter">
                            {entry.user?.nama_kunyah} • {entry.user?.whatsapp || '-'}
                          </div>
                          {entry.user?.email && (
                            <div className="text-[9px] text-gray-300 font-medium truncate max-w-[150px]" title={entry.user.email}>
                              {entry.user.email}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-5 text-center">
                    <SPStatusBadge summary={entry.sp_summary} />
                  </td>
                  <td className="px-6 py-5 text-center">
                    <div className="flex flex-col items-center gap-2">
                       <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-100">
                         {entry.confirmed_chosen_juz || '-'}
                       </span>
                       {entry.user?.whatsapp && (
                        <button 
                          onClick={() => {
                            const phone = entry.user.whatsapp.replace(/[^0-9]/g, '').replace(/^0/, '62');
                            const message = `Assalamu'alaikum Warahmatullahi Wabarakatuh, Ukhti *${entry.user.full_name}*.\n\nSemoga Ukhti selalu dalam penjagaan Allah ﷻ. Aamiin.\n\nSekadar menyapa dan bersilaturahmi terkait pembinaan Tilawah/Tahfizh Ukhti di Tikrar MTI.\n\nSangat senang jika kita bisa ngobrol sejenak.\n\nJazaakumullah khayran.\nBarakallahu fiikum.`;
                            
                            window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(message)}`, '_blank');
                          }}
                          className="flex items-center gap-1.5 px-2 py-1 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-all shadow-sm text-[9px] font-bold uppercase tracking-tighter border border-emerald-700 w-full justify-center"
                          title="Hubungi Thalibah via WhatsApp"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>Chat</span>
                        </button>
                       )}
                    </div>
                  </td>
                  <td className="px-6 py-5 text-center">
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="flex flex-col items-center leading-none">
                         <div className={cn(
                            "text-base font-black leading-none",
                            (entry.summary?.completion_percentage_target || 0) >= 100 ? "text-emerald-700" :
                            (entry.summary?.completion_percentage_target || 0) >= 70 ? "text-amber-600" : "text-rose-600"
                         )}>
                            {entry.summary?.completion_percentage_target || 0}%
                         </div>
                         <div className="text-[9px] font-bold text-gray-400 uppercase tracking-tighter mt-1">Target</div>
                      </div>
                      <div className="w-16 h-2 bg-gray-100 rounded-full overflow-hidden shadow-inner border border-gray-200/50">
                        <div 
                            className={cn(
                               "h-full transition-all duration-700",
                               (entry.summary?.completion_percentage_target || 0) >= 100 ? "bg-emerald-500" :
                               (entry.summary?.completion_percentage_target || 0) >= 70 ? "bg-amber-400" : "bg-rose-500"
                            )} 
                            style={{ width: `${entry.summary?.completion_percentage_target || 0}%` }} 
                        />
                      </div>
                      <div className="text-[10px] font-medium text-gray-400 italic">
                         Total: {entry.summary?.completion_percentage || 0}%
                      </div>
                    </div>
                  </td>
                  {allWeeks.map(p => {
                    const wObj = entry.weekly_status?.find((w: any) => w.week_number === p);
                    const weekWithSP = wObj ? {
                      ...wObj,
                      sp_info: wObj.sp_info || (entry.sp_summary?.week_number === p ? entry.sp_summary : null)
                    } : (entry.sp_summary?.week_number === p ? { week_number: p, total_blocks: 0, completed_blocks: 0, sp_info: entry.sp_summary } : null);

                    return (
                      <td key={p} className="px-4 py-5 text-center border-l border-gray-50/50">
                        <WeekBubble week={weekWithSP} />
                      </td>
                    );
                  })}
                  <td className="px-6 py-5 text-right">
                    <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => onIssueSP({ ...entry.user, sp_summary: entry.sp_summary }, currentWeek)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-600 hover:text-white transition-all shadow-sm font-bold text-[10px] uppercase tracking-wider"
                          title="Terbitkan Surat Peringatan (SP)"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span className="inline">SP</span>
                        </button>
                        <button
                          onClick={() => onDropout(entry.user_id, selectedBatchId || '', entry.user?.full_name || 'Thalibah')}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-700 hover:text-white transition-all shadow-sm font-bold text-[10px] uppercase tracking-wider"
                          title="Lakukan Dropout (DO)"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          <span className="inline">DO</span>
                        </button>
                        <button
                          onClick={() => onResign(entry.user_id, selectedBatchId || '', entry.user?.full_name || 'Thalibah')}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-50 text-gray-700 border border-gray-200 hover:bg-gray-700 hover:text-white transition-all shadow-sm font-bold text-[10px] uppercase tracking-wider"
                          title="Tandai Mengundurkan Diri"
                        >
                          <ClipboardList className="w-3.5 h-3.5" />
                          <span className="inline">Resign</span>
                        </button>
                        <button 
                           onClick={() => toggleRow(entry.user_id)} 
                          className={cn(
                              "flex items-center gap-2 px-3 py-1.5 rounded-xl transition-all shadow-sm border font-bold text-[10px] uppercase tracking-wider",
                              expandedRows.has(entry.user_id)
                                 ? "bg-green-600 text-white border-green-700"
                                 : "bg-green-50 text-green-700 border-green-200 hover:bg-green-600 hover:text-white"
                          )}
                        >
                          {expandedRows.has(entry.user_id) ? <ChevronDown className="w-4 h-4 rotate-180" /> : <Eye className="w-3.5 h-3.5" />}
                          <span>{expandedRows.has(entry.user_id) ? 'Tutup' : 'Lihat'}</span>
                        </button>
                    </div>
                  </td>
                </tr>
                {expandedRows.has(entry.user_id) && (
                  <tr>
                    <td colSpan={allWeeks.length + 5} className="px-6 py-8 bg-gray-50/50">
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        {entry.weekly_status.slice(0, 10).map((week: any) => (
                          <div key={week.week_number} className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                             <div className="flex justify-between items-center mb-4 border-b border-gray-50 pb-2">
                                <div className="flex items-center gap-1.5">
                                  <h4 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Pekan {week.week_number}</h4>
                                  {week.sp_info && (
                                    <span className={cn(
                                      "px-1.5 py-0.5 rounded text-[8px] font-black uppercase text-white shadow-xs",
                                      week.sp_info.sp_level === 3 ? "bg-red-600" : week.sp_info.sp_level === 2 ? "bg-amber-500" : "bg-yellow-500"
                                    )} title={`SP ${week.sp_info.sp_level}: ${week.sp_info.reason || ''}`}>
                                      SP {week.sp_info.sp_level}
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] font-bold text-green-700">{week.completed_blocks}/4</span>
                             </div>
                             <div className="grid grid-cols-4 gap-2">
                                 {week.blocks.map((block: any, blockIdx: number) => {
                                   const todayDay = new Date().getDay() || 7;
                                   const currentWeekNum = entry.summary?.current_week || 1;
                                   const isLocked = !block.is_completed && (week.week_number > currentWeekNum || (week.week_number === currentWeekNum && todayDay < (blockIdx + 1)));

                                   return (
                                   <button 
                                     key={block.block_code} 
                                     disabled={isLocked}
                                     onClick={() => {
                                       if (isLocked) return;
                                       const records = entry.tashih_records.filter((r: any) => {
                                         const bloks = parseBlokField(r.blok);
                                         return bloks.includes(block.block_code);
                                       });
                                       if (block.is_completed) {
                                         onShowRecords(entry.user, block.block_code, records);
                                       } else {
                                         window.dispatchEvent(new CustomEvent('open-input-modal', { detail: { user: entry.user, blockCode: block.block_code, type: 'presensi' } }));
                                       }
                                     }}
                                     className={cn(
                                       "p-2 rounded-xl border-2 text-center transition-all flex flex-col items-center justify-center min-h-[50px] shadow-sm font-bold",
                                       block.is_completed 
                                         ? "bg-green-600 border-green-700 text-white hover:bg-green-700" 
                                         : isLocked
                                           ? "bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed"
                                           : block.tashih_count > 0
                                             ? "bg-yellow-400 border-yellow-500 text-yellow-950 hover:bg-yellow-500"
                                             : "bg-red-500 border-red-600 text-white hover:bg-red-600"
                                     )}
                                   >
                                       <div className="text-xs font-bold">{block.block_code?.startsWith("H") ? block.block_code.slice(1) : block.block_code}</div>
                                       <div className="text-[8px] uppercase">{block.is_completed ? 'Sudah' : (isLocked ? 'Locked' : 'Input')}</div>
                                   </button>
                                   );
                                 })}
                             </div>
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {(pagination?.totalCount > 0) && (
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-gray-50/30 border-t border-gray-100">
          <Pagination 
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={onPageChange}
          />
          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest text-center mt-2">
            Total {pagination.totalCount} Thalibah
          </div>
        </div>
      )}
    </div>
  );
}

interface JurnalTabProps {
  entries: JurnalUserEntry[];
  currentWeek: number;
  onRefresh: () => void;
  onShowRecords: (user: any, blockCode: string, records: any[]) => void;
  onIssueSP: (user: any, week: number) => void;
  onDropout: (userId: string, batchId: string, name: string) => void;
  onResign: (userId: string, batchId: string, name: string) => void;
  pagination: any;
  onPageChange: (page: number) => void;
  emptyMessage?: string;
  selectedBatchId?: string;
  selectedBlok?: string;
}

// --- Hijri date helpers for reminder template ---
const HIJRI_MONTHS = [
  'Muharram', 'Safar', 'Rabiulawal', 'Rabiulakhir',
  'Jumadilawal', 'Jumadilakhir', 'Rajab', 'Syakban',
  'Ramadan', 'Syawal', 'Zulkaidah', 'Zulhijah'
];

const HARI_NAMES = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function toHijriReminder(date: Date): { day: number; month: number; year: number } {
  const Y = date.getFullYear();
  const M = date.getMonth() + 1;
  const D = date.getDate();
  const JD = Math.floor((1461 * (Y + 4800 + Math.floor((M - 14) / 12))) / 4) +
    Math.floor((367 * (M - 2 - 12 * Math.floor((M - 14) / 12))) / 12) -
    Math.floor((3 * Math.floor((Y + 4900 + Math.floor((M - 14) / 12)) / 100)) / 4) +
    D - 32075;
  const l = JD - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  const l2 = l - 10631 * n + 354;
  const j = Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
    Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
  const l3 = l2 - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const hMonth = Math.floor((24 * l3) / 709);
  const hDay = l3 - Math.floor((709 * hMonth) / 24);
  const hYear = 30 * n + j - 30;
  return { day: hDay, month: hMonth, year: hYear };
}

function formatReminderDate(date: Date): string {
  const dayName = HARI_NAMES[date.getDay()];
  const day = date.getDate();
  const month = BULAN_NAMES[date.getMonth()];
  const year = date.getFullYear();
  const h = toHijriReminder(date);
  const hijriMonth = HIJRI_MONTHS[h.month - 1] || '';
  return `${dayName}, ${day} ${month} ${year} / ${h.day} ${hijriMonth} ${h.year} H`;
}

function JurnalTabSimple({ entries, currentWeek, onRefresh, onShowRecords, onIssueSP, onDropout, onResign, pagination, onPageChange, emptyMessage, selectedBatchId, selectedBlok }: JurnalTabProps) {
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [reminderCopied, setReminderCopied] = useState(false);
  const [isGeneratingReminder, setIsGeneratingReminder] = useState(false);
  const [appreciationCopied, setAppreciationCopied] = useState(false);
  const [isGeneratingAppreciation, setIsGeneratingAppreciation] = useState(false);

  const toggleRow = (userId: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(userId)) newExpanded.delete(userId);
    else newExpanded.add(userId);
    setExpandedRows(newExpanded);
  };

  const allWeeks = Array.from(new Set(entries.flatMap(e => e.weekly_status.map(w => w.week_number)))).sort((a, b) => a - b);

  if (entries.length === 0) return (
    <div className="bg-white rounded-3xl p-16 text-center shadow-xl border border-gray-100">
      <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
        <BookOpen className="w-10 h-10 text-gray-300" />
      </div>
      <h3 className="text-xl font-bold text-gray-900 mb-2">{emptyMessage || 'Belum ada jurnal.'}</h3>
    </div>
  );

  // Generate reminder chat template
  const generateReminderChat = async () => {
    setIsGeneratingReminder(true);
    try {
      const batchParam = selectedBatchId ? `&batch_id=${selectedBatchId}` : '';
      const blokParam = selectedBlok ? `&blok=${selectedBlok}` : '';
      // Fetch all thalibah data (limit 1000 to ensure we get everything across pages)
      const response = await fetch(`/api/musyrifah/jurnal?limit=1000${blokParam}${batchParam}`);
      let fullEntries: typeof entries = entries;
      if (response.ok) {
        const result = await response.json();
        if (result.data?.entries) {
          fullEntries = result.data.entries;
        }
      }

      const today = new Date();
      const dateStr = formatReminderDate(today);
      
      // Find thalibah who have NOT completed all blocks up to currentWeek
      const incompleteThalibah = fullEntries.filter(entry => {
        if (!entry.user?.full_name) return false;
        if (entry.user?.is_blacklisted) return false;
        const targetCompletion = entry.summary?.completion_percentage_target || 0;
        return targetCompletion < 100;
      });

      // Group thalibah by halaqah
      const grouped = incompleteThalibah.reduce((acc, entry) => {
        const halaqah = entry.halaqah_name || 'Tanpa Halaqah';
        if (!acc[halaqah]) acc[halaqah] = [];
        acc[halaqah].push(entry);
        return acc;
      }, {} as Record<string, typeof incompleteThalibah>);

      const toProperCase = (str: string) => {
        if (!str) return '';
        return str.toLowerCase().replace(/(^\w|\s\w|-\w|\.\w|,\s*\w)/g, (letter) => letter.toUpperCase());
      };

      const namesList = incompleteThalibah.length > 0
        ? Object.entries(grouped)
            .map(([halaqah, thalibahs]) => {
              const halaqahAvg = Math.round(thalibahs.reduce((sum, t) => sum + (t.summary?.completion_percentage_target || 0), 0) / thalibahs.length);
              return { halaqah, thalibahs, halaqahAvg };
            })
            .sort((a, b) => a.halaqahAvg - b.halaqahAvg)
            .map(({ halaqah, thalibahs, halaqahAvg }) => {
              let halaqahTitle = halaqah;
              if (halaqah !== 'Tanpa Halaqah') {
                if (halaqahTitle.includes('|')) {
                  const parts = halaqahTitle.split('|').map(p => p.trim());
                  let left = parts[0];
                  let right = parts.slice(1).join(' | ');
                  right = right.replace(/ustadzah\s+/i, '').trim();
                  halaqahTitle = `${left} | Ustadzah ${toProperCase(right)}`;
                } else {
                  halaqahTitle = halaqahTitle.replace(/halaqah\s+/i, '').replace(/ustadzah\s+/i, '').trim();
                  halaqahTitle = `Halaqah Ustadzah ${toProperCase(halaqahTitle)}`;
                }
              }

              let str = `*${halaqahTitle}* (Rata-rata: ${halaqahAvg}%)\n`;
              str += thalibahs.map(e => {
                const phoneStr = e.user?.whatsapp ? e.user.whatsapp.replace(/[^0-9]/g, '') : '';
                const phone = phoneStr ? `wa.me/${phoneStr.startsWith('0') ? '62' + phoneStr.substring(1) : phoneStr}` : 'No HP tidak tersedia';
                const juz = e.confirmed_chosen_juz ? `Juz ${e.confirmed_chosen_juz}` : 'Juz tidak tersedia';
                const name = toProperCase(e.user?.full_name || 'Thalibah');
                const progress = e.summary?.completion_percentage_target || 0;
                
                let emoji = '🚨';
                if (progress >= 100) emoji = '✅';
                else if (progress >= 75) emoji = '🔋';
                else if (progress >= 50) emoji = '⏳';
                else if (progress >= 25) emoji = '⚠️';
                else if (progress > 0) emoji = '⚠️';

                return `${emoji} ${name} | ${juz} | ${progress}% | ${phone}`;
              }).join('\n');
              return str;
            }).join('\n\n')
        : '_(Semua thalibah sudah lengkap, Alhamdulillah!)_';

      const template = `╔❀◎🎓◎❀════════════════╗
 🔸𝗠𝗔𝗥𝗞𝗔𝗭 𝗧𝗜𝗞𝗥𝗔𝗥 𝗜𝗡𝗗𝗢𝗡𝗘𝗦𝗜𝗔🔸
╚════════════════❀◎🎓◎❀╝

*REMINDER LAPORAN KURIKULUM HARIAN TIKRAR*
${dateStr}

السلام عليكم ورحمة الله وبركاته

Thalibah yang sudah menyelesaikan kurikulum harian H1a-d/H11a-d harap segera mengisi laporan Jurnal di web pada link berikut
➡️ https://markaztikrar.id/login  

Pengisian laporan jurnal paling lambat hari Ahad pukul 00.00. Bagi yang tidak menyelesaikan kurikulum atau laporan jurnal lengkap sampai H1d/H11d maka akan kami kenakan SP1 pada hari Senin melalui personal chat.

*Thalibah yang belum lengkap laporannya per hari ini:*

${namesList}

Keterangan:
✅ 100% (Selesai, Barakallah!)
🔋 75% (Hampir penuh)
⏳ 50% (Sedang proses)
⚠️ 25% (Baru sedikit, ayo semangat!)
🚨 0% (Belum lapor sama sekali)

✨ _"Sesungguhnya amalan yang paling dicintai oleh Allah adalah amalan yang terus-menerus (istiqamah) walaupun sedikit." (HR. Muslim)_
Mari Ukhti, kita perbarui semangat dan niat kita. Sedikit demi sedikit, insya Allah target pekan ini bisa diselesaikan dengan baik! 🔥

Semoga Allah mudahkan 
Barakallahufiikunna..
━━━━━━━━━━━━━━━━❁❁
𝗠𝗔𝗥𝗞𝗔𝗭 𝗧𝗜𝗞𝗥𝗔𝗥 𝗜𝗡𝗗𝗢𝗡𝗘𝗦𝗜𝗔

📱 *MTI OFFICIAL : 08138884240*
🔗 *Tap Lynk : https://lynk.id/markaztikrar.id*`;

      navigator.clipboard.writeText(template).then(() => {
        setReminderCopied(true);
        toast.success(`Template reminder berhasil disalin! (${incompleteThalibah.length} thalibah belum lengkap)`);
        setTimeout(() => setReminderCopied(false), 3000);
      }).catch(() => {
        toast.error('Gagal menyalin. Coba lagi.');
      });
    } catch (error) {
      console.error('Failed to generate reminder chat:', error);
      toast.error('Gagal membuat template reminder');
    } finally {
      setIsGeneratingReminder(false);
    }
  };

  // Generate appreciation chat template
  const generateAppreciationChat = async () => {
    setIsGeneratingAppreciation(true);
    try {
      const batchParam = selectedBatchId ? `&batch_id=${selectedBatchId}` : '';
      const blokParam = selectedBlok ? `&blok=${selectedBlok}` : '';
      const response = await fetch(`/api/musyrifah/jurnal?limit=1000${blokParam}${batchParam}`);
      let fullEntries: typeof entries = entries;
      if (response.ok) {
        const result = await response.json();
        if (result.data?.entries) {
          fullEntries = result.data.entries;
        }
      }

      const today = new Date();
      const dateStr = formatReminderDate(today);
      
      const completeThalibah = fullEntries.filter(entry => {
        if (!entry.user?.full_name) return false;
        if (entry.user?.is_blacklisted) return false;
        const targetCompletion = entry.summary?.completion_percentage_target || 0;
        return targetCompletion >= 100;
      });

      const grouped = completeThalibah.reduce((acc, entry) => {
        const halaqah = entry.halaqah_name || 'Tanpa Halaqah';
        if (!acc[halaqah]) acc[halaqah] = [];
        acc[halaqah].push(entry);
        return acc;
      }, {} as Record<string, typeof completeThalibah>);

      const toProperCase = (str: string) => {
        if (!str) return '';
        return str.toLowerCase().replace(/(^\w|\s\w|-\w|\.\w|,\s*\w)/g, (letter) => letter.toUpperCase());
      };

      const namesList = completeThalibah.length > 0
        ? Object.entries(grouped).map(([halaqah, thalibahs]) => {
            let halaqahTitle = halaqah;
            if (halaqah !== 'Tanpa Halaqah') {
              if (halaqahTitle.includes('|')) {
                const parts = halaqahTitle.split('|').map(p => p.trim());
                let left = parts[0];
                let right = parts.slice(1).join(' | ');
                right = right.replace(/ustadzah\s+/i, '').trim();
                halaqahTitle = `${left} | Ustadzah ${toProperCase(right)}`;
              } else {
                halaqahTitle = halaqahTitle.replace(/halaqah\s+/i, '').replace(/ustadzah\s+/i, '').trim();
                halaqahTitle = `Halaqah Ustadzah ${toProperCase(halaqahTitle)}`;
              }
            }

            let str = `*${halaqahTitle}*\n`;
            str += thalibahs.map(e => {
              const phoneStr = e.user?.whatsapp ? e.user.whatsapp.replace(/[^0-9]/g, '') : '';
              const phone = phoneStr ? `wa.me/${phoneStr.startsWith('0') ? '62' + phoneStr.substring(1) : phoneStr}` : 'No HP tidak tersedia';
              const juz = e.confirmed_chosen_juz ? `Juz ${e.confirmed_chosen_juz}` : 'Juz tidak tersedia';
              const name = toProperCase(e.user?.full_name || 'Thalibah');
              return `✅ ${name} | ${juz} | 100% | ${phone}`;
            }).join('\n');
            return str;
          }).join('\n\n')
        : '_(Belum ada thalibah yang lengkap 100% pekan ini)_';

      const template = `╔❀◎🎓◎❀════════════════╗
 🔸𝗠𝗔𝗥𝗞𝗔𝗭 𝗧𝗜𝗞𝗥𝗔𝗥 𝗜𝗡𝗗𝗢𝗡𝗘𝗦𝗜𝗔🔸
╚════════════════❀◎🎓◎❀╝

*APRESIASI LAPORAN JURNAL PEKANAN TIKRAR*
${dateStr}

السلام عليكم ورحمة الله وبركاته

Masya Allah, berikut adalah daftar Thalibah yang *telah menyetorkan laporan jurnal 100% dengan tuntas* pada pekan ini:

${namesList}

Keterangan:
✅ 100% (Tuntas)

✨ _Maa syaa Allah_, _barakallahu fiikunna_ kepada seluruh Ukhti yang telah menjaga istiqamahnya pekan ini. Semoga Allah senantiasa menjaga semangat kita dan menjadikan hafalan Al-Qur'an sebagai penolong di hari kiamat kelak. Aamiin. 🏆

Tetap semangat untuk pekan-pekan berikutnya!

━━━━━━━━━━━━━━━━❁❁
𝗠𝗔𝗥𝗞𝗔𝗭 𝗧𝗜𝗞𝗥𝗔𝗥 𝗜𝗡𝗗𝗢𝗡𝗘𝗦𝗜𝗔

📱 *MTI OFFICIAL : 08138884240*
🔗 *Tap Lynk : https://lynk.id/markaztikrar.id*`;

      navigator.clipboard.writeText(template).then(() => {
        setAppreciationCopied(true);
        toast.success(`Template apresiasi berhasil disalin! (${completeThalibah.length} thalibah tuntas 100%)`);
        setTimeout(() => setAppreciationCopied(false), 3000);
      }).catch(() => {
        toast.error('Gagal menyalin. Coba lagi.');
      });
    } catch (error) {
      console.error('Failed to generate appreciation chat:', error);
      toast.error('Gagal membuat template apresiasi');
    } finally {
      setIsGeneratingAppreciation(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
      {/* Reminder Chat Template Button */}
      <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-emerald-50/50 border-b border-emerald-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-emerald-800">📋 Template Chat Pekanan</p>
          <p className="text-[10px] text-emerald-600 mt-0.5">Salin template WA untuk reminder yang belum tuntas, dan apresiasi untuk yang sudah 100%.</p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap sm:flex-nowrap">
          <button
            onClick={generateReminderChat}
            disabled={isGeneratingReminder}
            className={cn(
              "flex-1 sm:flex-initial flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm border whitespace-nowrap",
              isGeneratingReminder ? "opacity-50 cursor-not-allowed bg-gray-100 text-gray-500 border-gray-200" :
              reminderCopied
                ? "bg-amber-600 text-white border-amber-700"
                : "bg-white text-amber-700 border-amber-200 hover:bg-amber-600 hover:text-white hover:border-amber-700"
            )}
          >
            {isGeneratingReminder ? (
              <>
                <div className="w-3.5 h-3.5 rounded-full border-2 border-amber-600 border-t-transparent animate-spin"></div>
                <span>Memuat...</span>
              </>
            ) : reminderCopied ? (
              <>
                <Check className="w-3.5 h-3.5" /> <span>Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" /> <span>Copy Reminder (&lt;100%)</span>
              </>
            )}
          </button>

          <button
            onClick={generateAppreciationChat}
            disabled={isGeneratingAppreciation}
            className={cn(
              "flex-1 sm:flex-initial flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm border whitespace-nowrap",
              isGeneratingAppreciation ? "opacity-50 cursor-not-allowed bg-gray-100 text-gray-500 border-gray-200" :
              appreciationCopied
                ? "bg-emerald-600 text-white border-emerald-700"
                : "bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-600 hover:text-white hover:border-emerald-700"
            )}
          >
            {isGeneratingAppreciation ? (
              <>
                <div className="w-3.5 h-3.5 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin"></div>
                <span>Memuat...</span>
              </>
            ) : appreciationCopied ? (
              <>
                <Check className="w-3.5 h-3.5" /> <span>Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" /> <span>Copy Apresiasi (100%)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Card View (< lg) */}
      <div className="lg:hidden p-3 space-y-3">
        {entries.map((entry: any) => (
          <div key={entry.user_id} className="bg-white rounded-2xl p-3.5 border border-gray-100 shadow-sm space-y-3">
            {/* Header: User avatar + Full Name + Kunyah + WhatsApp + Juz */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-green-100 to-emerald-100 flex items-center justify-center text-green-900 font-bold shrink-0 text-sm">
                  {entry.user?.full_name?.charAt(0) || 'T'}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-gray-900 truncate">{entry.user?.full_name}</div>
                  <div className="text-[10px] text-gray-400 font-medium truncate">
                    {entry.user?.nama_kunyah ? `${entry.user.nama_kunyah} • ` : ''}{entry.user?.whatsapp || '-'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-100">
                  Juz {entry.confirmed_chosen_juz || '-'}
                </span>
                <SPStatusBadge summary={entry.sp_summary} />
              </div>
            </div>

            {/* Progress Bar & Percentages */}
            <div className="bg-gray-50/70 p-2.5 rounded-xl border border-gray-100 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Progress Target</span>
                <span className={cn(
                  "font-black text-xs",
                  (entry.summary?.completion_percentage_target || 0) >= 100 ? "text-emerald-700" :
                  (entry.summary?.completion_percentage_target || 0) >= 70 ? "text-amber-600" : "text-rose-600"
                )}>
                  {entry.summary?.completion_percentage_target || 0}% <span className="text-[10px] font-normal text-gray-400">(Total: {entry.summary?.completion_percentage || 0}%)</span>
                </span>
              </div>
              <div className="h-2 bg-gray-200/70 rounded-full overflow-hidden">
                <div 
                  className={cn(
                    "h-full transition-all duration-700",
                    (entry.summary?.completion_percentage_target || 0) >= 100 ? "bg-emerald-500" :
                    (entry.summary?.completion_percentage_target || 0) >= 70 ? "bg-amber-400" : "bg-rose-500"
                  )} 
                  style={{ width: `${Math.min(100, entry.summary?.completion_percentage_target || 0)}%` }} 
                />
              </div>
            </div>

            {/* Weekly Status Bubbles on Mobile (horizontal scrollable row) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5 hide-scrollbar">
              {allWeeks.map(p => {
                const wObj = entry.weekly_status?.find((w: any) => w.week_number === p);
                const weekWithSP = wObj ? {
                  ...wObj,
                  sp_info: wObj.sp_info || (entry.sp_summary?.week_number === p ? entry.sp_summary : null)
                } : (entry.sp_summary?.week_number === p ? { week_number: p, total_blocks: 0, completed_blocks: 0, sp_info: entry.sp_summary } : null);

                return (
                  <div key={p} className="flex flex-col items-center shrink-0">
                    <span className="text-[9px] font-bold text-gray-400 mb-0.5">P{p}</span>
                    <WeekBubbleJurnal week={weekWithSP} />
                  </div>
                );
              })}
            </div>

            {/* Mobile Actions Toolbar */}
            <div className="flex items-center gap-1.5 pt-1 border-t border-gray-50 flex-wrap">
              {entry.user?.whatsapp && entry.summary?.completed_blocks < entry.summary?.total_blocks && (
                <button 
                  onClick={() => {
                    const missingBlocks: string[] = [];
                    entry.weekly_status.forEach((w: any) => {
                      if (w.week_number !== currentWeek) return;
                      w.blocks.forEach((b: any) => {
                        if (!b.is_completed) missingBlocks.push(b.block_code);
                      });
                    });

                    if (missingBlocks.length === 0) {
                      toast.error('Semua blok pada pekan aktif sudah dilaporkan');
                      return;
                    }

                    const phone = entry.user.whatsapp.replace(/[^0-9]/g, '').replace(/^0/, '62');
                    const message = `Assalamu'alaikum Warahmatullahi Wabarakatuh, Ukhti *${entry.user.full_name}*.\n\nSemoga Ukhti selalu dalam penjagaan Allah ﷻ. Aamiin.\n\nSekadar mengingatkan untuk laporan *Jurnal Harian Tikrar*.\n\nBerdasarkan data hari ini, beberapa blok berikut pada pekan aktif *belum dilaporkan* (Pekan ${currentWeek}):\n👉 *${missingBlocks.slice(0, 15).join(', ')}${missingBlocks.length > 15 ? ' ...' : ''}*\n\nMohon segera dilengkapi ya Ukhti, karena batas waktu laporan adalah setiap *Ahad pukul 24.00 WIB*.\n\nJazaakumullah khayran.\nBarakallahu fiikum.`;
                    
                    window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(message)}`, '_blank');
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-600 hover:text-white transition-all text-[10px] font-bold"
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>Chat</span>
                </button>
              )}
              <button 
                onClick={() => onIssueSP({ ...entry.user, sp_summary: entry.sp_summary }, currentWeek)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-600 hover:text-white transition-all font-bold text-[10px]"
              >
                <AlertTriangle className="w-3 h-3" />
                <span>SP</span>
              </button>
              <button
                onClick={() => onDropout(entry.user_id, selectedBatchId || '', entry.user?.full_name || 'Thalibah')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-700 hover:text-white transition-all font-bold text-[10px]"
              >
                <Shield className="w-3 h-3" />
                <span>DO</span>
              </button>
              <button
                onClick={() => onResign(entry.user_id, selectedBatchId || '', entry.user?.full_name || 'Thalibah')}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gray-50 text-gray-700 border border-gray-200 hover:bg-gray-700 hover:text-white transition-all font-bold text-[10px]"
              >
                <ClipboardList className="w-3 h-3" />
                <span>Resign</span>
              </button>
              <button 
                onClick={() => toggleRow(entry.user_id)} 
                className={cn(
                  "flex-1 flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg transition-all border font-bold text-[10px]",
                  expandedRows.has(entry.user_id)
                    ? "bg-green-600 text-white border-green-700"
                    : "bg-green-50 text-green-700 border-green-200 hover:bg-green-600 hover:text-white"
                )}
              >
                {expandedRows.has(entry.user_id) ? <ChevronDown className="w-3.5 h-3.5 rotate-180" /> : <Eye className="w-3 h-3" />}
                <span>{expandedRows.has(entry.user_id) ? 'Tutup' : 'Lihat'}</span>
              </button>
            </div>

            {/* Expanded weekly blocks on mobile */}
            {expandedRows.has(entry.user_id) && (
              <div className="pt-2 border-t border-gray-100 space-y-2.5">
                {entry.weekly_status.map((week: any) => (
                  <div key={week.week_number} className="bg-gray-50/70 rounded-xl p-2.5 border border-gray-100">
                    <div className="flex justify-between items-center mb-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold text-gray-500 uppercase">Pekan {week.week_number}</span>
                        {week.sp_info && (
                          <span className={cn(
                            "px-1.5 py-0.2 rounded text-[8px] font-black uppercase text-white",
                            week.sp_info.sp_level === 3 ? "bg-red-600" : week.sp_info.sp_level === 2 ? "bg-amber-500" : "bg-yellow-500"
                          )}>
                            SP {week.sp_info.sp_level}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {week.blocks.map((block: any, blockIdx: number) => {
                        const todayDay = new Date().getDay() || 7;
                        const currentWeekNum = entry.summary?.current_week || 1;
                        const isLocked = !block.is_completed && (week.week_number > currentWeekNum || (week.week_number === currentWeekNum && todayDay < (blockIdx + 1)));

                        return (
                          <button 
                            key={block.block_code} 
                            disabled={isLocked}
                            onClick={() => {
                              if (isLocked) return;
                              const records = entry.jurnal_records ? entry.jurnal_records.filter((r: any) => {
                                return parseBlokField(r.blok).includes(block.block_code);
                              }) : [];
                              if (block.is_completed) {
                                onShowRecords(entry.user, block.block_code, records);
                              } else {
                                window.dispatchEvent(new CustomEvent('open-input-modal', { detail: { user: entry.user, blockCode: block.block_code, type: 'jurnal' } }));
                              }
                            }}
                            className={cn(
                              "p-1.5 rounded-lg border text-center transition-all flex flex-col items-center justify-center min-h-[42px] font-bold shadow-xs",
                              block.is_completed 
                                ? "bg-green-600 border-green-700 text-white" 
                                : isLocked
                                  ? "bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed"
                                  : block.jurnal_count > 0
                                    ? "bg-yellow-400 border-yellow-500 text-yellow-950"
                                    : "bg-red-500 border-red-600 text-white"
                            )}
                          >
                            <div className="text-[10px] font-bold">{block.block_code?.startsWith("H") ? block.block_code.slice(1) : block.block_code}</div>
                            <div className="text-[7px] uppercase">{block.is_completed ? 'Sudah' : (isLocked ? 'Lock' : 'Input')}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Desktop Table View (>= lg) */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-100">
          <thead>
            <tr className="bg-gray-50/50">
              <th className="px-6 py-4 text-left text-[10px] font-bold text-gray-400 uppercase tracking-widest cursor-pointer hover:text-green-900 transition-colors group">
                <div className="flex items-center gap-1">
                  Thalibah
                  <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </th>
              <th className="px-6 py-4 text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest">Status / SP</th>
              <th className="px-6 py-4 text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest">Juz</th>
              <th className="px-6 py-4 text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest">Progress</th>
              {allWeeks.map(p => (
                <th key={p} className="px-4 py-4 text-center text-[10px] font-bold text-gray-400 uppercase tracking-widest border-l border-gray-100/50">P{p}</th>
              ))}
              <th className="px-6 py-4 text-right text-[10px] font-bold text-gray-400 uppercase tracking-widest">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {entries.map((entry: any) => (
              <React.Fragment key={entry.user_id}>
                <tr className={cn("hover:bg-green-50/30 transition-colors group", expandedRows.has(entry.user_id) && "bg-green-50/20")}>
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center text-green-900 font-bold">
                        {entry.user?.full_name?.charAt(0) || 'T'}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-gray-900">{entry.user?.full_name}</div>
                        <div className="flex flex-col leading-tight">
                          <div className="text-[10px] text-gray-400 font-medium tracking-tighter">
                            {entry.user?.nama_kunyah} • {entry.user?.whatsapp || '-'}
                          </div>
                          {entry.user?.email && (
                            <div className="text-[9px] text-gray-300 font-medium truncate max-w-[150px]" title={entry.user.email}>
                              {entry.user.email}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-5 text-center">
                    <SPStatusBadge summary={entry.sp_summary} />
                  </td>
                  <td className="px-6 py-5 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-100">
                        {entry.confirmed_chosen_juz || '-'}
                      </span>
                      {entry.user?.whatsapp && entry.summary?.completed_blocks < entry.summary?.total_blocks && (
                        <button 
                          onClick={() => {
                            const missingBlocks: string[] = [];
                            entry.weekly_status.forEach((w: any) => {
                              if (w.week_number !== currentWeek) return;
                              
                              w.blocks.forEach((b: any) => {
                                if (!b.is_completed) missingBlocks.push(b.block_code);
                              });
                            });

                            if (missingBlocks.length === 0) {
                              toast.error('Semua blok pada pekan aktif sudah dilaporkan');
                              return;
                            }

                            const phone = entry.user.whatsapp.replace(/[^0-9]/g, '').replace(/^0/, '62');
                            const message = `Assalamu'alaikum Warahmatullahi Wabarakatuh, Ukhti *${entry.user.full_name}*.\n\nSemoga Ukhti selalu dalam penjagaan Allah ﷻ. Aamiin.\n\nSekadar mengingatkan untuk laporan *Jurnal Harian Tikrar*.\n\nBerdasarkan data hari ini, beberapa blok berikut pada pekan aktif *belum dilaporkan* (Pekan ${currentWeek}):\n👉 *${missingBlocks.slice(0, 15).join(', ')}${missingBlocks.length > 15 ? ' ...' : ''}*\n\nMohon segera dilengkapi ya Ukhti, karena batas waktu laporan adalah setiap *Ahad pukul 24.00 WIB*.\n\nJazaakumullah khayran.\nBarakallahu fiikum.`;
                            
                            window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(message)}`, '_blank');
                          }}
                          className="flex items-center gap-1.5 px-2 py-1 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-all shadow-sm text-[9px] font-bold uppercase tracking-tighter border border-emerald-700 w-full justify-center"
                          title="Kirim Pengingat WhatsApp"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>Chat</span>
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-5 text-center">
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="flex flex-col items-center leading-none">
                         <div className={cn(
                            "text-base font-black leading-none",
                            (entry.summary?.completion_percentage_target || 0) >= 100 ? "text-emerald-700" :
                            (entry.summary?.completion_percentage_target || 0) >= 70 ? "text-amber-600" : "text-rose-600"
                         )}>
                            {entry.summary?.completion_percentage_target || 0}%
                         </div>
                         <div className="text-[9px] font-bold text-gray-400 uppercase tracking-tighter mt-1">Target</div>
                      </div>
                      <div className="w-16 h-2 bg-gray-100 rounded-full overflow-hidden shadow-inner border border-gray-200/50">
                        <div 
                           className={cn(
                              "h-full transition-all duration-700",
                              (entry.summary?.completion_percentage_target || 0) >= 100 ? "bg-emerald-500" :
                              (entry.summary?.completion_percentage_target || 0) >= 70 ? "bg-amber-400" : "bg-rose-500"
                           )} 
                           style={{ width: `${entry.summary?.completion_percentage_target || 0}%` }} 
                        />
                      </div>
                      <div className="text-[10px] font-medium text-gray-400 italic">
                         Total: {entry.summary?.completion_percentage || 0}%
                      </div>
                    </div>
                  </td>
                  {allWeeks.map(p => {
                    const wObj = entry.weekly_status?.find((w: any) => w.week_number === p);
                    const weekWithSP = wObj ? {
                      ...wObj,
                      sp_info: wObj.sp_info || (entry.sp_summary?.week_number === p ? entry.sp_summary : null)
                    } : (entry.sp_summary?.week_number === p ? { week_number: p, total_blocks: 0, completed_blocks: 0, sp_info: entry.sp_summary } : null);

                    return (
                      <td key={p} className="px-4 py-5 text-center border-l border-gray-50/50">
                        <WeekBubbleJurnal week={weekWithSP} />
                      </td>
                    );
                  })}
                  <td className="px-6 py-5 text-right">
                    <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => onIssueSP({ ...entry.user, sp_summary: entry.sp_summary }, currentWeek)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-600 hover:text-white transition-all shadow-sm font-bold text-[10px] uppercase tracking-wider"
                          title="Terbitkan Surat Peringatan (SP)"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span className="inline">SP</span>
                        </button>
                        <button
                          onClick={() => onDropout(entry.user_id, selectedBatchId || '', entry.user?.full_name || 'Thalibah')}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 text-orange-700 border border-orange-200 hover:bg-orange-700 hover:text-white transition-all shadow-sm font-bold text-[10px] uppercase tracking-wider"
                          title="Lakukan Dropout (DO)"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          <span className="inline">DO</span>
                        </button>
                        <button
                          onClick={() => onResign(entry.user_id, selectedBatchId || '', entry.user?.full_name || 'Thalibah')}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-50 text-gray-700 border border-gray-200 hover:bg-gray-700 hover:text-white transition-all shadow-sm font-bold text-[10px] uppercase tracking-wider"
                          title="Tandai Mengundurkan Diri"
                        >
                          <ClipboardList className="w-3.5 h-3.5" />
                          <span className="inline">Resign</span>
                        </button>
                        <button 
                           onClick={() => toggleRow(entry.user_id)} 
                          className={cn(
                              "flex items-center gap-2 px-3 py-1.5 rounded-xl transition-all shadow-sm border font-bold text-[10px] uppercase tracking-wider",
                              expandedRows.has(entry.user_id)
                                 ? "bg-green-600 text-white border-green-700"
                                 : "bg-green-50 text-green-700 border-green-200 hover:bg-green-600 hover:text-white"
                          )}
                       >
                         {expandedRows.has(entry.user_id) ? <ChevronDown className="w-4 h-4 rotate-180" /> : <Eye className="w-3.5 h-3.5" />}
                         <span>{expandedRows.has(entry.user_id) ? 'Tutup' : 'Lihat'}</span>
                       </button>
                    </div>
                  </td>
                </tr>
                {expandedRows.has(entry.user_id) && (
                  <tr>
                    <td colSpan={allWeeks.length + 5} className="px-6 py-8 bg-gray-50/50">
                      <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
                         <h4 className="text-xs font-bold text-gray-900 mb-6 flex items-center gap-2">
                            <LayoutGrid className="w-4 h-4 text-green-900" />
                            Detail Jurnal Harian
                         </h4>
                         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
                            {entry.weekly_status.map((week: any) => (
                               <div key={week.week_number} className="space-y-3">
                                  <div className="flex justify-between items-center border-b border-gray-50 pb-2">
                                     <div className="flex items-center gap-1.5">
                                       <span className="text-[10px] font-bold text-gray-400 uppercase">Pekan {week.week_number}</span>
                                       {week.sp_info && (
                                         <span className={cn(
                                           "px-1.5 py-0.5 rounded text-[8px] font-black uppercase text-white shadow-xs",
                                           week.sp_info.sp_level === 3 ? "bg-red-600" : week.sp_info.sp_level === 2 ? "bg-amber-500" : "bg-yellow-500"
                                         )} title={`SP ${week.sp_info.sp_level}: ${week.sp_info.reason || ''}`}>
                                           SP {week.sp_info.sp_level}
                                         </span>
                                       )}
                                     </div>
                                  </div>
                                  <div className="grid grid-cols-4 gap-2">
                                     {week.blocks.map((block: any, blockIdx: number) => {
                                        const todayDay = new Date().getDay() || 7;
                                        const currentWeekNum = entry.summary?.current_week || 1;
                                        const isLocked = !block.is_completed && (week.week_number > currentWeekNum || (week.week_number === currentWeekNum && todayDay < (blockIdx + 1)));
                                        
                                        return (
                                         <button 
                                            key={block.block_code} 
                                            disabled={isLocked}
                                            onClick={() => {
                                              if (isLocked) return;
                                              const records = entry.jurnal_records.filter((r: any) => {
                                                return parseBlokField(r.blok).includes(block.block_code);
                                              });
                                              if (block.is_completed) {
                                                onShowRecords(entry.user, block.block_code, records);
                                              } else {
                                                window.dispatchEvent(new CustomEvent('open-input-modal', { detail: { user: entry.user, blockCode: block.block_code, type: 'jurnal' } }));
                                              }
                                            }}
                                            className={cn(
                                               "p-2 rounded-xl border-2 transition-all flex flex-col items-center justify-center min-h-[50px] shadow-sm font-bold",
                                               block.is_completed 
                                                 ? "bg-green-600 border-green-700 text-white hover:bg-green-700" 
                                                 : isLocked
                                                   ? "bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed"
                                                   : block.jurnal_count > 0
                                                     ? "bg-yellow-400 border-yellow-500 text-yellow-950 hover:bg-yellow-500"
                                                     : "bg-red-500 border-red-600 text-white hover:bg-red-600"
                                            )}
                                         >
                                           <div className="text-[10px] mb-1 font-bold opacity-90">{block.block_code?.startsWith("H") ? block.block_code.slice(1) : block.block_code}</div>
                                           <div className="text-[8px] font-bold uppercase">{block.is_completed ? 'Sudah' : (isLocked ? 'Locked' : 'Input')}</div>
                                         </button>
                                        );
                                     })}
                                  </div>
                               </div>
                            ))}
                         </div>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {(pagination?.totalCount > 0) && (
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-gray-50/30 border-t border-gray-100">
          <Pagination 
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={onPageChange}
          />
          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-widest text-center mt-2">
            Total {pagination.totalCount} Thalibah
          </div>
        </div>
      )}

    </div>
  );
}

function WeekBubble({ week }: any) {
  if (!week) return <div className="w-5 h-5 rounded-full bg-gray-50 border border-gray-100 mx-auto" />;
  const pct = (week.total_blocks && week.total_blocks > 0) ? (week.completed_blocks / week.total_blocks) * 100 : 0;
  const hasSP = Boolean(week.sp_info);
  const isBlacklist = week.sp_info?.is_blacklisted === true || week.sp_info?.is_blacklisted === 'true' || week.sp_info?.sp_type === 'blacklist';
  const spLevel = Number(week.sp_info?.sp_level) || 1;
  const spType = week.sp_info?.sp_type;

  return (
    <div className="relative inline-flex flex-col items-center justify-center group/bubble">
      <div 
        className={cn(
          "relative w-5 h-5 rounded-full mx-auto overflow-hidden border transition-all group-hover/bubble:scale-110",
          hasSP ? "ring-2 ring-rose-500 ring-offset-1 shadow-md" : "",
          pct === 0 
            ? "bg-red-500 border-red-600" 
            : pct === 100 
              ? "bg-green-600 border-green-700" 
              : "border-yellow-500 shadow-sm"
        )}
        style={pct > 0 && pct < 100 ? { 
          background: `conic-gradient(#16a34a 0% ${pct}%, #facc15 ${pct}% 100%)` 
        } : {}}
      >
        {week.is_completed && <div className="absolute inset-0 flex items-center justify-center"><CheckCircle className="w-3.5 h-3.5 text-white shadow-sm" /></div>}
      </div>

      {hasSP && (
        <span 
          className={cn(
            "mt-1 px-1 py-0.5 rounded text-[8px] font-black leading-none uppercase tracking-tighter shadow-xs border whitespace-nowrap cursor-help",
            isBlacklist
              ? "bg-rose-700 text-white border-rose-800"
              : spType?.includes('do')
                ? "bg-orange-700 text-white border-orange-800"
                : spLevel === 3
                  ? "bg-red-600 text-white border-red-700 animate-pulse"
                  : spLevel === 2
                    ? "bg-amber-500 text-white border-amber-600"
                    : "bg-yellow-400 text-yellow-950 border-yellow-500"
          )}
          title={`Pekan ${week.week_number}: ${isBlacklist ? 'Blacklist' : spType?.includes('do') ? 'Dropout (DO)' : `Dapat SP ${spLevel}`}${week.sp_info?.reason ? ` - ${week.sp_info.reason}` : ''}`}
        >
          {isBlacklist ? 'BL' : spType?.includes('do') ? 'DO' : `SP${spLevel}`}
        </span>
      )}
    </div>
  );
}

function WeekBubbleJurnal({ week }: any) {
  if (!week) return <div className="w-5 h-5 rounded-full bg-gray-50 border border-gray-100 mx-auto" />;
  const pct = (week.total_blocks && week.total_blocks > 0) ? (week.completed_blocks / week.total_blocks) * 100 : 0;
  const hasSP = Boolean(week.sp_info);
  const isBlacklist = week.sp_info?.is_blacklisted === true || week.sp_info?.is_blacklisted === 'true' || week.sp_info?.sp_type === 'blacklist';
  const spLevel = Number(week.sp_info?.sp_level) || 1;
  const spType = week.sp_info?.sp_type;

  return (
    <div className="relative inline-flex flex-col items-center justify-center group/bubble">
      <div 
        className={cn(
          "relative w-5 h-5 rounded-full mx-auto overflow-hidden border transition-all group-hover/bubble:scale-110",
          hasSP ? "ring-2 ring-rose-500 ring-offset-1 shadow-md" : "",
          pct === 0 
            ? "bg-red-500 border-red-600" 
            : pct === 100 
              ? "bg-green-600 border-green-700" 
              : "border-yellow-500 shadow-sm"
        )}
        style={pct > 0 && pct < 100 ? { 
          background: `conic-gradient(#16a34a 0% ${pct}%, #facc15 ${pct}% 100%)` 
        } : {}}
      >
        {week.is_completed && <div className="absolute inset-0 flex items-center justify-center"><CheckCircle className="w-3.5 h-3.5 text-white shadow-sm" /></div>}
      </div>

      {hasSP && (
        <span 
          className={cn(
            "mt-1 px-1 py-0.5 rounded text-[8px] font-black leading-none uppercase tracking-tighter shadow-xs border whitespace-nowrap cursor-help",
            isBlacklist
              ? "bg-rose-700 text-white border-rose-800"
              : spType?.includes('do')
                ? "bg-orange-700 text-white border-orange-800"
                : spLevel === 3
                  ? "bg-red-600 text-white border-red-700 animate-pulse"
                  : spLevel === 2
                    ? "bg-amber-500 text-white border-amber-600"
                    : "bg-yellow-400 text-yellow-950 border-yellow-500"
          )}
          title={`Pekan ${week.week_number}: ${isBlacklist ? 'Blacklist' : spType?.includes('do') ? 'Dropout (DO)' : `Dapat SP ${spLevel}`}${week.sp_info?.reason ? ` - ${week.sp_info.reason}` : ''}`}
        >
          {isBlacklist ? 'BL' : spType?.includes('do') ? 'DO' : `SP${spLevel}`}
        </span>
      )}
    </div>
  );
}

function InputRecordModal({ target, onClose, onSuccess, muallimahList }: any) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [tashihData, setTashihData] = useState({
    lokasi: 'mti' as 'mti' | 'luar',
    lokasiDetail: '',
    ustadzahId: '',
    ustadzahName: '',
    jumlahKesalahanTajwid: 0,
    masalahTajwid: [] as string[],
    catatanTambahan: '',
    tanggalTashih: new Date().toISOString().slice(0, 10)
  });

  const [jurnalData, setJurnalData] = useState({
    tanggalSetor: new Date().toISOString().slice(0, 10),
    rabthCompleted: false,
    murajaahCompleted: false,
    simakMurattalCompleted: false,
    tikrarBiAnNadzarCompleted: false,
    tasmiRecordCompleted: false,
    simakRecordCompleted: false,
    tikrarBiAlGhaibCompleted: false,
    tafsirCompleted: false,
    menulisCompleted: false,
    catatanTambahan: ''
  });

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (target.type === 'presensi') {
        const response = await fetch('/api/musyrifah/tashih', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: target.user.id,
            blok: target.blockCode,
            lokasi: tashihData.lokasi,
            lokasi_detail: tashihData.lokasiDetail,
            ustadzah_id: tashihData.ustadzahId === 'manual' ? null : (tashihData.ustadzahId || null),
            nama_pemeriksa: tashihData.ustadzahName,
            jumlah_kesalahan_tajwid: tashihData.jumlahKesalahanTajwid,
            masalah_tajwid: tashihData.masalahTajwid,
            catatan_tambahan: tashihData.catatanTambahan,
            waktu_tashih: new Date(tashihData.tanggalTashih).toISOString()
          })
        });
        const result = await response.json();
        if (response.ok) { 
          toast.success('Berhasil menyimpan tashih'); 
          onSuccess(); 
        } else {
          const errorMsg = typeof result.error === 'object' ? (result.error.message || result.error.code) : result.error;
          toast.error(errorMsg || 'Gagal menyimpan tashih');
        }
      } else {
        const response = await fetch('/api/musyrifah/jurnal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user_id: target.user.id,
            blok: target.blockCode,
            tanggal_setor: new Date(jurnalData.tanggalSetor).toISOString(),
            tashih_completed: true,
            rabth_completed: jurnalData.rabthCompleted,
            murajaah_count: jurnalData.murajaahCompleted ? 1 : 0,
            simak_murattal_count: jurnalData.simakMurattalCompleted ? 1 : 0,
            tikrar_bi_an_nadzar_completed: jurnalData.tikrarBiAnNadzarCompleted,
            tasmi_record_count: jurnalData.tasmiRecordCompleted ? 1 : 0,
            simak_record_completed: jurnalData.simakRecordCompleted,
            tikrar_bi_al_ghaib_count: jurnalData.tikrarBiAlGhaibCompleted ? 1 : 0,
            tafsir_completed: jurnalData.tafsirCompleted,
            menulis_completed: jurnalData.menulisCompleted,
            catatan_tambahan: jurnalData.catatanTambahan
          })
        });
        const result = await response.json();
        if (response.ok) { 
          toast.success('Berhasil menyimpan jurnal'); 
          onSuccess(); 
        } else {
          const errorMsg = typeof result.error === 'object' ? (result.error.message || result.error.code) : result.error;
          toast.error(errorMsg || 'Gagal menyimpan jurnal');
        }
      }
    } catch (error: any) { 
      console.error('Input Error:', error);
      toast.error('Terjadi kesalahan sistem'); 
    }
    finally { setIsSubmitting(false); }
  };

  const toggleMasalahTajwid = (id: string) => {
    setTashihData(prev => ({
      ...prev,
      masalahTajwid: prev.masalahTajwid.includes(id)
        ? prev.masalahTajwid.filter(m => m !== id)
        : [...prev.masalahTajwid, id]
    }));
  };

  return (
    <div className="fixed inset-0 bg-green-900/60 backdrop-blur-md z-[9999] flex items-start sm:items-center justify-center p-4 pt-24 pb-40 overflow-y-auto animate-fadeIn">
      <div className="bg-white rounded-[32px] shadow-2xl w-full max-w-lg overflow-hidden border border-white animate-fadeInScale">
        <div className="bg-gradient-to-r from-green-900 to-emerald-800 p-6 text-white flex justify-between items-center">
          <div>
            <h3 className="text-xl font-bold">Bantu Input {target.type === 'presensi' ? 'Tashih' : 'Jurnal'}</h3>
            <p className="text-white/60 text-[10px] font-bold uppercase tracking-widest mt-1">{target.user?.full_name} • Blok {target.blockCode}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-all"><X className="w-5 h-5" /></button>
        </div>
        
        <form id="record-form" onSubmit={handleSubmit}>
          <div className="p-6 max-h-[60vh] overflow-y-auto scrollbar-hide space-y-6">
          {target.type === 'presensi' ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Tanggal</label>
                  <input type="date" value={tashihData.tanggalTashih} onChange={e => setTashihData({...tashihData, tanggalTashih: e.target.value})} className="w-full bg-gray-50 rounded-xl p-3 text-sm font-bold shadow-inner border-0" />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Lokasi</label>
                  <select value={tashihData.lokasi} onChange={e => setTashihData({...tashihData, lokasi: e.target.value as any})} className="w-full bg-gray-50 rounded-xl p-3 text-sm font-bold shadow-inner border-0">
                    <option value="mti">Markaz (MTI)</option>
                    <option value="luar">Luar MTI</option>
                  </select>
                </div>
              </div>

              {tashihData.lokasi === 'mti' ? (
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Ustadzah</label>
                  <select 
                    value={tashihData.ustadzahId}
                    onChange={e => {
                      const m = muallimahList.find((x: any) => x.id === e.target.value);
                      setTashihData({...tashihData, ustadzahId: e.target.value, ustadzahName: m?.full_name || ''});
                    }}
                    className="w-full bg-gray-50 rounded-xl p-3 text-sm font-bold shadow-inner border-0"
                  >
                    <option value="">Pilih Ustadzah...</option>
                    {muallimahList.map((m: any) => <option key={m.id} value={m.id}>{m.full_name}</option>)}
                    <option value="manual">+ Nama Lainnya</option>
                  </select>
                  {tashihData.ustadzahId === 'manual' && (
                    <input type="text" placeholder="Nama ustadzah..." value={tashihData.ustadzahName} onChange={e => setTashihData({...tashihData, ustadzahName: e.target.value})} className="w-full mt-2 bg-gray-50 border-2 border-green-100 rounded-xl p-3 text-sm font-bold" />
                  )}
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Detail Lokasi</label>
                  <input type="text" value={tashihData.lokasiDetail} onChange={e => setTashihData({...tashihData, lokasiDetail: e.target.value, ustadzahName: e.target.value})} className="w-full bg-gray-50 rounded-xl p-3 text-sm font-bold shadow-inner border-0" />
                </div>
              )}

              <div className="bg-green-50 p-6 rounded-3xl border border-green-100 flex flex-col items-center gap-4">
                <label className="text-[10px] font-bold text-green-700 uppercase tracking-widest">Total Kesalahan</label>
                <div className="flex items-center gap-8">
                  <button type="button" onClick={() => setTashihData({...tashihData, jumlahKesalahanTajwid: Math.max(0, tashihData.jumlahKesalahanTajwid - 1)})} className="w-10 h-10 bg-white rounded-xl shadow-sm border border-gray-100 flex items-center justify-center"><Minus className="w-5 h-5"/></button>
                  <span className="text-4xl font-black text-gray-900">{tashihData.jumlahKesalahanTajwid}</span>
                  <button type="button" onClick={() => setTashihData({...tashihData, jumlahKesalahanTajwid: tashihData.jumlahKesalahanTajwid + 1})} className="w-10 h-10 bg-white rounded-xl shadow-sm border border-gray-100 flex items-center justify-center"><Plus className="w-5 h-5"/></button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Masalah Tajwid</label>
                <div className="flex flex-wrap gap-2">
                  {['mad', 'qolqolah', 'ghunnah', 'ikhfa', 'idghom', 'izhar', 'waqaf', 'makhroj'].map(opt => (
                    <button key={opt} type="button" onClick={() => toggleMasalahTajwid(opt)} className={cn("px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase border-2 transition-all", tashihData.masalahTajwid.includes(opt) ? "bg-red-600 border-red-600 text-white" : "bg-white border-gray-100 text-gray-400")}>{opt}</button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Tanggal Setor</label>
                <input type="date" value={jurnalData.tanggalSetor} onChange={e => setJurnalData({...jurnalData, tanggalSetor: e.target.value})} className="w-full bg-gray-50 rounded-xl p-3 text-sm font-bold shadow-inner border-0" />
              </div>

              <div className="space-y-4">
                 <label className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Aktivitas Harian (Ceklist Blok)</label>
                 <div className="grid grid-cols-1 gap-2">
                    {[
                      { id: 'rabthCompleted', label: 'Rabth (Menyambung)' },
                      { id: 'murajaahCompleted', label: 'Murajaah Blok Sebelum' },
                      { id: 'simakMurattalCompleted', label: 'Simak Murattal' },
                      { id: 'tikrarBiAnNadzarCompleted', label: 'Tikrar Bi An Nadzar (per Blok)' },
                      { id: 'tasmiRecordCompleted', label: 'Tasmi Record' },
                      { id: 'simakRecordCompleted', label: 'Simak Record (per Blok)' },
                      { id: 'tikrarBiAlGhaibCompleted', label: 'Tikrar Bi Al Ghaib (per Blok)' },
                      { id: 'tafsirCompleted', label: 'Tafsir (per Blok)' },
                      { id: 'menulisCompleted', label: 'Menulis (per Blok)' },
                    ].map(activity => (
                      <label key={activity.id} className={cn(
                        "flex items-center justify-between p-4 rounded-2xl border-2 transition-all cursor-pointer",
                        (jurnalData as any)[activity.id] ? "bg-green-50 border-green-200 text-green-900" : "bg-white border-gray-100 text-gray-400"
                      )}>
                        <span className="text-xs font-bold">{activity.label}</span>
                        <div className="relative">
                          <input 
                            type="checkbox" 
                            checked={(jurnalData as any)[activity.id]} 
                            onChange={e => setJurnalData({...jurnalData, [activity.id]: e.target.checked})} 
                            className="w-5 h-5 accent-green-600 rounded-lg" 
                          />
                        </div>
                      </label>
                    ))}
                 </div>
              </div>
            </>
          )}

            <div className="space-y-1 shadow-inner rounded-2xl bg-gray-50 p-2">
              <textarea 
                placeholder="Catatan Admin..." 
                className="w-full bg-transparent border-0 rounded-xl p-2 text-sm font-bold h-20 resize-none outline-none" 
                value={target.type === 'presensi' ? tashihData.catatanTambahan : jurnalData.catatanTambahan} 
                onChange={e => target.type === 'presensi' ? setTashihData({...tashihData, catatanTambahan: e.target.value}) : setJurnalData({...jurnalData, catatanTambahan: e.target.value})} 
              />
            </div>
          </div>
        </form>

        <div className="p-6 pb-32 md:pb-6 bg-gray-50 border-t border-gray-100 flex gap-3">
          <button 
            type="submit" 
            form="record-form"
            disabled={isSubmitting} 
            className="flex-1 bg-green-900 text-white font-bold py-4 rounded-2xl shadow-lg disabled:bg-gray-200"
          >
            {isSubmitting ? 'Menyimpan...' : 'Simpan Data'}
          </button>
          <button 
            type="button" 
            onClick={onClose} 
            className="px-6 bg-white border border-gray-200 text-gray-500 font-bold py-4 rounded-2xl hover:bg-gray-50 transition-all"
          >
            Batal
          </button>
        </div>
      </div>
    </div>
  );
}
function IssueSPModal({ target, batchId, onClose, onSuccess }: { target: any, batchId?: string, onClose: () => void, onSuccess: () => void }) {
  const [loading, setLoading] = useState(false);
  
  // Sequential logic based on thalibah's latest SP level
  const latestLevel = target.user?.sp_summary?.sp_level || 0;
  const initialLevel = latestLevel < 3 ? latestLevel + 1 : 3;
  
  const [spLevel, setSpLevel] = useState(initialLevel);
  const [weekNumber, setWeekNumber] = useState<number>(Number(target.weekNumber || 1));
  const [issueDate, setIssueDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [reason, setReason] = useState('tidak_lapor_jurnal');
  const [customReason, setCustomReason] = useState('');
  const [spType, setSpType] = useState<string>('standard');

  const getReasonText = () => {
    switch(reason) {
      case 'tidak_lapor_jurnal': return 'Tidak Lapor Jurnal (Ghaib)';
      case 'tidak_lapor_tashih': return 'Tidak Lapor Tashih';
      case 'laporan_tidak_lengkap': return 'Laporan Tidak Lengkap';
      case 'pelanggaran_adab': return 'Pelanggaran Adab/Etika';
      case 'lainnya': return customReason || 'Lainnya';
      default: return '';
    }
  };

  const generateWAPreview = () => {
    const reasonText = getReasonText();
    const name = target.user?.full_name || 'Ukhti';
    const week = weekNumber;
    
    let base = `*Surat Peringatan ${spLevel} (SP${spLevel})*\n\nAssalamu’alaikum warahmatullah wabarakatuh, Ukhti *${name}*.\n\nSemoga Ukhti selalu dalam keadaan sehat dan dalam lindungan Allah ﷻ. Kami menyadari bahwa setiap proses memiliki tantangan tersendiri, namun kedisiplinan adalah kunci utama dalam keberhasilan program ini.\n\ndengan ini kami sampaikan *Surat Peringatan ke-${spLevel}* dikarenakan: \n👉 *${reasonText}* (pada Pekan ${week}).\n\n`;
    
    if (spLevel === 3) {
      if (spType === 'temporary_do') {
        base += `Berhubung ini adalah peringatan ketiga (SP3), maka sesuai aturan yang berlaku, status Ukhti saat ini adalah *Drop Out Sementara*. Ukhti tetap dapat mendaftar kembali pada batch berikutnya.\n\n`;
      } else if (spType === 'permanent_do') {
        base += `Berhubung ini adalah peringatan ketiga (SP3), dan mengingat tingkat pelanggaran/konsistensi, maka dengan berat hati status Ukhti saat ini adalah *Drop Out Permanen*.\n\n`;
      } else {
        base += `Ini adalah peringatan terakhir (SP3). Mohon segera perbaiki komitmen Ukhti agar progres hafalan tidak terhenti.\n\n`;
      }
    } else {
      base += `Mohon Ukhti segera menindaklanjuti hal ini dan meningkatkan kedisiplinan dalam laporan harian agar dapat melanjutkan proses belajar dengan lancar.\n\n`;
    }
    
    base += `Jazakumullah khayran.\nAdmin Tikrar MTI`;
    return base;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const targetUserId = target.user?.id || target.user?.user_id || target.user_id || target.id;
      if (!targetUserId) {
        toast.error('Data thalibah tidak valid (ID tidak ditemukan)');
        setLoading(false);
        return;
      }

      const response = await fetch('/api/musyrifah/sp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: targetUserId,
          batch_id: batchId || null,
          sp_level: spLevel,
          week_number: Number(weekNumber || 1),
          issued_at: issueDate ? new Date(issueDate).toISOString() : new Date().toISOString(),
          reason: reason === 'lainnya' ? customReason : reason,
          sp_type: spLevel === 3 ? (spType === 'standard' ? null : spType) : null,
          status: 'active'
        })
      });
      
      const result = await response.json().catch(() => null);
      if (response.ok && result?.success !== false) {
        toast.success(`Surat Peringatan (SP ${spLevel}) Berhasil Diterbitkan`);
        onSuccess();
      } else {
        toast.error(result?.error?.message || result?.error || 'Gagal menerbitkan SP');
      }
    } catch (error) {
      toast.error('Terjadi kesalahan sistem saat menerbitkan SP');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100000] flex items-center justify-center p-0 sm:p-4 overflow-hidden">
      {/* Backdrop with extreme glassmorphism */}
      <div 
        className="absolute inset-0 bg-[#0c0a09]/80 backdrop-blur-2xl animate-fadeIn" 
        onClick={onClose} 
      />
      
      {/* Premium Glass Container */}
      <div className="relative w-full max-w-lg bg-white/95 backdrop-blur-md rounded-none sm:rounded-[40px] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.3)] border border-white/20 overflow-hidden flex flex-col max-h-screen sm:max-h-[85vh] animate-fadeInScale">
        
        {/* Animated Header */}
        <div className="bg-gradient-to-br from-rose-900 via-rose-800 to-red-900 p-8 text-white relative overflow-hidden shrink-0">
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_50%_0%,rgba(255,255,255,0.8),transparent)] pointer-events-none" />
          <div className="relative flex justify-between items-start">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-sm border border-white/10 text-[10px] font-black uppercase tracking-[0.2em]">
                <Shield className="w-3 h-3 text-rose-300" />
                Administrative Action
              </div>
              <h3 className="text-2xl font-black tracking-tight">Terbitkan SP</h3>
              <p className="text-rose-100/60 text-xs font-bold uppercase tracking-widest">{target.user?.full_name}</p>
            </div>
            <button 
              onClick={onClose} 
              className="p-2.5 bg-white/10 hover:bg-white/20 rounded-full transition-all border border-white/10 shadow-lg group active:scale-90"
            >
              <X className="w-5 h-5 group-hover:rotate-90 transition-transform duration-300" />
            </button>
          </div>
        </div>
        
        {/* Modern Form Body */}
        <form onSubmit={handleSubmit} className="p-8 space-y-6 overflow-y-auto scrollbar-hide flex-1">
          {/* SP Level Selector */}
          <div className="space-y-3">
            <div className="flex justify-between items-end px-1">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em]">Level Peringatan</label>
              <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-100">Pilih Bebas / Bertahap</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[1, 2, 3].map(level => {
                const isActive = spLevel === level;
                return (
                  <button 
                    key={level} 
                    type="button" 
                    onClick={() => setSpLevel(level)}
                    className={cn(
                      "group relative py-3.5 rounded-2xl font-black transition-all duration-300 border-2 flex flex-col items-center gap-0.5",
                      isActive 
                        ? "bg-rose-600 border-rose-600 text-white shadow-[0_12px_24px_-8px_rgba(225,29,72,0.4)] ring-4 ring-rose-600/10" 
                        : "bg-white border-gray-100 text-gray-500 hover:border-rose-200 hover:text-rose-600 hover:shadow-md active:scale-95"
                    )}
                  >
                    <span className="text-[10px] opacity-60 uppercase tracking-tighter">Level</span>
                    <span className="text-xl leading-none font-black">{level}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pekan & Tanggal Terbit Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Pekan Pelanggaran</label>
              <div className="relative group">
                <select 
                  value={weekNumber} 
                  onChange={e => setWeekNumber(Number(e.target.value))}
                  className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl px-4 py-3.5 text-sm font-bold shadow-inner focus:ring-4 focus:ring-rose-600/10 focus:border-rose-200 transition-all outline-none appearance-none cursor-pointer text-gray-800"
                >
                  {Array.from({ length: 30 }, (_, i) => i + 1).map(w => (
                    <option key={w} value={w}>Pekan {w}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Tanggal Terbit SP</label>
              <input 
                type="date"
                value={issueDate}
                onChange={e => setIssueDate(e.target.value)}
                className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl px-4 py-3.5 text-sm font-bold shadow-inner focus:ring-4 focus:ring-rose-600/10 focus:border-rose-200 transition-all outline-none cursor-pointer text-gray-800"
              />
            </div>
          </div>

          {spLevel === 3 && (
            <div className="space-y-4 animate-slideDown p-5 bg-orange-50/50 rounded-3xl border border-orange-100 ring-4 ring-orange-50/50">
              <div className="flex items-center gap-2 mb-2">
                <ShieldAlert className="w-4 h-4 text-orange-600" />
                <label className="text-[11px] font-black text-orange-900 uppercase tracking-wider">Tindakan Akhir</label>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {[
                  { id: 'standard', label: 'Peringatan Terakhir', sub: 'Tetap aktif sebagai thalibah', color: 'rose' },
                  { id: 'temporary_do', label: 'Drop Out Sementara', sub: 'Boleh daftar batch depan', color: 'orange' },
                  { id: 'permanent_do', label: 'Drop Out Permanen', sub: 'Blacklist selamanya', color: 'red' }
                ].map(type => (
                  <button 
                    key={type.id}
                    type="button" 
                    onClick={() => setSpType(type.id)}
                    className={cn(
                      "p-3 rounded-2xl text-left transition-all border-2 flex items-center justify-between",
                      spType === type.id 
                        ? "bg-white border-orange-500 shadow-md ring-2 ring-orange-200" 
                        : "bg-white/50 border-transparent hover:border-orange-200 grayscale opacity-70"
                    )}
                  >
                    <div>
                      <div className="text-xs font-black text-gray-900">{type.label}</div>
                      <div className="text-[9px] font-bold text-gray-400 uppercase tracking-tighter">{type.sub}</div>
                    </div>
                    <div className={cn(
                      "w-4 h-4 rounded-full border-2 flex items-center justify-center",
                      spType === type.id ? "border-orange-500 bg-orange-500" : "border-gray-200"
                    )}>
                      {spType === type.id && <Check className="w-2.5 h-2.5 text-white" />}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em] px-1">Justifikasi & Alasan</label>
            <div className="relative group">
              <select 
                value={reason} 
                onChange={e => setReason(e.target.value)}
                className="w-full bg-gray-50 border-2 border-gray-100 rounded-2xl p-4 text-sm font-bold shadow-inner focus:ring-4 focus:ring-rose-600/10 focus:border-rose-200 transition-all outline-none appearance-none cursor-pointer text-gray-800"
              >
                <option value="tidak_lapor_jurnal">⚠️ Tidak Lapor Jurnal (Ghaib)</option>
                <option value="tidak_lapor_tashih">🎤 Tidak Lapor Tashih</option>
                <option value="laporan_tidak_lengkap">📝 Laporan Tidak Lengkap</option>
                <option value="pelanggaran_adab">🤝 Pelanggaran Adab/Etika</option>
                <option value="lainnya">✏️ Lainnya (Tulis Manual)</option>
              </select>
              <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
          </div>

          {reason === 'lainnya' && (
            <textarea 
              placeholder="Berikan detail alasan pelanggaran..." 
              value={customReason}
              onChange={e => setCustomReason(e.target.value)}
              className="w-full bg-white border-2 border-rose-100 rounded-2xl p-4 text-sm font-bold h-32 resize-none shadow-lg shadow-rose-900/5 focus:ring-4 focus:ring-rose-600/10 outline-none animate-slideDown"
            />
          )}

          {/* Premium WhatsApp Message Preview */}
          <div className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <label className="text-[11px] font-black text-gray-400 uppercase tracking-[0.2em]">Preview Notifikasi</label>
              <div className="flex items-center gap-1.5 text-[9px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full uppercase border border-emerald-100">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Preview
              </div>
            </div>
            
            <div className="relative pt-6 pb-4 px-4 bg-[#e5ddd5] rounded-[32px] overflow-hidden shadow-2xl border border-gray-300">
              {/* WhatsApp UI Background Pattern Placeholder would go here */}
              <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#000_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />
              
              {/* The Bubble */}
              <div className="relative group">
                <div className="bg-[#dcf8c6] rounded-2xl rounded-tr-none px-4 py-3 shadow-sm border border-black/5 relative animate-popIn">
                  {/* Bubble Tail */}
                  <div className="absolute top-0 -right-2 w-0 h-0 border-l-[10px] border-l-[#dcf8c6] border-b-[10px] border-b-transparent" />
                  
                  <div className="text-[11px] font-medium text-gray-800 whitespace-pre-wrap leading-relaxed font-sans scrollbar-hide max-h-[250px] overflow-y-auto">
                    {generateWAPreview()}
                  </div>
                  
                  <div className="flex justify-end items-center gap-1 mt-1 opacity-50">
                    <span className="text-[9px] font-bold uppercase">{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })}</span>
                    <CheckCheck className="w-3 h-3 text-blue-500" />
                  </div>
                </div>
              </div>
            </div>
            <p className="text-[10px] text-gray-400 text-center font-medium italic px-4">Salin teks ini setelah menyimpan data untuk dikirim ke Thalibah.</p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-6 shrink-0">
            <button 
              type="submit" 
              disabled={loading}
              className="flex-1 bg-rose-600 text-white font-black py-4 rounded-2xl shadow-[0_12px_24px_-8px_rgba(225,29,72,0.4)] disabled:bg-gray-200 disabled:shadow-none flex items-center justify-center gap-2 transition-all hover:bg-rose-700 active:scale-95 group"
            >
              {loading ? (
                <div className="w-6 h-6 border-4 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5 group-hover:scale-110 transition-transform" />
                  PROSES SP
                </>
              )}
            </button>
            <button 
              type="button"
              onClick={() => {
                const phone = target.user?.whatsapp?.replace(/[^0-9]/g, '').replace(/^0/, '62');
                if (!phone) {
                  toast.error('Nomor WhatsApp tidak tersedia');
                  return;
                }
                const message = generateWAPreview();
                window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(message)}`, '_blank');
              }}
              className="flex-1 bg-emerald-600 text-white font-black py-4 rounded-2xl shadow-[0_12px_24px_-8px_rgba(16,185,129,0.4)] flex items-center justify-center gap-2 transition-all hover:bg-emerald-700 active:scale-95 group"
            >
              <MessageSquare className="w-5 h-5 group-hover:scale-110 transition-transform" />
              KIRIM WA
            </button>
            <button 
              type="button" 
              onClick={onClose}
              className="flex-1 bg-white border-2 border-gray-100 text-gray-500 font-black py-4 rounded-2xl hover:bg-gray-50 transition-all active:scale-95"
            >
              BATAL
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
