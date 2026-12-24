import { createClient } from '@/lib/supabase/server';
import { createSupabaseAdmin } from '@/lib/supabase';
import { queryOne } from '@/lib/db';
import { formatProperName } from '@/lib/utils/proper-name';
import { revalidatePath } from 'next/cache';
import {
  computeFieldDiffs,
  recordRegistrationEdit,
  resolveBatchEditPhase,
  syncMuallimahHalaqahAndNotifyThalibah,
} from '@/lib/pendaftaran/edit-history';
import { ensureCalonThalibahIfUnapproved } from '@/lib/thalibah-role-guard';
import { getInfaqPresetsFromOptions, validateInfaqAmount } from '@/lib/infaq-options';
import {
  evaluateUserAlumniAccess,
  isBatchRegistrationOpenForPublic,
} from '@/lib/pendaftaran/alumni-access';
import { parseJuzCode } from '@/lib/juz-progression';
import {
  ensureMtiFeatureSchema,
  evaluateUserMtiEligibility,
} from '@/lib/juz-progression-server';

const TIKRAR_FIELD_LABELS: Record<string, string> = {
  chosen_juz: 'Pilihan Juz',
  main_time_slot: 'Jadwal Utama',
  backup_time_slot: 'Jadwal Cadangan',
  wa_phone: 'No. WhatsApp',
  telegram_phone: 'No. Telegram',
  domicile: 'Domisili',
  address: 'Alamat',
  timezone: 'Zona Waktu',
  has_permission: 'Status Izin Wali/Suami',
  permission_name: 'Nama Pemberi Izin',
  permission_phone: 'No. HP Pemberi Izin',
  no_travel_plans: 'Komitmen Tidak Safar',
  motivation: 'Motivasi',
  ready_for_team: 'Komitmen Tim / Infaq',
  infaq_amount: 'Nominal Infaq',
  time_commitment: 'Komitmen Waktu',
  questions: 'Pertanyaan / Catatan',
};

const PRA_TIKRAR_FIELD_LABELS: Record<string, string> = {
  wa_phone: 'No. WhatsApp',
  telegram_phone: 'No. Telegram',
  domicile: 'Domisili',
  address: 'Alamat',
  timezone: 'Zona Waktu',
  has_permission: 'Status Izin Wali/Suami',
  permission_name: 'Nama Pemberi Izin',
  permission_phone: 'No. HP Pemberi Izin',
  motivation: 'Motivasi',
  questions: 'Pertanyaan / Catatan',
};

const MUALLIMAH_FIELD_LABELS: Record<string, string> = {
  preferred_juz: 'Juz Pilihan Mengajar',
  class_type: 'Tipe Kelas',
  preferred_max_thalibah: 'Kuota Maksimal Thalibah',
  preferred_schedule: 'Jadwal Mengajar Utama',
  backup_schedule: 'Jadwal Mengajar Cadangan',
  tajweed_institution: 'Lembaga Tajwid',
  quran_institution: 'Lembaga Al-Qur\'an',
  teaching_communities: 'Komunitas Mengajar',
  memorized_tajweed_matan: 'Matan Tajwid Dihafal',
  studied_matan_exegesis: 'Syarah Matan Dipelajari',
  memorization_level: 'Tingkat Hafalan',
  memorized_juz: 'Juz yang Dihafal',
  examined_juz: 'Juz yang Pernah Diuji',
  certified_juz: 'Juz Bersertifikat',
  age: 'Usia',
  preferred_pratikrar_methods: 'Pilihan Metode Pra-Tikrar',
};

