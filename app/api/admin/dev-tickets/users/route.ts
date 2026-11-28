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
      SELECT id, full_name, email, whatsapp, student_id_number
      FROM users
    `;
    const params: any[] = [];

    if (q) {
      params.push(`%${q}%`);
      sql += ` WHERE full_name ILIKE $1 OR whatsapp ILIKE $1 OR email ILIKE $1 OR student_id_number ILIKE $1`;
    }

    sql += ` ORDER BY full_name ASC LIMIT 25`;

    const { rows } = await query(sql, params);

    return NextResponse.json({
      success: true,
      data: rows,
    });
  } catch (error: any) {
    console.error('[DevTickets Users GET] Error:', error);
    return ApiResponses.serverError(error.message || 'Internal server error');
  }
}
