import { requireAdmin, getAuthorizationContext } from '@/lib/rbac';
import { ApiResponses } from '@/lib/api-responses';
import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { DevTicketType } from '@/components/admin/dev-tickets/types';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

/**
 * GET /api/admin/dev-tickets/[id]
 */
export async function GET(request: NextRequest, { params }: RouteContext) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const ticketId = params.id;
    const ticket = await queryOne<DevTicketType>(
      'SELECT * FROM admin_dev_tickets WHERE id = $1',
      [ticketId]
    );

    if (!ticket) {
      return ApiResponses.notFound('Tiket tidak ditemukan');
    }

    return NextResponse.json({
      success: true,
      data: ticket,
    });
  } catch (error: any) {
    console.error('[DevTickets ID GET] Error:', error);
    return ApiResponses.serverError(error.message || 'Internal server error');
  }
}

/**
 * PATCH /api/admin/dev-tickets/[id]
 * Update ticket or trigger actions: approve, reject, cancel, edit, update_chat_draft
 */
export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const authContext = await getAuthorizationContext();
    const ticketId = params.id;
    const body = await request.json();

    const existing = await queryOne<DevTicketType>(
      'SELECT * FROM admin_dev_tickets WHERE id = $1',
      [ticketId]
    );

    if (!existing) {
      return ApiResponses.notFound('Tiket tidak ditemukan');
    }

    const { action } = body;

    // Handle Approvals
    if (action === 'approve' || action === 'reject') {
      const configRow = await queryOne(
        "SELECT value FROM system_settings WHERE key = 'dev_pipeline_config'"
      );
      const approverEmails: string[] = configRow?.value?.approver_emails || ['dewifebriani@gmail.com'];
      
      const userEmail = (authContext?.email || '').toLowerCase().trim();
      const isOwnerRole = authContext?.roles.includes('owner') || authContext?.roles.includes('superadmin');
      const isApproverEmail = approverEmails.some((e) => e.toLowerCase().trim() === userEmail);

      if (!isApproverEmail && !isOwnerRole) {
        return ApiResponses.forbidden(
          'Hanya Owner / Approver resmi (dewifebriani@gmail.com) yang memiliki otoritas untuk menyetujui (Approve) atau menolak (Reject) tiket ini.'
        );
      }

      if (action === 'approve') {
        const approvalNotes = body.approval_notes?.trim() || null;
        const updated = await queryOne<DevTicketType>(
          `UPDATE admin_dev_tickets
           SET status = 'approved',
               approved_by = $1,
               approved_at = NOW(),
               approval_notes = $2,
               updated_at = NOW()
           WHERE id = $3
           RETURNING *`,
          [authContext?.userId || null, approvalNotes, ticketId]
        );

        return NextResponse.json({
          success: true,
          message: `Tiket #${existing.ticket_number} berhasil disetujui (Approved) dan siap dieksekusi autonomous AI pipeline.`,
          data: updated,
        });
      }

      if (action === 'reject') {
        const rejectionNotes = body.approval_notes?.trim() || 'Ditolak oleh Owner';
        const updated = await queryOne<DevTicketType>(
          `UPDATE admin_dev_tickets
           SET status = 'rejected',
               approval_notes = $1,
               updated_at = NOW()
           WHERE id = $2
           RETURNING *`,
          [rejectionNotes, ticketId]
        );

        return NextResponse.json({
          success: true,
          message: `Tiket #${existing.ticket_number} telah ditolak.`,
          data: updated,
        });
      }
    }

    if (action === 'cancel') {
      const updated = await queryOne<DevTicketType>(
        `UPDATE admin_dev_tickets
         SET status = 'cancelled',
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [ticketId]
      );
      return NextResponse.json({
        success: true,
        message: `Tiket #${existing.ticket_number} dibatalkan.`,
        data: updated,
      });
    }

    if (action === 'update_chat_draft') {
      const draft = body.reporter_chat_draft;
      const updated = await queryOne<DevTicketType>(
        `UPDATE admin_dev_tickets
         SET reporter_chat_draft = $1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [draft, ticketId]
      );
      return NextResponse.json({
        success: true,
        message: 'Draft pesan WhatsApp ke pelapor berhasil disimpan.',
        data: updated,
      });
    }

    // Generic Field Updates
    const updatableFields = [
      'title',
      'module',
      'priority',
      'current_input',
      'current_process',
      'current_output',
      'expected_input',
      'expected_process',
      'expected_output',
      'reporter_name',
      'reporter_wa',
      'reporter_notes',
      'reporter_chat_draft',
      'status',
    ];

    const updates: string[] = [];
    const values: any[] = [];

    for (const field of updatableFields) {
      if (field in body) {
        values.push(body[field]);
        updates.push(`${field} = $${values.length}`);
      }
    }

    if (updates.length === 0) {
      return ApiResponses.badRequest('Tidak ada data yang diubah');
    }

    values.push(ticketId);
    const sql = `
      UPDATE admin_dev_tickets
      SET ${updates.join(', ')}, updated_at = NOW()
      WHERE id = $${values.length}
      RETURNING *
    `;

    const updated = await queryOne<DevTicketType>(sql, values);

    return NextResponse.json({
      success: true,
      message: `Tiket #${existing.ticket_number} berhasil diperbarui.`,
      data: updated,
    });
  } catch (error: any) {
    console.error('[DevTickets ID PATCH] Error:', error);
    return ApiResponses.serverError(error.message || 'Internal server error');
  }
}

/**
 * DELETE /api/admin/dev-tickets/[id]
 */
export async function DELETE(request: NextRequest, { params }: RouteContext) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const ticketId = params.id;
    const existing = await queryOne<DevTicketType>(
      'SELECT id, ticket_number, status FROM admin_dev_tickets WHERE id = $1',
      [ticketId]
    );

    if (!existing) {
      return ApiResponses.notFound('Tiket tidak ditemukan');
    }

    if (existing.status === 'in_progress' || existing.status === 'released') {
      return ApiResponses.badRequest(
        `Tiket #${existing.ticket_number} sedang dalam pengerjaan atau sudah dirilis, tidak dapat dihapus.`
      );
    }

    await query('DELETE FROM admin_dev_tickets WHERE id = $1', [ticketId]);

    return NextResponse.json({
      success: true,
      message: `Tiket #${existing.ticket_number} berhasil dihapus.`,
    });
  } catch (error: any) {
    console.error('[DevTickets ID DELETE] Error:', error);
    return ApiResponses.serverError(error.message || 'Internal server error');
  }
}