export async function submitTikrarRegistrationImpl(
  formData: any,
  userProfile: any,
  _user: any,
  batch: any,
  isEditMode: boolean,
  existingRegistrationId?: string,
  editReason?: string
) {
  try {
    const supabase = createClient();

    // 1. Validasi Auth (Server-side check)
    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
    if (!authUser || authError) {
      return { success: false, statusCode: 401, error: 'Unauthorized. Silakan login kembali.' };
    }

    if (!batch?.id) {
      return { success: false, statusCode: 400, error: 'Batch pendaftaran aktif tidak ditemukan.' };
    }

    // Ensure new MTI feature columns/tables exist & evaluate eligibility (#1, #2, #6)
    await ensureMtiFeatureSchema();
    const [eligibility, decisionRow] = await Promise.all([
      evaluateUserMtiEligibility(authUser.id, batch.id),
      queryOne<{ decision: 'lanjut' | 'cuti' }>(
        `SELECT decision
         FROM alumni_batch_decisions
         WHERE user_id = $1 AND target_batch_id = $2
         LIMIT 1`,
        [authUser.id, batch.id]
      ),
    ]);

    // Rule #6: Alumni who haven't completed Juz 30 in MTI may ONLY pick Pra-Tikrar unless Admin overrides
    if (eligibility.mustChoosePraTikrar && !isEditMode) {
      return {
        success: false,
        statusCode: 403,
        error:
          'Afwan Ukhti, Alumni yang belum menyelesaikan Juz 30 di MTI hanya diperkenankan memilih program Pra-Tikrar, kecuali mendapat izin/override dari Admin.',
      };
    }

    // 2. Fetch program associated with this batch
    let program: { id: string } | null = null;
    let programError: any = null;

    const { data: openProgram, error: openError } = await supabase
      .from('programs')
      .select('id')
      .eq('batch_id', batch.id)
      .eq('class_type', 'tikrar_tahfidz')
      .eq('status', 'open')
      .maybeSingle();

    if (openProgram) {
      program = openProgram;
    } else {
      const { data: anyProgram, error: anyError } = await supabase
        .from('programs')
        .select('id')
        .eq('batch_id', batch.id)
        .eq('class_type', 'tikrar_tahfidz')
        .maybeSingle();

      if (anyProgram) {
        program = anyProgram;
      } else {
        programError = anyError || openError;
      }
    }

    if (programError || !program) {
      const { data: fallbackProgram } = await supabase
        .from('programs')
        .select('id, batch_id, name, status')
        .eq('class_type', 'tikrar_tahfidz')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (fallbackProgram) {
        program = fallbackProgram;
      } else {
        return {
          success: false,
          statusCode: 400,
          error: 'Program untuk batch ini belum tersedia. Silakan hubungi admin.',
        };
      }
    }

    // Calculate age from birth_date
    const birthDateValue = userProfile?.tanggal_lahir || new Date().toISOString();
    const birthDate = new Date(birthDateValue);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }

    const isJanda = formData.has_permission === 'janda';

    let normalizedInfaqAmount: string | null = null;
    if (formData.ready_for_team === 'infaq') {
      const supabaseAdminForInfaq = createSupabaseAdmin();
      const { data: readyQuestion } = await supabaseAdminForInfaq
        .from('registration_questions')
        .select('options')
        .eq('field_key', 'ready_for_team')
        .maybeSingle();
      const activePresets = getInfaqPresetsFromOptions(readyQuestion?.options);
      const infaqCheck = validateInfaqAmount(formData.infaq_amount, activePresets);
      if (!infaqCheck.valid) {
        return {
          success: false,
          statusCode: 400,
          error: infaqCheck.error || 'Nominal infaq tidak valid.',
        };
      }
      normalizedInfaqAmount = infaqCheck.normalized;
    }

    // Rule #1 & #2: record whether alumni chose "lanjut" directly after finishing exam
    const alumniPostExamLanjut = Boolean(decisionRow?.decision === 'lanjut');

    const submitData: Record<string, any> = {
      user_id: authUser.id,
      batch_id: batch.id,
      program_id: program.id,
      batch_name: batch.name || '...',
      full_name: formatProperName(userProfile?.full_name || authUser.user_metadata?.full_name || '') || authUser.email || '',
      email: authUser.email || '',
      wa_phone: userProfile?.whatsapp || '',
      telegram_phone: userProfile?.telegram || '',
      address: userProfile?.alamat || '',
      birth_date: birthDateValue,
      age: age,
      domicile: userProfile?.kota || '',
      timezone: userProfile?.zona_waktu || 'WIB',
      understands_commitment: formData.understands_commitment,
      tried_simulation: formData.tried_simulation,
      no_negotiation: formData.no_negotiation,
      has_telegram: formData.has_telegram,
      saved_contact: formData.saved_contact,
      has_permission: formData.has_permission,
      permission_name: isJanda ? '' : formatProperName(formData.permission_name),
      permission_phone: isJanda ? '' : formData.permission_phone,
      chosen_juz: formData.chosen_juz,
      no_travel_plans: formData.no_travel_plans,
      motivation: formData.motivation,
      ready_for_team: formData.ready_for_team,
      infaq_amount: normalizedInfaqAmount,
      main_time_slot: formData.main_time_slot,
      backup_time_slot: formData.backup_time_slot,
      time_commitment: formData.time_commitment,
      understands_program: formData.understands_program,
      questions: formData.questions || null,
      alumni_post_exam_lanjut: alumniPostExamLanjut,
      ...(isEditMode
        ? {}
        : {
            status: 'pending',
            selection_status: 'pending',
            submission_date: new Date().toISOString(),
          }),
    };

    if (isEditMode && existingRegistrationId) {
      const { data: existingReg } = await supabase
        .from('pendaftaran_tikrar_tahfidz')
        .select('*')
        .eq('id', existingRegistrationId)
        .eq('user_id', authUser.id)
        .single();

      const phaseInfo = await resolveBatchEditPhase({
        userId: authUser.id,
        batchId: batch.id,
      });

      const normalizeJuzCode = (juz: string | null | undefined) => {
        const cleaned = (juz || '').trim().toUpperCase();
        return cleaned || null;
      };

      const oldJuzCode = normalizeJuzCode(existingReg?.chosen_juz);
      const newJuzCode = normalizeJuzCode(formData.chosen_juz);
      const juzChanged = oldJuzCode !== null && newJuzCode !== null && oldJuzCode !== newJuzCode;

      // Only reset written exam score when user hasn't entered daftar ulang yet
      const shouldResetExam = juzChanged && !phaseInfo.hasDaftarUlang;

      if (shouldResetExam) {
        Object.assign(submitData, {
          exam_score: null,
          exam_status: 'not_started',
          exam_submitted_at: null,
          exam_juz_number: null,
          exam_attempt_id: null,
          written_quiz_score: null,
          written_quiz_answers: null,
          written_quiz_total_questions: null,
          written_quiz_correct_answers: null,
          written_submitted_at: null,
          written_quiz_submitted_at: null,
          final_juz: null,
        });
      }

      const result = await supabase
        .from('pendaftaran_tikrar_tahfidz')
        .update({ ...submitData, updated_at: new Date().toISOString() })
        .eq('id', existingRegistrationId)
        .eq('user_id', authUser.id);

      if (result.error) {
        return {
          success: false,
          statusCode: 400,
          error: `Gagal memperbarui data pendaftaran: ${result.error.message}`,
        };
      }

      const diffs = existingReg
        ? computeFieldDiffs(existingReg, submitData, TIKRAR_FIELD_LABELS)
        : {};

      await ensureCalonThalibahIfUnapproved(authUser.id, batch.id);

      const historyRow = await recordRegistrationEdit({
        entityType: 'tikrar',
        entityId: existingRegistrationId,
        userId: authUser.id,
        batchId: batch.id,
        editPhase: phaseInfo.phase,
        changedFields: diffs,
        editReason,
      });

      try {
        revalidatePath('/dashboard');
        revalidatePath('/pendaftaran');
        revalidatePath('/pendaftaran/tikrar-tahfidz');
        revalidatePath('/seleksi/rekam-suara');
      } catch {}

      return {
        success: true,
        editPhase: phaseInfo.phase,
        historyRecorded: Boolean(historyRow),
        message: shouldResetExam
          ? 'Alhamdulillah! Data pendaftaran berhasil diperbarui! Karena pilihan juz berubah, Ukhti perlu mengulang Test Tertulis untuk penempatan juz yang baru.'
          : historyRow
          ? 'Alhamdulillah! Perubahan data pendaftaran berhasil disimpan dan tercatat di Riwayat Edit.'
          : 'Alhamdulillah! Data pendaftaran berhasil diperbarui!',
        status: 'success_update',
      };
    } else {
      // Auto-prevent duplicate: check if already registered in this batch
      const { data: duplicateCheck } = await supabase
        .from('pendaftaran_tikrar_tahfidz')
        .select('id')
        .eq('batch_id', batch.id)
        .eq('user_id', authUser.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (duplicateCheck?.id) {
        const updateResult = await supabase
          .from('pendaftaran_tikrar_tahfidz')
          .update({ ...submitData, updated_at: new Date().toISOString() })
          .eq('id', duplicateCheck.id)
          .eq('user_id', authUser.id);

        if (updateResult.error) {
          return {
            success: false,
            statusCode: 400,
            error: `Gagal memperbarui data pendaftaran: ${updateResult.error.message}`,
          };
        }

        await ensureCalonThalibahIfUnapproved(authUser.id, batch.id);

        try {
          revalidatePath('/dashboard');
          revalidatePath('/pendaftaran');
          revalidatePath('/pendaftaran/tikrar-tahfidz');
          revalidatePath('/seleksi/rekam-suara');
        } catch {}

        return {
          success: true,
          message: 'Alhamdulillah! Data pendaftaran Anda berhasil diperbarui!',
          status: 'success_update',
        };
      }

      // Enforce batch registration deadline & 24-hour alumni-only window on NEW Tikrar registrations
      const supabaseAdminGate = createSupabaseAdmin();
      const [{ data: freshBatch }, { data: userRoleRow }] = await Promise.all([
        supabaseAdminGate
          .from('batches')
          .select('id, name, status, registration_start_date, registration_end_date')
          .eq('id', batch.id)
          .maybeSingle(),
        supabaseAdminGate
          .from('users')
          .select('role, roles')
          .eq('id', authUser.id)
          .maybeSingle(),
      ]);

      const rolesArr: string[] = Array.isArray(userRoleRow?.roles) ? userRoleRow.roles : [];
      const isAdminUser =
        userRoleRow?.role === 'admin' ||
        userRoleRow?.role === 'super_admin' ||
        rolesArr.includes('admin') ||
        rolesArr.includes('super_admin');

      if (!isAdminUser && freshBatch && !isBatchRegistrationOpenForPublic(freshBatch)) {
        const alumniEval = await evaluateUserAlumniAccess(authUser.id, batch.id);
        if (!alumniEval.isAllowedByAlumniWindow) {
          return {
            success: false,
            statusCode: 403,
            error: alumniEval.isWindowActive
              ? 'Pendaftaran umum untuk batch ini sudah ditutup. Saat ini akses pendaftaran susulan (24 jam) hanya dibuka khusus bagi Alumni MTI.'
              : 'Pendaftaran baru untuk batch ini sudah ditutup.',
          };
        }
      }

      const result = await supabase
        .from('pendaftaran_tikrar_tahfidz')
        .insert(submitData);

      if (result.error) {
        return {
          success: false,
          statusCode: 400,
          error: `Gagal mengirim pendaftaran: ${result.error.message}`,
        };
      }

      await ensureCalonThalibahIfUnapproved(authUser.id, batch.id);

      try {
        revalidatePath('/dashboard');
        revalidatePath('/pendaftaran');
        revalidatePath('/pendaftaran/tikrar-tahfidz');
        revalidatePath('/seleksi/rekam-suara');
      } catch {}

      return {
        success: true,
        message: 'Alhamdulillah! Pendaftaran Tikrar Tahfidz berhasil dikirim!',
        status: 'success',
      };
    }
  } catch (error: any) {
    console.error('Submit tikrar registration error:', error);
    return {
      success: false,
      statusCode: 500,
      error: error?.message || 'Terjadi kesalahan tidak terduga',
    };
  }
}

