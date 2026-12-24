import { NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/rbac';
import { ApiResponses } from '@/lib/api-responses';
import { query } from '@/lib/db';
import { ensureMtiFeatureSchema } from '@/lib/juz-progression-server';

/**
 * GET /api/admin/muallimah/kader
 * Lists internal MTI members (Alumni, registered Mu'allimah, and flagged Kader)
 * so Admin can manage:
 *  - Grup Kader Mu'allimah (`users.is_kader_muallimah`) — Rule #4
 *  - Pengecualian Tikrar tanpa Juz 30 (`users.admin_allow_tikrar_without_juz30`) — Rule #6
 */
export async function GET(request: NextRequest) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    await ensureMtiFeatureSchema();

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const filter = (searchParams.get('filter') || 'all').trim(); // all | kader | alumni | muallimah_non_alumni | override_juz30

    const params: any[] = [];
    let searchClause = '';
    if (search) {
      params.push(`%${search}%`);
      const p = `$${params.length}`;
      searchClause = `AND (
        COALESCE(u.full_name, '') ILIKE ${p}
        OR COALESCE(u.nama_kunyah, '') ILIKE ${p}
        OR COALESCE(u.email, '') ILIKE ${p}
        OR COALESCE(u.whatsapp, '') ILIKE ${p}
      )`;
    }

    const { rows } = await query<{
      id: string;
      full_name: string | null;
      nama_kunyah: string | null;
      email: string | null;
      whatsapp: string | null;
      role: string | null;
      roles: string[] | null;
      is_kader_muallimah: boolean;
      admin_allow_tikrar_without_juz30: boolean;
      is_alumni: boolean;
      is_registered_muallimah: boolean;
      past_batches: string | null;
      last_juz: string | null;
    }>(
      `WITH alumni_users AS (
         SELECT
           p.user_id,
           STRING_AGG(DISTINCT COALESCE(b.name, p.batch_name, 'MTI'), ', ') AS past_batches,
           (ARRAY_AGG(COALESCE(p.final_juz, p.chosen_juz) ORDER BY p.created_at DESC))[1] AS last_juz
         FROM pendaftaran_tikrar_tahfidz p
         LEFT JOIN batches b ON b.id = p.batch_id
         WHERE COALESCE(p.status, '') NOT IN ('rejected', 'withdrawn')
         GROUP BY p.user_id
       ),
       muallimah_users AS (
         SELECT user_id FROM muallimah_registrations
         UNION
         SELECT user_id FROM muallimah_akads
       )
       SELECT
         u.id,
         u.full_name,
         u.nama_kunyah,
         u.email,
         u.whatsapp,
         u.role,
         u.roles,
         COALESCE(u.is_kader_muallimah, FALSE) AS is_kader_muallimah,
         COALESCE(u.admin_allow_tikrar_without_juz30, FALSE) AS admin_allow_tikrar_without_juz30,
         (au.user_id IS NOT NULL OR 'thalibah' = ANY(COALESCE(u.roles, ARRAY[]::text[])) OR u.role = 'thalibah') AS is_alumni,
         (mu.user_id IS NOT NULL OR 'muallimah' = ANY(COALESCE(u.roles, ARRAY[]::text[])) OR u.role = 'muallimah') AS is_registered_muallimah,
         au.past_batches,
         au.last_juz
       FROM users u
       LEFT JOIN alumni_users au ON au.user_id = u.id
       LEFT JOIN muallimah_users mu ON mu.user_id = u.id
       WHERE (
         au.user_id IS NOT NULL
         OR mu.user_id IS NOT NULL
         OR COALESCE(u.is_kader_muallimah, FALSE) = TRUE
         OR COALESCE(u.admin_allow_tikrar_without_juz30, FALSE) = TRUE
         OR 'muallimah' = ANY(COALESCE(u.roles, ARRAY[]::text[]))
         OR 'thalibah' = ANY(COALESCE(u.roles, ARRAY[]::text[]))
         OR u.role IN ('muallimah', 'thalibah')
       )
       ${searchClause}
       ORDER BY COALESCE(u.is_kader_muallimah, FALSE) DESC, u.full_name ASC NULLS LAST
       LIMIT 600`,
      params
    );

    const filtered = rows.filter((row) => {
      if (filter === 'kader') return row.is_kader_muallimah;
      if (filter === 'alumni') return row.is_alumni;
      if (filter === 'muallimah_non_alumni') {
        return row.is_registered_muallimah && !row.is_alumni;
      }
      if (filter === 'override_juz30') return row.admin_allow_tikrar_without_juz30;
      return true;
    });

    const stats = {
      total: rows.length,
      kaderCount: rows.filter((r) => r.is_kader_muallimah).length,
      alumniCount: rows.filter((r) => r.is_alumni).length,
      muallimahNonAlumniCount: rows.filter(
        (r) => r.is_registered_muallimah && !r.is_alumni
      ).length,
      overrideJuz30Count: rows.filter((r) => r.admin_allow_tikrar_without_juz30).length,
    };

    return ApiResponses.success({
      users: filtered,
      stats,
    });
  } catch (error) {
    console.error('[API /api/admin/muallimah/kader GET] Error:', error);
    return ApiResponses.handleUnknown(error);
  }
}

/**
 * PATCH /api/admin/muallimah/kader
 * Toggle `is_kader_muallimah` and/or `admin_allow_tikrar_without_juz30` for one or many users.
 */
export async function PATCH(request: NextRequest) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    await ensureMtiFeatureSchema();

    const body = await request.json();
    const {
      user_id,
      user_ids,
      is_kader_muallimah,
      admin_allow_tikrar_without_juz30,
    } = body || {};

    const targetIds: string[] = Array.isArray(user_ids)
      ? user_ids.filter((id: unknown): id is string => typeof id === 'string' && id.trim().length > 0)
      : typeof user_id === 'string' && user_id.trim().length > 0
      ? [user_id.trim()]
      : [];

    if (targetIds.length === 0) {
      return ApiResponses.error('VALIDATION_ERROR', 'user_id atau user_ids wajib diisi.', {}, 400);
    }

    const updates: string[] = [];
    const params: any[] = [];

    if (typeof is_kader_muallimah === 'boolean') {
      params.push(is_kader_muallimah);
      updates.push(`is_kader_muallimah = $${params.length}`);
    }
    if (typeof admin_allow_tikrar_without_juz30 === 'boolean') {
      params.push(admin_allow_tikrar_without_juz30);
      updates.push(`admin_allow_tikrar_without_juz30 = $${params.length}`);
    }

    if (updates.length === 0) {
      return ApiResponses.error(
        'VALIDATION_ERROR',
        'Minimal satu field (is_kader_muallimah / admin_allow_tikrar_without_juz30) harus diisi.',
        {},
        400
      );
    }

    params.push(targetIds);
    const { rows } = await query<{
      id: string;
      full_name: string | null;
      is_kader_muallimah: boolean;
      admin_allow_tikrar_without_juz30: boolean;
    }>(
      `UPDATE users
       SET ${updates.join(', ')}, updated_at = NOW()
       WHERE id = ANY($${params.length}::uuid[])
       RETURNING id, full_name, is_kader_muallimah, admin_allow_tikrar_without_juz30`,
      params
    );

    return ApiResponses.success({
      updatedCount: rows.length,
      users: rows,
    });
  } catch (error) {
    console.error('[API /api/admin/muallimah/kader PATCH] Error:', error);
    return ApiResponses.handleUnknown(error);
  }
}
