import { requireAdmin } from '@/lib/rbac';
import { ApiResponses } from '@/lib/api-responses';
import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q')?.trim() || '';

    let sql = `
      SELECT 
        m.id as message_id,
        m.phone_number,
        COALESCE(c.display_name, u.full_name, m.sender_name, 'Thalibah MTI') as sender_name,
        c.user_id,
        m.message_body,
        m.created_at,
        c.needs_admin,
        c.escalation_reason
      FROM whatsapp_messages m
      LEFT JOIN whatsapp_conversations c ON c.id = m.conversation_id
      LEFT JOIN users u ON u.id = c.user_id
      WHERE m.direction = 'inbound'
        AND LENGTH(m.message_body) > 5
    `;
    const params: any[] = [];

    if (q) {
      params.push(`%${q}%`);
      sql += ` AND (m.message_body ILIKE $1 OR c.display_name ILIKE $1 OR m.phone_number ILIKE $1)`;
    }

    sql += ` ORDER BY m.created_at DESC LIMIT 30`;

    const { rows } = await query(sql, params);

    return NextResponse.json({
      success: true,
      data: rows,
    });
  } catch (error: any) {
    console.error('[DevTickets WhatsApp Sources] Error:', error);
    return ApiResponses.serverError(error.message || 'Internal server error');
  }
}
