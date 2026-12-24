'use client';

import { useState, useEffect, Suspense, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { useRegistrationBatch } from '@/hooks/useBatches';
import { useFormSettings } from '@/hooks/useFormSettings';
import { useJuzOptions } from '@/hooks/useJuzOptions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Calendar, BookOpen, GraduationCap, Loader2, Info, Clock, ShieldCheck, CheckCircle2, Lock } from 'lucide-react';
import {
  RegistrationEditPhaseBanner,
  EditHistoryTimeline,
  type EditHistoryItem,
  type EditPhaseClientInfo,
} from '@/components/registration/EditHistoryTimeline';
import { toast } from 'sonner';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

interface Question {
  id?: string;
  field_key: string;
  section: number;
  label: string;
  description: string | null;
  warning_text: string | null;
  is_active: boolean;
  is_required: boolean;
  sort_order: number;
  options?: any;
}

type MuallimahFormData = {
  // Profile Data (Batch-independent)
  tajweed_institution: string;
  quran_institution: string;
  teaching_communities: string;
  memorized_tajweed_matan: string;
  studied_matan_exegesis: string;
  memorization_level: string;
  memorized_juz: string[];
  examined_juz: string[];
  certified_juz: string[];
  age?: number;
  
  // Akad Data (Batch-specific)
  preferred_juz: string[];
  preferred_pratikrar_methods: string[];
  class_tikrar: boolean;
  class_pratikrar: boolean;
  class_halaqah_muallimah_tikrar?: boolean;
  preferred_max_thalibah?: number;
  
  // Jadwal Terpisah
  schedule_tikrar_day: string;
  schedule_tikrar_time_start: string;
  schedule_tikrar_time_end: string;
  schedule_tikrar_day2: string;
  schedule_tikrar_time_start2: string;
  schedule_tikrar_time_end2: string;

  schedule_pratikrar_day: string;
  schedule_pratikrar_time_start: string;
  schedule_pratikrar_time_end: string;
  schedule_pratikrar_day2: string;
  schedule_pratikrar_time_start2: string;
  schedule_pratikrar_time_end2: string;

  
  // Commitment
  understands_commitment: boolean;
  agreed_items: string[];
};

const dayOptions = [
  { value: 'senin', label: 'Senin' },
  { value: 'selasa', label: 'Selasa' },
  { value: 'rabu', label: 'Rabu' },
  { value: 'kamis', label: 'Kamis' },
  { value: 'jumat', label: 'Jumat' },
  { value: 'sabtu', label: 'Sabtu' },
  { value: 'ahad', label: 'Ahad' },
];

const allJuzOptions = Array.from({ length: 30 }, (_, i) => ({
  value: String(i + 1),
  label: `Juz ${i + 1}`
}));

const pratikrarMethodOptions = [
  {
    id: 'Nuroniyah',
    title: '(Nuroniyah)',
    desc: 'Metode Qaida Nuroniyah untuk perbaikan makhorijul & shifatul huruf serta pembiasaan makhraj yang tartil.',
    badge: 'Fokus Makhraj & Sifat',
  },
  {
    id: 'Iqra Firdaus',
    title: '(Iqra Firdaus)',
    desc: 'Metode tahsin Iqra Firdaus untuk penguatan lafal huruf dan dasar-dasar tilawah.',
    badge: 'Dasar & Tartil',
  },
  {
    id: 'Metode Asy Syafi\'i',
    title: '(Metode Asy Syafi\'i)',
    desc: 'Panduan tajwid & makhorijul huruf praktis berstandar Metode Asy-Syafi\'i.',
    badge: 'Tajwid Terpadu',
  },
];

const FALLBACK_QUESTIONS: Record<string, Omit<Question, 'field_key' | 'section' | 'sort_order'>> = {
  commitment_info: {
    label: "🤝 Akad Komitmen & Etika Mu'allimah",
    description: "Silakan baca dan centang setiap poin di bawah ini sebagai bentuk pemahaman dan kesepakatan Ukhti terhadap akad MTI:",
    warning_text: null,
    is_required: false,
    is_active: true,
  },
  tajweed_institution: {
    label: "Lembaga Belajar Tajwid",
    description: "e.g. MTI, LTQ, dsb",
    warning_text: null,
    is_required: true,
    is_active: true,
  },
  quran_institution: {
    label: "Lembaga Tahfidz",
    description: "e.g. Markaz Tikrar, dsb",
    warning_text: null,
    is_required: true,
    is_active: true,
  },
  teaching_communities: {
    label: "Komunitas / Tempat Mengajar Saat Ini",
    description: "e.g. LTQ A, Majelis Taklim B, dsb (kosongkan jika tidak ada)",
    warning_text: null,
    is_required: false,
    is_active: true,
  },
  memorized_tajweed_matan: {
    label: "Matan Tajwid yang Dihafal",
    description: "e.g. Tuhfatul Athfal, Jazariyah",
    warning_text: null,
    is_required: false,
    is_active: true,
  },
  studied_matan_exegesis: {
    label: "Syarah Matan yang Dipelajari",
    description: "e.g. Aisar, dsb",
    warning_text: null,
    is_required: false,
    is_active: true,
  },
  memorization_level: {
    label: "Jumlah Hafalan Al-Quran saat ini (Juz)",
    description: "Pilih jumlah hafalan antara 1 sampai 30 juz",
    warning_text: null,
    is_required: true,
    is_active: true,
  },
  memorized_juz: {
    label: "Juz yang Sudah Dihafal",
    description: "Centang juz yang sudah dihafal",
    warning_text: null,
    is_required: true,
    is_active: true,
  },
  examined_juz: {
    label: "Juz yang Sudah Diuji (Tashih/Imtihan)",
    description: "Centang juz yang sudah diuji",
    warning_text: null,
    is_required: false,
    is_active: true,
  },
  certified_juz: {
    label: "Juz yang Sudah Mendapat Sertifikat",
    description: "Centang juz yang sudah mendapat sertifikat",
    warning_text: null,
    is_required: false,
    is_active: true,
  },
  class_tikrar: {
    label: "Kelas Tikrar",
    description: "Kelas hafalan Al-Quran berulang (standard/ziyadah).",
    warning_text: null,
    is_required: true,
    is_active: true,
  },
  class_pratikrar: {
    label: "Kelas Pra-Tikrar",
    description: "Kelas persiapan dan pembekalan materi tajwid/tashih dasar.",
    warning_text: null,
    is_required: true,
    is_active: true,
  },


  preferred_max_thalibah: {
    label: "Maksimal Tholibah per Kelas",
    description: "Pilih kapasitas maksimal tholibah per kelas",
    warning_text: null,
    is_required: true,
    is_active: true,
  },
  preferred_juz: {
    label: "Juz yang Bersedia Diampu",
    description: "Pilih minimal satu juz yang ingin diampu",
    warning_text: null,
    is_required: true,
    is_active: true,
  },
  teaching_schedule: {
    label: "Jadwal Mengajar per Program (WIB)",
    description: "Tentukan jadwal mengajar utama dan cadangan untuk masing-masing kelas yang diampu.",
    warning_text: null,
    is_required: true,
    is_active: true,
  },
};

const getFallbackIcon = (key: string): string => {
  switch (key) {
    case 'free_program': return '🎁';
    case 'standard_package': return '📦';
    case 'revenue_share': return '🤝';
    case 'complaints_mara': return '📞';
    case 'technical_ucy': return '💻';
    case 'permit_musyrifah': return '⏱️';
    case 'no_makeup_class': return '📅';
    case 'paid_class_incentive': return '🌟';
    case 'family_spirit': return '❤️';
    case 'batch_period': return '⏳';
    case 'freedom_to_continue': return '🕊️';
    default: return '📝';
  }
};

function MuallimahRegistrationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const { settings: formSettings, isLoading: settingsLoading } = useFormSettings();
  const { registrationBatch, isLoading: batchLoading } = useRegistrationBatch();
  const { juzOptions, isLoading: juzLoading } = useJuzOptions();

  // Dynamic active juz options from Pengaturan Pilihan Juz (tabel juz_options)
  const activeJuzNumbers = useMemo(() => {
    const active = (juzOptions || []).filter(j => j.is_active);
    if (active.length === 0) return new Set<string>();
    return new Set(active.map(j => String(j.juz_number)));
  }, [juzOptions]);

  const availableJuzToTeach = useMemo(() => {
    if (activeJuzNumbers.size === 0) return allJuzOptions;
    return allJuzOptions.filter(juz => activeJuzNumbers.has(juz.value));
  }, [activeJuzNumbers]);
  const supabase = createClient();
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [batchId, setBatchId] = useState<string>('');
  const [batchInfo, setBatchInfo] = useState<any>(null);
  const [userData, setUserData] = useState<any>(null);
  const [isFormSubmitted, setIsFormSubmitted] = useState(false);
  const [profileExists, setProfileExists] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionsLoading, setQuestionsLoading] = useState(true);

  // Edit mode states
  const [isEditMode, setIsEditMode] = useState(false);
  const [hasExistingRegistration, setHasExistingRegistration] = useState(false);
  const [akadStatus, setAkadStatus] = useState<string | null>(null);
  const [editPhase, setEditPhase] = useState<EditPhaseClientInfo | null>(null);
  const [editHistory, setEditHistory] = useState<EditHistoryItem[]>([]);
  const [editReason, setEditReason] = useState('');
  const [eligibility, setEligibility] = useState<{
    isAdmin: boolean;
    isAlumni: boolean;
    isRegisteredMuallimahRole: boolean;
    isKaderMuallimah: boolean;
    completedJuzs: number[];
    activeJuzs: number[];
    hasCompletedJuz30: boolean;
    canRegisterMuallimahTikrar: boolean;
    canRegisterHalaqahMuallimahTikrar: boolean;
    canAccessMuallimahPortal: boolean;
    teachingEligibilityByJuz: Record<number, { eligible: boolean; reason: string; matchedBy?: string }>;
  } | null>(null);
  const [eligibilityLoaded, setEligibilityLoaded] = useState(false);

  const [formData, setFormData] = useState<MuallimahFormData>({
    tajweed_institution: '',
    quran_institution: '',
    teaching_communities: '',
    memorized_tajweed_matan: '',
    studied_matan_exegesis: '',
    memorization_level: '',
    memorized_juz: [],
    examined_juz: [],
    certified_juz: [],
    age: undefined,
    
    preferred_juz: [],
    preferred_pratikrar_methods: [],
    class_tikrar: false,
    class_pratikrar: false,
    class_halaqah_muallimah_tikrar: false,
    preferred_max_thalibah: 10,
    
    schedule_tikrar_day: '',
    schedule_tikrar_time_start: '',
    schedule_tikrar_time_end: '',
    schedule_tikrar_day2: '',
    schedule_tikrar_time_start2: '',
    schedule_tikrar_time_end2: '',

    schedule_pratikrar_day: '',
    schedule_pratikrar_time_start: '',
    schedule_pratikrar_time_end: '',
    schedule_pratikrar_day2: '',
    schedule_pratikrar_time_start2: '',
    schedule_pratikrar_time_end2: '',


    understands_commitment: false,
    agreed_items: [],
  });

  // Fetch Questions
  useEffect(() => {
    async function loadQuestions() {
      try {
        const response = await fetch('/api/pendaftaran/questions?type=muallimah', {
          cache: 'no-store',
        });
        const result = await response.json().catch(() => null);
        if (response.ok && result?.success && result.data) {
          setQuestions(result.data as Question[]);
        }
      } catch (error) {
        console.error('Error fetching muallimah questions:', error);
      } finally {
        setQuestionsLoading(false);
      }
    }
    loadQuestions();
  }, []);

  // Synchronize preferred_juz with memorized_juz AND MTI teaching eligibility rules (#8 & #9)
  useEffect(() => {
    if (formData.preferred_juz.length > 0) {
      const adjustedPreferred = formData.preferred_juz.filter(v => {
        if (!formData.memorized_juz.includes(v)) return false;
        if (eligibility && !eligibility.isAdmin) {
          const juzNum = parseInt(v, 10);
          const rule = eligibility.teachingEligibilityByJuz?.[juzNum];
          if (rule && !rule.eligible) return false;
        }
        return true;
      });
      if (adjustedPreferred.length !== formData.preferred_juz.length) {
        setFormData(prev => ({ ...prev, preferred_juz: adjustedPreferred }));
      }
    }
  }, [formData.memorized_juz, formData.preferred_juz, eligibility]);

  const getQuestionMeta = (key: string) => {
    const dbQ = questions.find(q => q.field_key === key);
    if (dbQ) {
      return {
        label: dbQ.label,
        description: dbQ.description,
        warning_text: dbQ.warning_text,
        is_required: dbQ.is_required,
        is_active: dbQ.is_active
      };
    }
    const fallback = FALLBACK_QUESTIONS[key];
    return {
      ...fallback,
      is_active: true
    };
  };

  const commitmentQuestions = useMemo(() => {
    const activeCommitments = questions.filter(q => q.section === 3 && q.is_active && q.field_key !== 'commitment_info');
    if (activeCommitments.length > 0) return activeCommitments;
    // Fallback if DB questions are empty/not yet loaded
    return Object.entries(FALLBACK_QUESTIONS)
      .filter(([key]) => [
        'free_program', 'standard_package', 'revenue_share', 
        'complaints_mara', 'technical_ucy', 'permit_musyrifah', 
        'no_makeup_class', 'paid_class_incentive', 'family_spirit', 
        'batch_period', 'freedom_to_continue'
      ].includes(key))
      .map(([key, value]) => ({
        field_key: key,
        section: 3,
        label: value.label,
        description: value.description,
        warning_text: value.warning_text,
        is_active: value.is_active,
        is_required: value.is_required,
        sort_order: 0,
        options: { icon: getFallbackIcon(key) }
      }));
  }, [questions]);

  // Load agreed items if already submitted/signed
  useEffect(() => {
    if (formData.understands_commitment && formData.agreed_items.length === 0 && commitmentQuestions.length > 0) {
      setFormData(prev => ({
        ...prev,
        agreed_items: commitmentQuestions.map(q => q.field_key)
      }));
    }
  }, [formData.understands_commitment, commitmentQuestions]);

  // Check if user is an alumnus and has not filled in their testimonial
  useEffect(() => {
    async function checkAlumniStatus() {
      try {
        const res = await fetch('/api/alumni/testimonial/my');
        if (res.ok) {
          const data = await res.json();
          const shouldBlock = data.requiresTestimonialBeforeRegister !== undefined
            ? data.requiresTestimonialBeforeRegister
            : (data.isAlumni && !data.isAdmin && !data.testimonial);
          if (shouldBlock) {
            toast.error('Afwan Ukhti, Ukhti harus mengisi testimoni alumni terlebih dahulu.');
            router.push('/alumni');
          }
        }
      } catch (err) {
        console.error('Error checking alumni status:', err);
      }
    }
    if (user) {
      checkAlumniStatus();
    }
  }, [user, router]);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [authLoading, isAuthenticated, router]);

  // AUTO-SAVE: Load draft from localStorage on mount
  useEffect(() => {
    if (user?.id && !isFormSubmitted && !hasExistingRegistration) {
      const savedDraft = localStorage.getItem(`muallimah_draft_${user.id}`);
      if (savedDraft) {
        try {
          const parsed = JSON.parse(savedDraft);
          // Only load if current formData is mostly empty to avoid overwriting DB data
          setFormData(prev => {
            // Check if we already have meaningful data (e.g. from DB)
            const hasExistingData = prev.tajweed_institution || prev.preferred_juz.length > 0;
            if (!hasExistingData) {
              return { ...prev, ...parsed };
            }
            return prev;
          });
        } catch (e) {
          console.error('Error loading draft:', e);
        }
      }
    }
  }, [user?.id, isFormSubmitted, hasExistingRegistration]);

  // AUTO-SAVE: Save to localStorage whenever formData changes
  useEffect(() => {
    if (user?.id && !isFormSubmitted && !hasExistingRegistration && formData) {
      const timeoutId = setTimeout(() => {
        // Don't save if it's just the initial empty state
        const hasData = Object.values(formData).some(val => 
          Array.isArray(val) ? val.length > 0 : !!val
        );
        if (hasData) {
          localStorage.setItem(`muallimah_draft_${user.id}`, JSON.stringify(formData));
        }
      }, 1000);
      return () => clearTimeout(timeoutId);
    }
  }, [formData, user?.id, isFormSubmitted, hasExistingRegistration]);

  // Set batchId
  useEffect(() => {
    const batchFromUrl = searchParams.get('batchId') || searchParams.get('batch');
    if (batchFromUrl) {
      setBatchId(batchFromUrl);
      fetchBatchInfo(batchFromUrl);
    } else if (registrationBatch?.id && !batchId) {
      setBatchId(registrationBatch.id);
      setBatchInfo(registrationBatch);
    }
  }, [searchParams, registrationBatch]);

  // Load user data and existing registration/akad
  useEffect(() => {
    if (user) {
      fetchUserData();
    }
  }, [user]);

  useEffect(() => {
    if (user && batchId) {
      fetchProfileAndAkad();
    }
  }, [user, batchId]);

  const fetchProfileAndAkad = async () => {
    try {
      const response = await fetch(`/api/pendaftaran/muallimah?batch_id=${encodeURIComponent(batchId)}`, {
        cache: 'no-store',
      });
      const json = await response.json().catch(() => null);
      if (!response.ok || !json?.success) {
        throw new Error(json?.error?.message || json?.error || 'Gagal memuat data pendaftaran');
      }

      const { profile, akad, editPhase: fetchedPhase, history: fetchedHistory, eligibility: fetchedEligibility } = json.data || {};
      if (fetchedEligibility) {
        setEligibility(fetchedEligibility);
        setEligibilityLoaded(true);
        if (!akad) {
          setFormData(prev => ({
            ...prev,
            class_tikrar: Boolean(fetchedEligibility.canRegisterMuallimahTikrar),
            class_pratikrar: !fetchedEligibility.canRegisterMuallimahTikrar && Boolean(fetchedEligibility.canAccessMuallimahPortal),
          }));
        }
      } else {
        setEligibilityLoaded(true);
      }

      if (profile) {
        setProfileExists(true);
        setFormData(prev => ({
          ...prev,
          tajweed_institution: profile.tajweed_institution || '',
          quran_institution: profile.quran_institution || '',
          teaching_communities: profile.teaching_communities || '',
          memorized_tajweed_matan: profile.memorized_tajweed_matan || '',
          studied_matan_exegesis: profile.studied_matan_exegesis || '',
          memorization_level: profile.memorization_level || '',
          memorized_juz: profile.memorized_juz ? (Array.isArray(profile.memorized_juz) ? profile.memorized_juz : profile.memorized_juz.split(', ')) : [],
          examined_juz: profile.examined_juz ? (Array.isArray(profile.examined_juz) ? profile.examined_juz : profile.examined_juz.split(', ')) : [],
          certified_juz: profile.certified_juz ? (Array.isArray(profile.certified_juz) ? profile.certified_juz : profile.certified_juz.split(', ')) : [],
          age: profile.age,
        }));
      }

      setEditPhase(fetchedPhase || null);
      setEditHistory(Array.isArray(fetchedHistory) ? fetchedHistory : []);

      if (akad) {
        setHasExistingRegistration(true);
        setAkadStatus(akad.status || null);
        if (akad.status === 'rejected') {
          setIsFormSubmitted(true);
          setIsEditMode(false);
        } else {
          setIsFormSubmitted(false);
          setIsEditMode(true);
        }

        const preferredSchedule = typeof akad.preferred_schedule === 'string'
          ? JSON.parse(akad.preferred_schedule)
          : akad.preferred_schedule;
        const backupSchedule = typeof akad.backup_schedule === 'string'
          ? JSON.parse(akad.backup_schedule)
          : akad.backup_schedule;

        const isNewFormat = preferredSchedule && (preferredSchedule.tikrar || preferredSchedule.pra_tahfidz || preferredSchedule.berbayar);

        let class_tikrar = false;
        let class_pratikrar = false;

        let schedule_tikrar_day = '';
        let schedule_tikrar_time_start = '';
        let schedule_tikrar_time_end = '';
        let schedule_tikrar_day2 = '';
        let schedule_tikrar_time_start2 = '';
        let schedule_tikrar_time_end2 = '';

        let schedule_pratikrar_day = '';
        let schedule_pratikrar_time_start = '';
        let schedule_pratikrar_time_end = '';
        let schedule_pratikrar_day2 = '';
        let schedule_pratikrar_time_start2 = '';
        let schedule_pratikrar_time_end2 = '';

        if (isNewFormat) {
          class_tikrar = !!preferredSchedule.tikrar;
          class_pratikrar = !!preferredSchedule.pra_tahfidz;

          if (class_tikrar) {
            schedule_tikrar_day = preferredSchedule.tikrar.day || '';
            schedule_tikrar_time_start = preferredSchedule.tikrar.time_start || '';
            schedule_tikrar_time_end = preferredSchedule.tikrar.time_end || '';
            if (backupSchedule?.tikrar) {
              schedule_tikrar_day2 = backupSchedule.tikrar.day || '';
              schedule_tikrar_time_start2 = backupSchedule.tikrar.time_start2 || backupSchedule.tikrar.time_start || '';
              schedule_tikrar_time_end2 = backupSchedule.tikrar.time_end2 || backupSchedule.tikrar.time_end || '';
            }
          }
          if (class_pratikrar) {
            schedule_pratikrar_day = preferredSchedule.pra_tahfidz.day || '';
            schedule_pratikrar_time_start = preferredSchedule.pra_tahfidz.time_start || '';
            schedule_pratikrar_time_end = preferredSchedule.pra_tahfidz.time_end || '';
            if (backupSchedule?.pra_tahfidz) {
              schedule_pratikrar_day2 = backupSchedule.pra_tahfidz.day || '';
              schedule_pratikrar_time_start2 = backupSchedule.pra_tahfidz.time_start2 || backupSchedule.pra_tahfidz.time_start || '';
              schedule_pratikrar_time_end2 = backupSchedule.pra_tahfidz.time_end2 || backupSchedule.pra_tahfidz.time_end || '';
            }
          }
        } else {
          const legacyClassType = akad.class_type || '';
          if (legacyClassType.includes('tikrar_tahfidz')) {
            class_tikrar = true;
            schedule_tikrar_day = preferredSchedule?.day || '';
            schedule_tikrar_time_start = preferredSchedule?.time_start || '';
            schedule_tikrar_time_end = preferredSchedule?.time_end || '';
            schedule_tikrar_day2 = backupSchedule?.day || '';
            schedule_tikrar_time_start2 = backupSchedule?.time_start || '';
            schedule_tikrar_time_end2 = backupSchedule?.time_end || '';
          } else if (legacyClassType.includes('pra_tahfidz')) {
            class_pratikrar = true;
            schedule_pratikrar_day = preferredSchedule?.day || '';
            schedule_pratikrar_time_start = preferredSchedule?.time_start || '';
            schedule_pratikrar_time_end = preferredSchedule?.time_end || '';
            schedule_pratikrar_day2 = backupSchedule?.day || '';
            schedule_pratikrar_time_start2 = backupSchedule?.time_start || '';
            schedule_pratikrar_time_end2 = backupSchedule?.time_end || '';
          }
        }

        const rawPratikrarMethods = akad.preferred_pratikrar_methods || profile?.preferred_pratikrar_methods || '';
        const parsedPratikrarMethods = rawPratikrarMethods
          ? (Array.isArray(rawPratikrarMethods) ? rawPratikrarMethods : rawPratikrarMethods.split(',').map((s: string) => s.trim()).filter(Boolean))
          : [];

        setFormData(prev => ({
          ...prev,
          preferred_juz: akad.preferred_juz ? (Array.isArray(akad.preferred_juz) ? akad.preferred_juz : akad.preferred_juz.split(', ')) : [],
          preferred_pratikrar_methods: parsedPratikrarMethods,
          preferred_max_thalibah: akad.preferred_max_thalibah,
          class_tikrar,
          class_pratikrar,
          class_halaqah_muallimah_tikrar: Boolean((akad.class_type || '').includes('halaqah_muallimah_tikrar')),
          schedule_tikrar_day,
          schedule_tikrar_time_start,
          schedule_tikrar_time_end,
          schedule_tikrar_day2,
          schedule_tikrar_time_start2,
          schedule_tikrar_time_end2,
          schedule_pratikrar_day,
          schedule_pratikrar_time_start,
          schedule_pratikrar_time_end,
          schedule_pratikrar_day2,
          schedule_pratikrar_time_start2,
          schedule_pratikrar_time_end2,
          understands_commitment: akad.understands_commitment || false,
        }));
      }
    } catch (error) {
      console.error('Error fetching profile/akad:', error);
    }
  };

  const fetchUserData = async () => {
    try {
      const response = await fetch('/api/auth/me');
      if (!response.ok) throw new Error('Failed to fetch user data');
      const result = await response.json();
      if (result.success && result.data) {
        setUserData(result.data);
        if (result.data?.tanggal_lahir && !formData.age) {
          const birthDate = new Date(result.data.tanggal_lahir);
          const today = new Date();
          let age = today.getFullYear() - birthDate.getFullYear();
          const monthDiff = today.getMonth() - birthDate.getMonth();
          if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
            age--;
          }
          setFormData(prev => ({ ...prev, age }));
        }
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
    }
  };

  const fetchBatchInfo = async (id: string) => {
    try {
      const { data, error } = await supabase.from('batches').select('*').eq('id', id).single();
      if (error) throw error;
      setBatchInfo(data);
    } catch (error) {
      console.error('Error fetching batch info:', error);
    }
  };

  const handleInputChange = (field: keyof MuallimahFormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error for this field
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const handleAgreedItemsToggle = (itemId: string) => {
    setFormData(prev => {
      const current = prev.agreed_items || [];
      const updated = current.includes(itemId)
        ? current.filter(id => id !== itemId)
        : [...current, itemId];
      
      return { 
        ...prev, 
        agreed_items: updated,
        understands_commitment: updated.length === commitmentQuestions.length
      };
    });
  };

  const timeToMinutes = (timeStr: string): number => {
    if (!timeStr) return 0;
    const [hours, minutes] = timeStr.split(':').map(Number);
    return hours * 60 + minutes;
  };

  const hasScheduleConflict = (
    dayA: string, startA: string, endA: string,
    dayB: string, startB: string, endB: string
  ): boolean => {
    if (!dayA || !startA || !endA || !dayB || !startB || !endB) return false;
    if (dayA.toLowerCase() !== dayB.toLowerCase()) return false;

    const startMinA = timeToMinutes(startA);
    const endMinA = timeToMinutes(endA);
    const startMinB = timeToMinutes(startB);
    const endMinB = timeToMinutes(endB);

    // Conflict if: startA < endB AND startB < endA
    return startMinA < endMinB && startMinB < endMinA;
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    const metaTajweed = getQuestionMeta('tajweed_institution');
    if (metaTajweed.is_active && metaTajweed.is_required && !formData.tajweed_institution?.trim()) {
      newErrors.tajweed_institution = `${metaTajweed.label} harus diisi`;
    }

    const metaQuran = getQuestionMeta('quran_institution');
    if (metaQuran.is_active && metaQuran.is_required && !formData.quran_institution?.trim()) {
      newErrors.quran_institution = `${metaQuran.label} harus diisi`;
    }

    const metaCommunities = getQuestionMeta('teaching_communities');
    if (metaCommunities.is_active && metaCommunities.is_required && !formData.teaching_communities?.trim()) {
      newErrors.teaching_communities = `${metaCommunities.label} harus diisi`;
    }

    const metaTajweedMatan = getQuestionMeta('memorized_tajweed_matan');
    if (metaTajweedMatan.is_active && metaTajweedMatan.is_required && !formData.memorized_tajweed_matan?.trim()) {
      newErrors.memorized_tajweed_matan = `${metaTajweedMatan.label} harus diisi`;
    }

    const metaMatanExegesis = getQuestionMeta('studied_matan_exegesis');
    if (metaMatanExegesis.is_active && metaMatanExegesis.is_required && !formData.studied_matan_exegesis?.trim()) {
      newErrors.studied_matan_exegesis = `${metaMatanExegesis.label} harus diisi`;
    }

    const metaLevel = getQuestionMeta('memorization_level');
    if (metaLevel.is_active && metaLevel.is_required && !formData.memorization_level) {
      newErrors.memorization_level = 'Pilih jumlah hafalan';
    }

    const metaMemorized = getQuestionMeta('memorized_juz');
    if (metaMemorized.is_active && metaMemorized.is_required && (!formData.memorized_juz || formData.memorized_juz.length === 0)) {
      newErrors.memorized_juz = 'Pilih minimal satu juz yang sudah dihafal';
    }

    // Validasi Pilihan Kelas Wajib
    const metaTikrar = getQuestionMeta('class_tikrar');
    const metaPratikrar = getQuestionMeta('class_pratikrar');

    const activeRequiredClasses: string[] = [];
    if (metaTikrar.is_active) activeRequiredClasses.push('tikrar');
    if (metaPratikrar.is_active) activeRequiredClasses.push('pratikrar');

    if (activeRequiredClasses.length > 0) {
      const selectedTikrar = metaTikrar.is_active && formData.class_tikrar;
      const selectedPratikrar = metaPratikrar.is_active && formData.class_pratikrar;
      const selectedHalaqahMuallimah = Boolean(formData.class_halaqah_muallimah_tikrar && eligibility?.canRegisterHalaqahMuallimahTikrar);
      if (!selectedTikrar && !selectedPratikrar && !selectedHalaqahMuallimah) {
        newErrors.class_selection = 'Pilih minimal salah satu kelas/halaqah yang tersedia untuk Ukhti';
      }
    }

    // Validasi Pilihan Juz (HANYA jika Kelas Tikrar dipilih)
    if (formData.class_tikrar) {
      const metaPreferred = getQuestionMeta('preferred_juz');
      if (metaPreferred.is_active && metaPreferred.is_required && (!formData.preferred_juz || formData.preferred_juz.length === 0)) {
        newErrors.preferred_juz = 'Pilih minimal satu juz yang ingin diampu untuk Kelas Tikrar';
      }
    }

    // Validasi Metode Pra-Tikrar (HANYA jika Kelas Pra-Tikrar dipilih)
    if (formData.class_pratikrar) {
      if (!formData.preferred_pratikrar_methods || formData.preferred_pratikrar_methods.length === 0) {
        newErrors.preferred_pratikrar_methods = 'Pilih minimal satu metode Pra-Tikrar yang ingin diampu';
      }
    }

    // Validasi Detail Jadwal per Program
    if (metaTikrar.is_active && formData.class_tikrar) {
      if (!formData.schedule_tikrar_day) newErrors.schedule_tikrar_day = 'Pilih hari kelas Tikrar';
      if (!formData.schedule_tikrar_time_start) newErrors.schedule_tikrar_time_start = 'Pilih jam mulai kelas Tikrar';
      if (!formData.schedule_tikrar_time_end) newErrors.schedule_tikrar_time_end = 'Pilih jam selesai kelas Tikrar';
    }

    if (metaPratikrar.is_active && formData.class_pratikrar) {
      if (!formData.schedule_pratikrar_day) newErrors.schedule_pratikrar_day = 'Pilih hari kelas Pra-Tikrar';
      if (!formData.schedule_pratikrar_time_start) newErrors.schedule_pratikrar_time_start = 'Pilih jam mulai kelas Pra-Tikrar';
      if (!formData.schedule_pratikrar_time_end) newErrors.schedule_pratikrar_time_end = 'Pilih jam selesai kelas Pra-Tikrar';
    }



    // Deteksi Tumpang Tindih Jadwal (Schedule Conflict Detection)
    if (!newErrors.schedule_tikrar_day && !newErrors.schedule_pratikrar_day) {
      if (metaTikrar.is_active && formData.class_tikrar && metaPratikrar.is_active && formData.class_pratikrar) {
        if (hasScheduleConflict(
          formData.schedule_tikrar_day, formData.schedule_tikrar_time_start, formData.schedule_tikrar_time_end,
          formData.schedule_pratikrar_day, formData.schedule_pratikrar_time_start, formData.schedule_pratikrar_time_end
        )) {
          newErrors.schedule_conflict = 'Jadwal Utama kelas Tikrar and kelas Pra-Tikrar saling bertabrakan';
        }
      }
    }





    if (!formData.understands_commitment || formData.agreed_items.length < commitmentQuestions.length) {
      newErrors.understands_commitment = 'Harap setujui semua butir akad komitmen';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchId) {
      toast.error('Batch ID tidak ditemukan. Silakan kembali ke halaman pendaftaran.');
      return;
    }
    
    if (isFormSubmitted) return;
    
    if (!validateForm()) {
      toast.error('Mohon lengkapi semua field yang wajib diisi');
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/pendaftaran/muallimah', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          formData,
          userData,
          user,
          batchId,
          editReason: editReason.trim() || undefined,
        }),
      });
      const result = await response.json().catch(() => null);
      if (response.ok && result?.success) {
        toast.success(result.message || "Pendaftaran Mu'allimah berhasil dikirim!");
        // Clear auto-save draft on success
        if (user?.id) {
          localStorage.removeItem(`muallimah_draft_${user.id}`);
        }
        const wasEditMode = isEditMode || hasExistingRegistration;
        setHasExistingRegistration(true);
        setIsEditMode(true);
        setEditReason('');
        if (wasEditMode && (result.editPhase === 'after_daftar_ulang' || editPhase?.phase === 'after_daftar_ulang' || result.historyRecorded || (result.notificationsSent?.sentCount || 0) > 0)) {
          await fetchProfileAndAkad();
        } else {
          router.push('/dashboard');
        }
      } else {
        toast.error(result?.error || `Gagal mengirim pendaftaran (HTTP ${response.status}). Silakan muat ulang halaman dan coba lagi.`);
      }
    } catch (error: any) {
      toast.error(error?.message || 'Terjadi kesalahan');
    } finally {
      setIsLoading(false);
    }
  };

  if (authLoading || batchLoading || questionsLoading || settingsLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    );
  }

  const isAdmin = user?.roles?.includes('admin') || user?.roles?.includes('super_admin') || user?.role === 'admin';
  const canAccessPortal = eligibilityLoaded
    ? Boolean(eligibility?.canAccessMuallimahPortal || isAdmin)
    : Boolean(isAdmin || user?.roles?.includes('muallimah') || user?.role === 'muallimah' || hasExistingRegistration);

  if (eligibilityLoaded && !canAccessPortal) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 shadow-sm border border-gray-100 text-center space-y-4">
          <div className="h-16 w-16 mx-auto rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
            <Lock className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-black text-gray-900">Akses Khusus Internal MTI</h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            Pendaftaran Mu&apos;allimah saat ini <strong>tertutup untuk umum/pihak luar</strong>. Pendaftaran Mu&apos;allimah Tikrar Tahfidz hanya terbuka bagi peserta yang tergabung dalam <strong>Grup Kader Mu&apos;allimah</strong> atau Mu&apos;allimah terdaftar MTI.
          </p>
          <div className="pt-2">
            <Button onClick={() => router.push('/pendaftaran')} className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl">
              Kembali ke Halaman Pendaftaran
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      <div className="text-center mb-8">
        <Link href="/pendaftaran" className="text-sm text-gray-500 hover:text-green-600 mb-4 inline-block">
          ← Kembali ke Program
        </Link>
        <h1 className="text-3xl font-bold text-gray-900">Pendaftaran Mu'allimah</h1>
        <p className="text-gray-600 mt-2">
          {batchInfo?.name || 'Memuat...'} • Profil Permanen & Akad Batch
        </p>
      </div>

      {isFormSubmitted && akadStatus === 'rejected' && (
        <Alert className="mb-6 bg-rose-50 border-rose-200">
          <Info className="h-4 w-4 text-rose-600" />
          <AlertDescription className="text-rose-800 font-medium">
            Pendaftaran Mu'allimah Ukhti pada batch ini berstatus tidak disetujui. Silakan hubungi admin untuk informasi lebih lanjut.
          </AlertDescription>
        </Alert>
      )}

      {hasExistingRegistration && akadStatus !== 'rejected' && (
        <div className="mb-6 space-y-4">
          <Alert className={akadStatus === 'approved' ? 'bg-emerald-50 border-emerald-200' : 'bg-blue-50 border-blue-200'}>
            <CheckCircle2 className={akadStatus === 'approved' ? 'h-4 w-4 text-emerald-600' : 'h-4 w-4 text-blue-600'} />
            <AlertDescription className={akadStatus === 'approved' ? 'text-emerald-900 text-sm' : 'text-blue-900 text-sm'}>
              {akadStatus === 'approved'
                ? 'Akad & Pendaftaran Mu\'allimah Ukhti sudah disetujui. Ukhti tetap dapat memperbarui profil maupun jadwal mengajar di bawah ini.'
                : 'Pendaftaran Mu\'allimah Ukhti sudah tercatat dan sedang menunggu review. Ukhti dapat memperbarui data atau jadwal kapan saja.'}
            </AlertDescription>
          </Alert>

          <RegistrationEditPhaseBanner
            editPhase={editPhase}
            isMuallimahClass
            editReason={editReason}
            onEditReasonChange={setEditReason}
          />

          <EditHistoryTimeline
            history={editHistory}
            title="Riwayat Perubahan Data & Jadwal Mengajar"
          />
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Step 1: Profile */}
        <Card className={profileExists ? "opacity-95 bg-gray-50/50" : ""}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-xl">
              <GraduationCap className="w-6 h-6 text-green-600" />
              1. Profil & Latar Belakang
            </CardTitle>
            <CardDescription>
              Informasi ini disimpan secara permanen untuk semua batch di masa mendatang.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-8">
            {/* Read-only User Data from Profile */}
            <div className="bg-green-50/50 p-4 rounded-xl border border-green-100 mb-2">
              <h3 className="text-sm font-bold text-green-800 mb-3 uppercase tracking-wider flex items-center gap-2">
                <Info className="w-4 h-4" />
                Data Profil Dasar
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                <div className="space-y-1">
                  <Label className="text-xs text-gray-500 uppercase">Nama Lengkap</Label>
                  <p className="text-sm font-medium">{userData?.full_name || '-'}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-gray-500 uppercase">Nama Kunyah</Label>
                  <p className="text-sm font-medium">{userData?.nama_kunyah || '-'}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-gray-500 uppercase">Email</Label>
                  <p className="text-sm font-medium">{user?.email || '-'}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-gray-500 uppercase">WhatsApp</Label>
                  <p className="text-sm font-medium">{userData?.whatsapp || '-'}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-gray-500 uppercase">Telegram</Label>
                  <p className="text-sm font-medium">{userData?.telegram || '-'}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-gray-500 uppercase">Pekerjaan</Label>
                  <p className="text-sm font-medium">{userData?.pekerjaan || '-'}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-gray-500 uppercase">Tempat Lahir</Label>
                  <p className="text-sm font-medium">{userData?.tempat_lahir || '-'}</p>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-gray-500 uppercase">Zona Waktu</Label>
                  <p className="text-sm font-medium">{userData?.zona_waktu || 'WIB'}</p>
                </div>
                <div className="col-span-full space-y-1">
                  <Label className="text-xs text-gray-500 uppercase">Alamat Lengkap</Label>
                  <p className="text-sm font-medium">{userData?.alamat || '-'}</p>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-green-100 flex items-center justify-between">
                <p className="text-[10px] text-green-600 italic">* Data di atas diambil dari profil akun Ukhti. Jika ingin mengubahnya, silakan hubungi admin.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {getQuestionMeta('tajweed_institution').is_active && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-1">
                    {getQuestionMeta('tajweed_institution').label}
                    {getQuestionMeta('tajweed_institution').is_required && <span className="text-red-500">*</span>}
                  </Label>
                  <Input 
                    placeholder={getQuestionMeta('tajweed_institution').description || "e.g. MTI, LTQ, dsb"} 
                    value={formData.tajweed_institution}
                    onChange={(e) => handleInputChange('tajweed_institution', e.target.value)}
                    disabled={isFormSubmitted}
                    className={errors.tajweed_institution ? "border-red-500" : ""}
                  />
                  {errors.tajweed_institution && <p className="text-xs text-red-500">{errors.tajweed_institution}</p>}
                  {getQuestionMeta('tajweed_institution').warning_text && (
                    <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded-lg mt-1">{getQuestionMeta('tajweed_institution').warning_text}</p>
                  )}
                </div>
              )}
              {getQuestionMeta('quran_institution').is_active && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-1">
                    {getQuestionMeta('quran_institution').label}
                    {getQuestionMeta('quran_institution').is_required && <span className="text-red-500">*</span>}
                  </Label>
                  <Input 
                    placeholder={getQuestionMeta('quran_institution').description || "e.g. Markaz Tikrar, dsb"}
                    value={formData.quran_institution}
                    onChange={(e) => handleInputChange('quran_institution', e.target.value)}
                    disabled={isFormSubmitted}
                    className={errors.quran_institution ? "border-red-500" : ""}
                  />
                  {errors.quran_institution && <p className="text-xs text-red-500">{errors.quran_institution}</p>}
                  {getQuestionMeta('quran_institution').warning_text && (
                    <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded-lg mt-1">{getQuestionMeta('quran_institution').warning_text}</p>
                  )}
                </div>
              )}
              {getQuestionMeta('teaching_communities').is_active && (
                <div className="space-y-2 col-span-full">
                  <Label className="flex items-center gap-1">
                    {getQuestionMeta('teaching_communities').label}
                    {getQuestionMeta('teaching_communities').is_required && <span className="text-red-500">*</span>}
                  </Label>
                  <Input 
                    placeholder={getQuestionMeta('teaching_communities').description || "e.g. LTQ A, Majelis Taklim B, dsb (kosongkan jika tidak ada)"}
                    value={formData.teaching_communities || ''}
                    onChange={(e) => handleInputChange('teaching_communities', e.target.value)}
                    disabled={isFormSubmitted}
                    className={errors.teaching_communities ? "border-red-500" : ""}
                  />
                  {errors.teaching_communities && <p className="text-xs text-red-500">{errors.teaching_communities}</p>}
                  {getQuestionMeta('teaching_communities').warning_text && (
                    <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded-lg mt-1">{getQuestionMeta('teaching_communities').warning_text}</p>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {getQuestionMeta('memorized_tajweed_matan').is_active && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-1">
                    {getQuestionMeta('memorized_tajweed_matan').label}
                    {getQuestionMeta('memorized_tajweed_matan').is_required && <span className="text-red-500">*</span>}
                  </Label>
                  <Input 
                    placeholder={getQuestionMeta('memorized_tajweed_matan').description || "e.g. Tuhfatul Athfal, Jazariyah"}
                    value={formData.memorized_tajweed_matan}
                    onChange={(e) => handleInputChange('memorized_tajweed_matan', e.target.value)}
                    disabled={isFormSubmitted}
                    className={errors.memorized_tajweed_matan ? "border-red-500" : ""}
                  />
                  {errors.memorized_tajweed_matan && <p className="text-xs text-red-500">{errors.memorized_tajweed_matan}</p>}
                  {getQuestionMeta('memorized_tajweed_matan').warning_text && (
                    <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded-lg mt-1">{getQuestionMeta('memorized_tajweed_matan').warning_text}</p>
                  )}
                </div>
              )}
              {getQuestionMeta('studied_matan_exegesis').is_active && (
                <div className="space-y-2">
                  <Label className="flex items-center gap-1">
                    {getQuestionMeta('studied_matan_exegesis').label}
                    {getQuestionMeta('studied_matan_exegesis').is_required && <span className="text-red-500">*</span>}
                  </Label>
                  <Input 
                    placeholder={getQuestionMeta('studied_matan_exegesis').description || "e.g. Aisar, dsb"}
                    value={formData.studied_matan_exegesis}
                    onChange={(e) => handleInputChange('studied_matan_exegesis', e.target.value)}
                    disabled={isFormSubmitted}
                    className={errors.studied_matan_exegesis ? "border-red-500" : ""}
                  />
                  {errors.studied_matan_exegesis && <p className="text-xs text-red-500">{errors.studied_matan_exegesis}</p>}
                  {getQuestionMeta('studied_matan_exegesis').warning_text && (
                    <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded-lg mt-1">{getQuestionMeta('studied_matan_exegesis').warning_text}</p>
                  )}
                </div>
              )}
            </div>

            {getQuestionMeta('memorization_level').is_active && (
              <div className="space-y-3">
                <Label className="text-base font-semibold flex items-center gap-1">
                  {getQuestionMeta('memorization_level').label}
                  {getQuestionMeta('memorization_level').is_required && <span className="text-red-500">*</span>}
                </Label>
                <div className="flex items-center gap-3 bg-gray-50/50 p-3 rounded-2xl border border-gray-100 w-fit">
                  <Button
                    type="button"
                    onClick={() => {
                      const current = parseInt(formData.memorization_level) || 0;
                      if (current > 1) {
                        handleInputChange('memorization_level', String(current - 1));
                      } else if (current === 1) {
                        handleInputChange('memorization_level', '');
                      }
                    }}
                    disabled={isFormSubmitted || !formData.memorization_level}
                    className="h-10 w-10 rounded-full bg-white hover:bg-gray-100 border border-gray-200 text-gray-700 flex items-center justify-center font-bold text-xl transition-all active:scale-95 shadow-sm shrink-0"
                  >
                    -
                  </Button>
                  
                  <div className="flex flex-col items-center justify-center min-w-[120px]">
                    <Input
                      type="number"
                      min={1}
                      max={30}
                      placeholder="Pilih Juz"
                      value={formData.memorization_level || ''}
                      onChange={(e) => {
                        const valStr = e.target.value;
                        if (valStr === '') {
                          handleInputChange('memorization_level', '');
                          return;
                        }
                        let val = parseInt(valStr) || 1;
                        if (val < 1) val = 1;
                        if (val > 30) val = 30;
                        handleInputChange('memorization_level', String(val));
                      }}
                      disabled={isFormSubmitted}
                      className="h-10 w-20 text-center font-black text-lg border-gray-200 rounded-xl focus:ring-2 focus:ring-green-600/20 focus:border-green-600 bg-white"
                    />
                    <span className="text-[10px] font-bold text-gray-400 mt-1 uppercase tracking-wider">
                      {!formData.memorization_level ? 'Belum dipilih' : (parseInt(formData.memorization_level) === 30 ? '30 Juz (Kamil)' : `${formData.memorization_level} Juz`)}
                    </span>
                  </div>

                  <Button
                    type="button"
                    onClick={() => {
                      const current = parseInt(formData.memorization_level) || 0;
                      if (current < 30) {
                        handleInputChange('memorization_level', String(current + 1));
                      }
                    }}
                    disabled={isFormSubmitted || (parseInt(formData.memorization_level) || 0) >= 30}
                    className="h-10 w-10 rounded-full bg-green-600 hover:bg-green-700 text-white flex items-center justify-center font-bold text-xl transition-all active:scale-95 shadow-md shrink-0"
                  >
                    +
                  </Button>
                </div>
                {errors.memorization_level && <p className="text-xs text-red-500 font-bold">{errors.memorization_level}</p>}
                {getQuestionMeta('memorization_level').warning_text && (
                  <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded-lg mt-1">{getQuestionMeta('memorization_level').warning_text}</p>
                )}
              </div>
            )}

            <div className="space-y-6">
              {(getQuestionMeta('memorized_juz').is_active || getQuestionMeta('examined_juz').is_active || getQuestionMeta('certified_juz').is_active) && (
                <Label className="text-base font-semibold">Kompetensi Hafalan (Juz)</Label>
              )}
              
              <div className="space-y-4">
                {getQuestionMeta('memorized_juz').is_active && (
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                      <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                      {getQuestionMeta('memorized_juz').label}
                      {getQuestionMeta('memorized_juz').is_required && <span className="text-red-500">*</span>}
                    </p>
                    <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-10 gap-2 p-3 border rounded-xl bg-gray-50/30">
                      {allJuzOptions.map(juz => {
                        const isChecked = formData.memorized_juz.includes(juz.value);
                        return (
                          <label 
                            key={juz.value} 
                            className={`flex items-center justify-center p-2 rounded-lg cursor-pointer transition-all border text-sm font-bold ${isChecked ? 'bg-green-700 border-green-700 text-white shadow-sm' : 'bg-white border-gray-200 text-gray-600 hover:border-green-500 hover:text-green-700'}`}
                          >
                            <input 
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                const newJuz = checked 
                                  ? [...formData.memorized_juz, juz.value]
                                  : formData.memorized_juz.filter(v => v !== juz.value);
                                handleInputChange('memorized_juz', newJuz);
                              }}
                              disabled={isFormSubmitted}
                              className="hidden"
                            />
                            {juz.value}
                          </label>
                        );
                      })}
                    </div>
                    {errors.memorized_juz && <p className="text-xs text-red-500 font-bold">{errors.memorized_juz}</p>}
                    {getQuestionMeta('memorized_juz').warning_text && (
                      <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded-lg mt-1">{getQuestionMeta('memorized_juz').warning_text}</p>
                    )}
                  </div>
                )}

                {getQuestionMeta('examined_juz').is_active && (
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                      <span className="w-2 h-2 bg-amber-500 rounded-full"></span>
                      {getQuestionMeta('examined_juz').label}
                      {getQuestionMeta('examined_juz').is_required && <span className="text-red-500">*</span>}
                    </p>
                    <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-10 gap-2 p-3 border rounded-xl bg-gray-50/30">
                      {allJuzOptions.map(juz => {
                        const isChecked = formData.examined_juz.includes(juz.value);
                        return (
                          <label 
                            key={`exm-${juz.value}`} 
                            className={`flex items-center justify-center p-2 rounded-lg cursor-pointer transition-all border text-sm font-bold ${isChecked ? 'bg-amber-600 border-amber-600 text-white shadow-sm' : 'bg-white border-gray-200 text-gray-600 hover:border-amber-500 hover:text-amber-600'}`}
                          >
                            <input 
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                const newJuz = checked 
                                  ? [...formData.examined_juz, juz.value]
                                  : formData.examined_juz.filter(v => v !== juz.value);
                                handleInputChange('examined_juz', newJuz);
                              }}
                              disabled={isFormSubmitted}
                              className="hidden"
                            />
                            {juz.value}
                          </label>
                        );
                      })}
                    </div>
                    {getQuestionMeta('examined_juz').warning_text && (
                      <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded-lg mt-1">{getQuestionMeta('examined_juz').warning_text}</p>
                    )}
                  </div>
                )}

                {getQuestionMeta('certified_juz').is_active && (
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                      <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                      {getQuestionMeta('certified_juz').label}
                      {getQuestionMeta('certified_juz').is_required && <span className="text-red-500">*</span>}
                    </p>
                    <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-10 gap-2 p-3 border rounded-xl bg-gray-50/30">
                      {allJuzOptions.map(juz => {
                        const isChecked = formData.certified_juz.includes(juz.value);
                        return (
                          <label 
                            key={`cert-${juz.value}`} 
                            className={`flex items-center justify-center p-2 rounded-lg cursor-pointer transition-all border text-sm font-bold ${isChecked ? 'bg-green-500 border-green-500 text-white shadow-sm' : 'bg-white border-gray-200 text-gray-600 hover:border-green-400 hover:text-green-500'}`}
                          >
                            <input 
                              type="checkbox"
                              checked={isChecked}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                const newJuz = checked 
                                  ? [...formData.certified_juz, juz.value]
                                  : formData.certified_juz.filter(v => v !== juz.value);
                                handleInputChange('certified_juz', newJuz);
                              }}
                              disabled={isFormSubmitted}
                              className="hidden"
                            />
                            {juz.value}
                          </label>
                        );
                      })}
                    </div>
                    {getQuestionMeta('certified_juz').warning_text && (
                      <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded-lg mt-1">{getQuestionMeta('certified_juz').warning_text}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Step 2: Akad */}
        <Card className="shadow-md border-amber-200">
          <CardHeader className="bg-amber-50/50">
            <CardTitle className="flex items-center gap-2 text-xl text-amber-900">
              <Calendar className="w-6 h-6 text-amber-600" />
              2. Akad & Pilihan Program (Batch {batchInfo?.name || '...'})
            </CardTitle>
            <CardDescription className="text-amber-800/70">
              Pilih satu atau lebih program kelas yang bersedia Ukhti ampu serta tentukan jadwal masing-masing.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-8 pt-6">
            
            {/* Pemilihan Program Kelas (Checkbox Group) */}
            <div className="space-y-4 bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
              <Label className="text-base font-bold text-gray-900 block mb-2">Program Kelas yang Ingin Diampu</Label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Checkbox Kelas Tikrar — Rule #4: Khusus Grup Kader Mu'allimah */}
                {getQuestionMeta('class_tikrar').is_active && (
                  <div className={`flex items-start space-x-3 p-4 rounded-xl border transition-colors ${eligibility && !eligibility.canRegisterMuallimahTikrar ? "border-gray-200 bg-gray-100/70 opacity-75" : "border-gray-100 bg-gray-50/30 hover:bg-gray-50"}`}>
                    <input 
                      type="checkbox"
                      id="class_tikrar"
                      checked={Boolean(formData.class_tikrar && (!eligibility || eligibility.canRegisterMuallimahTikrar))}
                      onChange={(e) => handleInputChange('class_tikrar', e.target.checked)}
                      disabled={isFormSubmitted || Boolean(eligibility && !eligibility.canRegisterMuallimahTikrar)}
                      className="mt-1 h-5 w-5 rounded border-gray-300 text-green-600 focus:ring-green-500 cursor-pointer shrink-0 accent-green-600 disabled:cursor-not-allowed"
                    />
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Label htmlFor="class_tikrar" className="text-sm font-bold text-gray-800 cursor-pointer">
                          {getQuestionMeta('class_tikrar').label}
                        </Label>
                        {eligibility?.isKaderMuallimah && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Grup Kader ✓
                          </span>
                        )}
                        {eligibility && !eligibility.canRegisterMuallimahTikrar && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Khusus Grup Kader
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500">
                        {eligibility && !eligibility.canRegisterMuallimahTikrar
                          ? "Terkunci: hanya terbuka bagi peserta yang terpilih masuk ke Grup Kader Mu'allimah MTI."
                          : (getQuestionMeta('class_tikrar').description || "Kelas hafalan Al-Quran berulang (standard/ziyadah).")}
                      </p>
                    </div>
                  </div>
                )}

                {/* Checkbox Halaqah 'Mu'allimah Tikrar Tahfidz' — Rule #5: Khusus Mu'allimah Senior Non-Alumni */}
                {eligibility?.canRegisterHalaqahMuallimahTikrar && (
                  <div className="flex items-start space-x-3 p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 hover:bg-indigo-50/70 transition-colors">
                    <input
                      type="checkbox"
                      id="class_halaqah_muallimah_tikrar"
                      checked={Boolean(formData.class_halaqah_muallimah_tikrar)}
                      onChange={(e) => handleInputChange('class_halaqah_muallimah_tikrar', e.target.checked)}
                      disabled={isFormSubmitted}
                      className="mt-1 h-5 w-5 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0 accent-indigo-600"
                    />
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Label htmlFor="class_halaqah_muallimah_tikrar" className="text-sm font-bold text-indigo-950 cursor-pointer">
                          Halaqah &apos;Mu&apos;allimah Tikrar Tahfidz&apos;
                        </Label>
                        <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                          Eksklusif Non-Alumni
                        </span>
                      </div>
                      <p className="text-xs text-indigo-800/80">
                        Halaqah khusus Mu&apos;allimah senior terdaftar yang bukan Alumni MTI.
                      </p>
                    </div>
                  </div>
                )}

                {/* Checkbox Kelas Pra-Tikrar */}
                {getQuestionMeta('class_pratikrar').is_active && (
                  <div className="flex items-start space-x-3 p-4 rounded-xl border border-gray-100 bg-gray-50/30 hover:bg-gray-50 transition-colors">
                    <input 
                      type="checkbox"
                      id="class_pratikrar"
                      checked={formData.class_pratikrar}
                      onChange={(e) => handleInputChange('class_pratikrar', e.target.checked)}
                      disabled={isFormSubmitted}
                      className="mt-1 h-5 w-5 rounded border-gray-300 text-green-600 focus:ring-green-500 cursor-pointer shrink-0 accent-green-600"
                    />
                    <div className="space-y-1">
                      <Label htmlFor="class_pratikrar" className="text-sm font-bold text-gray-800 cursor-pointer">
                        {getQuestionMeta('class_pratikrar').label}
                      </Label>
                      <p className="text-xs text-gray-500">{getQuestionMeta('class_pratikrar').description || "Kelas persiapan dan pembekalan materi tajwid/tashih dasar."}</p>
                    </div>
                  </div>
                )}
              </div>
              {errors.class_selection && <p className="text-sm text-red-500 font-bold mt-2">{errors.class_selection}</p>}

              {/* Banner Info Program Pra-Tikrar & Sarana Promosi Kelas Berbayar */}
              <div className="p-4 rounded-xl border border-teal-200 bg-gradient-to-r from-teal-50/70 to-emerald-50/50 space-y-2.5 mt-4">
                <div className="flex items-center gap-2">
                  <span className="text-xl">🌸</span>
                  <h4 className="text-sm font-bold text-teal-950">Fokus Program Kelas Gratis</h4>
                </div>
                <div className="text-xs text-teal-900 leading-relaxed space-y-1.5">
                  <p>
                    • <strong>Kelas Tikrar (Gratis):</strong> Pendaftaran pengajar berdasarkan pilihan <strong>Juz</strong> yang ingin diampu untuk murojaah / hafalan berulang.
                  </p>
                  <p>
                    • <strong>Kelas Pra-Tikrar (Gratis):</strong> Pendaftaran pengajar berdasarkan pilihan <strong>Metode</strong> (Nuroniyah, Iqra Firdaus, Metode Asy Syafi&apos;i). Fokus utama kelas gratis ini adalah <strong>perbaikan makhorijul huruf</strong> dan <strong>shifatul huruf</strong> serta motivasi rutin mendengarkan murottal.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {getQuestionMeta('preferred_max_thalibah').is_active && (
                <div className="space-y-4">
                  <Label className="text-base font-semibold">{getQuestionMeta('preferred_max_thalibah').label}</Label>
                  <Select 
                    value={String(formData.preferred_max_thalibah || 10)} 
                    onValueChange={(v) => handleInputChange('preferred_max_thalibah', parseInt(v))}
                    disabled={isFormSubmitted}
                  >
                    <SelectTrigger className="rounded-xl border-gray-200 bg-white">
                      <SelectValue placeholder="Pilih maksimal tholibah" />
                    </SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20].map((num) => (
                        <SelectItem key={num} value={String(num)}>{num} Orang</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {getQuestionMeta('preferred_max_thalibah').warning_text && (
                    <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded-lg mt-1">{getQuestionMeta('preferred_max_thalibah').warning_text}</p>
                  )}
                </div>
              )}
            </div>

            {/* SEKSI PILIHAN JUZ (HANYA MUNCUL JIKA KELAS TIKRAR DIPILIH) */}
            {formData.class_tikrar && getQuestionMeta('preferred_juz').is_active && (
              <div className="space-y-4 bg-white p-5 rounded-2xl border border-gray-100 shadow-sm animate-in fade-in duration-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <Label className="text-base font-semibold text-gray-900 flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-emerald-600" />
                    {getQuestionMeta('preferred_juz').label} (Kelas Tikrar)
                    <span className="text-red-500">*</span>
                  </Label>
                  {activeJuzNumbers.size > 0 && (
                    <span className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1.5 w-fit">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                      Sinkronisasi Pilihan Juz MTI ({availableJuzToTeach.length} Juz Aktif)
                    </span>
                  )}
                </div>
                {getQuestionMeta('preferred_juz').description && (
                  <p className="text-sm text-gray-500">
                    {getQuestionMeta('preferred_juz').description}
                  </p>
                )}

                {formData.memorized_juz.length === 0 ? (
                  <p className="text-sm font-semibold text-rose-600 bg-rose-50 border border-rose-100 rounded-xl p-4">
                    ⚠️ Silakan pilih Juz yang sudah dihafal terlebih dahulu di bagian &quot;Informasi Hafalan&quot; di atas untuk dapat memilih Juz yang ingin diampu.
                  </p>
                ) : availableJuzToTeach.filter(juz => formData.memorized_juz.includes(juz.value)).length === 0 ? (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-sm space-y-2">
                    <p className="font-bold flex items-center gap-2">
                      <Info className="w-4 h-4 text-amber-600 flex-shrink-0" />
                      Belum Ada Juz Hafalan yang Sesuai dengan Program Batch Ini
                    </p>
                    <p className="text-xs text-amber-800 leading-relaxed">
                      Juz yang dibuka oleh Markaz Tikrar pada batch ini adalah: <strong>{availableJuzToTeach.map(j => `Juz ${j.value}`).join(', ')}</strong>.
                      Dari hafalan yang Ukhti pilih di atas ({formData.memorized_juz.map(j => `Juz ${j}`).join(', ')}), belum ada yang termasuk ke dalam daftar juz yang dibuka. Silakan periksa kembali pilihan hafalan di Seksi 1 atau hubungi admin.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {eligibility && eligibility.isAlumni && !eligibility.isAdmin && (
                      <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 space-y-1.5">
                        <p className="font-bold flex items-center gap-1.5">
                          <ShieldCheck className="h-4 w-4 text-amber-700 shrink-0" />
                          Syarat Mengajar Juz bagi Alumni MTI (Aturan Berjenjang)
                        </p>
                        <p className="leading-relaxed">
                          Untuk mengajar <strong>Juz X</strong>, Alumni harus sudah <strong>menuntaskan Juz X di MTI</strong> (bagian A+B atau lulus ujian tulis full 1 juz &ge; 80) <strong>atau</strong> sedang menjalani program di <strong>Juz lebih tinggi</strong> pada jalur tersebut (Juz 30 &rarr; Jalur Belakang 29&rarr;16 / Jalur Depan 1&rarr;15).
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <span className="px-2 py-0.5 rounded bg-white border border-amber-200 font-semibold">
                            Tuntas MTI: {eligibility.completedJuzs.length > 0 ? eligibility.completedJuzs.map(j => `Juz ${j}`).join(', ') : 'Belum ada'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white border border-amber-200 font-semibold">
                            Sedang Berjalan: {eligibility.activeJuzs.length > 0 ? eligibility.activeJuzs.map(j => `Juz ${j}`).join(', ') : 'Belum ada'}
                          </span>
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-5 sm:grid-cols-6 md:grid-cols-10 gap-2 p-3 border rounded-xl bg-white">
                      {availableJuzToTeach
                        .filter(juz => formData.memorized_juz.includes(juz.value))
                        .map(juz => {
                          const isChecked = formData.preferred_juz.includes(juz.value);
                          const juzNum = parseInt(juz.value, 10);
                          const juzRule = eligibility && !eligibility.isAdmin
                            ? eligibility.teachingEligibilityByJuz?.[juzNum]
                            : undefined;
                          const isLocked = Boolean(juzRule && !juzRule.eligible);
                          return (
                            <label 
                              key={`pref-${juz.value}`} 
                              title={isLocked ? juzRule?.reason : `Pilih mengajar Juz ${juz.value}`}
                              className={`flex items-center justify-center gap-1 p-2 rounded-lg transition-all border text-sm font-bold ${
                                isLocked
                                  ? 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                                  : isChecked
                                  ? 'bg-green-700 border-green-700 text-white shadow-sm cursor-pointer'
                                  : 'bg-white border-gray-200 text-gray-600 hover:border-green-500 hover:text-green-700 cursor-pointer'
                              }`}
                            >
                              <input 
                                type="checkbox"
                                checked={isChecked && !isLocked}
                                onChange={(e) => {
                                  if (isLocked) {
                                    toast.error(juzRule?.reason || `Belum memenuhi syarat mengajar Juz ${juz.value}`);
                                    return;
                                  }
                                  const checked = e.target.checked;
                                  const newJuz = checked 
                                    ? [...formData.preferred_juz, juz.value]
                                    : formData.preferred_juz.filter(v => v !== juz.value);
                                  handleInputChange('preferred_juz', newJuz);
                                }}
                                disabled={isFormSubmitted || isLocked}
                                className="hidden"
                              />
                              {isLocked && <Lock className="w-3 h-3 shrink-0" />}
                              {juz.value}
                            </label>
                          );
                        })}
                    </div>
                    <p className="text-[11px] text-gray-500">
                      * Menampilkan Juz yang dibuka MTI pada batch ini ({availableJuzToTeach.map(j => j.value).join(', ')}) dan sesuai dengan hafalan Ukhti.
                    </p>
                  </div>
                )}
                {errors.preferred_juz && <p className="text-xs text-red-500 font-medium">{errors.preferred_juz}</p>}
                {getQuestionMeta('preferred_juz').warning_text && (
                  <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded-lg mt-1">{getQuestionMeta('preferred_juz').warning_text}</p>
                )}
              </div>
            )}

            {/* SEKSI PILIHAN METODE PRA-TIKRAR (HANYA MUNCUL JIKA KELAS PRA-TIKRAR DIPILIH) */}
            {formData.class_pratikrar && (
              <div className="space-y-4 bg-teal-50/40 p-5 rounded-2xl border border-teal-100 shadow-sm animate-in fade-in duration-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <Label className="text-base font-semibold text-teal-950 flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-teal-700" />
                    Pilihan Metode Mengajar Pra-Tikrar
                    <span className="text-red-500">*</span>
                  </Label>
                  <span className="text-[11px] text-teal-800 bg-teal-100/80 border border-teal-200 px-2.5 py-0.5 rounded-full font-semibold">
                    Makhorijul & Shifatul Huruf
                  </span>
                </div>
                
                <p className="text-xs text-teal-800 leading-relaxed">
                  Silakan pilih satu atau lebih metode yang Ukhti kuasai dan siap diajarkan untuk kelas Pra-Tikrar (Gratis):
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {pratikrarMethodOptions.map((method) => {
                    const isChecked = (formData.preferred_pratikrar_methods || []).includes(method.id);
                    return (
                      <label
                        key={method.id}
                        className={`p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between space-y-2.5 ${
                          isChecked
                            ? 'bg-teal-700 border-teal-700 text-white shadow-md'
                            : 'bg-white border-teal-200 text-gray-800 hover:border-teal-500 hover:shadow-xs'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className={`text-sm font-bold ${isChecked ? 'text-white' : 'text-teal-950'}`}>
                            {method.title}
                          </span>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              const currentMethods = formData.preferred_pratikrar_methods || [];
                              const updatedMethods = checked
                                ? [...currentMethods, method.id]
                                : currentMethods.filter((m) => m !== method.id);
                              handleInputChange('preferred_pratikrar_methods', updatedMethods);
                            }}
                            disabled={isFormSubmitted}
                            className="mt-0.5 h-4 w-4 rounded accent-teal-600 cursor-pointer"
                          />
                        </div>
                        <p className={`text-[11px] leading-relaxed ${isChecked ? 'text-teal-100' : 'text-gray-500'}`}>
                          {method.desc}
                        </p>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md w-fit ${
                          isChecked ? 'bg-teal-800/80 text-teal-100' : 'bg-teal-50 text-teal-700'
                        }`}>
                          {method.badge}
                        </span>
                      </label>
                    );
                  })}
                </div>
                {errors.preferred_pratikrar_methods && (
                  <p className="text-xs text-red-500 font-bold">{errors.preferred_pratikrar_methods}</p>
                )}
              </div>
            )}

            {/* DYNAMIC JADWAL SECTION */}
            {getQuestionMeta('teaching_schedule').is_active && (
              <div className="space-y-6">
                <div className="flex items-center gap-2 border-b pb-2">
                  <Clock className="w-5 h-5 text-amber-600" />
                  <Label className="text-lg font-bold text-amber-900">{getQuestionMeta('teaching_schedule').label}</Label>
                </div>

                {errors.schedule_conflict && (
                  <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-xl text-sm font-bold flex items-center gap-2 animate-bounce">
                    <Info className="h-4 w-4 shrink-0 text-red-600" />
                    <span>{errors.schedule_conflict}</span>
                  </div>
                )}

                {/* JADWAL KELAS TIKRAR */}
                {getQuestionMeta('class_tikrar').is_active && formData.class_tikrar && (
                  <div className="space-y-4 bg-emerald-50/20 p-6 rounded-2xl border border-emerald-100/50 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between border-b border-emerald-100 pb-2">
                      <h3 className="text-base font-bold text-emerald-900">🗓️ Jadwal Kelas Tikrar</h3>
                      <span className="text-xs font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">Aktif</span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Tikrar Utama */}
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Jadwal Pilihan Utama</p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 bg-white rounded-xl border border-emerald-100/50">
                          <div>
                            <Label className="text-[10px] font-bold text-gray-500">Hari</Label>
                            <Select 
                              value={formData.schedule_tikrar_day} 
                              onValueChange={(v) => handleInputChange('schedule_tikrar_day', v)}
                              disabled={isFormSubmitted}
                            >
                              <SelectTrigger className={`h-9 bg-white border-gray-200 text-xs ${errors.schedule_tikrar_day ? "border-red-500" : ""}`}>
                                <SelectValue placeholder="Hari" />
                              </SelectTrigger>
                              <SelectContent>
                                {dayOptions.map(d => (
                                  <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="text-[10px] font-bold text-gray-500">Jam Mulai</Label>
                            <Input 
                              type="time" 
                              value={formData.schedule_tikrar_time_start}
                              onChange={(e) => handleInputChange('schedule_tikrar_time_start', e.target.value)}
                              disabled={isFormSubmitted}
                              className={`h-9 bg-white border-gray-200 text-xs ${errors.schedule_tikrar_time_start ? "border-red-500" : ""}`}
                            />
                          </div>
                          <div>
                            <Label className="text-[10px] font-bold text-gray-500">Jam Selesai</Label>
                            <Input 
                              type="time" 
                              value={formData.schedule_tikrar_time_end}
                              onChange={(e) => handleInputChange('schedule_tikrar_time_end', e.target.value)}
                              disabled={isFormSubmitted}
                              className={`h-9 bg-white border-gray-200 text-xs ${errors.schedule_tikrar_time_end ? "border-red-500" : ""}`}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Tikrar Cadangan */}
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Jadwal Cadangan (Opsional)</p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 bg-white rounded-xl border border-gray-100">
                          <div>
                            <Label className="text-[10px] font-bold text-gray-400">Hari</Label>
                            <Select 
                              value={formData.schedule_tikrar_day2} 
                              onValueChange={(v) => handleInputChange('schedule_tikrar_day2', v)}
                              disabled={isFormSubmitted}
                            >
                              <SelectTrigger className="h-9 bg-white border-gray-200 text-xs">
                                <SelectValue placeholder="Hari" />
                              </SelectTrigger>
                              <SelectContent>
                                {dayOptions.map(d => (
                                  <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="text-[10px] font-bold text-gray-400">Jam Mulai</Label>
                            <Input 
                              type="time" 
                              value={formData.schedule_tikrar_time_start2}
                              onChange={(e) => handleInputChange('schedule_tikrar_time_start2', e.target.value)}
                              disabled={isFormSubmitted}
                              className="h-9 bg-white border-gray-200 text-xs"
                            />
                          </div>
                          <div>
                            <Label className="text-[10px] font-bold text-gray-400">Jam Selesai</Label>
                            <Input 
                              type="time" 
                              value={formData.schedule_tikrar_time_end2}
                              onChange={(e) => handleInputChange('schedule_tikrar_time_end2', e.target.value)}
                              disabled={isFormSubmitted}
                              className="h-9 bg-white border-gray-200 text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                    {(errors.schedule_tikrar_day || errors.schedule_tikrar_time_start || errors.schedule_tikrar_time_end) && (
                      <p className="text-xs text-red-500 font-bold mt-1">Harap lengkapi semua field Jadwal Utama kelas Tikrar.</p>
                    )}
                  </div>
                )}

                {/* JADWAL KELAS PRA-TIKRAR */}
                {getQuestionMeta('class_pratikrar').is_active && formData.class_pratikrar && (
                  <div className="space-y-4 bg-blue-50/20 p-6 rounded-2xl border border-blue-100/50 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between border-b border-blue-100 pb-2">
                      <h3 className="text-base font-bold text-blue-900">🗓️ Jadwal Kelas Pra-Tikrar</h3>
                      <span className="text-xs font-semibold bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">Aktif</span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Pra-Tikrar Utama */}
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-blue-700 uppercase tracking-wider">Jadwal Pilihan Utama</p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 bg-white rounded-xl border border-blue-100/50">
                          <div>
                            <Label className="text-[10px] font-bold text-gray-500">Hari</Label>
                            <Select 
                              value={formData.schedule_pratikrar_day} 
                              onValueChange={(v) => handleInputChange('schedule_pratikrar_day', v)}
                              disabled={isFormSubmitted}
                            >
                              <SelectTrigger className={`h-9 bg-white border-gray-200 text-xs ${errors.schedule_pratikrar_day ? "border-red-500" : ""}`}>
                                <SelectValue placeholder="Hari" />
                              </SelectTrigger>
                              <SelectContent>
                                {dayOptions.map(d => (
                                  <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="text-[10px] font-bold text-gray-500">Jam Mulai</Label>
                            <Input 
                              type="time" 
                              value={formData.schedule_pratikrar_time_start}
                              onChange={(e) => handleInputChange('schedule_pratikrar_time_start', e.target.value)}
                              disabled={isFormSubmitted}
                              className={`h-9 bg-white border-gray-200 text-xs ${errors.schedule_pratikrar_time_start ? "border-red-500" : ""}`}
                            />
                          </div>
                          <div>
                            <Label className="text-[10px] font-bold text-gray-500">Jam Selesai</Label>
                            <Input 
                              type="time" 
                              value={formData.schedule_pratikrar_time_end}
                              onChange={(e) => handleInputChange('schedule_pratikrar_time_end', e.target.value)}
                              disabled={isFormSubmitted}
                              className={`h-9 bg-white border-gray-200 text-xs ${errors.schedule_pratikrar_time_end ? "border-red-500" : ""}`}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Pra-Tikrar Cadangan */}
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Jadwal Cadangan (Opsional)</p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 bg-white rounded-xl border border-gray-100">
                          <div>
                            <Label className="text-[10px] font-bold text-gray-400">Hari</Label>
                            <Select 
                              value={formData.schedule_pratikrar_day2} 
                              onValueChange={(v) => handleInputChange('schedule_pratikrar_day2', v)}
                              disabled={isFormSubmitted}
                            >
                              <SelectTrigger className="h-9 bg-white border-gray-200 text-xs">
                                <SelectValue placeholder="Hari" />
                              </SelectTrigger>
                              <SelectContent>
                                {dayOptions.map(d => (
                                  <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="text-[10px] font-bold text-gray-400">Jam Mulai</Label>
                            <Input 
                              type="time" 
                              value={formData.schedule_pratikrar_time_start2}
                              onChange={(e) => handleInputChange('schedule_pratikrar_time_start2', e.target.value)}
                              disabled={isFormSubmitted}
                              className="h-9 bg-white border-gray-200 text-xs"
                            />
                          </div>
                          <div>
                            <Label className="text-[10px] font-bold text-gray-400">Jam Selesai</Label>
                            <Input 
                              type="time" 
                              value={formData.schedule_pratikrar_time_end2}
                              onChange={(e) => handleInputChange('schedule_pratikrar_time_end2', e.target.value)}
                              disabled={isFormSubmitted}
                              className="h-9 bg-white border-gray-200 text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                    {(errors.schedule_pratikrar_day || errors.schedule_pratikrar_time_start || errors.schedule_pratikrar_time_end) && (
                      <p className="text-xs text-red-500 font-bold mt-1">Harap lengkapi semua field Jadwal Utama kelas Pra-Tikrar.</p>
                    )}
                  </div>
                )}

                </div>
            )}

            <div className="space-y-6">
              <div className="p-6 bg-green-50/50 rounded-2xl border border-green-100/50">
                <h3 className="text-lg font-bold text-green-900 mb-4 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-green-600" />
                  Akad Komitmen & Etika Mu'allimah
                </h3>
                
                <div className="space-y-4">
                  {getQuestionMeta('commitment_info').is_active && (
                    <div className="text-sm text-green-800 font-medium mb-4 bg-green-100/30 p-4 rounded-xl border border-green-100/50 whitespace-pre-line">
                      <p className="font-bold mb-2 flex items-center gap-1.5">{getQuestionMeta('commitment_info').label}</p>
                      <p className="italic">{getQuestionMeta('commitment_info').description}</p>
                    </div>
                  )}
                  
                  {commitmentQuestions.map((item, index) => {
                    const icon = item.options && typeof item.options === 'object' && !Array.isArray(item.options) ? item.options.icon : '📝';
                    return (
                      <div key={item.field_key} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 bg-white/40 rounded-xl hover:bg-white/80 transition-colors group border border-transparent hover:border-green-200 hover:shadow-sm">
                        <div className="flex gap-4 items-start flex-1 cursor-pointer w-full" onClick={() => !isFormSubmitted && handleAgreedItemsToggle(item.field_key)}>
                          <div className="flex flex-col items-center gap-2 shrink-0 pt-1">
                            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-green-100 text-green-700 font-bold shadow-sm border border-green-200">
                              {index + 1}
                            </div>
                            <span className="text-2xl" aria-hidden="true">{icon}</span>
                          </div>
                          <div className="flex-1 pt-2 min-w-0">
                            <Label 
                              htmlFor={`akad-${item.field_key}`}
                              className="text-sm sm:text-base text-green-800 leading-relaxed cursor-pointer group-hover:text-green-950 block"
                            >
                              <span className="font-normal block break-words">{item.label}</span>
                            </Label>
                          </div>
                        </div>
                        <div className="w-full sm:w-auto flex justify-end">
                          <input 
                            type="checkbox"
                            id={`akad-${item.field_key}`}
                            checked={formData.agreed_items?.includes(item.field_key)}
                            onChange={() => handleAgreedItemsToggle(item.field_key)}
                            disabled={isFormSubmitted}
                            className="h-6 w-6 rounded border-green-400 text-green-600 focus:ring-green-500 cursor-pointer shrink-0 accent-green-600 shadow-sm"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-6 pt-6 border-t border-green-100 flex items-center gap-3">
                   <div className={`w-3 h-3 rounded-full ${formData.understands_commitment ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]' : 'bg-gray-300'}`}></div>
                   <p className="text-sm font-bold text-green-900">
                     {formData.understands_commitment 
                       ? 'Bismillah, saya menyetujui seluruh akad di atas.' 
                       : `Harap centang ${commitmentQuestions.length - (formData.agreed_items?.length || 0)} butir akad lagi.`}
                   </p>
                </div>
                
                {errors.understands_commitment && (
                  <p className="mt-4 text-sm text-red-600 font-bold bg-red-50 p-3 rounded-lg border border-red-100">
                    {errors.understands_commitment}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {!isFormSubmitted && (
          <div className="flex flex-col sm:flex-row justify-end gap-4 pt-6">
            <Button type="button" variant="ghost" onClick={() => router.push('/pendaftaran')} disabled={isLoading}>
              Batal
            </Button>
            <Button type="submit" disabled={isLoading} className="bg-green-600 hover:bg-green-700 text-white px-10 h-12 text-lg font-bold">
              {isLoading ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : null}
              {isEditMode ? 'Simpan Perubahan' : 'Kirim Pendaftaran & Akad'}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}

export default function MuallimahRegistrationPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-screen"><Loader2 className="w-8 h-8 animate-spin text-green-600" /></div>}>
      <MuallimahRegistrationContent />
    </Suspense>
  );
}