export async function submitPraTikrarRegistrationImpl(
  formData: any,
  userProfile: any,
  _user: any,
  batch: any,
  isEditMode: boolean,
  existingRegistrationId?: string,
  editReason?: string
) {
  try {
    const supabase = createClient();

    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
    if (!authUser || authError) {
      return { success: false, statusCode: 401, error: 'Unauthorized. Silakan login kembali.' };
    }

    if (!batch?.id) {
      return { success: false, statusCode: 400, error: 'Batch pendaftaran aktif tidak ditemukan.' };
    }

    await ensureMtiFeatureSchema();
    const decisionRow = await queryOne<{ decision: 'lanjut' | 'cuti' }>(
      `SELECT decision
       FROM alumni_batch_decisions
       WHERE user_id = $1 AND target_batch_id = $2
       LIMIT 1`,
      [authUser.id, batch.id]
    );

    let program: { id: string } | null = null;
    const { data: openProgram } = await supabase
      .from('programs')
      .select('id')
      .eq('batch_id', batch.id)
      .eq('class_type', 'pra_tahfidz')
      .eq('status', 'open')
      .maybeSingle();

    if (openProgram) {
      program = openProgram;
    } else {
      const { data: anyProgram } = await supabase
        .from('programs')
        .select('id')
        .eq('batch_id', batch.id)
        .eq('class_type', 'pra_tahfidz')
        .maybeSingle();

      if (anyProgram) {
        program = anyProgram;
      }
    }

    const birthDateValue = userProfile?.tanggal_lahir || new Date().toISOString();
    const birthDate = new Date(birthDateValue);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }

    const isJanda = formData.has_permission === 'janda';

    let praNormalizedInfaqAmount: string | null = null;
    if (formData.ready_for_team === 'infaq') {
      const supabaseAdminForInfaq = createSupabaseAdmin();
      const { data: readyQuestion } = await supabaseAdminForInfaq
        .from('pra_tikrar_registration_questions')
        .select('options')
        .eq('field_key', 'ready_for_team')
        .maybeSingle();
      const activePresets = getInfaqPresetsFromOptions(readyQuestion?.options);
      const infaqCheck = validateInfaqAmount(formData.infaq_amount, activePresets);
      if (!infaqCheck.valid) {
        return {
          success: false,
          statusCode: 400,
          error: infaqCheck.error || 'Nominal infaq tidak valid.',
        };
      }
      praNormalizedInfaqAmount = infaqCheck.normalized;
    }

    const submitData: Record<string, any> = {
      user_id: authUser.id,
      batch_id: batch.id,
      program_id: program?.id || null,
      batch_name: batch.name || '...',
      full_name: formatProperName(userProfile?.full_name || authUser.user_metadata?.full_name || '') || authUser.email || '',
      email: authUser.email || '',
      wa_phone: userProfile?.whatsapp || '',
      telegram_phone: userProfile?.telegram || '',
      address: userProfile?.alamat || '',
      birth_date: birthDateValue,
      age: age,
      domicile: userProfile?.kota || '',
      timezone: userProfile?.zona_waktu || 'WIB',
      understands_commitment: formData.understands_commitment,
      has_permission: formData.has_permission,
      permission_name: isJanda ? '' : formatProperName(formData.permission_name),
      permission_phone: isJanda ? '' : formData.permission_phone,
      chosen_juz: formData.chosen_juz || 'Nuroniyah',
      motivation: formData.motivation,
      ...(formData.ready_for_team ? { ready_for_team: formData.ready_for_team } : {}),
      ...(formData.ready_for_team === 'infaq' ? { infaq_amount: praNormalizedInfaqAmount } : {}),
      questions: formData.questions || null,
      alumni_post_exam_lanjut: Boolean(decisionRow?.decision === 'lanjut'),
      ...(isEditMode
        ? {}
        : {
            status: 'pending',
            selection_status: 'pending',
            submission_date: new Date().toISOString(),
          }),
    };

    if (isEditMode && existingRegistrationId) {
      const { data: existingReg } = await supabase
        .from('pendaftaran_tikrar_tahfidz')
        .select('*')
        .eq('id', existingRegistrationId)
        .eq('user_id', authUser.id)
        .single();

      const phaseInfo = await resolveBatchEditPhase({
        userId: authUser.id,
        batchId: batch.id,
      });

      const result = await supabase
        .from('pendaftaran_tikrar_tahfidz')
        .update({ ...submitData, updated_at: new Date().toISOString() })
        .eq('id', existingRegistrationId)
        .eq('user_id', authUser.id);

      if (result.error) {
        return {
          success: false,
          statusCode: 400,
          error: `Gagal memperbarui data pendaftaran: ${result.error.message}`,
        };
      }

      const diffs = existingReg
        ? computeFieldDiffs(existingReg, submitData, PRA_TIKRAR_FIELD_LABELS)
        : {};

      await ensureCalonThalibahIfUnapproved(authUser.id, batch.id);

      const historyRow = await recordRegistrationEdit({
        entityType: 'pra_tikrar',
        entityId: existingRegistrationId,
        userId: authUser.id,
        batchId: batch.id,
        editPhase: phaseInfo.phase,
        changedFields: diffs,
        editReason,
      });

      try {
        revalidatePath('/dashboard');
        revalidatePath('/pendaftaran');
        revalidatePath('/pendaftaran/pra-tikrar');
      } catch {}

      return {
        success: true,
        editPhase: phaseInfo.phase,
        historyRecorded: Boolean(historyRow),
        message: historyRow
          ? 'Alhamdulillah! Perubahan data Pra-Tikrar disimpan & tercatat di Riwayat Edit.'
          : 'Alhamdulillah! Data pendaftaran Pra-Tikrar berhasil diperbarui!',
        status: 'success_update',
      };
    } else {
      // Auto-prevent duplicate: check if already registered in this batch
      const { data: duplicateCheck } = await supabase
        .from('pendaftaran_tikrar_tahfidz')
        .select('id')
        .eq('batch_id', batch.id)
        .eq('user_id', authUser.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (duplicateCheck?.id) {
        const updateResult = await supabase
          .from('pendaftaran_tikrar_tahfidz')
          .update({ ...submitData, updated_at: new Date().toISOString() })
          .eq('id', duplicateCheck.id)
          .eq('user_id', authUser.id);

        if (updateResult.error) {
          return {
            success: false,
            statusCode: 400,
            error: `Gagal memperbarui data pendaftaran: ${updateResult.error.message}`,
          };
        }

        await ensureCalonThalibahIfUnapproved(authUser.id, batch.id);

        try {
          revalidatePath('/dashboard');
          revalidatePath('/pendaftaran');
          revalidatePath('/pendaftaran/pra-tikrar');
        } catch {}

        return {
          success: true,
          message: 'Alhamdulillah! Data pendaftaran Pra-Tikrar Anda berhasil diperbarui!',
          status: 'success_update',
        };
      }

      const result = await supabase
        .from('pendaftaran_tikrar_tahfidz')
        .insert(submitData);

      if (result.error) {
        return {
          success: false,
          statusCode: 400,
          error: `Gagal mengirim pendaftaran: ${result.error.message}`,
        };
      }

      await ensureCalonThalibahIfUnapproved(authUser.id, batch.id);

      try {
        revalidatePath('/dashboard');
        revalidatePath('/pendaftaran');
        revalidatePath('/pendaftaran/pra-tikrar');
      } catch {}

      return {
        success: true,
        message: 'Alhamdulillah! Pendaftaran Pra-Tikrar berhasil dikirim!',
        status: 'success',
      };
    }
  } catch (error: any) {
    console.error('Submit pra-tikrar registration error:', error);
    return {
      success: false,
      statusCode: 500,
      error: error?.message || 'Terjadi kesalahan tidak terduga',
    };
  }
}

