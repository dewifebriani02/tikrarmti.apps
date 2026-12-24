import { NextRequest, NextResponse } from 'next/server';
import { getAuthorizationContext } from '@/lib/rbac';
import { ApiResponses } from '@/lib/api-responses';
import { query, queryOne } from '@/lib/db';
import {
  ensureMtiFeatureSchema,
  evaluateUserMtiEligibility,
} from '@/lib/juz-progression-server';
import {
  evaluateUserAlumniAccess,
  isBatchRegistrationOpenForPublic,
} from '@/lib/pendaftaran/alumni-access';

async function resolveTargetBatch(requestedBatchId?: string | null, sourceBatchId?: string | null) {
  if (requestedBatchId) {
    const explicit = await queryOne<{
      id: string;
      name: string;
      status: string | null;
      registration_start_date: string | null;
      registration_end_date: string | null;
    }>(
      `SELECT id, name, status, registration_start_date, registration_end_date
       FROM batches WHERE id = $1`,
      [requestedBatchId]
    );
    if (explicit) return explicit;
  }

  // Prefer an open registration batch that is different from sourceBatchId (e.g. Batch 5)
  if (sourceBatchId) {
    const nextOpen = await queryOne<{
      id: string;
      name: string;
      status: string | null;
      registration_start_date: string | null;
      registration_end_date: string | null;
    }>(
      `SELECT id, name, status, registration_start_date, registration_end_date
       FROM batches
       WHERE id <> $1 AND status IN ('open', 'draft')
       ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, created_at DESC
       LIMIT 1`,
      [sourceBatchId]
    );
    if (nextOpen) return nextOpen;
  }

  const openBatch = await queryOne<{
    id: string;
    name: string;
    status: string | null;
    registration_start_date: string | null;
    registration_end_date: string | null;
  }>(
    `SELECT id, name, status, registration_start_date, registration_end_date
     FROM batches
     WHERE status = 'open'
     ORDER BY created_at DESC
     LIMIT 1`
  );
  if (openBatch) return openBatch;

  return queryOne<{
    id: string;
    name: string;
    status: string | null;
    registration_start_date: string | null;
    registration_end_date: string | null;
  }>(
    `SELECT id, name, status, registration_start_date, registration_end_date
     FROM batches
     ORDER BY created_at DESC
     LIMIT 1`
  );
}

export async function GET(request: NextRequest) {
  try {
    const response = new NextResponse();
    const auth = await getAuthorizationContext({ response });
    if (!auth) return ApiResponses.unauthorized();

    await ensureMtiFeatureSchema();

    const { searchParams } = new URL(request.url);
    const requestedTargetBatchId = searchParams.get('target_batch_id') || searchParams.get('batch_id');
    const sourceBatchId = searchParams.get('source_batch_id');

    const targetBatch = await resolveTargetBatch(requestedTargetBatchId, sourceBatchId);

    const [eligibility, decision, latestFinalExam, alumniWindow] = await Promise.all([
      evaluateUserMtiEligibility(auth.userId, targetBatch?.id ?? null),
      targetBatch?.id
        ? queryOne<{
            id: string;
            source_batch_id: string | null;
            target_batch_id: string;
            exam_attempt_id: string | null;
            decision: 'lanjut' | 'cuti';
            chosen_program: 'tikrar_tahfidz' | 'pra_tikrar' | null;
            chosen_juz: string | null;
            notes: string | null;
            decided_at: string;
            updated_at: string;
          }>(
            `SELECT id, source_batch_id, target_batch_id, exam_attempt_id, decision,
                    chosen_program, chosen_juz, notes, decided_at, updated_at
             FROM alumni_batch_decisions
             WHERE user_id = $1 AND target_batch_id = $2
             LIMIT 1`,
            [auth.userId, targetBatch.id]
          )
        : Promise.resolve(null),
      queryOne<{ id: string; score: number | null; submitted_at: string | null }>(
        `SELECT id, score, submitted_at
         FROM exam_attempts
         WHERE user_id = $1 AND exam_type = 'final-exam' AND status = 'submitted'
         ORDER BY submitted_at DESC NULLS LAST, created_at DESC
         LIMIT 1`,
        [auth.userId]
      ),
      targetBatch?.id
        ? evaluateUserAlumniAccess(auth.userId, targetBatch.id)
        : Promise.resolve(null),
    ]);

    const isRegistrationOpen = Boolean(
      targetBatch &&
        (isBatchRegistrationOpenForPublic(targetBatch) ||
          alumniWindow?.isAllowedByAlumniWindow)
    );

    const canEdit = Boolean(
      eligibility.isAdmin ||
        !decision ||
        isRegistrationOpen ||
        targetBatch?.status === 'open' ||
        targetBatch?.status === 'draft'
    );

    return ApiResponses.success({
      targetBatch,
      decision,
      hasCompletedFinalExam: Boolean(latestFinalExam?.id),
      latestFinalExam,
      isRegistrationOpen,
      canEdit,
      mustChoosePraTikrar: eligibility.mustChoosePraTikrar,
      hasCompletedJuz30: eligibility.hasCompletedJuz30,
      isAlumni: eligibility.isAlumni,
    });
  } catch (error: any) {
    console.error('[API /api/alumni/post-exam-decision GET] Error:', error);
    return ApiResponses.serverError(error?.message || 'Gagal memuat keputusan pasca ujian');
  }
}

