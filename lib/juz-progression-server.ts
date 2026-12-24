import { query, queryOne } from '@/lib/db';
import {
  computeCompletedJuzNumbers,
  evaluateTeachingJuzEligibility,
  FULL_JUZ_WRITTEN_EXAM_PASS_SCORE,
  parseJuzCode,
  type TeachingJuzEligibilityResult,
} from '@/lib/juz-progression';
import { isUserAlumniForBatch } from '@/lib/pendaftaran/alumni-access';

let schemaEnsured = false;

/**
 * Idempotently ensure new columns & tables required for the 9 MTI features exist.
 * Safe to run concurrently and mirrors ensureWaContactColumn() in lib/wa-contact.ts.
 */
export async function ensureMtiFeatureSchema(): Promise<void> {
  if (schemaEnsured) return;
  try {
    await query(`
      ALTER TABLE public.users
        ADD COLUMN IF NOT EXISTS is_kader_muallimah BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS admin_allow_tikrar_without_juz30 BOOLEAN NOT NULL DEFAULT FALSE;
    `);
    await query(`
      ALTER TABLE public.pendaftaran_tikrar_tahfidz
        ADD COLUMN IF NOT EXISTS alumni_post_exam_lanjut BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS admin_class_override TEXT NULL;
    `);
    await query(`
      CREATE TABLE IF NOT EXISTS public.alumni_batch_decisions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        source_batch_id UUID NULL REFERENCES public.batches(id) ON DELETE SET NULL,
        target_batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
        exam_attempt_id UUID NULL,
        decision TEXT NOT NULL CHECK (decision IN ('lanjut', 'cuti')),
        chosen_program TEXT NULL CHECK (chosen_program IN ('tikrar_tahfidz', 'pra_tikrar')),
        chosen_juz TEXT NULL,
        notes TEXT NULL,
        decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (user_id, target_batch_id)
      );
    `);
    await query(`
      CREATE TABLE IF NOT EXISTS public.mti_curriculum_weeks (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
        week_number INTEGER NOT NULL CHECK (week_number >= 1 AND week_number <= 30),
        title TEXT NOT NULL,
        phase TEXT NOT NULL DEFAULT 'ziyadah'
          CHECK (phase IN ('persiapan', 'tashih', 'ziyadah', 'murojaah', 'ujian', 'libur', 'kelulusan')),
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        target_hafalan TEXT NULL,
        materi_fokus TEXT NULL,
        notes TEXT NULL,
        is_published BOOLEAN NOT NULL DEFAULT TRUE,
        created_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (batch_id, week_number)
      );
    `);
    await query(`
      CREATE TABLE IF NOT EXISTS public.mti_calendar_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        batch_id UUID NULL REFERENCES public.batches(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        description TEXT NULL,
        event_type TEXT NOT NULL DEFAULT 'kbm'
          CHECK (event_type IN ('kbm', 'ujian', 'libur', 'infaq', 'pendaftaran', 'daftar_ulang', 'wisuda', 'kajian', 'lainnya')),
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        start_time TEXT NULL,
        end_time TEXT NULL,
        target_juz TEXT NULL,
        is_published BOOLEAN NOT NULL DEFAULT TRUE,
        created_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    schemaEnsured = true;
  } catch (err) {
    console.error('[ensureMtiFeatureSchema] Warning ensuring schema:', err);
  }
}

export interface UserMtiEligibilityProfile {
  userId: string;
  isAdmin: boolean;
  isAlumni: boolean;
  isRegisteredMuallimahRole: boolean;
  isKaderMuallimah: boolean;
  adminAllowTikrarWithoutJuz30: boolean;

  // Juz progression
  completedHalfParts: string[];
  completedJuzs: number[];
  activeJuzs: number[];
  hasCompletedJuz30: boolean;

  // Derived gates
  /** #6: Alumni who have not completed Juz 30 in MTI may only pick Pra-Tikrar (unless Admin overrides) */
  mustChoosePraTikrar: boolean;
  /** #4: Only Kader Mu'allimah (or Admin) can register as Mu'allimah Tikrar Tahfidz */
  canRegisterMuallimahTikrar: boolean;
  /** #5: Only registered senior Mu'allimah who are NOT Alumni (or Admin) can register for Halaqah 'Mu'allimah Tikrar Tahfidz' */
  canRegisterHalaqahMuallimahTikrar: boolean;
  /** Overall closed gate: Mu'allimah registration is closed to outsiders */
  canAccessMuallimahPortal: boolean;

  /** #8 & #9: Teaching eligibility per juz number 1..30 */
  teachingEligibilityByJuz: Record<number, TeachingJuzEligibilityResult>;
}

/**
 * Evaluate a user's complete MTI progression & access profile from the database.
 */
export async function evaluateUserMtiEligibility(
  userId: string,
  targetBatchId?: string | null
): Promise<UserMtiEligibilityProfile> {
  await ensureMtiFeatureSchema();

  const [
    userRow,
    isAlumniFlag,
    regsRes,
    duRes,
    examAttemptsRes,
    certsRes,
    muallimahRegRes,
    muallimahAkadRes,
  ] = await Promise.all([
    queryOne<{
      id: string;
      role: string | null;
      roles: string[] | null;
      is_kader_muallimah: boolean | null;
      admin_allow_tikrar_without_juz30: boolean | null;
    }>(
      `SELECT id, role, roles, is_kader_muallimah, admin_allow_tikrar_without_juz30
       FROM users WHERE id = $1`,
      [userId]
    ),
    isUserAlumniForBatch(userId, targetBatchId),
    query<{
      id: string;
      batch_id: string | null;
      chosen_juz: string | null;
      final_juz: string | null;
      status: string | null;
      selection_status: string | null;
      exam_score: number | null;
      written_quiz_score: number | null;
      admin_class_override: string | null;
      batch_status: string | null;
      program_class_type: string | null;
    }>(
      `SELECT p.id, p.batch_id, p.chosen_juz, p.final_juz, p.status, p.selection_status,
              p.exam_score, p.written_quiz_score, p.admin_class_override,
              b.status AS batch_status, pr.class_type AS program_class_type
       FROM pendaftaran_tikrar_tahfidz p
       LEFT JOIN batches b ON b.id = p.batch_id
       LEFT JOIN programs pr ON pr.id = p.program_id
       WHERE p.user_id = $1
         AND COALESCE(p.status, '') NOT IN ('rejected', 'withdrawn')`,
      [userId]
    ),
    query<{
      batch_id: string | null;
      confirmed_chosen_juz: string | null;
      status: string | null;
      batch_status: string | null;
    }>(
      `SELECT du.batch_id, du.confirmed_chosen_juz, du.status, b.status AS batch_status
       FROM daftar_ulang_submissions du
       LEFT JOIN batches b ON b.id = du.batch_id
       WHERE du.user_id = $1
         AND du.status IN ('submitted', 'approved')`,
      [userId]
    ),
    query<{
      id: string;
      registration_id: string | null;
      juz_number: number | null;
      score: number | null;
      exam_type: string | null;
      total_questions: number | null;
      reg_chosen_juz: string | null;
      du_confirmed_juz: string | null;
    }>(
      `SELECT ea.id, ea.registration_id, ea.juz_number, ea.score, ea.exam_type, ea.total_questions,
              p.chosen_juz AS reg_chosen_juz,
              du.confirmed_chosen_juz AS du_confirmed_juz
       FROM exam_attempts ea
       LEFT JOIN pendaftaran_tikrar_tahfidz p ON p.id = ea.registration_id
       LEFT JOIN daftar_ulang_submissions du
         ON du.user_id = ea.user_id AND du.batch_id = p.batch_id AND du.status IN ('submitted', 'approved')
       WHERE ea.user_id = $1
         AND ea.status = 'submitted'
         AND ea.score IS NOT NULL`,
      [userId]
    ),
    query<{
      juz_number: number | null;
      juz_code: string | null;
    }>(
      `SELECT
         juz_number,
         NULLIF(to_jsonb(c)->>'juz_code', '') AS juz_code
       FROM certificates c
       WHERE c.user_id = $1`,
      [userId]
    ).catch(() => ({ rows: [] as Array<{ juz_number: number | null; juz_code: string | null }> })),
    queryOne<{ id: string }>(
      `SELECT id FROM muallimah_registrations WHERE user_id = $1 LIMIT 1`,
      [userId]
    ),
    queryOne<{ id: string }>(
      `SELECT id FROM muallimah_akads WHERE user_id = $1 AND status = 'approved' LIMIT 1`,
      [userId]
    ),
  ]);

  const rolesList: string[] = Array.isArray(userRow?.roles) ? userRow.roles : [];
  const primaryRole = userRow?.role || '';

  const isAdmin =
    rolesList.includes('admin') ||
    rolesList.includes('super_admin') ||
    primaryRole === 'admin' ||
    primaryRole === 'super_admin';

  const isRegisteredMuallimahRole = Boolean(
    rolesList.includes('muallimah') ||
    primaryRole === 'muallimah' ||
    muallimahAkadRes?.id ||
    muallimahRegRes?.id
  );

  const isKaderMuallimah = Boolean(userRow?.is_kader_muallimah);
  const hasRegAdminOverride = (regsRes.rows || []).some(
    (r) =>
      r.admin_class_override === 'allow_tikrar' &&
      (!targetBatchId || r.batch_id === targetBatchId)
  );
  const adminAllowTikrarWithoutJuz30 = Boolean(
    userRow?.admin_allow_tikrar_without_juz30 || hasRegAdminOverride
  );

  // Collect completed half-parts (e.g., 30A, 30B) and full-juz completions (e.g., 30)
  const completedHalfParts = new Set<string>();
  const fullCompletedJuzs = new Set<number>();
  const activeJuzsSet = new Set<number>();

  // 1. From certificates (Syahadah)
  for (const cert of certsRes.rows || []) {
    if (cert.juz_code) {
      const parsed = parseJuzCode(cert.juz_code);
      if (parsed) {
        if (parsed.part === 'FULL') fullCompletedJuzs.add(parsed.juzNumber);
        else completedHalfParts.add(`${parsed.juzNumber}${parsed.part}`);
        continue;
      }
    }
    if (cert.juz_number && cert.juz_number >= 1 && cert.juz_number <= 30) {
      fullCompletedJuzs.add(cert.juz_number);
    }
  }

  // 2. From submitted written exam attempts (Rule: score >= 80)
  for (const attempt of examAttemptsRes.rows || []) {
    const score = Number(attempt.score ?? 0);
    if (score < FULL_JUZ_WRITTEN_EXAM_PASS_SCORE) continue;

    const effectiveJuzStr = attempt.du_confirmed_juz || attempt.reg_chosen_juz || null;
    const parsedEffective = parseJuzCode(effectiveJuzStr);
    const juzNum = attempt.juz_number || parsedEffective?.juzNumber || null;
    if (!juzNum || juzNum < 1 || juzNum > 30) continue;

    if (attempt.exam_type === 'final-exam') {
      // In MTI final exams (lib/exam-utils.ts):
      // - chosen_juz ending with 'A' tests Half Juz (Package A only)
      // - chosen_juz ending with 'B' or no suffix tests Full Juz (Package A + Package B)!
      if (parsedEffective?.part === 'A') {
        completedHalfParts.add(`${juzNum}A`);
      } else {
        // Full Juz written exam passed with >= 80!
        fullCompletedJuzs.add(juzNum);
        completedHalfParts.add(`${juzNum}A`);
        completedHalfParts.add(`${juzNum}B`);
      }
    } else if (parsedEffective && parsedEffective.part === 'FULL' && (attempt.total_questions ?? 0) >= 60) {
      // Full-juz written test with score >= 80
      fullCompletedJuzs.add(juzNum);
    }
  }

  // 3. From completed/graduated past registrations & active ongoing programs
  const duByBatch = new Map<string, { confirmed_chosen_juz: string | null; batch_status: string | null }>();
  for (const du of duRes.rows || []) {
    if (du.batch_id) {
      duByBatch.set(du.batch_id, {
        confirmed_chosen_juz: du.confirmed_chosen_juz,
        batch_status: du.batch_status,
      });
    }
    const parsedDu = parseJuzCode(du.confirmed_chosen_juz);
    if (parsedDu) {
      if (du.batch_status === 'ongoing' || du.batch_status === 'open') {
        activeJuzsSet.add(parsedDu.juzNumber);
      } else if (du.batch_status === 'completed' || du.batch_status === 'closed') {
        if (parsedDu.part === 'FULL') fullCompletedJuzs.add(parsedDu.juzNumber);
        else completedHalfParts.add(`${parsedDu.juzNumber}${parsedDu.part}`);
      }
    }
  }

  for (const reg of regsRes.rows || []) {
    // Ignore pra_tahfidz for Juz 30 tikrar completion
    const isPra =
      reg.program_class_type === 'pra_tahfidz' ||
      reg.selection_status === 'waitlist';
    if (isPra) continue;

    const duInfo = reg.batch_id ? duByBatch.get(reg.batch_id) : undefined;
    const rawJuz = duInfo?.confirmed_chosen_juz || reg.final_juz || reg.chosen_juz;
    const parsed = parseJuzCode(rawJuz);
    if (!parsed) continue;

    const isAccepted =
      reg.status === 'approved' ||
      reg.status === 'graduated' ||
      reg.selection_status === 'selected' ||
      Boolean(duInfo);

    if (!isAccepted) continue;

    if (reg.batch_status === 'ongoing' || reg.batch_status === 'open') {
      activeJuzsSet.add(parsed.juzNumber);
    } else if (
      reg.status === 'graduated' ||
      reg.batch_status === 'completed' ||
      reg.batch_status === 'closed'
    ) {
      // Completed past Tikrar batch
      if (parsed.part === 'FULL') {
        fullCompletedJuzs.add(parsed.juzNumber);
      } else {
        completedHalfParts.add(`${parsed.juzNumber}${parsed.part}`);
      }
    }
  }

  const completedJuzs = computeCompletedJuzNumbers({
    completedHalfParts,
    fullCompletedJuzs,
  });
  const activeJuzs = Array.from(activeJuzsSet).sort((a, b) => a - b);
  const hasCompletedJuz30 = completedJuzs.includes(30);

  // Also check if user is an alumni (ever enrolled in any MTI batch, even if targetBatchId is null)
  const isAlumni = Boolean(isAlumniFlag);

  // Rule #6: Alumni who haven't completed Juz 30 in MTI can only pick Pra-Tikrar unless Admin overrides
  const mustChoosePraTikrar = Boolean(
    isAlumni && !hasCompletedJuz30 && !adminAllowTikrarWithoutJuz30 && !isAdmin
  );

  // Rule #4: Pendaftaran Mu'allimah Tikrar Tahfidz ONLY for Kader Mu'allimah (or Admin)
  const canRegisterMuallimahTikrar = Boolean(isAdmin || isKaderMuallimah);

  // Rule #5: Halaqah 'Mu'allimah Tikrar Tahfidz' ONLY for registered senior Mu'allimah who are NOT Alumni (or Admin)
  const canRegisterHalaqahMuallimahTikrar = Boolean(
    isAdmin || (isRegisteredMuallimahRole && !isAlumni)
  );

  // Closed to outsiders: only Admin, Kader Mu'allimah, or registered Mu'allimah may access Mu'allimah portal
  const canAccessMuallimahPortal = Boolean(
    isAdmin || isKaderMuallimah || isRegisteredMuallimahRole
  );

  // Rules #8 & #9: Teaching eligibility for every Juz 1..30
  const teachingEligibilityByJuz: Record<number, TeachingJuzEligibilityResult> = {};
  for (let juz = 1; juz <= 30; juz++) {
    teachingEligibilityByJuz[juz] = evaluateTeachingJuzEligibility(juz, {
      isAdmin,
      isAlumni,
      isRegisteredMuallimahRole,
      completedJuzs,
      activeJuzs,
    });
  }

  return {
    userId,
    isAdmin,
    isAlumni,
    isRegisteredMuallimahRole,
    isKaderMuallimah,
    adminAllowTikrarWithoutJuz30,
    completedHalfParts: Array.from(completedHalfParts).sort(),
    completedJuzs,
    activeJuzs,
    hasCompletedJuz30,
    mustChoosePraTikrar,
    canRegisterMuallimahTikrar,
    canRegisterHalaqahMuallimahTikrar,
    canAccessMuallimahPortal,
    teachingEligibilityByJuz,
  };
}