export async function submitMuallimahRegistrationImpl(
  formData: any,
  userData: any,
  _user: any,
  batchId: string,
  editReason?: string
) {
  try {
    const supabase = createClient();
    const supabaseAdmin = createSupabaseAdmin();

    const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
    if (!authUser || authError) {
      return { success: false, statusCode: 401, error: 'Unauthorized. Silakan login kembali.' };
    }

    if (!batchId) {
      return { success: false, statusCode: 400, error: 'Batch ID tidak ditemukan' };
    }

    // Evaluate MTI Mu'allimah & Juz eligibility rules (#4, #5, #8, #9)
    const eligibility = await evaluateUserMtiEligibility(authUser.id, batchId);

    // Closed-portal rule: all Mu'allimah registration is closed to outsiders
    if (!eligibility.canAccessMuallimahPortal) {
      return {
        success: false,
        statusCode: 403,
        error:
          "Pendaftaran Mu'allimah tertutup untuk umum/pihak luar. Hanya anggota Grup Kader Mu'allimah atau Mu'allimah terdaftar MTI yang dapat mengakses pendaftaran ini.",
      };
    }

    // Rule #4: Pendaftaran Mu'allimah Tikrar Tahfidz ONLY for Grup Kader Mu'allimah (or Admin)
    if (formData.class_tikrar && !eligibility.canRegisterMuallimahTikrar) {
      return {
        success: false,
        statusCode: 403,
        error:
          "Pendaftaran Mu'allimah Tikrar Tahfidz hanya terbuka bagi peserta yang tergabung dalam Grup Kader Mu'allimah MTI.",
      };
    }

    // Rule #5: Halaqah 'Mu'allimah Tikrar Tahfidz' ONLY for registered senior Mu'allimah who are NOT Alumni (or Admin)
    if (formData.class_halaqah_muallimah_tikrar && !eligibility.canRegisterHalaqahMuallimahTikrar) {
      return {
        success: false,
        statusCode: 403,
        error:
          "Pendaftaran Halaqah 'Mu'allimah Tikrar Tahfidz' hanya muncul dan tersedia untuk Mu'allimah senior terdaftar yang bukan Alumni MTI.",
      };
    }

    // Rules #8 & #9: Alumni teaching Juz X must have completed Juz X in MTI OR be currently running a strictly higher Juz
    if (formData.class_tikrar && !eligibility.isAdmin) {
      const selectedJuzList: string[] = Array.isArray(formData.preferred_juz)
        ? formData.preferred_juz
        : typeof formData.preferred_juz === 'string' && formData.preferred_juz.trim()
        ? formData.preferred_juz.split(',').map((s: string) => s.trim()).filter(Boolean)
        : [];

      for (const rawJuz of selectedJuzList) {
        const parsed = parseJuzCode(rawJuz);
        if (!parsed) continue;
        const evalRes = eligibility.teachingEligibilityByJuz[parsed.juzNumber];
        if (evalRes && !evalRes.eligible) {
          return {
            success: false,
            statusCode: 403,
            error:
              evalRes.reason ||
              `Ukhti belum memenuhi syarat mengajar Juz ${parsed.juzNumber} di MTI.`,
          };
        }
      }
    }

    const preferredScheduleObj: Record<string, any> = {};
    const backupScheduleObj: Record<string, any> = {};

    if (formData.class_tikrar) {
      preferredScheduleObj.tikrar = {
        day: formData.schedule_tikrar_day,
        time_start: formData.schedule_tikrar_time_start,
        time_end: formData.schedule_tikrar_time_end,
      };
      if (formData.schedule_tikrar_day2 && formData.schedule_tikrar_time_start2 && formData.schedule_tikrar_time_end2) {
        backupScheduleObj.tikrar = {
          day: formData.schedule_tikrar_day2,
          time_start: formData.schedule_tikrar_time_start2,
          time_end: formData.schedule_tikrar_time_end2,
        };
      }
    }

    if (formData.class_pratikrar) {
      preferredScheduleObj.pra_tahfidz = {
        day: formData.schedule_pratikrar_day,
        time_start: formData.schedule_pratikrar_time_start,
        time_end: formData.schedule_pratikrar_time_end,
      };
      if (formData.schedule_pratikrar_day2 && formData.schedule_pratikrar_time_start2 && formData.schedule_pratikrar_time_end2) {
        backupScheduleObj.pra_tahfidz = {
          day: formData.schedule_pratikrar_day2,
          time_start: formData.schedule_pratikrar_time_start2,
          time_end: formData.schedule_pratikrar_time_end2,
        };
      }
    }

    if (formData.class_halaqah_muallimah_tikrar) {
      preferredScheduleObj.halaqah_muallimah_tikrar = {
        day: formData.schedule_halaqah_muallimah_day || formData.schedule_tikrar_day || '',
        time_start: formData.schedule_halaqah_muallimah_time_start || formData.schedule_tikrar_time_start || '',
        time_end: formData.schedule_halaqah_muallimah_time_end || formData.schedule_tikrar_time_end || '',
      };
    }

    const classTypesSelected: string[] = [];
    if (formData.class_tikrar) classTypesSelected.push('tikrar_tahfidz');
    if (formData.class_pratikrar) classTypesSelected.push('pra_tahfidz');
    if (formData.class_halaqah_muallimah_tikrar) {
      classTypesSelected.push('halaqah_muallimah_tikrar');
    }

    const profileData: any = {
      user_id: authUser.id,
      full_name: formatProperName(userData?.full_name || authUser.user_metadata?.full_name || (authUser.user_metadata as any)?.name || ''),
      email: authUser.email || '',
      whatsapp: userData?.whatsapp || '',
      occupation: userData?.pekerjaan || '',
      tajweed_institution: formData.tajweed_institution || null,
      quran_institution: formData.quran_institution || null,
      teaching_communities: formData.teaching_communities || null,
      memorized_tajweed_matan: formData.memorized_tajweed_matan || null,
      studied_matan_exegesis: formData.studied_matan_exegesis || null,
      memorization_level: formData.memorization_level || null,
      memorized_juz: Array.isArray(formData.memorized_juz) ? formData.memorized_juz.join(', ') : null,
      examined_juz: Array.isArray(formData.examined_juz) ? formData.examined_juz.join(', ') : null,
      certified_juz: Array.isArray(formData.certified_juz) ? formData.certified_juz.join(', ') : null,
      preferred_pratikrar_methods: Array.isArray(formData.preferred_pratikrar_methods) ? formData.preferred_pratikrar_methods.join(', ') : (formData.preferred_pratikrar_methods || null),
      age: formData.age || null,
      batch_id: batchId,
    };

    const [{ data: existingProfile, error: checkError }, { data: existingAkad }] = await Promise.all([
      supabaseAdmin
        .from('muallimah_registrations')
        .select('*')
        .eq('user_id', authUser.id)
        .maybeSingle(),
      supabaseAdmin
        .from('muallimah_akads')
        .select('*')
        .eq('user_id', authUser.id)
        .eq('batch_id', batchId)
        .maybeSingle(),
    ]);

    if (checkError) {
      return { success: false, statusCode: 400, error: `Gagal memvalidasi profil: ${checkError.message}` };
    }

    let profileResult;
    if (existingProfile) {
      profileResult = await supabaseAdmin
        .from('muallimah_registrations')
        .update(profileData)
        .eq('id', existingProfile.id);
    } else {
      profileResult = await supabaseAdmin
        .from('muallimah_registrations')
        .insert(profileData);
    }

    if (profileResult.error) {
      return { success: false, statusCode: 400, error: `Gagal menyimpan profil: ${profileResult.error.message}` };
    }

    // Preserve existing approved/rejected status instead of resetting to 'pending' on edit
    const preservedStatus = existingAkad?.status || 'pending';
    const akadData = {
      user_id: authUser.id,
      batch_id: batchId,
      preferred_juz: formData.class_tikrar ? (Array.isArray(formData.preferred_juz) ? formData.preferred_juz.join(', ') : (formData.preferred_juz || null)) : null,
      preferred_pratikrar_methods: formData.class_pratikrar ? (Array.isArray(formData.preferred_pratikrar_methods) ? formData.preferred_pratikrar_methods.join(', ') : (formData.preferred_pratikrar_methods || null)) : null,
      class_type: classTypesSelected.join(', ') || 'pra_tahfidz',
      paid_class_scheme: existingAkad?.paid_class_scheme || 'none',
      preferred_max_thalibah: formData.preferred_max_thalibah || 10,
      preferred_schedule: JSON.stringify(preferredScheduleObj),
      backup_schedule: Object.keys(backupScheduleObj).length > 0 ? JSON.stringify(backupScheduleObj) : null,
      understands_commitment: formData.understands_commitment === true,
      status: preservedStatus,
      akad_signed_at: existingAkad?.akad_signed_at || new Date().toISOString(),
    };

    const { data: upsertedAkad, error: akadError } = await supabaseAdmin
      .from('muallimah_akads')
      .upsert(akadData, { onConflict: 'user_id,batch_id' })
      .select('id')
      .single();

    if (akadError) {
      return { success: false, statusCode: 400, error: `Gagal menyimpan akad: ${akadError.message}` };
    }

    let notificationsSent: any = null;
    let historyRecorded = false;
    let editPhase: 'before_daftar_ulang' | 'after_daftar_ulang' = 'before_daftar_ulang';

    if (existingAkad) {
      const phaseInfo = await resolveBatchEditPhase({
        userId: authUser.id,
        batchId,
        isMuallimah: true,
      });
      editPhase = phaseInfo.phase;

      const oldCombined = { ...(existingProfile || {}), ...existingAkad };
      const newCombined = { ...profileData, ...akadData };
      const diffs = computeFieldDiffs(oldCombined, newCombined, MUALLIMAH_FIELD_LABELS);

      if (Object.keys(diffs).length > 0) {
        notificationsSent = await syncMuallimahHalaqahAndNotifyThalibah({
          muallimahUserId: authUser.id,
          muallimahName: profileData.full_name,
          batchId,
          oldPreferredSchedule: existingAkad.preferred_schedule,
          newPreferredSchedule: preferredScheduleObj,
          editReason,
        });

        const entityId = upsertedAkad?.id || existingAkad.id;
        const historyRow = await recordRegistrationEdit({
          entityType: 'muallimah',
          entityId,
          userId: authUser.id,
          batchId,
          editPhase: phaseInfo.phase,
          changedFields: diffs,
          editReason,
          notificationsSent,
        });
        historyRecorded = Boolean(historyRow);
      }
    }

    try {
      revalidatePath('/dashboard');
      revalidatePath('/pendaftaran');
      revalidatePath('/pendaftaran/muallimah');
      revalidatePath('/halaqah');
      revalidatePath('/admin');
    } catch {}

    let message = existingAkad
      ? 'Alhamdulillah! Data & Jadwal Mu\'allimah berhasil diperbarui!'
      : 'Alhamdulillah! Pendaftaran dan Akad berhasil disimpan!';
    if (notificationsSent && notificationsSent.sentCount > 0) {
      message = `Alhamdulillah! Jadwal berhasil diperbarui & notifikasi WhatsApp otomatis terkirim ke ${notificationsSent.sentCount} thalibah.`;
    } else if (historyRecorded) {
      message = 'Alhamdulillah! Perubahan data Mu\'allimah berhasil disimpan & tercatat di Riwayat Edit.';
    }

    return {
      success: true,
      akadId: upsertedAkad?.id || existingAkad?.id || null,
      editPhase,
      historyRecorded,
      notificationsSent,
      message,
    };
  } catch (error: any) {
    console.error('Submit muallimah unexpected error:', error);
    return {
      success: false,
      statusCode: 500,
      error: error?.message || 'Terjadi kesalahan tidak terduga',
    };
  }
}

export async function getRegistrationQuestionsImpl() {
  const supabase = createClient();
  try {
    const { data, error } = await supabase
      .from('registration_questions')
      .select('*')
      .eq('is_active', true)
      .order('section', { ascending: true })
      .order('sort_order', { ascending: true });

    if (error) {
      return { success: false, error: error.message, data: null };
    }

    return { success: true, data };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Failed to fetch registration questions', data: null };
  }
}

export async function getMuallimahRegistrationQuestionsImpl() {
  const supabase = createClient();
  try {
    const { data, error } = await supabase
      .from('muallimah_registration_questions')
      .select('*')
      .eq('is_active', true)
      .order('section', { ascending: true })
      .order('sort_order', { ascending: true });

    if (error) {
      return { success: false, error: error.message, data: null };
    }

    return { success: true, data, error: null };
  } catch (error: any) {
    return { success: false, error: error?.message || 'Failed to fetch muallimah registration questions', data: null };
  }
}