export async function POST(request: NextRequest) {
  try {
    const response = new NextResponse();
    const auth = await getAuthorizationContext({ response });
    if (!auth) return ApiResponses.unauthorized();

    await ensureMtiFeatureSchema();

    const body = await request.json();
    const {
      decision,
      target_batch_id,
      source_batch_id,
      exam_attempt_id,
      chosen_program,
      chosen_juz,
      notes,
    } = body || {};

    if (decision !== 'lanjut' && decision !== 'cuti') {
      return ApiResponses.error(
        'VALIDATION_ERROR',
        "Pilihan harus 'lanjut' atau 'cuti'.",
        {},
        400
      );
    }

    const targetBatch = await resolveTargetBatch(target_batch_id, source_batch_id);
    if (!targetBatch) {
      return ApiResponses.error(
        'NOT_FOUND',
        'Batch tujuan pendaftaran belum tersedia.',
        {},
        404
      );
    }

    const [eligibility, existingDecision, alumniWindow] = await Promise.all([
      evaluateUserMtiEligibility(auth.userId, targetBatch.id),
      queryOne<{ id: string }>(
        `SELECT id FROM alumni_batch_decisions WHERE user_id = $1 AND target_batch_id = $2`,
        [auth.userId, targetBatch.id]
      ),
      evaluateUserAlumniAccess(auth.userId, targetBatch.id),
    ]);

    const isRegistrationOpen = Boolean(
      isBatchRegistrationOpenForPublic(targetBatch) ||
        alumniWindow?.isAllowedByAlumniWindow
    );

    // Allow initial decision right after exam; allow editing while registration is open (or batch is draft/open) or Admin
    if (
      existingDecision &&
      !eligibility.isAdmin &&
      !isRegistrationOpen &&
      targetBatch.status !== 'open' &&
      targetBatch.status !== 'draft'
    ) {
      return ApiResponses.error(
        'FORBIDDEN',
        'Masa pendaftaran untuk batch ini sudah ditutup, sehingga pilihan Cuti/Lanjut tidak dapat diubah lagi.',
        {},
        403
      );
    }

    // Rule #6: Alumni without Juz 30 completion in MTI may only pick Pra-Tikrar unless Admin overrides
    let effectiveProgram: 'tikrar_tahfidz' | 'pra_tikrar' | null = null;
    if (decision === 'lanjut') {
      if (eligibility.mustChoosePraTikrar) {
        effectiveProgram = 'pra_tikrar';
      } else if (chosen_program === 'pra_tikrar' || chosen_program === 'tikrar_tahfidz') {
        effectiveProgram = chosen_program;
      } else {
        effectiveProgram = 'tikrar_tahfidz';
      }
    }

    const saved = await queryOne<{
      id: string;
      source_batch_id: string | null;
      target_batch_id: string;
      exam_attempt_id: string | null;
      decision: 'lanjut' | 'cuti';
      chosen_program: 'tikrar_tahfidz' | 'pra_tikrar' | null;
      chosen_juz: string | null;
      notes: string | null;
      decided_at: string;
      updated_at: string;
    }>(
      `INSERT INTO alumni_batch_decisions (
         user_id, source_batch_id, target_batch_id, exam_attempt_id,
         decision, chosen_program, chosen_juz, notes, decided_at, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW(), NOW())
       ON CONFLICT (user_id, target_batch_id)
       DO UPDATE SET
         source_batch_id = COALESCE(EXCLUDED.source_batch_id, alumni_batch_decisions.source_batch_id),
         exam_attempt_id = COALESCE(EXCLUDED.exam_attempt_id, alumni_batch_decisions.exam_attempt_id),
         decision = EXCLUDED.decision,
         chosen_program = EXCLUDED.chosen_program,
         chosen_juz = EXCLUDED.chosen_juz,
         notes = EXCLUDED.notes,
         updated_at = NOW()
       RETURNING id, source_batch_id, target_batch_id, exam_attempt_id, decision,
                 chosen_program, chosen_juz, notes, decided_at, updated_at`,
      [
        auth.userId,
        source_batch_id || null,
        targetBatch.id,
        exam_attempt_id || null,
        decision,
        effectiveProgram,
        decision === 'lanjut' ? chosen_juz || null : null,
        typeof notes === 'string' && notes.trim() ? notes.trim() : null,
      ]
    );

    // Sync any existing registration row for this target batch so written-exam exemption updates immediately (#1 & #2)
    await query(
      `UPDATE pendaftaran_tikrar_tahfidz
       SET alumni_post_exam_lanjut = $1, updated_at = NOW()
       WHERE user_id = $2 AND batch_id = $3`,
      [decision === 'lanjut', auth.userId, targetBatch.id]
    );

    const nextRegistrationUrl =
      decision === 'lanjut'
        ? effectiveProgram === 'pra_tikrar'
          ? `/pendaftaran/pra-tikrar?batchId=${targetBatch.id}`
          : `/pendaftaran/tikrar-tahfidz?batchId=${targetBatch.id}`
        : null;

    return ApiResponses.success({
      decision: saved,
      targetBatch,
      mustChoosePraTikrar: eligibility.mustChoosePraTikrar,
      nextRegistrationUrl,
      message:
        decision === 'lanjut'
          ? eligibility.mustChoosePraTikrar
            ? `Pilihan Lanjut ke ${targetBatch.name} tersimpan! Karena Juz 30 MTI belum tuntas, program Ukhti diarahkan ke Pra-Tikrar.`
            : `Alhamdulillah! Pilihan Lanjut ke ${targetBatch.name} berhasil disimpan. Silakan lengkapi formulir pendaftaran.`
          : `Pilihan Cuti untuk ${targetBatch.name} berhasil disimpan. Ukhti masih dapat mengubah pilihan selama masa pendaftaran masih dibuka.`,
    });
  } catch (error: any) {
    console.error('[API /api/alumni/post-exam-decision POST] Error:', error);
    return ApiResponses.serverError(error?.message || 'Gagal menyimpan pilihan Cuti / Lanjut');
  }
}
