import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/rbac';
import { queryOne } from '@/lib/db';
import { analyzeOralSubmissionWithAi, OralAiCopilotError } from '@/lib/services/oral-ai-copilot';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/admin/tikrar/[id]/ai-oral-draft
 *
 * Generates an AI Co-Pilot draft assessment (6 tajwid category error counts +
 * diagnostic highlights + draft notes) for a Tikrar oral selection recording
 * WITHOUT modifying any database records. Ustadzah reviews & adjusts before saving.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: { id: string } | Promise<{ id: string }> }
) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const { id } = await Promise.resolve(params);
    if (!id || !UUID_REGEX.test(id)) {
      return NextResponse.json(
        { success: false, error: 'ID pendaftaran tidak valid.' },
        { status: 400 }
      );
    }

    // Read-only & blind to existing Ustadzah scores/notes so AI evaluation stays unbiased
    const registration = await queryOne<{
      id: string;
      full_name: string | null;
      chosen_juz: string | null;
      oral_submission_url: string | null;
    }>(
      `SELECT id, full_name, chosen_juz, oral_submission_url
       FROM pendaftaran_tikrar_tahfidz
       WHERE id = $1
       LIMIT 1`,
      [id]
    );

    if (!registration) {
      return NextResponse.json(
        { success: false, error: 'Data pendaftaran tidak ditemukan.' },
        { status: 404 }
      );
    }

    if (!registration.oral_submission_url) {
      return NextResponse.json(
        { success: false, error: 'Thalibah belum mengunggah rekaman Voice Note (VN).' },
        { status: 400 }
      );
    }

    const draft = await analyzeOralSubmissionWithAi({
      oralSubmissionUrl: registration.oral_submission_url,
      chosenJuz: registration.chosen_juz,
    });

    return NextResponse.json(
      {
        success: true,
        data: draft,
      },
      { status: 200 }
    );
  } catch (err: unknown) {
    if (err instanceof OralAiCopilotError) {
      return NextResponse.json(
        { success: false, error: err.message },
        { status: err.statusCode }
      );
    }
    console.error('[POST /api/admin/tikrar/[id]/ai-oral-draft] Error:', err);
    return NextResponse.json(
      {
        success: false,
        error: 'Gagal menganalisis rekaman VN dengan AI. Silakan coba lagi.',
      },
      { status: 500 }
    );
  }
}
