import { withAhad } from '@/lib/utils/day-name';
import fs from 'fs';
import path from 'path';
import { requireAdmin } from '@/lib/rbac';
import { ApiResponses } from '@/lib/api-responses';
import { whatsappService } from '@/lib/services/whatsapp';
import { formatIndonesianDate } from '@/lib/services/exam-reminder';
import { query } from '@/lib/db';
import { ensureWaContactColumn } from '@/lib/wa-contact';

export const dynamic = 'force-dynamic';

const UPLOADS_ROOT = path.resolve(process.cwd(), 'public', 'uploads');

function isLocalUploadMissing(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  let clean = url.trim().split('?')[0];
  if (!clean) return false;
  if (/^https?:\/\//i.test(clean)) {
    try {
      const parsed = new URL(clean);
      if (parsed.pathname.startsWith('/uploads/')) {
        clean = parsed.pathname;
      } else {
        return false;
      }
    } catch {
      return false;
    }
  }
  if (!clean.startsWith('/uploads/')) return false;
  const relPath = clean.replace(/^\/uploads\//, '');
  const resolved = path.resolve(UPLOADS_ROOT, relPath);
  if (!resolved.startsWith(UPLOADS_ROOT + path.sep)) return false;
  try {
    return !fs.existsSync(resolved);
  } catch {
    return false;
  }
}

function formatTimestampWib(isoStr?: string | null, fallbackLabel: string = '-'): string {
  if (!isoStr) return fallbackLabel;
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return fallbackLabel;
  const datePart = withAhad(new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(d));
  const timePart = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  })
    .format(d)
    .replace('.', ':');
  return `${datePart} pukul ${timePart} WIB`;
}

