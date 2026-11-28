import { requireAdmin, getAuthorizationContext } from '@/lib/rbac';
import { ApiResponses } from '@/lib/api-responses';
import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { DevTicketType } from '@/components/admin/dev-tickets/types';

export const dynamic = 'force-dynamic';

function generateReporterDraftChat(ticket: {
  ticketNumber?: number;
  title: string;
  reporterName?: string | null;
}) {
  const name = ticket.reporterName?.trim() || 'Thalibah MTI';
  const numStr = ticket.ticketNumber ? ` #${ticket.ticketNumber}` : '';
  return `Assalamu'alaikum Warahmatullahi Wabarakatuh, Ukhti ${name} 🌸

Terkait laporan/kendala yang Ukhti sampaikan mengenai:
*${ticket.title}*

Alhamdulillah tim pengembang MTI telah mencatatnya ke dalam sistem (Tiket Pengembangan${numStr}). Request ini akan ditinjau dan dijadwalkan untuk perbaikan/penambahan fitur.

Kami akan mengabari Ukhti kembali setelah update ini resmi dirilis. Jazaakillahu khairan katsiran atas laporannya untuk kenyamanan bersama di Markaz Tikrar Indonesia. 🙏`;
}

/**
 * GET /api/admin/dev-tickets
 * List tickets + counts + config
 */
export async function GET(request: NextRequest) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const priority = searchParams.get('priority');
    const moduleFilter = searchParams.get('module');
    const q = searchParams.get('q');

    let whereClauses: string[] = [];
    let params: any[] = [];

    if (status && status !== 'all') {
      params.push(status);
      whereClauses.push(`status = $${params.length}`);
    }

    if (priority && priority !== 'all') {
      params.push(priority);
      whereClauses.push(`priority = $${params.length}`);
    }

    if (moduleFilter && moduleFilter !== 'all') {
      params.push(moduleFilter);
      whereClauses.push(`module = $${params.length}`);
    }

    if (q && q.trim()) {
      params.push(`%${q.trim()}%`);
      whereClauses.push(`(title ILIKE $${params.length} OR reporter_name ILIKE $${params.length} OR current_process ILIKE $${params.length} OR expected_process ILIKE $${params.length})`);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    const listSql = `
      SELECT 
        id,
        ticket_number,
        title,
        module,
        priority,
        current_input,
        current_process,
        current_output,
        expected_input,
        expected_process,
        expected_output,
        reporter_user_id,
        reporter_name,
        reporter_wa,
        reporter_notes,
        created_by_user_id,
        created_by_name,
        status,
        approval_notes,
        approved_by,
        approved_at,
        execution_started_at,
        execution_completed_at,
        execution_summary,
        execution_files_changed,
        git_commit_hash,
        wa_group_reported_at,
        wa_group_message_id,
        wa_group_report_status,
        reporter_chat_draft,
        reporter_chat_sent_at,
        reporter_chat_status,
        created_at,
        updated_at
      FROM admin_dev_tickets
      ${whereSql}
      ORDER BY ticket_number DESC
    `;

    const { rows: tickets } = await query<DevTicketType>(listSql, params);

    // Get counts
    const countSql = `
      SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE status = 'pending_approval') as pending_approval,
        COUNT(*) FILTER (WHERE status = 'approved') as approved,
        COUNT(*) FILTER (WHERE status = 'in_progress') as in_progress,
        COUNT(*) FILTER (WHERE status = 'testing') as testing,
        COUNT(*) FILTER (WHERE status = 'released') as released,
        COUNT(*) FILTER (WHERE status = 'rejected') as rejected,
        COUNT(*) FILTER (WHERE status = 'draft') as draft
      FROM admin_dev_tickets
    `;
    const countRes = await queryOne(countSql);

    // Get config from system_settings
    const configRow = await queryOne(
      "SELECT value FROM system_settings WHERE key = 'dev_pipeline_config'"
    );

    return NextResponse.json({
      success: true,
      data: {
        tickets,
        counts: countRes || {
          total: 0,
          pending_approval: 0,
          approved: 0,
          in_progress: 0,
          testing: 0,
          released: 0,
          rejected: 0,
          draft: 0,
        },
        config: configRow?.value || {
          cron_hour: 19,
          cron_minute: 0,
          auto_run_enabled: true,
          report_group_name: 'MTI Aplikasi & Pelaporan',
          report_group_id: '',
          approver_emails: ['dewifebriani@gmail.com'],
        },
      },
    });
  } catch (error: any) {
    console.error('[DevTickets GET] Error:', error);
    return ApiResponses.serverError(error.message || 'Internal server error');
  }
}

/**
 * POST /api/admin/dev-tickets
 * Create a new dev request ticket
 */
export async function POST(request: NextRequest) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const authContext = await getAuthorizationContext();
    const body = await request.json();

    const {
      title,
      module = 'Umum',
      priority = 'normal',
      current_input,
      current_process,
      current_output,
      expected_input,
      expected_process,
      expected_output,
      reporter_user_id,
      reporter_name,
      reporter_wa,
      reporter_notes,
    } = body;

    if (!title || !title.trim()) {
      return ApiResponses.badRequest('Judul request / tiket wajib diisi');
    }

    const reporterDraft = generateReporterDraftChat({
      title: title.trim(),
      reporterName: reporter_name,
    });

    const insertSql = `
      INSERT INTO admin_dev_tickets (
        title,
        module,
        priority,
        current_input,
        current_process,
        current_output,
        expected_input,
        expected_process,
        expected_output,
        reporter_user_id,
        reporter_name,
        reporter_wa,
        reporter_notes,
        created_by_user_id,
        created_by_name,
        status,
        reporter_chat_draft,
        reporter_chat_status
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18
      ) RETURNING *
    `;

    const values = [
      title.trim(),
      module.trim(),
      priority,
      current_input?.trim() || null,
      current_process?.trim() || null,
      current_output?.trim() || null,
      expected_input?.trim() || null,
      expected_process?.trim() || null,
      expected_output?.trim() || null,
      reporter_user_id || null,
      reporter_name?.trim() || null,
      reporter_wa?.trim() || null,
      reporter_notes?.trim() || null,
      authContext?.userId || null,
      authContext?.email || 'Admin MTI',
      'pending_approval',
      reporter_name || reporter_wa ? reporterDraft : null,
      reporter_name || reporter_wa ? 'pending' : 'skipped',
    ];

    const newTicket = await queryOne<DevTicketType>(insertSql, values);

    return NextResponse.json({
      success: true,
      message: 'Tiket request pengembang berhasil dibuat dan menunggu persetujuan (approval).',
      data: newTicket,
    });
  } catch (error: any) {
    console.error('[DevTickets POST] Error:', error);
    return ApiResponses.serverError(error.message || 'Internal server error');
  }
}
