import { NextRequest, NextResponse } from 'next/server';
import { getAuthorizationContext, requireAdmin } from '@/lib/rbac';
import { ApiResponses } from '@/lib/api-responses';
import { query, queryOne } from '@/lib/db';
import { ensureMtiFeatureSchema } from '@/lib/juz-progression-server';
import {
  generateDefault13Weeks,
  getKalenderData,
  normalizeIsoDate,
  type CalendarEventType,
  type CurriculumPhase,
} from '@/lib/kalender-service';

const VALID_PHASES: CurriculumPhase[] = [
  'persiapan',
  'tashih',
  'ziyadah',
  'murojaah',
  'ujian',
  'libur',
  'kelulusan',
];

const VALID_EVENT_TYPES: CalendarEventType[] = [
  'kbm',
  'ujian',
  'libur',
  'infaq',
  'pendaftaran',
  'daftar_ulang',
  'wisuda',
  'kajian',
  'lainnya',
];

export async function GET(request: NextRequest) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const { searchParams } = new URL(request.url);
    const batchId = searchParams.get('batch_id');

    const data = await getKalenderData(batchId, { includeUnpublished: true });
    return ApiResponses.success(data);
  } catch (error: any) {
    console.error('[API /api/admin/kalender GET] Error:', error);
    return ApiResponses.serverError(error?.message || 'Gagal memuat kalender admin');
  }
}