export async function GET(request: Request) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const { searchParams } = new URL(request.url);
    const batchId = searchParams.get('batchId') || undefined;
    const filter = (searchParams.get('filter') || 'all').toLowerCase();

    // Ambil daftar batch beserta jumlah thalibah aktif + jadwal ujian akhir tulisan
    const { rows: rawBatches } = await query(
      `SELECT
         b.id,
         b.name,
         b.status,
         b.final_exam_start_date,
         b.final_exam_end_date,
         COUNT(v.user_id) FILTER (WHERE v.whatsapp IS NOT NULL AND TRIM(v.whatsapp) != '') AS active_count,
         ws.exam_date::text AS written_exam_date,
         COALESCE(ws.end_date, ws.exam_date)::text AS written_end_date,
         ws.start_time::text AS written_start_time,
         ws.end_time::text AS written_end_time
       FROM batches b
       LEFT JOIN v_active_thalibah v ON v.batch_id = b.id
       LEFT JOIN LATERAL (
         SELECT s.exam_date, s.end_date, s.start_time, s.end_time
         FROM final_exam_schedules s
         WHERE s.batch_id = b.id AND s.exam_type = 'written' AND s.status = 'active'
         ORDER BY s.updated_at DESC
         LIMIT 1
       ) ws ON true
       GROUP BY b.id, b.name, b.status, b.final_exam_start_date, b.final_exam_end_date, ws.exam_date, ws.end_date, ws.start_time, ws.end_time, b.created_at
       ORDER BY b.created_at DESC`
    );

    const batchMetaMap = new Map<
      string,
      {
        name: string;
        status: string;
        examOpenLabel: string;
        examCloseLabel: string;
      }
    >();

    const batches = rawBatches.map((b: any) => {
      let examOpenLabel = 'Sabtu, 28 November 2026 pukul 00:00 WIB';
      let examCloseLabel = 'Sabtu, 5 Desember 2026 pukul 00:00 WIB';

      if (b.written_exam_date) {
        const sTime = (b.written_start_time || '00:00').slice(0, 5);
        const eTime = (b.written_end_time || '23:59').slice(0, 5);
        examOpenLabel = `${formatIndonesianDate(b.written_exam_date)} pukul ${sTime} WIB`;
        examCloseLabel = `${formatIndonesianDate(b.written_end_date || b.written_exam_date)} pukul ${eTime} WIB`;
      } else if (b.final_exam_start_date || b.final_exam_end_date) {
        examOpenLabel = formatTimestampWib(b.final_exam_start_date, examOpenLabel);
        examCloseLabel = formatTimestampWib(b.final_exam_end_date || b.final_exam_start_date, examCloseLabel);
      }

      batchMetaMap.set(b.id, {
        name: b.name,
        status: b.status || '',
        examOpenLabel,
        examCloseLabel,
      });

      return {
        id: b.id,
        name: b.name,
        status: b.status,
        active_count: b.active_count,
        exam_open_label: examOpenLabel,
        exam_close_label: examCloseLabel,
      };
    });

    // Determine latest registration batch (prefer status = 'open', fallback to newest batch)
    const registrationBatch =
      batches.find((b: any) => b.status === 'open') || batches[0] || null;
    const regBatchId = registrationBatch?.id || null;
    const regBatchName = registrationBatch?.name || 'Tikrar Tahfidz MTI Batch 4';

    // Ambil detail thalibah aktif langsung dari view v_active_thalibah
    const baseRecipients = await whatsappService.getActiveThalibahRecipients(batchId);

    // Ambil daftar user_id yang sudah menyelesaikan Ujian Akhir Tulisan (final-exam)
    const { rows: completedWrittenRows } = await query(
      batchId
        ? `SELECT DISTINCT ea.user_id
           FROM exam_attempts ea
           JOIN pendaftaran_tikrar_tahfidz ptt ON ptt.id = ea.registration_id
           WHERE ptt.batch_id = $1
             AND ea.exam_type = 'final-exam'
             AND ea.status IN ('submitted', 'graded')`
        : `SELECT DISTINCT ea.user_id
           FROM exam_attempts ea
           WHERE ea.exam_type = 'final-exam'
             AND ea.status IN ('submitted', 'graded')`,
      batchId ? [batchId] : []
    );
    const completedWrittenSet = new Set<string>(completedWrittenRows.map((r: any) => r.user_id));

    // Ambil daftar user_id yang sudah mengisi testimoni pada batch terkait
    const selectedBatchName = batchId ? batchMetaMap.get(batchId)?.name : undefined;
    const { rows: submittedTestiRows } = await query(
      selectedBatchName
        ? `SELECT DISTINCT user_id
           FROM testimonials
           WHERE user_id IS NOT NULL
             AND batch_name = $1`
        : `SELECT DISTINCT user_id
           FROM testimonials
           WHERE user_id IS NOT NULL`,
      selectedBatchName ? [selectedBatchName] : []
    );
    const submittedTestiSet = new Set<string>(submittedTestiRows.map((r: any) => r.user_id));

    // Ambil daftar user_id yang sudah mengonfirmasi menyimpan nomor WhatsApp MTI
    await ensureWaContactColumn();
    const { rows: savedContactRows } = await query(
      `SELECT id FROM users WHERE wa_contact_saved_at IS NOT NULL`
    );
    const savedContactSet = new Set<string>(savedContactRows.map((r: any) => r.id));

    const enrichedRecipients = baseRecipients.map((r) => {
      const meta = batchMetaMap.get(r.batchId);
      const hasCompletedWrittenExam = completedWrittenSet.has(r.userId);
      const hasSubmittedTestimonial = submittedTestiSet.has(r.userId);
      return {
        ...r,
        batchName: meta?.name || 'Tikrar Tahfidz MTI Batch 3',
        examOpenDateFormatted: meta?.examOpenLabel || 'Sabtu, 28 November 2026 pukul 00:00 WIB',
        examCloseDateFormatted: meta?.examCloseLabel || 'Sabtu, 5 Desember 2026 pukul 00:00 WIB',
        hasCompletedWrittenExam,
        hasSubmittedTestimonial,
        hasSavedContact: savedContactSet.has(r.userId),
      };
    });

    // =========================================================================
    // Segmen Pendaftaran Batch Terbaru (Poin 5, 6, 7, 8, & Poin 2 File VN Hilang)
    // =========================================================================
    let b4NoVnNew: any[] = [];
    let b4NoVnAlumni: any[] = [];
    let b4NoVnAll: any[] = [];
    let b4MissingVnFile: any[] = [];
    let alumniNotRegisteredB4: any[] = [];

    if (regBatchId) {
      // 1. Ambil seluruh user_id Alumni dari batch-batch sebelumnya
      const { rows: alumniRows } = await query(
        `SELECT DISTINCT u.id AS user_id,
                u.full_name,
                u.nama_kunyah,
                u.whatsapp,
                u.email,
                COALESCE(prev_ptt.chosen_juz, '-') AS prev_juz
         FROM users u
         LEFT JOIN LATERAL (
           SELECT p.chosen_juz
           FROM pendaftaran_tikrar_tahfidz p
           WHERE p.user_id = u.id
             AND p.batch_id != $1
             AND p.status = 'approved'
             AND p.selection_status = 'selected'
           ORDER BY p.submission_date DESC
           LIMIT 1
         ) prev_ptt ON true
         WHERE (
           EXISTS (
             SELECT 1 FROM pendaftaran_tikrar_tahfidz p
             WHERE p.user_id = u.id
               AND p.batch_id != $1
               AND p.status = 'approved'
               AND p.selection_status = 'selected'
           )
           OR EXISTS (
             SELECT 1 FROM daftar_ulang_submissions du
             WHERE du.user_id = u.id
               AND du.batch_id != $1
               AND du.status IN ('submitted', 'approved')
           )
         )`,
        [regBatchId]
      );

      const alumniIdSet = new Set<string>(alumniRows.map((a: any) => a.user_id));

      // 2. Ambil semua pendaftar aktif di registrationBatch
      const { rows: regRows } = await query(
        `SELECT DISTINCT ON (ptt.user_id)
                ptt.user_id,
                COALESCE(NULLIF(TRIM(ptt.full_name), ''), u.full_name) AS full_name,
                u.nama_kunyah,
                COALESCE(NULLIF(TRIM(ptt.wa_phone), ''), NULLIF(TRIM(u.whatsapp), '')) AS whatsapp,
                u.email,
                ptt.chosen_juz,
                ptt.oral_submission_url,
                ptt.oral_submitted_at,
                ptt.oral_total_score,
                ptt.status,
                ptt.selection_status
         FROM pendaftaran_tikrar_tahfidz ptt
         JOIN users u ON u.id = ptt.user_id
         WHERE ptt.batch_id = $1
           AND COALESCE(ptt.status, 'pending') NOT IN ('rejected', 'withdrawn')
         ORDER BY ptt.user_id, ptt.submission_date DESC`,
        [regBatchId]
      );

      const registeredInB4UserIds = new Set<string>(regRows.map((r: any) => r.user_id));

      const formatRegRecipient = (r: any) => ({
        userId: r.user_id,
        fullName: r.full_name || 'Thalibah',
        namaKunyah: r.nama_kunyah || null,
        whatsapp: r.whatsapp,
        email: r.email || '',
        batchId: regBatchId,
        batchName: regBatchName,
        confirmedChosenJuz: r.chosen_juz || '-',
        halaqahName: 'Calon Thalibah ' + regBatchName,
        studentIdNumber: '-',
        examOpenDateFormatted: registrationBatch?.exam_open_label || '-',
        examCloseDateFormatted: registrationBatch?.exam_close_label || '-',
        hasCompletedWrittenExam: false,
        hasSubmittedTestimonial: false,
        hasSavedContact: savedContactSet.has(r.user_id),
      });

      for (const r of regRows) {
        if (!r.whatsapp || !String(r.whatsapp).trim()) continue;
        const hasScore =
          r.oral_total_score !== null &&
          r.oral_total_score !== undefined &&
          String(r.oral_total_score).trim() !== '' &&
          Number.isFinite(Number(r.oral_total_score));
        const hasUrlOrTimestamp = Boolean(r.oral_submission_url || r.oral_submitted_at);
        const isAlumni = alumniIdSet.has(r.user_id);

        if (!hasUrlOrTimestamp && !hasScore) {
          const formatted = formatRegRecipient(r);
          b4NoVnAll.push(formatted);
          if (isAlumni) {
            b4NoVnAlumni.push(formatted);
          } else {
            b4NoVnNew.push(formatted);
          }
        } else if (r.oral_submission_url && !hasScore && isLocalUploadMissing(r.oral_submission_url)) {
          b4MissingVnFile.push(formatRegRecipient(r));
        }
      }

      // 3. Alumni batch sebelumnya yang BELUM mendaftar di registrationBatch
      for (const a of alumniRows) {
        if (registeredInB4UserIds.has(a.user_id)) continue;
        if (!a.whatsapp || !String(a.whatsapp).trim()) continue;
        alumniNotRegisteredB4.push({
          userId: a.user_id,
          fullName: a.full_name || 'Alumni MTI',
          namaKunyah: a.nama_kunyah || null,
          whatsapp: a.whatsapp,
          email: a.email || '',
          batchId: regBatchId,
          batchName: regBatchName,
          confirmedChosenJuz: a.prev_juz || '-',
          halaqahName: 'Alumni MTI',
          studentIdNumber: '-',
          examOpenDateFormatted: registrationBatch?.exam_open_label || '-',
          examCloseDateFormatted: registrationBatch?.exam_close_label || '-',
          hasCompletedWrittenExam: false,
          hasSubmittedTestimonial: false,
          hasSavedContact: savedContactSet.has(a.user_id),
        });
      }

      b4NoVnNew.sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
      b4NoVnAlumni.sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
      b4NoVnAll.sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
      b4MissingVnFile.sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
      alumniNotRegisteredB4.sort((a, b) => a.fullName.localeCompare(b.fullName, 'id'));
    }

    const filterCounts = {
      all: enrichedRecipients.length,
      missing_written_exam: enrichedRecipients.filter((r) => !r.hasCompletedWrittenExam).length,
      missing_testimonial: enrichedRecipients.filter((r) => !r.hasSubmittedTestimonial).length,
      missing_saved_contact: enrichedRecipients.filter((r) => !r.hasSavedContact).length,
      b4_no_vn_new: b4NoVnNew.length,
      b4_no_vn_alumni: b4NoVnAlumni.length,
      b4_no_vn_all: b4NoVnAll.length,
      alumni_not_registered_b4: alumniNotRegisteredB4.length,
      b4_missing_vn_file: b4MissingVnFile.length,
    };

    let filteredRecipients: any[];
    if (filter === 'b4_no_vn_new') {
      filteredRecipients = b4NoVnNew;
    } else if (filter === 'b4_no_vn_alumni') {
      filteredRecipients = b4NoVnAlumni;
    } else if (filter === 'b4_no_vn_all') {
      filteredRecipients = b4NoVnAll;
    } else if (filter === 'alumni_not_registered_b4') {
      filteredRecipients = alumniNotRegisteredB4;
    } else if (filter === 'b4_missing_vn_file') {
      filteredRecipients = b4MissingVnFile;
    } else {
      filteredRecipients = enrichedRecipients.filter((r) => {
        if (filter === 'missing_written_exam') return !r.hasCompletedWrittenExam;
        if (filter === 'missing_testimonial') return !r.hasSubmittedTestimonial;
        if (filter === 'missing_saved_contact') return !r.hasSavedContact;
        return true;
      });
    }

    // Ambil daftar admin terdaftar yang nomor WhatsApp-nya aktif untuk opsi tembusan (CC)
    const { rows: admins } = await query(
      `SELECT DISTINCT ON (whatsapp)
         id,
         full_name,
         role,
         roles,
         whatsapp,
         email
       FROM users
       WHERE (role IN ('admin', 'super_admin') OR 'admin' = ANY(roles) OR 'super_admin' = ANY(roles))
         AND whatsapp IS NOT NULL AND TRIM(whatsapp) != ''
         AND is_active = true
       ORDER BY whatsapp, full_name ASC`
    );

    const formattedAdmins = admins.map((a) => {
      const userRoles = Array.isArray(a.roles) ? a.roles : [];
      let displayRole = a.role;
      if (a.role === 'super_admin' || userRoles.includes('super_admin')) {
        displayRole = 'super_admin';
      } else if (a.role === 'admin' || userRoles.includes('admin')) {
        displayRole = 'admin';
      }
      return {
        id: a.id,
        full_name: a.full_name,
        role: displayRole,
        roles: a.roles,
        whatsapp: a.whatsapp,
        email: a.email,
      };
    });

    return ApiResponses.success({
      batches,
      registrationBatch: registrationBatch
        ? { id: registrationBatch.id, name: registrationBatch.name }
        : null,
      filter,
      filterCounts,
      totalRecipients: filteredRecipients.length,
      recipients: filteredRecipients,
      allRecipients: enrichedRecipients,
      admins: formattedAdmins.sort((a, b) => (a.full_name || '').localeCompare(b.full_name || '')),
    });
  } catch (error) {
    console.error('[WhatsApp Recipients Route] Error:', error);
    return ApiResponses.serverError(error instanceof Error ? error.message : 'Internal server error');
  }
}
