'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Search,
  Filter,
  Calendar,
  CalendarRange,
  Clock,
  CheckCircle2,
  Crown,
  BookOpen,
  RefreshCw,
  X,
  Send,
  MessageCircle,
  ShieldCheck,
  GraduationCap,
  Hourglass,
  UserCheck,
  Sparkles,
  Edit2,
  Copy,
  UploadCloud,
  FileText,
  Trash2,
  ExternalLink
} from 'lucide-react';
import {
  RegistrationEditPhaseBanner,
  EditHistoryTimeline,
  type EditHistoryItem,
  type EditPhaseClientInfo,
} from '@/components/registration/EditHistoryTimeline';
import { useAuth } from '@/hooks/useAuth';
import { canManagePaidClasses, formatMuallimahName } from '@/lib/roles';
import { formatPaidClassDate } from '@/lib/flyer-prompt';
import { toast, Toaster } from 'sonner';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

interface PaidClass {
  id: string;
  muallimah_id: string;
  batch_id: string | null;
  class_name: string;
  scheme: string;
  subject_material: string;
  description: string | null;
  schedule_day: string;
  time_start: string;
  time_end: string;
  timezone: string;
  duration_info?: string | null;
  start_date?: string | null;
  estimated_end_date?: string | null;
  student_prerequisites?: string | null;
  max_students: number;
  fee_amount: number;
  facilities: string | null;
  whatsapp_group_link: string | null;
  zoom_link: string | null;
  status: string;
  muallimah?: {
    id: string;
    full_name: string;
    email: string;
    whatsapp?: string;
  };
  batch?: {
    id: string;
    name: string;
    status?: string;
  };
  enrolled_count?: number;
  remaining_slots?: number;
  is_full?: boolean;
  is_user_registered?: boolean;
  user_registration?: {
    id: string;
    full_name?: string;
    email?: string;
    whatsapp?: string;
    telegram?: string | null;
    city_domicile?: string | null;
    motivation?: string | null;
    payment_proof_url?: string | null;
    status?: string;
  } | null;
}