export async function POST(request: NextRequest) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const response = new NextResponse();
    const auth = await getAuthorizationContext({ response });
    if (!auth) return ApiResponses.unauthorized();

    await ensureMtiFeatureSchema();

    const body = await request.json();
    const { action, resource } = body || {};

    // 1-click generate 13-week MTI curriculum
    if (action === 'generate_13_weeks') {
      const { batch_id, start_date } = body;
      if (!batch_id || !start_date) {
        return ApiResponses.error(
          'VALIDATION_ERROR',
          'batch_id dan start_date wajib diisi.',
          {},
          400
        );
      }
      const weeks = await generateDefault13Weeks(batch_id, start_date, auth.userId);
      return ApiResponses.success({
        weeks,
        message: 'Template 13 Pekan Kurikulum MTI berhasil dibuat!',
      });
    }

    if (resource === 'week') {
      const {
        batch_id,
        week_number,
        title,
        phase = 'ziyadah',
        start_date,
        end_date,
        target_hafalan,
        materi_fokus,
        notes,
        is_published = true,
      } = body;

      const startIso = normalizeIsoDate(start_date);
      const endIso = normalizeIsoDate(end_date || start_date);
      const weekNum = Number(week_number);

      if (!batch_id || !title?.trim() || !startIso || !endIso || isNaN(weekNum) || weekNum < 1 || weekNum > 30) {
        return ApiResponses.error(
          'VALIDATION_ERROR',
          'Batch, nomor pekan (1-30), judul, dan tanggal wajib diisi.',
          {},
          400
        );
      }
      if (!VALID_PHASES.includes(phase)) {
        return ApiResponses.error('VALIDATION_ERROR', 'Fase kurikulum tidak valid.', {}, 400);
      }

      const row = await queryOne(
        `INSERT INTO mti_curriculum_weeks (
           batch_id, week_number, title, phase, start_date, end_date,
           target_hafalan, materi_fokus, notes, is_published, created_by, updated_at
         )
         VALUES ($1, $2, $3, $4, $5::date, $6::date, $7, $8, $9, $10, $11, NOW())
         ON CONFLICT (batch_id, week_number)
         DO UPDATE SET
           title = EXCLUDED.title,
           phase = EXCLUDED.phase,
           start_date = EXCLUDED.start_date,
           end_date = EXCLUDED.end_date,
           target_hafalan = EXCLUDED.target_hafalan,
           materi_fokus = EXCLUDED.materi_fokus,
           notes = EXCLUDED.notes,
           is_published = EXCLUDED.is_published,
           updated_at = NOW()
         RETURNING id, batch_id, week_number, title, phase,
                   to_char(start_date, 'YYYY-MM-DD') AS start_date,
                   to_char(end_date, 'YYYY-MM-DD') AS end_date,
                   target_hafalan, materi_fokus, notes, is_published`,
        [
          batch_id,
          weekNum,
          title.trim(),
          phase,
          startIso,
          endIso >= startIso ? endIso : startIso,
          target_hafalan?.trim() || null,
          materi_fokus?.trim() || null,
          notes?.trim() || null,
          Boolean(is_published),
          auth.userId,
        ]
      );

      return ApiResponses.success({ week: row, message: 'Pekan kurikulum berhasil disimpan.' });
    }

    if (resource === 'event') {
      const {
        batch_id,
        title,
        description,
        event_type = 'kbm',
        start_date,
        end_date,
        start_time,
        end_time,
        target_juz,
        is_published = true,
      } = body;

      const startIso = normalizeIsoDate(start_date);
      const endIso = normalizeIsoDate(end_date || start_date);

      if (!title?.trim() || !startIso || !endIso) {
        return ApiResponses.error(
          'VALIDATION_ERROR',
          'Judul agenda dan tanggal wajib diisi.',
          {},
          400
        );
      }
      if (!VALID_EVENT_TYPES.includes(event_type)) {
        return ApiResponses.error('VALIDATION_ERROR', 'Kategori agenda tidak valid.', {}, 400);
      }

      const row = await queryOne(
        `INSERT INTO mti_calendar_events (
           batch_id, title, description, event_type, start_date, end_date,
           start_time, end_time, target_juz, is_published, created_by, updated_at
         )
         VALUES ($1, $2, $3, $4, $5::date, $6::date, $7, $8, $9, $10, $11, NOW())
         RETURNING id, batch_id, title, description, event_type,
                   to_char(start_date, 'YYYY-MM-DD') AS start_date,
                   to_char(end_date, 'YYYY-MM-DD') AS end_date,
                   start_time, end_time, target_juz, is_published`,
        [
          batch_id || null,
          title.trim(),
          description?.trim() || null,
          event_type,
          startIso,
          endIso >= startIso ? endIso : startIso,
          start_time?.trim() || null,
          end_time?.trim() || null,
          target_juz?.trim() || null,
          Boolean(is_published),
          auth.userId,
        ]
      );

      return ApiResponses.success({ event: row, message: 'Agenda kalender berhasil ditambahkan.' });
    }

    return ApiResponses.error('VALIDATION_ERROR', 'Resource tidak dikenali.', {}, 400);
  } catch (error: any) {
    console.error('[API /api/admin/kalender POST] Error:', error);
    return ApiResponses.serverError(error?.message || 'Gagal menyimpan data kalender');
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    await ensureMtiFeatureSchema();

    const body = await request.json();
    const { resource, id } = body || {};
    if (!id || !resource) {
      return ApiResponses.error('VALIDATION_ERROR', 'resource dan id wajib diisi.', {}, 400);
    }

    if (resource === 'week') {
      const startIso = normalizeIsoDate(body.start_date);
      const endIso = normalizeIsoDate(body.end_date || body.start_date);
      const row = await queryOne(
        `UPDATE mti_curriculum_weeks
         SET
           week_number = COALESCE($2, week_number),
           title = COALESCE($3, title),
           phase = COALESCE($4, phase),
           start_date = COALESCE($5::date, start_date),
           end_date = COALESCE($6::date, end_date),
           target_hafalan = $7,
           materi_fokus = $8,
           notes = $9,
           is_published = COALESCE($10, is_published),
           updated_at = NOW()
         WHERE id = $1
         RETURNING id, batch_id, week_number, title, phase,
                   to_char(start_date, 'YYYY-MM-DD') AS start_date,
                   to_char(end_date, 'YYYY-MM-DD') AS end_date,
                   target_hafalan, materi_fokus, notes, is_published`,
        [
          id,
          body.week_number ? Number(body.week_number) : null,
          body.title?.trim() || null,
          VALID_PHASES.includes(body.phase) ? body.phase : null,
          startIso,
          endIso,
          body.target_hafalan?.trim() || null,
          body.materi_fokus?.trim() || null,
          body.notes?.trim() || null,
          typeof body.is_published === 'boolean' ? body.is_published : null,
        ]
      );
      if (!row) return ApiResponses.notFound('Pekan kurikulum tidak ditemukan');
      return ApiResponses.success({ week: row, message: 'Pekan kurikulum diperbarui.' });
    }

    if (resource === 'event') {
      const startIso = normalizeIsoDate(body.start_date);
      const endIso = normalizeIsoDate(body.end_date || body.start_date);
      const row = await queryOne(
        `UPDATE mti_calendar_events
         SET
           batch_id = $2,
           title = COALESCE($3, title),
           description = $4,
           event_type = COALESCE($5, event_type),
           start_date = COALESCE($6::date, start_date),
           end_date = COALESCE($7::date, end_date),
           start_time = $8,
           end_time = $9,
           target_juz = $10,
           is_published = COALESCE($11, is_published),
           updated_at = NOW()
         WHERE id = $1
         RETURNING id, batch_id, title, description, event_type,
                   to_char(start_date, 'YYYY-MM-DD') AS start_date,
                   to_char(end_date, 'YYYY-MM-DD') AS end_date,
                   start_time, end_time, target_juz, is_published`,
        [
          id,
          body.batch_id || null,
          body.title?.trim() || null,
          body.description?.trim() || null,
          VALID_EVENT_TYPES.includes(body.event_type) ? body.event_type : null,
          startIso,
          endIso,
          body.start_time?.trim() || null,
          body.end_time?.trim() || null,
          body.target_juz?.trim() || null,
          typeof body.is_published === 'boolean' ? body.is_published : null,
        ]
      );
      if (!row) return ApiResponses.notFound('Agenda tidak ditemukan');
      return ApiResponses.success({ event: row, message: 'Agenda diperbarui.' });
    }

    return ApiResponses.error('VALIDATION_ERROR', 'Resource tidak valid.', {}, 400);
  } catch (error: any) {
    console.error('[API /api/admin/kalender PATCH] Error:', error);
    return ApiResponses.serverError(error?.message || 'Gagal memperbarui kalender');
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    await ensureMtiFeatureSchema();

    const { searchParams } = new URL(request.url);
    const resource = searchParams.get('resource');
    const id = searchParams.get('id');

    if (!resource || !id) {
      return ApiResponses.error('VALIDATION_ERROR', 'resource dan id wajib diisi.', {}, 400);
    }

    if (resource === 'week') {
      await query('DELETE FROM mti_curriculum_weeks WHERE id = $1', [id]);
      return ApiResponses.success({ deleted: true });
    }
    if (resource === 'event') {
      await query('DELETE FROM mti_calendar_events WHERE id = $1', [id]);
      return ApiResponses.success({ deleted: true });
    }

    return ApiResponses.error('VALIDATION_ERROR', 'Resource tidak valid.', {}, 400);
  } catch (error: any) {
    console.error('[API /api/admin/kalender DELETE] Error:', error);
    return ApiResponses.serverError(error?.message || 'Gagal menghapus item kalender');
  }
}
