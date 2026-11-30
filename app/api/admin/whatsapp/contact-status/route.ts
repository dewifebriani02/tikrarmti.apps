import { NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/rbac';
import { ApiResponses } from '@/lib/api-responses';
import { query } from '@/lib/db';
import { ensureWaContactColumn } from '@/lib/wa-contact';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/whatsapp/contact-status
 * Daftar peserta (thalibah aktif) dan calon peserta (terdaftar, belum aktif) beserta status
 * konfirmasi "sudah menyimpan nomor WhatsApp MTI".
 * Query: batchId (opsional)
 */
export async function GET(request: NextRequest) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    await ensureWaContactColumn();

    const batchId = request.nextUrl.searchParams.get('batchId');

    const { rows: batches } = await query(
      `SELECT id, name, status FROM batches WHERE status IN ('open', 'ongoing') ORDER BY created_at DESC`
    );

    const params: any[] = [];
    let batchFilter = `b.status IN ('open', 'ongoing')`;
    if (batchId) {
      params.push(batchId);
      batchFilter = `b.id = $1`;
    }

    // Satu baris per user per batch: peserta bila ada di v_active_thalibah, selain itu calon peserta
    const { rows } = await query(
      `SELECT DISTINCT ON (u.id, b.id)
         u.id AS user_id,
         u.full_name,
         u.whatsapp,
         u.wa_contact_saved_at,
         b.id AS batch_id,
         b.name AS batch_name,
         CASE WHEN v.user_id IS NOT NULL THEN 'peserta' ELSE 'calon' END AS grp
       FROM pendaftaran_tikrar_tahfidz p
       JOIN users u ON u.id = p.user_id
       JOIN batches b ON b.id = p.batch_id
       LEFT JOIN v_active_thalibah v ON v.user_id = u.id AND v.batch_id = b.id
       WHERE ${batchFilter}
         AND u.whatsapp IS NOT NULL AND TRIM(u.whatsapp) != ''
       ORDER BY u.id, b.id, p.created_at DESC`,
      params
    );

    const items = rows
      .map((r: any) => ({
        userId: r.user_id,
        fullName: r.full_name || '-',
        whatsapp: r.whatsapp,
        batchId: r.batch_id,
        batchName: r.batch_name,
        group: r.grp as 'peserta' | 'calon',
        saved: !!r.wa_contact_saved_at,
        savedAt: r.wa_contact_saved_at,
      }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));

    const count = (g?: string) => items.filter((i) => !g || i.group === g);
    return ApiResponses.success({
      batches,
      items,
      summary: {
        total: items.length,
        saved: items.filter((i) => i.saved).length,
        notSaved: items.filter((i) => !i.saved).length,
        peserta: { total: count('peserta').length, saved: count('peserta').filter((i) => i.saved).length },
        calon: { total: count('calon').length, saved: count('calon').filter((i) => i.saved).length },
      },
    });
  } catch (error) {
    console.error('[WA Contact Status] Error:', error);
    return ApiResponses.serverError(error instanceof Error ? error.message : 'Internal server error');
  }
}

/** POST body: { userId, saved } - admin menandai manual (mis. peserta konfirmasi lewat chat) */
export async function POST(request: NextRequest) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    await ensureWaContactColumn();
    const body = await request.json().catch(() => ({}));
    if (typeof body.userId !== 'string') return ApiResponses.badRequest('userId diperlukan');

    await query(
      `UPDATE users SET wa_contact_saved_at = ${body.saved === true ? 'NOW()' : 'NULL'} WHERE id::text = $1`,
      [body.userId]
    );
    return ApiResponses.success({ userId: body.userId, saved: body.saved === true });
  } catch (error) {
    console.error('[WA Contact Status POST] Error:', error);
    return ApiResponses.serverError(error instanceof Error ? error.message : 'Internal server error');
  }
}
