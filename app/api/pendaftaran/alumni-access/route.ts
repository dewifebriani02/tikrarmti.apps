import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { queryOne } from '@/lib/db';
import {
  evaluateUserAlumniAccess,
  formatWibDateTime,
  saveAlumniRegistrationWindow,
  AlumniRegistrationWindow,
} from '@/lib/pendaftaran/alumni-access';

export const dynamic = 'force-dynamic';

/**
 * GET /api/pendaftaran/alumni-access?batchId=...
 * Returns current 24-hour alumni registration window status and whether the logged-in user is eligible.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const batchId = searchParams.get('batchId') || null;
    const user = await getCurrentUser();

    const evaluation = await evaluateUserAlumniAccess(user?.id || null, batchId);

    return NextResponse.json({
      success: true,
      data: evaluation,
    });
  } catch (error: any) {
    console.error('[AlumniAccess API] GET error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Gagal memeriksa akses khusus alumni' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/pendaftaran/alumni-access
 * Admin-only: Open a 24-hour (or custom durationHours) registration window exclusively for alumni, or close it.
 * Body: { action: 'open' | 'close', batchId?: string, durationHours?: number }
 */
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const roles = Array.isArray(user.roles) ? [...user.roles] : [];
    if (user.role) roles.push(user.role);
    const isAdmin = roles.includes('admin') || roles.includes('super_admin');
    if (!isAdmin) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const action = body.action === 'close' ? 'close' : 'open';

    if (action === 'close') {
      const closedWindow: AlumniRegistrationWindow = {
        enabled: false,
        batch_id: body.batchId || null,
        batch_name: null,
        opened_at: null,
        expires_at: null,
        duration_hours: 24,
        opened_by: user.id,
        opened_by_name: user.full_name || user.email || 'Admin',
      };
      await saveAlumniRegistrationWindow(closedWindow);

      return NextResponse.json({
        success: true,
        message: 'Akses pendaftaran khusus alumni telah ditutup.',
        data: {
          window: closedWindow,
          isWindowActive: false,
          remainingSeconds: 0,
          expiresAtWib: null,
        },
      });
    }

    // Resolve target batch (requested batchId, or latest open/newest batch)
    let targetBatch: { id: string; name: string } | null = null;
    if (body.batchId) {
      targetBatch = await queryOne(
        'SELECT id, name FROM batches WHERE id = $1',
        [body.batchId]
      );
    }
    if (!targetBatch) {
      targetBatch = await queryOne(
        `SELECT id, name FROM batches
         ORDER BY CASE WHEN status = 'open' THEN 0 ELSE 1 END, created_at DESC
         LIMIT 1`
      );
    }

    if (!targetBatch) {
      return NextResponse.json(
        { success: false, error: 'Batch tujuan tidak ditemukan.' },
        { status: 400 }
      );
    }

    const rawHours = Number(body.durationHours);
    const durationHours =
      Number.isFinite(rawHours) && rawHours >= 1 && rawHours <= 168 ? rawHours : 24;

    const now = new Date();
    const expires = new Date(now.getTime() + durationHours * 60 * 60 * 1000);

    const newWindow: AlumniRegistrationWindow = {
      enabled: true,
      batch_id: targetBatch.id,
      batch_name: targetBatch.name,
      opened_at: now.toISOString(),
      expires_at: expires.toISOString(),
      duration_hours: durationHours,
      opened_by: user.id,
      opened_by_name: user.full_name || user.email || 'Admin',
    };

    await saveAlumniRegistrationWindow(newWindow);

    const expiresAtWib = formatWibDateTime(newWindow.expires_at);

    return NextResponse.json({
      success: true,
      message: `Akses pendaftaran khusus alumni untuk ${targetBatch.name} dibuka selama ${durationHours} jam (hingga ${expiresAtWib}).`,
      data: {
        window: newWindow,
        isWindowActive: true,
        remainingSeconds: durationHours * 3600,
        expiresAtWib,
      },
    });
  } catch (error: any) {
    console.error('[AlumniAccess API] POST error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Gagal memperbarui akses khusus alumni' },
      { status: 500 }
    );
  }
}
