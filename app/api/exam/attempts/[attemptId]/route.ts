// API Route: /api/exam/attempts/[attemptId]
// Get exam attempt results (owner or admin/staff)

import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { createSupabaseAdmin } from '@/lib/supabase';
import { getAuthorizationContext, hasAnyRole } from '@/lib/rbac';
import { logger } from '@/lib/logger-secure';
import { calculateScore } from '@/lib/exam-utils';

const supabaseAdmin = createSupabaseAdmin();

export async function GET(
  request: NextRequest,
  { params }: { params: { attemptId: string } }
) {
  try {
    const supabase = createServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const authCtx = await getAuthorizationContext();
    const isStaff = !!(authCtx && hasAnyRole(authCtx, ['admin', 'musyrifah', 'muallimah']));

    const { attemptId } = params;

    // Fetch exam attempt (staff can inspect any thalibah's attempt; thalibah only their own)
    let attemptQuery = supabaseAdmin
      .from('exam_attempts')
      .select('*')
      .eq('id', attemptId);

    if (!isStaff) {
      attemptQuery = attemptQuery.eq('user_id', user.id);
    }

    const { data: attempt, error: attemptError } = await attemptQuery.single();

    if (attemptError || !attempt) {
      return NextResponse.json({ error: 'Exam attempt not found' }, { status: 404 });
    }

    if (!isStaff && attempt.status !== 'submitted') {
      return NextResponse.json({ error: 'Exam not yet submitted' }, { status: 400 });
    }

    const rawAnswers: any[] = Array.isArray(attempt.answers) ? attempt.answers : [];
    const answeredQuestionIds = rawAnswers.map((a: any) => a?.questionId).filter(Boolean);

    if (!isStaff && answeredQuestionIds.length === 0) {
      return NextResponse.json({ error: 'No answers found for this attempt' }, { status: 400 });
    }

    let questions: any[] = [];
    if (answeredQuestionIds.length > 0) {
      const { data: fetchedQuestions, error: questionsError } = await supabaseAdmin
        .from('exam_questions')
        .select('*')
        .in('id', answeredQuestionIds);

      if (questionsError || !fetchedQuestions) {
        logger.error('Error fetching questions for results', { error: questionsError });
        return NextResponse.json({ error: 'Failed to load questions' }, { status: 500 });
      }
      questions = fetchedQuestions;
    }

    const questionMap = new Map<string, any>(questions.map((q: any) => [q.id, q]));

    const resolveCorrectAnswer = (q: any): string => {
      if (q?.correct_answer) return String(q.correct_answer);
      if (Array.isArray(q?.options)) {
        const correctOpt = q.options.find((o: any) => o?.isCorrect);
        if (correctOpt?.text) return String(correctOpt.text);
      }
      return '';
    };

    const resolveIsCorrect = (a: any, q: any): boolean => {
      if (typeof a?.isCorrect === 'boolean') return a.isCorrect;
      const correctAns = resolveCorrectAnswer(q);
      if (!correctAns || !a?.answer) return false;
      return String(a.answer).trim() === correctAns.trim();
    };

    // Calculate section results based only on the questions in this attempt
    const sectionResults = new Map<number, { total: number; correct: number; title: string }>();

    questions.forEach((q: any) => {
      const secNum = q.section_number ?? 1;
      if (!sectionResults.has(secNum)) {
        sectionResults.set(secNum, {
          total: 0,
          correct: 0,
          title: q.section_title || `Bagian ${secNum}`
        });
      }

      const section = sectionResults.get(secNum)!;
      section.total++;

      const answer = rawAnswers.find((a: any) => a?.questionId === q.id);
      if (answer && resolveIsCorrect(answer, q)) {
        section.correct++;
      }
    });

    const sections = Array.from(sectionResults.entries())
      .sort(([a], [b]) => a - b)
      .map(([section_number, data]) => ({
        section_number,
        section_title: data.title,
        total_questions: data.total,
        correct_answers: data.correct,
        percentage: calculateScore(data.correct, data.total)
      }));

    // Fetch participant & registration metadata for context (especially useful for admin view)
    let participant: {
      id: string;
      full_name: string | null;
      email: string | null;
      whatsapp: string | null;
    } | null = null;

    let registrationInfo: {
      id: string;
      batch_id: string | null;
      batch_name: string | null;
      chosen_juz: string | null;
      confirmed_chosen_juz: string | null;
      effective_juz: string | null;
    } | null = null;

    let batchRecord: {
      id?: string;
      name?: string | null;
      min_final_exam_score?: number | null;
      min_exam_score?: number | null;
    } | null = null;

    if (isStaff && attempt.user_id) {
      const { data: userRow } = await supabaseAdmin
        .from('users')
        .select('id, full_name, email, whatsapp')
        .eq('id', attempt.user_id)
        .single();
      if (userRow) {
        participant = {
          id: userRow.id,
          full_name: userRow.full_name || null,
          email: userRow.email || null,
          whatsapp: userRow.whatsapp || null,
        };
      }
    }

    if (attempt.registration_id) {
      const { data: regRow } = await supabaseAdmin
        .from('pendaftaran_tikrar_tahfidz')
        .select('id, batch_id, chosen_juz')
        .eq('id', attempt.registration_id)
        .single();

      if (regRow) {
        let confirmedJuz: string | null = null;
        if (isStaff) {
          const { data: duRow } = await supabaseAdmin
            .from('daftar_ulang_submissions')
            .select('confirmed_chosen_juz')
            .eq('registration_id', regRow.id)
            .in('status', ['approved', 'submitted', 'draft'])
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          confirmedJuz = duRow?.confirmed_chosen_juz || null;
        }

        if (regRow.batch_id) {
          const { data: batch } = await supabaseAdmin
            .from('batches')
            .select('id, name, min_final_exam_score, min_exam_score')
            .eq('id', regRow.batch_id)
            .single();
          batchRecord = batch || null;
        }

        registrationInfo = {
          id: regRow.id,
          batch_id: regRow.batch_id || null,
          batch_name: batchRecord?.name || null,
          chosen_juz: regRow.chosen_juz || null,
          confirmed_chosen_juz: confirmedJuz,
          effective_juz: confirmedJuz || regRow.chosen_juz || null,
        };
      }
    }

    let passingScore = 70;
    if (attempt.exam_type === 'final-exam') {
      passingScore = 80;
      if (batchRecord?.min_final_exam_score !== undefined && batchRecord?.min_final_exam_score !== null) {
        passingScore = batchRecord.min_final_exam_score;
      } else if (batchRecord?.name) {
        const match = batchRecord.name.match(/Batch\s*(\d+)/i);
        if (match && parseInt(match[1], 10) < 3) {
          passingScore = 70;
        }
      }
    } else {
      const { data: config } = await supabaseAdmin
        .from('exam_configurations')
        .select('passing_score')
        .eq('is_active', true)
        .single();
      passingScore = batchRecord?.min_exam_score ?? config?.passing_score ?? 70;
    }

    // Per-question review: shown to thalibah on final-exam, and ALWAYS shown to admin/staff for both final-exam & selection
    let review: any[] | undefined;
    if (attempt.exam_type === 'final-exam' || isStaff) {
      review = rawAnswers
        .map((a: any, index: number) => {
          const q = questionMap.get(a?.questionId);
          if (!q) return null;
          return {
            questionId: q.id,
            number: index + 1,
            section_number: q.section_number ?? 1,
            section_title: q.section_title || '',
            question_text: q.question_text || '',
            question_package: q.question_package || null,
            juz_code: q.juz_code || null,
            userAnswer: a?.answer || '',
            correctAnswer: resolveCorrectAnswer(q),
            isCorrect: resolveIsCorrect(a, q),
          };
        })
        .filter(Boolean);
    }

    return NextResponse.json({
      result: {
        attempt,
        participant,
        registration: registrationInfo,
        sections,
        review,
        overall_percentage: attempt.score ?? 0,
        passing_score: passingScore,
        passed: attempt.status === 'submitted' ? (attempt.score ?? 0) >= passingScore : false,
      }
    }, { status: 200 });

  } catch (error) {
    logger.error('Error in GET /api/exam/attempts/[attemptId]', { error: error as Error });
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
