// API Route: /api/admin/exams/results
// Admin endpoint to list & filter all thalibah CBT exam attempts (final-exam & selection)

import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabase';
import { requireAdmin } from '@/lib/rbac';
import { logger } from '@/lib/logger-secure';

const supabaseAdmin = createSupabaseAdmin();

export async function GET(request: NextRequest) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const { searchParams } = new URL(request.url);
    const batchId = searchParams.get('batch_id') || 'all';
    const examTypeFilter = searchParams.get('exam_type') || 'all';
    const juzFilter = searchParams.get('juz_number') || 'all';
    const statusFilter = searchParams.get('status') || 'submitted';
    const passedFilter = searchParams.get('passed') || 'all';
    const search = (searchParams.get('search') || '').trim().toLowerCase();

    // Fetch exam attempts (exclude heavy answers JSONB column for fast listing)
    let query = supabaseAdmin
      .from('exam_attempts')
      .select('id, user_id, registration_id, juz_number, exam_type, status, score, total_questions, correct_answers, started_at, submitted_at, created_at')
      .order('submitted_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .limit(2000);

    if (statusFilter === 'submitted' || statusFilter === 'in_progress') {
      query = query.eq('status', statusFilter);
    }

    if (examTypeFilter === 'final-exam') {
      query = query.eq('exam_type', 'final-exam');
    } else if (examTypeFilter === 'selection') {
      query = query.neq('exam_type', 'final-exam');
    }

    const { data: attempts, error: attemptsError } = await query;

    if (attemptsError) {
      logger.error('Error fetching exam attempts for admin', { error: attemptsError });
      return NextResponse.json({ success: false, error: 'Gagal memuat data hasil ujian' }, { status: 500 });
    }

    const attemptRows = attempts || [];

    // Collect distinct IDs for hydration
    const userIds = Array.from(new Set(attemptRows.map((a: any) => a.user_id).filter(Boolean)));
    const regIds = Array.from(new Set(attemptRows.map((a: any) => a.registration_id).filter(Boolean)));

    // Fetch users, registrations, daftar_ulang_submissions, batches, exam_configurations in parallel
    const [usersRes, regsRes, duRes, batchesRes, configRes] = await Promise.all([
      userIds.length > 0
        ? supabaseAdmin.from('users').select('id, full_name, email, whatsapp').in('id', userIds)
        : Promise.resolve({ data: [] as any[], error: null }),
      regIds.length > 0
        ? supabaseAdmin
            .from('pendaftaran_tikrar_tahfidz')
            .select('id, user_id, batch_id, chosen_juz, selection_status')
            .in('id', regIds)
        : Promise.resolve({ data: [] as any[], error: null }),
      regIds.length > 0
        ? supabaseAdmin
            .from('daftar_ulang_submissions')
            .select('registration_id, confirmed_chosen_juz, status, created_at')
            .in('registration_id', regIds)
            .in('status', ['approved', 'submitted', 'draft'])
            .order('created_at', { ascending: false })
        : Promise.resolve({ data: [] as any[], error: null }),
      supabaseAdmin
        .from('batches')
        .select('id, name, min_exam_score, min_final_exam_score')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('exam_configurations')
        .select('passing_score')
        .eq('is_active', true)
        .maybeSingle(),
    ]);

    const userMap = new Map<string, any>((usersRes.data || []).map((u: any) => [u.id, u]));
    const regMap = new Map<string, any>((regsRes.data || []).map((r: any) => [r.id, r]));
    const batchMap = new Map<string, any>((batchesRes.data || []).map((b: any) => [b.id, b]));

    const duByReg = new Map<string, any>();
    for (const du of duRes.data || []) {
      if (du.registration_id && !duByReg.has(du.registration_id)) {
        duByReg.set(du.registration_id, du);
      }
    }

    const defaultSelectionPassingScore = configRes.data?.passing_score ?? 70;

    // Collect available juz numbers before juz filtering
    const availableJuzSet = new Set<number>();

    const enriched = attemptRows.map((att: any) => {
      const user = userMap.get(att.user_id) || null;
      const reg = att.registration_id ? regMap.get(att.registration_id) || null : null;
      const du = att.registration_id ? duByReg.get(att.registration_id) || null : null;
      const batch = reg?.batch_id ? batchMap.get(reg.batch_id) || null : null;

      const normalizedExamType = att.exam_type === 'final-exam' ? 'final-exam' : 'selection';
      let passingScore = defaultSelectionPassingScore;

      if (normalizedExamType === 'final-exam') {
        passingScore = 80;
        if (batch?.min_final_exam_score !== undefined && batch?.min_final_exam_score !== null) {
          passingScore = batch.min_final_exam_score;
        } else if (batch?.name) {
          const match = String(batch.name).match(/Batch\s*(\d+)/i);
          if (match && parseInt(match[1], 10) < 3) {
            passingScore = 70;
          }
        }
      } else if (batch?.min_exam_score !== undefined && batch?.min_exam_score !== null) {
        passingScore = batch.min_exam_score;
      }

      const totalQuestions = att.total_questions || 0;
      const correctAnswers = att.correct_answers || 0;
      const wrongAnswers = Math.max(0, totalQuestions - correctAnswers);
      const score = att.score ?? 0;
      const isSubmitted = att.status === 'submitted';
      const passed = isSubmitted ? score >= passingScore : null;

      if (typeof att.juz_number === 'number') {
        availableJuzSet.add(att.juz_number);
      }

      const chosenJuz = reg?.chosen_juz || null;
      const confirmedJuz = du?.confirmed_chosen_juz || null;
      const effectiveJuz = confirmedJuz || chosenJuz || null;

      return {
        id: att.id,
        user_id: att.user_id,
        registration_id: att.registration_id,
        exam_type: normalizedExamType,
        juz_number: att.juz_number,
        status: att.status,
        score,
        total_questions: totalQuestions,
        correct_answers: correctAnswers,
        wrong_answers: wrongAnswers,
        passing_score: passingScore,
        passed,
        started_at: att.started_at,
        submitted_at: att.submitted_at,
        created_at: att.created_at,
        participant: {
          full_name: user?.full_name || 'Tanpa Nama',
          email: user?.email || null,
          whatsapp: user?.whatsapp || null,
        },
        batch_id: reg?.batch_id || null,
        batch_name: batch?.name || null,
        chosen_juz: chosenJuz,
        confirmed_chosen_juz: confirmedJuz,
        effective_juz: effectiveJuz,
      };
    });

    // Apply filters that depend on hydrated fields
    const filtered = enriched.filter((row) => {
      if (batchId !== 'all' && row.batch_id !== batchId) {
        return false;
      }
      if (juzFilter !== 'all' && String(row.juz_number) !== juzFilter) {
        return false;
      }
      if (passedFilter === 'passed' && row.passed !== true) {
        return false;
      }
      if (passedFilter === 'failed' && row.passed !== false) {
        return false;
      }
      if (search) {
        const haystack = [
          row.participant.full_name,
          row.participant.email,
          row.participant.whatsapp,
          row.batch_name,
          row.effective_juz,
          row.chosen_juz,
          `juz ${row.juz_number}`,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(search)) {
          return false;
        }
      }
      return true;
    });

    const submittedRows = filtered.filter((r) => r.status === 'submitted');
    const passedCount = submittedRows.filter((r) => r.passed === true).length;
    const failedCount = submittedRows.filter((r) => r.passed === false).length;
    const averageScore =
      submittedRows.length > 0
        ? Math.round(submittedRows.reduce((sum, r) => sum + (r.score || 0), 0) / submittedRows.length)
        : 0;

    return NextResponse.json({
      success: true,
      data: {
        items: filtered,
        summary: {
          total: filtered.length,
          submitted: submittedRows.length,
          in_progress: filtered.filter((r) => r.status === 'in_progress').length,
          passed_count: passedCount,
          failed_count: failedCount,
          average_score: averageScore,
        },
        available_juz: Array.from(availableJuzSet).sort((a, b) => a - b),
      },
    });
  } catch (error) {
    logger.error('Error in GET /api/admin/exams/results', { error: error as Error });
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
