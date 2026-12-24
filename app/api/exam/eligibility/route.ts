// API Route: /api/exam/eligibility
// Check if user is eligible to take exam

import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { createSupabaseAdmin } from '@/lib/supabase';
import { queryOne } from '@/lib/db';
import { logger } from '@/lib/logger-secure';
import { getRequiredSelectionExam } from '@/lib/exam-utils';
import { getEffectiveChosenJuz } from '@/lib/exam-registration';
import { ensureMtiFeatureSchema } from '@/lib/juz-progression-server';
import { ExamEligibility } from '@/types/exam';

const supabaseAdmin = createSupabaseAdmin();

export async function GET(request: NextRequest) {
  try {
    const supabase = createServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const batchId = request.nextUrl.searchParams.get('batchId') || request.nextUrl.searchParams.get('batch_id');

    // Get user's active tikrar registration (include pending registrations during selection/daftar-ulang)
    let regQuery = supabaseAdmin
      .from('pendaftaran_tikrar_tahfidz')
      .select('*')
      .eq('user_id', user.id)
      .neq('status', 'withdrawn')
      .neq('status', 'rejected');

    if (batchId) {
      regQuery = regQuery.eq('batch_id', batchId);
    }

    const { data: registrations, error: regError } = await regQuery
      .order('created_at', { ascending: false });

    if (regError) {
      logger.error('Error fetching registration', { error: regError });
      return NextResponse.json({ error: 'Failed to check eligibility' }, { status: 500 });
    }

    if (!registrations || registrations.length === 0) {
      const eligibility: ExamEligibility = {
        isEligible: false,
        requiredJuz: null,
        reason: 'No active registration found. Please register first.',
        hasCompleted: false
      };
      return NextResponse.json({ data: eligibility });
    }

    const registration =
      registrations.find((r) => r.selection_status === 'selected') ||
      registrations.find((r) => r.status === 'approved') ||
      registrations[0];

    const source = request.nextUrl.searchParams.get("source");
    const isFinalExam = source === "final-exam";

    if (isFinalExam) {
      // Final exam follows the juz confirmed during daftar ulang (falls back to registration)
      const chosenJuz = await getEffectiveChosenJuz(supabaseAdmin, user.id, registration);
      const targetJuzNum = parseInt(chosenJuz?.match(/\d+/)?.[0] || "0", 10);
      if (targetJuzNum < 1 || targetJuzNum > 30) {
        return NextResponse.json({
          data: {
            isEligible: false,
            requiredJuz: null,
            reason: "Target " + (chosenJuz || "juz") + " tidak valid untuk ujian akhir.",
            hasCompleted: false
          }
        });
      }

      // Check batch final exam window
      const { data: batch } = await supabaseAdmin
        .from("batches")
        .select("name, final_exam_start_date, final_exam_end_date")
        .eq("id", registration.batch_id)
        .single();

      const { data: profile } = await supabaseAdmin
        .from("users")
        .select("roles")
        .eq("id", user.id)
        .single();

      // Respect the active persona cookie if present (so admin simulating thalibah experiences real thalibah rules)
      const activePersonaCookie = request.cookies.get('mti_active_persona')?.value;
      const isSimulatingStudent = activePersonaCookie === 'thalibah' || activePersonaCookie === 'calon_thalibah';

      const isStaff = !isSimulatingStudent && profile?.roles && (
        profile.roles.includes("admin") ||
        profile.roles.includes("superadmin") ||
        profile.roles.includes("musyrifah")
      );

      const now = new Date();
      if (!isStaff && (!batch?.final_exam_start_date || now < new Date(batch.final_exam_start_date))) {
        return NextResponse.json({
          data: {
            isEligible: false,
            requiredJuz: targetJuzNum,
            reason: batch?.final_exam_start_date
              ? "Waktu ujian akhir pilihan ganda belum dibuka."
              : "Jadwal ujian akhir pilihan ganda belum ditentukan oleh panitia.",
            hasCompleted: false
          }
        });
      }

      if (!isStaff && batch?.final_exam_end_date && now > new Date(batch.final_exam_end_date)) {
        return NextResponse.json({
          data: {
            isEligible: false,
            requiredJuz: targetJuzNum,
            reason: "Waktu pelaksanaan ujian akhir telah berakhir.",
            hasCompleted: false
          }
        });
      }

      // Check if final-exam attempt already submitted
      const { data: attempts } = await supabaseAdmin
        .from("exam_attempts")
        .select("*")
        .eq("user_id", user.id)
        .eq("registration_id", registration.id)
        .eq("exam_type", "final-exam")
        .eq("juz_number", targetJuzNum)
        .eq("status", "submitted");

      if (attempts && attempts.length > 0) {
        const attempt = attempts[0];
        return NextResponse.json({
          data: {
            isEligible: false,
            requiredJuz: targetJuzNum,
            reason: "Ukhti telah menyelesaikan ujian pilihan ganda dengan nilai " + attempt.score + ".",
            hasCompleted: true,
            attemptId: attempt.id,
            score: attempt.score,
            maxAttempts: 1,
            attemptsUsed: 1,
            attemptsRemaining: 0
          }
        });
      }

      return NextResponse.json({
        data: {
          isEligible: true,
          requiredJuz: targetJuzNum,
          hasCompleted: false,
          maxAttempts: 1,
          attemptsUsed: 0,
          attemptsRemaining: 1
        }
      });
    }

    // Selection exam rules (#1 & #2):
    // Only Juz 30A has no written exam; 30B -> 30A, XB -> XA, XA -> previous Juz B.
    const requiredExam = getRequiredSelectionExam(registration.chosen_juz);

    if (!requiredExam) {
      // Juz 30A target doesn't require an exam
      const eligibility: ExamEligibility = {
        isEligible: false,
        requiredJuz: null,
        requiredJuzCode: null,
        requiredPackage: null,
        reason: `No exam required for ${registration.chosen_juz}`,
        hasCompleted: false
      };
      return NextResponse.json({ data: eligibility });
    }

    const requiredJuz = requiredExam.juzNumber;

    // Fetch configuration
    const { data: config } = await supabaseAdmin
      .from('exam_configurations')
      .select('*')
      .eq('is_active', true)
      .single();

    const maxAttempts = config?.max_attempts || 1;
    const passingScore = config?.passing_score || 80;

    // Rule #1 & #2:
    // Alumni who chose "Lanjut" directly after finishing their final exam AND passed the prerequisite
    // final written exam (>= passingScore) are exempted from retaking the selection written exam.
    // Alumni who chose "Cuti" or did NOT choose "Lanjut" are treated the same as new registrants
    // and MUST retake the written selection exam.
    await ensureMtiFeatureSchema();
    const postExamDecision = registration.batch_id
      ? await queryOne<{ decision: 'lanjut' | 'cuti' }>(
          `SELECT decision
           FROM alumni_batch_decisions
           WHERE user_id = $1 AND target_batch_id = $2
           LIMIT 1`,
          [user.id, registration.batch_id]
        )
      : null;

    const choseLanjutPostExam = Boolean(
      registration.alumni_post_exam_lanjut === true ||
        postExamDecision?.decision === 'lanjut'
    );

    if (choseLanjutPostExam) {
      const passedPrereqFinalExam = await queryOne<{ id: string; score: number }>(
        `SELECT id, score
         FROM exam_attempts
         WHERE user_id = $1
           AND exam_type = 'final-exam'
           AND status = 'submitted'
           AND juz_number = $2
           AND score >= $3
         ORDER BY submitted_at DESC NULLS LAST
         LIMIT 1`,
        [user.id, requiredJuz, passingScore]
      );

      if (passedPrereqFinalExam) {
        const eligibility: ExamEligibility = {
          isEligible: false,
          requiredJuz,
          requiredJuzCode: requiredExam.code,
          requiredPackage: requiredExam.package,
          hasCompleted: true,
          maxAttempts,
          attemptsUsed: 0,
          attemptsRemaining: 0,
          reason:
            'Alhamdulillah! Karena Ukhti memilih Lanjut langsung pasca ujian akhir dan telah lulus ujian tulis prasyarat, Ukhti dibebaskan dari ujian tulis seleksi ulang.',
        };
        return NextResponse.json({ data: eligibility });
      }
    }

    // Check existing selection attempts for this user and required juz
    const { data: attempts, error: attemptError } = await supabaseAdmin
      .from('exam_attempts')
      .select('*')
      .eq('user_id', user.id)
      .eq('registration_id', registration.id)
      .eq('exam_type', 'selection')
      .eq('juz_number', requiredJuz);

    if (attemptError) {
      logger.error('Error fetching attempts', { error: attemptError });
      return NextResponse.json({ error: 'Failed to check attempts' }, { status: 500 });
    }

    const completedAttempts = attempts?.filter(a => a.status === 'submitted') || [];
    const hasPassed = completedAttempts.some(a => (a.score || 0) >= passingScore);
    const attemptsUsed = completedAttempts.length;
    const attemptsRemaining = Math.max(0, maxAttempts - attemptsUsed);

    const eligibility: ExamEligibility = {
      isEligible: !hasPassed && attemptsRemaining > 0,
      requiredJuz,
      requiredJuzCode: requiredExam.code,
      requiredPackage: requiredExam.package,
      hasCompleted: hasPassed,
      maxAttempts,
      attemptsUsed,
      attemptsRemaining,
      reason: hasPassed
        ? 'You have already passed this exam'
        : attemptsRemaining === 0
        ? 'You have reached the maximum number of attempts'
        : postExamDecision?.decision === 'cuti'
        ? 'Karena Ukhti sebelumnya memilih Cuti / tidak langsung melanjutkan pasca ujian, seleksi disamakan dengan pendaftar baru (wajib mengikuti ujian tulis).'
        : undefined
    };

    return NextResponse.json({ data: eligibility });
  } catch (error) {
    logger.error('Unexpected error in eligibility check', { error });
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