export default function PendaftaranKelasBerbayarPage() {
  const { user } = useAuth();
  const userRoles = user?.roles?.length
    ? user.roles
    : user?.primaryRole
    ? [user.primaryRole]
    : [];
  const canOpenPaidClasses = canManagePaidClasses(userRoles);

  const [classes, setClasses] = useState<PaidClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDay, setSelectedDay] = useState<string>('all');

  // Registration & Edit modal
  const [registeringClass, setRegisteringClass] = useState<PaidClass | null>(null);
  const [editingRegistration, setEditingRegistration] = useState<PaidClass['user_registration'] | null>(null);
  const [editPhase, setEditPhase] = useState<EditPhaseClientInfo | null>(null);
  const [editHistory, setEditHistory] = useState<EditHistoryItem[]>([]);
  const [editReason, setEditReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadingProof, setUploadingProof] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [registrationSuccess, setRegistrationSuccess] = useState<{
    classItem: PaidClass;
    groupLink: string | null;
  } | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    whatsapp: '',
    telegram: '',
    city_domicile: '',
    motivation: '',
    payment_confirmed: false,
    payment_proof_url: '',
  });

  // Pre-fill user data when user changes
  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        full_name: prev.full_name || user.full_name || (user as any)?.name || '',
        email: prev.email || user.email || '',
        whatsapp: prev.whatsapp || (user as any)?.whatsapp || '',
      }));
    }
  }, [user]);

  const fetchApprovedClasses = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/muallimah/paid-classes?scope=public');
      const data = await res.json();
      if (res.ok) {
        setClasses(data?.data?.classes || data?.classes || []);
      } else {
        toast.error(data?.error?.message || data?.message || 'Gagal memuat daftar kelas berbayar');
      }
    } catch (err: any) {
      console.error(err);
      toast.error('Terjadi kesalahan saat memuat kelas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApprovedClasses();
  }, []);

  const openRegisterModal = (c: PaidClass) => {
    setRegisteringClass(c);
    const reg = c.user_registration;
    if (reg) {
      setEditingRegistration(reg);
      setFormData({
        full_name: reg.full_name || user?.full_name || '',
        email: reg.email || user?.email || '',
        whatsapp: reg.whatsapp || (user as any)?.whatsapp || '',
        telegram: reg.telegram || '',
        city_domicile: reg.city_domicile || '',
        motivation: reg.motivation || '',
        payment_confirmed: false,
        payment_proof_url: reg.payment_proof_url || '',
      });
      setEditPhase(null);
      setEditHistory([]);
      fetch(`/api/pendaftaran/edit-history?entityType=paid_class_registration&entityId=${encodeURIComponent(reg.id)}`, {
        cache: 'no-store',
      })
        .then(r => r.json())
        .then(json => {
          if (json?.success && json?.data) {
            setEditPhase(json.data.editPhase || null);
            setEditHistory(Array.isArray(json.data.history) ? json.data.history : []);
          }
        })
        .catch(() => {
          // Non-fatal
        });
    } else {
      setEditingRegistration(null);
      setEditPhase(null);
      setEditHistory([]);
      setFormData({
        full_name: user?.full_name || (user as any)?.name || '',
        email: user?.email || '',
        whatsapp: (user as any)?.whatsapp || '',
        telegram: '',
        city_domicile: '',
        motivation: '',
        payment_confirmed: false,
        payment_proof_url: '',
      });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error('Ukuran berkas melebihi batas maksimal 10MB');
      return;
    }

    try {
      setUploadingProof(true);
      const data = new FormData();
      data.append('file', file);
      data.append('bucket', 'documents');
      data.append('subfolder', 'donations');

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: data,
      });
      const json = await res.json();
      if (res.ok && json.success && json.url) {
        setFormData(prev => ({ ...prev, payment_proof_url: json.url }));
        toast.success('Bukti transfer berhasil diunggah');
      } else {
        toast.error(json.error || 'Gagal mengunggah bukti transfer');
      }
    } catch (err: any) {
      console.error('Upload error:', err);
      toast.error('Terjadi kesalahan saat mengunggah berkas bukti');
    } finally {
      setUploadingProof(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registeringClass) return;

    if (!formData.full_name.trim() || !formData.email.trim() || !formData.whatsapp.trim()) {
      toast.error('Mohon lengkapi Nama, Email, dan Nomor WhatsApp');
      return;
    }

    setIsSubmitting(true);
    try {
      const isUpdating = Boolean(editingRegistration?.id);
      const res = await fetch('/api/paid-classes/register', {
        method: isUpdating ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isUpdating
            ? {
                registration_id: editingRegistration?.id,
                paid_class_id: registeringClass.id,
                full_name: formData.full_name,
                email: formData.email,
                whatsapp: formData.whatsapp,
                telegram: formData.telegram,
                city_domicile: formData.city_domicile,
                motivation: formData.motivation,
                payment_proof_url: formData.payment_proof_url,
                editReason: editReason.trim() || undefined,
              }
            : {
                paid_class_id: registeringClass.id,
                full_name: formData.full_name,
                email: formData.email,
                whatsapp: formData.whatsapp,
                telegram: formData.telegram,
                city_domicile: formData.city_domicile,
                motivation: formData.motivation,
                payment_proof_url: formData.payment_proof_url,
                infaq_amount: registeringClass.fee_amount,
              }
        ),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || data?.message || 'Pendaftaran gagal');
      }

      if (isUpdating) {
        toast.success('Data pendaftaran berhasil diperbarui!');
        setRegisteringClass(null);
        setEditingRegistration(null);
        fetchApprovedClasses();
      } else {
        setRegistrationSuccess({
          classItem: registeringClass,
          groupLink: registeringClass.whatsapp_group_link || null,
        });
        setRegisteringClass(null);
        setEditingRegistration(null);
        fetchApprovedClasses();
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Gagal menyimpan pendaftaran');
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredClasses = useMemo(() => {
    return classes.filter(c => {
      const query = searchQuery.toLowerCase();
      const muallimahName = c.muallimah?.full_name || '';
      const formattedMuallimah = formatMuallimahName(muallimahName);

      const matchSearch =
        !searchQuery.trim() ||
        c.class_name.toLowerCase().includes(query) ||
        c.subject_material.toLowerCase().includes(query) ||
        (c.description && c.description.toLowerCase().includes(query)) ||
        (c.student_prerequisites && c.student_prerequisites.toLowerCase().includes(query)) ||
        muallimahName.toLowerCase().includes(query) ||
        formattedMuallimah.toLowerCase().includes(query);

      const matchDay = selectedDay === 'all' || c.schedule_day.trim() === selectedDay;

      return matchSearch && matchDay;
    });
  }, [classes, searchQuery, selectedDay]);

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-stone-50 via-indigo-50/20 to-white pb-24">
      <Toaster position="top-right" richColors />

      {/* Header Sticky Bar */}
      <div className="bg-white/95 backdrop-blur-md border-b border-gray-100 sticky top-0 z-20 shadow-xs">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link
                href="/pendaftaran"
                className="p-2 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors"
                title="Kembali ke Portal Pendaftaran"
              >
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div>
                <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-indigo-700">
                  <Crown className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Program Bimbingan Khusus</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
                  Pendaftaran Kelas Berbayar Resmi Mu'allimah MTI
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {canOpenPaidClasses && (
                <Link
                  href="/muallimah/kelas-berbayar"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>Buka Kelas (Mu'allimah)</span>
                </Link>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={fetchApprovedClasses}
                disabled={loading}
                className="rounded-xl text-xs gap-1.5"
              >
                <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
                Refresh
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Banner Motivasi & Info */}
        <div className="rounded-3xl bg-gradient-to-r from-indigo-900 via-indigo-800 to-purple-900 text-white p-6 sm:p-8 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-radial from-white/10 to-transparent blur-2xl pointer-events-none" />
          <div className="relative z-10 max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-bold backdrop-blur-sm">
              <Sparkles className="w-3.5 h-3.5" />
              Talaqqi Intensif &amp; Terbimbing
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-snug">
              Belajar Langsung Bersama Mu'allimah Pilihan MTI
            </h2>
            <p className="text-xs sm:text-sm text-indigo-100/90 leading-relaxed">
              Program bimbingan Al-Qur'an dan tajwid eksklusif dengan kuota terbatas (maks. 10 thalibah per kelas), interaksi tatap muka virtual berkala via Zoom, koreksi makhraj mendalam, serta sertifikasi resmi.
            </p>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama kelas, ustadzah, materi, atau pra-syarat..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
            <Filter className="w-4 h-4 text-gray-400 shrink-0" />
            {['all', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Ahad'].map(day => (
              <button
                key={day}
                onClick={() => setSelectedDay(day)}
                className={cn(
                  'px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all',
                  selectedDay === day
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                )}
              >
                {day === 'all' ? 'Semua Hari' : day}
              </button>
            ))}
          </div>
        </div>

        {/* Classes List */}
        {loading ? (
          <div className="py-20 text-center">
            <RefreshCw className="w-8 h-8 text-indigo-500 animate-spin mx-auto mb-3" />
            <p className="text-sm text-gray-500 font-medium">Memuat program kelas berbayar...</p>
          </div>
        ) : filteredClasses.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm max-w-lg mx-auto space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
              <BookOpen className="w-8 h-8" />
            </div>
            <h3 className="font-bold text-gray-900 text-base">Tidak ada kelas yang sesuai</h3>
            <p className="text-xs text-gray-500 leading-relaxed">
              Belum ada kelas berbayar yang dibuka untuk kriteria filter ini. Silakan coba pilih hari lain atau bersihkan kata kunci pencarian.
            </p>
            {canOpenPaidClasses && (
              <div className="pt-2">
                <Link
                  href="/muallimah/kelas-berbayar"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-colors shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Buka Kelas Bimbingan Baru
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredClasses.map(c => {
              const enrolled = c.enrolled_count ?? 0;
              const max = c.max_students || 10;
              const remaining = typeof c.remaining_slots === 'number' ? c.remaining_slots : Math.max(0, max - enrolled);
              const isFull = c.is_full ?? remaining <= 0;
              const isRegistered = c.is_user_registered ?? Boolean(c.user_registration);

              return (
                <Card
                  key={c.id}
                  className="rounded-3xl border border-gray-100 hover:border-indigo-200 transition-all shadow-sm hover:shadow-md flex flex-col justify-between overflow-hidden bg-white group"
                >
                  <CardContent className="p-5 sm:p-6 space-y-4 flex-1 flex flex-col justify-between">
                    <div className="space-y-3">
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant="secondary"
                          className="bg-indigo-50 text-indigo-700 font-bold text-[11px] px-2.5 py-1 rounded-lg border border-indigo-100"
                        >
                          <Crown className="w-3 h-3 mr-1 text-amber-500" />
                          Kelas Eksklusif
                        </Badge>

                        {isFull ? (
                          <Badge variant="destructive" className="rounded-lg text-[10px] font-bold">
                            Penuh ({enrolled}/{max})
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-[10px] font-bold">
                            Sisa {remaining} Kursi
                          </Badge>
                        )}
                      </div>

                      {/* Title & Subject */}
                      <div>
                        <h3 className="font-bold text-gray-900 text-base sm:text-lg group-hover:text-indigo-700 transition-colors line-clamp-2">
                          {c.class_name}
                        </h3>
                        <p className="text-xs text-gray-500 font-medium flex items-center gap-1.5 mt-1">
                          <BookOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span>{c.subject_material}</span>
                        </p>
                      </div>

                      {/* Mu'allimah Info */}
                      <div className="p-3 rounded-2xl bg-gray-50 border border-gray-100 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center flex-shrink-0 font-bold">
                          <GraduationCap className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[10px] font-bold uppercase text-gray-500 tracking-wider">
                            Pengampu Resmi
                          </p>
                          <p className="text-xs font-bold text-gray-900 truncate">
                            {c.muallimah?.full_name ? formatMuallimahName(c.muallimah.full_name) : 'Ustadzah Muallimah Terverifikasi'}
                          </p>
                        </div>
                      </div>

                      {/* Description if present */}
                      {c.description && (
                        <p className="text-xs text-gray-600 line-clamp-3 leading-relaxed">
                          {c.description}
                        </p>
                      )}

                      {/* Student Prerequisites */}
                      {c.student_prerequisites && (
                        <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-xs text-amber-950 space-y-1">
                          <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 flex items-center gap-1">
                            <UserCheck className="w-3.5 h-3.5 text-amber-700" />
                            Pra-Syarat Thalibah
                          </p>
                          <p className="text-xs leading-relaxed text-amber-950/90">
                            {c.student_prerequisites}
                          </p>
                        </div>
                      )}

                      {/* Schedule, Period & Duration Grid */}
                      <div className="p-3 rounded-2xl bg-indigo-50/50 border border-indigo-100 space-y-2 text-xs">
                        <div className="flex items-center justify-between text-indigo-950">
                          <span className="flex items-center gap-1.5 font-medium text-gray-600">
                            <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                            Jadwal
                          </span>
                          <span className="font-bold">{c.schedule_day}</span>
                        </div>
                        <div className="flex items-center justify-between text-indigo-950">
                          <span className="flex items-center gap-1.5 font-medium text-gray-600">
                            <Clock className="w-3.5 h-3.5 text-indigo-600" />
                            Waktu
                          </span>
                          <span className="font-bold">
                            {c.time_start} - {c.time_end} {c.timezone}
                          </span>
                        </div>

                        {c.duration_info && (
                          <div className="flex items-center justify-between text-teal-950 pt-1 border-t border-indigo-100/60">
                            <span className="flex items-center gap-1.5 font-medium text-gray-600">
                              <Hourglass className="w-3.5 h-3.5 text-teal-600" />
                              Durasi Program
                            </span>
                            <span className="font-bold text-teal-900">{c.duration_info}</span>
                          </div>
                        )}

                        {c.start_date && (
                          <div className="flex items-center justify-between text-emerald-950 pt-1 border-t border-indigo-100/60">
                            <span className="flex items-center gap-1.5 font-medium text-gray-600">
                              <CalendarRange className="w-3.5 h-3.5 text-emerald-600" />
                              Tanggal Mulai
                            </span>
                            <span className="font-bold text-emerald-900">
                              {formatPaidClassDate(c.start_date, 'long')}
                            </span>
                          </div>
                        )}

                        {c.estimated_end_date && (
                          <div className="flex items-center justify-between text-emerald-950">
                            <span className="flex items-center gap-1.5 font-medium text-gray-600">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              Estimasi Selesai
                            </span>
                            <span className="font-bold text-emerald-900">
                              {formatPaidClassDate(c.estimated_end_date, 'long')}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Facilities */}
                      {c.facilities && (
                        <div className="text-[11px] text-gray-500 flex flex-wrap gap-1.5">
                          {c.facilities.split(',').map((fac, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-medium"
                            >
                              ✓ {fac.trim()}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Bottom Action Area */}
                    <div className="pt-4 border-t border-gray-100 space-y-3">
                      <div className="flex items-baseline justify-between">
                        <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                          Infaq Program
                        </span>
                        <div className="text-right">
                          <span className="text-lg font-black text-indigo-950">
                            {formatRupiah(c.fee_amount)}
                          </span>
                          <span className="text-[10px] text-gray-400 font-medium block">
                            / Thalibah
                          </span>
                        </div>
                      </div>

                      {isRegistered ? (
                        <div className="space-y-2">
                          <Button
                            disabled
                            className="w-full bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold py-2.5 rounded-xl cursor-default"
                          >
                            <CheckCircle2 className="w-4 h-4 mr-1.5 text-emerald-600" />
                            Ukhti Sudah Terdaftar
                          </Button>
                          {c.user_registration && (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => openRegisterModal(c)}
                              className="w-full border-indigo-200 text-indigo-800 hover:bg-indigo-50 font-bold py-2 rounded-xl text-xs gap-1.5"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              Edit Data Pendaftaran
                            </Button>
                          )}
                          {c.whatsapp_group_link && (
                            <a
                              href={c.whatsapp_group_link}
                              target="_blank"
                              rel="noreferrer"
                              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-colors border border-emerald-200"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              Masuk Grup WhatsApp Bimbingan
                            </a>
                          )}
                        </div>
                      ) : isFull ? (
                        <Button
                          disabled
                          className="w-full bg-gray-100 text-gray-400 font-bold py-2.5 rounded-xl cursor-not-allowed"
                        >
                          Kuota Kelas Penuh
                        </Button>
                      ) : (
                        <Button
                          onClick={() => openRegisterModal(c)}
                          className="w-full bg-gradient-to-r from-indigo-700 via-indigo-800 to-purple-800 hover:from-indigo-800 hover:to-purple-900 text-white font-bold py-2.5 rounded-xl shadow-md shadow-indigo-950/15 hover:shadow-lg transition-all flex items-center justify-center gap-2"
                        >
                          <span>Daftar Kelas Ini</span>
                          <Crown className="w-4 h-4 text-amber-300" />
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL REGISTRASI THALIBAH */}
      {registeringClass && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 pb-24 sm:pb-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col max-h-[85vh] sm:max-h-[90vh]">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50/80 shrink-0">
              <div className="space-y-0.5">
                <span className="text-[10px] font-black uppercase text-indigo-700 tracking-wider">
                  {editingRegistration ? 'Edit Data Pendaftaran Thalibah' : 'Formulir Pendaftaran Thalibah'}
                </span>
                <h3 className="font-bold text-gray-900 text-base">
                  {registeringClass.class_name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRegisteringClass(null);
                  setEditingRegistration(null);
                }}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-gray-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Form Body */}
            <form id="register-class-form" onSubmit={handleRegisterSubmit} className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1 text-sm">
              {editingRegistration && (
                <div className="space-y-3">
                  <RegistrationEditPhaseBanner
                    editPhase={editPhase}
                    editReason={editReason}
                    onEditReasonChange={setEditReason}
                  />
                  <EditHistoryTimeline
                    history={editHistory}
                    title="Riwayat Perubahan Pendaftaran"
                  />
                </div>
              )}

              {/* Summary Card */}
              <div className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-200 text-indigo-950 space-y-2 text-xs">
                <div className="flex justify-between items-center">
                  <span className="font-bold">Pengampu:</span>
                  <span className="font-semibold text-indigo-900">
                    {registeringClass.muallimah?.full_name ? formatMuallimahName(registeringClass.muallimah.full_name) : 'Ustadzah Muallimah MTI'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-bold">Jadwal Sesi:</span>
                  <span className="font-semibold">
                    {registeringClass.schedule_day}, {registeringClass.time_start} - {registeringClass.time_end} {registeringClass.timezone}
                  </span>
                </div>
                {registeringClass.duration_info && (
                  <div className="flex justify-between items-center">
                    <span className="font-bold">Durasi Program:</span>
                    <span className="font-semibold text-teal-800">
                      {registeringClass.duration_info}
                    </span>
                  </div>
                )}
                {registeringClass.start_date && (
                  <div className="flex justify-between items-center">
                    <span className="font-bold">Tanggal Mulai:</span>
                    <span className="font-semibold text-emerald-800">
                      {formatPaidClassDate(registeringClass.start_date, 'long')}
                    </span>
                  </div>
                )}
                {registeringClass.estimated_end_date && (
                  <div className="flex justify-between items-center">
                    <span className="font-bold">Estimasi Selesai:</span>
                    <span className="font-semibold text-emerald-800">
                      {formatPaidClassDate(registeringClass.estimated_end_date, 'long')}
                    </span>
                  </div>
                )}
                {registeringClass.student_prerequisites && (
                  <div className="pt-1 border-t border-indigo-200/60 space-y-0.5">
                    <span className="font-bold block">Pra-Syarat Thalibah:</span>
                    <span className="font-medium text-indigo-900 block">
                      {registeringClass.student_prerequisites}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-1 border-t border-indigo-200/60">
                  <span className="font-bold">Infaq Bulanan:</span>
                  <span className="font-black text-indigo-950 text-sm">
                    {formatRupiah(registeringClass.fee_amount)}
                  </span>
                </div>
              </div>

              {/* Data Diri Pendaftar */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Nama Lengkap <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.full_name}
                  onChange={e => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  placeholder="Nama lengkap Ukhti..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Email Aktif <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={e => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    placeholder="email@example.com"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Nomor WhatsApp <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.whatsapp}
                    onChange={e => setFormData(prev => ({ ...prev, whatsapp: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    placeholder="0812xxxxxxxx"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Kota / Domisili
                  </label>
                  <input
                    type="text"
                    value={formData.city_domicile}
                    onChange={e => setFormData(prev => ({ ...prev, city_domicile: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    placeholder="Contoh: Jakarta Selatan"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                    No. Telegram (Opsional)
                  </label>
                  <input
                    type="text"
                    value={formData.telegram}
                    onChange={e => setFormData(prev => ({ ...prev, telegram: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    placeholder="0812xxxxxxxx / @username"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Motivasi / Target Belajar di Kelas Ini
                </label>
                <textarea
                  rows={2}
                  value={formData.motivation}
                  onChange={e => setFormData(prev => ({ ...prev, motivation: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  placeholder="Ceritakan tujuan atau hafalan yang ingin diperbaiki..."
                />
              </div>

              {/* Info Rekening Infaq Resmi Markaz Tikrar */}
              <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-950 space-y-2 text-xs">
                <p className="font-bold flex items-center gap-1.5 text-amber-900">
                  <ShieldCheck className="w-4 h-4 text-amber-700" />
                  Rekening Infaq Resmi Markaz Tikrar:
                </p>
                <div className="flex items-center justify-between bg-white/90 p-2.5 rounded-xl border border-amber-200/80">
                  <div>
                    <p className="font-bold text-gray-900 text-xs">Bank Syariah Indonesia (BSI)</p>
                    <p className="font-mono font-black text-sm text-indigo-950 tracking-wider">7345608197</p>
                    <p className="text-[11px] text-gray-600">a.n. <strong>Mara Martalena</strong></p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText('7345608197');
                      toast.success('Nomor rekening BSI 7345608197 berhasil disalin!');
                    }}
                    className="px-2.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Salin
                  </button>
                </div>
                <p className="text-[10.5px] text-amber-800/90 leading-tight">
                  Silakan transfer infaq sesuai nominal ke rekening di atas dan unggah bukti transfer di bawah ini.
                </p>
              </div>

              {/* Upload File Bukti Transfer */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center justify-between">
                  <span>Upload File Bukti Transfer Infaq</span>
                  <span className="text-[11px] font-normal text-gray-500 normal-case">(Maks. 10MB)</span>
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="payment-proof-file-input"
                />

                {formData.payment_proof_url ? (
                  <div className="flex items-center justify-between p-3 rounded-xl border border-emerald-200 bg-emerald-50/70 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                        {formData.payment_proof_url.toLowerCase().endsWith('.pdf') ? (
                          <FileText className="w-4 h-4" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-emerald-950 truncate">Bukti Transfer Terunggah</p>
                        <a
                          href={formData.payment_proof_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-emerald-700 hover:text-emerald-900 underline inline-flex items-center gap-1"
                        >
                          Lihat Berkas <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingProof}
                        className="px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 rounded-lg transition-colors"
                      >
                        Ganti
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, payment_proof_url: '' }))}
                        disabled={uploadingProof}
                        className="p-1 text-gray-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                        title="Hapus Bukti Transfer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingProof}
                    className={cn(
                      'w-full border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center gap-2 transition-all text-xs',
                      uploadingProof
                        ? 'border-indigo-300 bg-indigo-50/50 cursor-wait text-indigo-700'
                        : 'border-gray-200 hover:border-indigo-400 bg-gray-50/50 hover:bg-indigo-50/20 text-gray-600 hover:text-indigo-900'
                    )}
                  >
                    {uploadingProof ? (
                      <>
                        <RefreshCw className="w-6 h-6 animate-spin text-indigo-600" />
                        <span className="font-semibold text-indigo-900">Mengunggah file bukti transfer...</span>
                        <span className="text-[10px] text-gray-400">Mohon tunggu sebentar</span>
                      </>
                    ) : (
                      <>
                        <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600">
                          <UploadCloud className="w-5 h-5" />
                        </div>
                        <div className="text-center">
                          <span className="font-bold text-gray-900">Klik untuk upload file bukti transfer</span>
                          <p className="text-[11px] text-gray-500 mt-0.5">Mendukung file Gambar (JPG, PNG, WEBP) atau PDF (maks. 10MB)</p>
                        </div>
                      </>
                    )}
                  </button>
                )}
              </div>
            </form>

            {/* Sticky Modal Footer - Always visible above mobile bottom navbar */}
            <div className="p-4 sm:p-5 border-t border-gray-100 bg-gray-50/90 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setRegisteringClass(null);
                  setEditingRegistration(null);
                }}
                className="px-4 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-200/60 rounded-xl transition-colors"
              >
                Batal
              </button>
              <Button
                type="submit"
                form="register-class-form"
                disabled={isSubmitting || uploadingProof}
                className="px-6 py-2.5 text-xs font-bold bg-gradient-to-r from-indigo-700 to-purple-800 hover:from-indigo-800 hover:to-purple-900 text-white rounded-xl shadow-md transition-all flex items-center gap-2"
              >
                {isSubmitting ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {editingRegistration ? 'Simpan Perubahan' : 'Kirim Pendaftaran'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL SUKSES REGISTRASI */}
      {registrationSuccess && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 pb-24 sm:pb-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden text-center p-6 space-y-4">
            <div className="w-16 h-16 bg-emerald-100 rounded-2xl flex items-center justify-center mx-auto text-emerald-600 shadow-inner">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div className="space-y-1">
              <h3 className="text-xl font-black text-gray-900">Alhamdulillah!</h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Pendaftaran Ukhti untuk kelas <strong>{registrationSuccess.classItem.class_name}</strong> telah berhasil kami catat di sistem.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-950 text-left space-y-1.5">
              <p className="font-bold">Langkah Selanjutnya:</p>
              <p className="leading-relaxed">
                Silakan bergabung ke grup WhatsApp kelas bimbingan untuk mendapatkan tautan Zoom resmi dan jadwal temu perdana bersama Ustadzah Mu'allimah. Sistem juga akan mengirimkan pengingat WhatsApp H-1 sebelum kelas dimulai.
              </p>
            </div>

            <div className="pt-2 space-y-2">
              {registrationSuccess.groupLink ? (
                <a
                  href={registrationSuccess.groupLink}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all"
                >
                  <MessageCircle className="w-4 h-4" />
                  Gabung Grup WhatsApp Kelas
                </a>
              ) : (
                <p className="text-xs text-gray-500 italic">
                  Link grup WhatsApp akan dikirimkan oleh Ustadzah Mu'allimah / Admin via pesan WhatsApp resmi.
                </p>
              )}

              <Button
                variant="outline"
                onClick={() => setRegistrationSuccess(null)}
                className="w-full rounded-xl text-xs font-bold"
              >
                Tutup &amp; Lihat Kelas Lainnya
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
