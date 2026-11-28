import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { DevTicketType, DevPipelineConfig } from '@/components/admin/dev-tickets/types';

export const dynamic = 'force-dynamic';

/**
 * GET/POST /api/cron/dev-tickets-runner
 * Triggered by cron (e.g. 19:00 WIB daily) or manually by authorized runner.
 */
export async function GET(request: NextRequest) {
  return handleRunner(request);
}

export async function POST(request: NextRequest) {
  return handleRunner(request);
}

async function handleRunner(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET || 'mti_dev_secret_autonomous_2026';

    const { searchParams } = new URL(request.url);
    const keyParam = searchParams.get('key');

    // Verify secret
    if (keyParam !== cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      // In internal VPS environment, allow localhost or secret
      const forwardedFor = request.headers.get('x-forwarded-for') || '';
      const isLocal = forwardedFor.includes('127.0.0.1') || forwardedFor === '';
      if (!isLocal) {
        return NextResponse.json({ error: 'Unauthorized cron access' }, { status: 401 });
      }
    }

    // Check pipeline config
    const configRow = await queryOne(
      "SELECT value FROM system_settings WHERE key = 'dev_pipeline_config'"
    );
    const config: DevPipelineConfig = configRow?.value || {
      cron_hour: 19,
      cron_minute: 0,
      auto_run_enabled: true,
      report_group_name: 'MTI Aplikasi & Pelaporan',
      report_group_id: '',
      approver_emails: ['dewifebriani@gmail.com'],
    };

    if (!config.auto_run_enabled) {
      return NextResponse.json({
        success: true,
        message: 'Auto-run pipeline sedang dinonaktifkan dalam konfigurasi sistem.',
      });
    }

    // Find all approved tickets
    const { rows: approvedTickets } = await query<DevTicketType>(
      `SELECT * FROM admin_dev_tickets
       WHERE status = 'approved'
       ORDER BY priority DESC, created_at ASC`
    );

    if (approvedTickets.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Tidak ada tiket berstatus "approved" yang menunggu pengerjaan.',
        approved_count: 0,
      });
    }

    return NextResponse.json({
      success: true,
      message: `Ditemukan ${approvedTickets.length} tiket disetujui (approved) siap untuk dieksekusi.`,
      approved_count: approvedTickets.length,
      tickets: approvedTickets.map((t) => ({
        id: t.id,
        ticket_number: t.ticket_number,
        title: t.title,
        module: t.module,
        priority: t.priority,
        approved_at: t.approved_at,
        current_process: t.current_process,
        expected_process: t.expected_process,
      })),
    });
  } catch (error: any) {
    console.error('[DevTickets Cron Runner] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Cron runner internal error' },
      { status: 500 }
    );
  }
}
