import { NextRequest, NextResponse } from 'next/server';
import { getAuthorizationContext } from '@/lib/rbac';
import { ApiResponses } from '@/lib/api-responses';
import { queryOne } from '@/lib/db';
import {
  ensureMtiFeatureSchema,
  evaluateUserMtiEligibility,
} from '@/lib/juz-progression-server';
import {
  evaluateUserAlumniAccess,
  isBatchRegistrationOpenForPublic,
} from '@/lib/pendaftaran/alumni-access';

export async function GET(request: NextRequest) {
  try {
    const response = new NextResponse();
    const auth = await getAuthorizationContext({ response });
    if (!auth) return ApiResponses.unauthorized();

    await ensureMtiFeatureSchema();

    const { searchParams } = new URL(request.url);
    const requestedBatchId = searchParams.get('batch_id');
    const requestedUserId = searchParams.get('user_id');
    const isAdmin =
      auth.roles.includes('admin') || auth.roles.includes('super_admin');
    const targetUserId =
      isAdmin && requestedUserId ? requestedUserId : auth.userId;

    // Resolve target batch (prefer explicit batch_id, else open batch, else newest batch)
    let targetBatch = requestedBatchId
      ? await queryOne<{
          id: string;
          name: string;
          status: string | null;
          registration_start_date: string | null;
          registration_end_date: string | null;
        }>(
          `SELECT id, name, status, registration_start_date, registration_end_date
           FROM batches WHERE id = $1`,
          [requestedBatchId]
        )
      : null;

    if (!targetBatch) {
      targetBatch = await queryOne<{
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
    }

    if (!targetBatch) {
      targetBatch = await queryOne<{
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

    const [profile, postExamDecision, latestFinalExam, alumniWindow] =
      await Promise.all([
        evaluateUserMtiEligibility(targetUserId, targetBatch?.id ?? null),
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
              [targetUserId, targetBatch.id]
            )
          : Promise.resolve(null),
        queryOne<{
          id: string;
          score: number | null;
          submitted_at: string | null;
          juz_number: number | null;
        }>(
          `SELECT id, score, submitted_at, juz_number
           FROM exam_attempts
           WHERE user_id = $1
             AND exam_type = 'final-exam'
             AND status = 'submitted'
           ORDER BY submitted_at DESC NULLS LAST, created_at DESC
           LIMIT 1`,
          [targetUserId]
        ),
        targetBatch?.id
          ? evaluateUserAlumniAccess(targetUserId, targetBatch.id)
          : Promise.resolve(null),
      ]);

    const isRegistrationOpen = Boolean(
      targetBatch &&
        (isBatchRegistrationOpenForPublic(targetBatch) ||
          alumniWindow?.isAllowedByAlumniWindow)
    );

    const canEditPostExamDecision = Boolean(
      targetBatch &&
        (isRegistrationOpen ||
          targetBatch.status === 'open' ||
          targetBatch.status === 'draft' ||
          !postExamDecision)
    );

    return ApiResponses.success({
      eligibility: profile,
      targetBatch,
      isRegistrationOpen,
      canEditPostExamDecision,
      hasCompletedFinalExam: Boolean(latestFinalExam?.id),
      latestFinalExam: latestFinalExam || null,
      postExamDecision: postExamDecision || null,
    });
  } catch (error: any) {
    console.error('[API /api/pendaftaran/eligibility-summary] Error:', error);
    return ApiResponses.serverError(
      error?.message || 'Gagal memuat status kelayakan pendaftaran MTI'
    );
  }
}
