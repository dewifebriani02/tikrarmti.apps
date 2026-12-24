import { query, queryOne } from '@/lib/db';
import { ensureMtiFeatureSchema } from '@/lib/juz-progression-server';

export type CurriculumPhase =
  | 'persiapan'
  | 'tashih'
  | 'ziyadah'
  | 'murojaah'
  | 'ujian'
  | 'libur'
  | 'kelulusan';

export type CalendarEventType =
  | 'kbm'
  | 'ujian'
  | 'libur'
  | 'infaq'
  | 'pendaftaran'
  | 'daftar_ulang'
  | 'wisuda'
  | 'kajian'
  | 'lainnya';

export interface CurriculumWeekRow {
  id: string;
  batch_id: string;
  week_number: number;
  title: string;
  phase: CurriculumPhase;
  start_date: string;
  end_date: string;
  target_hafalan: string | null;
  materi_fokus: string | null;
  notes: string | null;
  is_published: boolean;
}

export interface CalendarEventRow {
  id: string;
  batch_id: string | null;
  title: string;
  description: string | null;
  event_type: CalendarEventType;
  start_date: string;
  end_date: string;
  start_time: string | null;
  end_time: string | null;
  target_juz: string | null;
  is_published: boolean;
}

export interface CalendarMergedItem {
  id: string;
  source: 'custom' | 'batch_milestone' | 'batch_holiday' | 'curriculum_week' | 'infaq_cycle';
  editable: boolean;
  title: string;
  description: string | null;
  event_type: CalendarEventType;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  start_time: string | null;
  end_time: string | null;
  target_juz: string | null;
  batch_id: string | null;
  is_published: boolean;
}

export interface BatchCalendarSummary {
  id: string;
  name: string;
  status: string | null;
  start_date: string | null;
  end_date: string | null;
  registration_start_date: string | null;
  registration_end_date: string | null;
  selection_result_date: string | null;
  re_enrollment_date: string | null;
  opening_class_date: string | null;
  first_week_start_date: string | null;
  review_week_start_date: string | null;
  final_exam_start_date: string | null;
  final_exam_end_date: string | null;
  graduation_start_date: string | null;
  graduation_end_date: string | null;
  holiday_dates: any;
}

export function normalizeIsoDate(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

export function getWibTodayDateString(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export async function getKalenderData(
  requestedBatchId?: string | null,
  options?: { includeUnpublished?: boolean }
) {
  await ensureMtiFeatureSchema();
  const includeUnpublished = Boolean(options?.includeUnpublished);

  // Fetch batches safely using to_jsonb so optional date columns never break queries
  const batchesRes = await query<{ raw: Record<string, any> }>(
    `SELECT to_jsonb(b) AS raw
     FROM batches b
     ORDER BY
       CASE b.status
         WHEN 'ongoing' THEN 0
         WHEN 'open' THEN 1
         WHEN 'draft' THEN 2
         ELSE 3
       END,
       b.created_at DESC
     LIMIT 20`
  );

  const batches: BatchCalendarSummary[] = (batchesRes.rows || []).map(({ raw }) => ({
    id: raw.id,
    name: raw.name || 'Batch MTI',
    status: raw.status ?? null,
    start_date: normalizeIsoDate(raw.start_date),
    end_date: normalizeIsoDate(raw.end_date),
    registration_start_date: normalizeIsoDate(raw.registration_start_date),
    registration_end_date: normalizeIsoDate(raw.registration_end_date),
    selection_result_date: normalizeIsoDate(raw.selection_result_date),
    re_enrollment_date: normalizeIsoDate(raw.re_enrollment_date),
    opening_class_date: normalizeIsoDate(raw.opening_class_date),
    first_week_start_date: normalizeIsoDate(raw.first_week_start_date),
    review_week_start_date: normalizeIsoDate(raw.review_week_start_date),
    final_exam_start_date: normalizeIsoDate(raw.final_exam_start_date),
    final_exam_end_date: normalizeIsoDate(raw.final_exam_end_date),
    graduation_start_date: normalizeIsoDate(raw.graduation_start_date),
    graduation_end_date: normalizeIsoDate(raw.graduation_end_date),
    holiday_dates: raw.holiday_dates ?? null,
  }));

  const selectedBatch =
    (requestedBatchId ? batches.find((b) => b.id === requestedBatchId) : null) ||
    batches.find((b) => b.status === 'ongoing') ||
    batches.find((b) => b.status === 'open') ||
    batches[0] ||
    null;

  const [weeksRes, eventsRes] = await Promise.all([
    selectedBatch
      ? query<CurriculumWeekRow>(
          `SELECT id, batch_id, week_number, title, phase,
                  to_char(start_date, 'YYYY-MM-DD') AS start_date,
                  to_char(end_date, 'YYYY-MM-DD') AS end_date,
                  target_hafalan, materi_fokus, notes, is_published
           FROM mti_curriculum_weeks
           WHERE batch_id = $1
             ${includeUnpublished ? '' : 'AND is_published = TRUE'}
           ORDER BY week_number ASC`,
          [selectedBatch.id]
        )
      : Promise.resolve({ rows: [] as CurriculumWeekRow[] }),
    selectedBatch
      ? query<CalendarEventRow>(
          `SELECT id, batch_id, title, description, event_type,
                  to_char(start_date, 'YYYY-MM-DD') AS start_date,
                  to_char(end_date, 'YYYY-MM-DD') AS end_date,
                  start_time, end_time, target_juz, is_published
           FROM mti_calendar_events
           WHERE (batch_id = $1 OR batch_id IS NULL)
             ${includeUnpublished ? '' : 'AND is_published = TRUE'}
           ORDER BY start_date ASC, created_at ASC`,
          [selectedBatch.id]
        )
      : query<CalendarEventRow>(
          `SELECT id, batch_id, title, description, event_type,
                  to_char(start_date, 'YYYY-MM-DD') AS start_date,
                  to_char(end_date, 'YYYY-MM-DD') AS end_date,
                  start_time, end_time, target_juz, is_published
           FROM mti_calendar_events
           WHERE batch_id IS NULL
             ${includeUnpublished ? '' : 'AND is_published = TRUE'}
           ORDER BY start_date ASC, created_at ASC`
        ),
  ]);

  const curriculumWeeks = weeksRes.rows || [];
  const customEvents = eventsRes.rows || [];

  const mergedEvents: CalendarMergedItem[] = [];

  // 1. Custom admin events
  for (const ev of customEvents) {
    mergedEvents.push({
      id: ev.id,
      source: 'custom',
      editable: true,
      title: ev.title,
      description: ev.description,
      event_type: ev.event_type,
      start_date: ev.start_date,
      end_date: ev.end_date,
      start_time: ev.start_time,
      end_time: ev.end_time,
      target_juz: ev.target_juz,
      batch_id: ev.batch_id,
      is_published: ev.is_published,
    });
  }

  // 2. Auto-derived batch milestones
  if (selectedBatch) {
    const pushMilestone = (
      key: string,
      title: string,
      eventType: CalendarEventType,
      start: string | null,
      end?: string | null,
      description?: string
    ) => {
      if (!start) return;
      mergedEvents.push({
        id: `batch-${selectedBatch.id}-${key}`,
        source: 'batch_milestone',
        editable: false,
        title,
        description: description || `Jadwal resmi ${selectedBatch.name}`,
        event_type: eventType,
        start_date: start,
        end_date: end && end >= start ? end : start,
        start_time: null,
        end_time: null,
        target_juz: null,
        batch_id: selectedBatch.id,
        is_published: true,
      });
    };

    pushMilestone(
      'registration',
      `Pendaftaran ${selectedBatch.name}`,
      'pendaftaran',
      selectedBatch.registration_start_date,
      selectedBatch.registration_end_date,
      'Periode pendaftaran peserta baru & alumni.'
    );
    pushMilestone(
      'selection-result',
      `Pengumuman Hasil Seleksi ${selectedBatch.name}`,
      'pendaftaran',
      selectedBatch.selection_result_date,
      selectedBatch.selection_result_date,
      'Pengumuman kelulusan seleksi & penempatan program.'
    );
    pushMilestone(
      're-enrollment',
      `Daftar Ulang & Pilih Halaqah ${selectedBatch.name}`,
      'daftar_ulang',
      selectedBatch.re_enrollment_date,
      selectedBatch.re_enrollment_date,
      'Pemilihan halaqah, pasangan setoran, dan akad komitmen.'
    );
    pushMilestone(
      'opening',
      `Pembukaan Kelas / Ta'aruf ${selectedBatch.name}`,
      'kbm',
      selectedBatch.opening_class_date,
      selectedBatch.opening_class_date,
      'Pembukaan resmi program belajar mengajar MTI.'
    );
    pushMilestone(
      'review-week',
      `Pekan Muroja'ah ${selectedBatch.name}`,
      'kbm',
      selectedBatch.review_week_start_date,
      selectedBatch.review_week_start_date
        ? addDays(selectedBatch.review_week_start_date, 6)
        : null,
      'Pekan pemantapan dan muroja\'ah hafalan menjelang ujian akhir.'
    );
    pushMilestone(
      'final-exam',
      `Ujian Akhir ${selectedBatch.name}`,
      'ujian',
      selectedBatch.final_exam_start_date,
      selectedBatch.final_exam_end_date,
      'Pelaksanaan Ujian Lisan dan Ujian Tulis Akhir Juz.'
    );
    pushMilestone(
      'graduation',
      `Wisuda & Kelulusan ${selectedBatch.name}`,
      'wisuda',
      selectedBatch.graduation_start_date,
      selectedBatch.graduation_end_date,
      'Pengumuman kelulusan & penerbitan syahadah.'
    );

    // 3. Batch holidays (if stored as array of date strings or { date, name })
    if (Array.isArray(selectedBatch.holiday_dates)) {
      selectedBatch.holiday_dates.forEach((h: any, idx: number) => {
        const iso = normalizeIsoDate(typeof h === 'string' ? h : h?.date || h?.start_date);
        if (!iso) return;
        const endIso = normalizeIsoDate(typeof h === 'object' ? h?.end_date : null) || iso;
        mergedEvents.push({
          id: `holiday-${selectedBatch.id}-${idx}`,
          source: 'batch_holiday',
          editable: false,
          title: typeof h === 'object' && h?.name ? h.name : 'Hari Libur MTI',
          description: 'Hari libur program (tidak ada target ziyadah wajib).',
          event_type: 'libur',
          start_date: iso,
          end_date: endIso >= iso ? endIso : iso,
          start_time: null,
          end_time: null,
          target_juz: null,
          batch_id: selectedBatch.id,
          is_published: true,
        });
      });
    }
  }

  // 4. Monthly Akad Infaq cycle reminder (Tanggal 1–10 bulan berjalan & bulan berikutnya)
  const todayWib = getWibTodayDateString();
  const [todayYear, todayMonth] = todayWib.split('-').map(Number);
  for (let offset = 0; offset <= 1; offset++) {
    const dt = new Date(Date.UTC(todayYear, todayMonth - 1 + offset, 1));
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const monthLabel = dt.toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    mergedEvents.push({
      id: `infaq-${y}-${m}`,
      source: 'infaq_cycle',
      editable: false,
      title: `Periode Infaq Bulanan (${monthLabel})`,
      description:
        'Pengingat komitmen akad infaq bulanan dimulai tanggal 1. Unggah bukti transfer untuk menghentikan notifikasi.',
      event_type: 'infaq',
      start_date: `${y}-${m}-01`,
      end_date: `${y}-${m}-10`,
      start_time: null,
      end_time: null,
      target_juz: null,
      batch_id: selectedBatch?.id ?? null,
      is_published: true,
    });
  }

  mergedEvents.sort((a, b) => a.start_date.localeCompare(b.start_date));

  // Determine current active curriculum week
  const currentWeek =
    curriculumWeeks.find(
      (w) => todayWib >= w.start_date && todayWib <= w.end_date
    ) || null;

  return {
    todayWib,
    batches,
    selectedBatch,
    curriculumWeeks,
    customEvents,
    mergedEvents,
    currentWeek,
  };
}

/**
 * Generates MTI's standard 13-week curriculum schedule starting on `startDate` (YYYY-MM-DD)
 * and upserts into `mti_curriculum_weeks`.
 */
export async function generateDefault13Weeks(
  batchId: string,
  startDateIso: string,
  createdBy: string
): Promise<CurriculumWeekRow[]> {
  await ensureMtiFeatureSchema();

  const normalizedStart = normalizeIsoDate(startDateIso);
  if (!normalizedStart) {
    throw new Error('Tanggal mulai Pekan 1 tidak valid (gunakan format YYYY-MM-DD).');
  }

  const template: Array<{
    week_number: number;
    title: string;
    phase: CurriculumPhase;
    target_hafalan: string;
    materi_fokus: string;
  }> = [
    {
      week_number: 1,
      title: 'Pekan 1 — Tashih Awal & Persiapan',
      phase: 'tashih',
      target_hafalan: 'Tashih bacaan & kesiapan setoran 40x',
      materi_fokus: 'Perbaikan makhraj, tajwid dasar, dan pembiasaan talaqqi pasangan.',
    },
    ...Array.from({ length: 10 }, (_, idx) => {
      const weekNum = idx + 2;
      const pageNum = idx + 1;
      return {
        week_number: weekNum,
        title: `Pekan ${weekNum} — Ziyadah Halaman ${pageNum}`,
        phase: 'ziyadah' as CurriculumPhase,
        target_hafalan: `Halaman ${pageNum} (1/4 halaman per hari × 4 hari, tikrar 40x)`,
        materi_fokus: `Tashih pekan berikutnya, setoran pasangan 40x, dan ujian pekanan Halaman ${pageNum}.`,
      };
    }),
    {
      week_number: 12,
      title: 'Pekan 12 — Muroja\'ah Menyeluruh',
      phase: 'murojaah',
      target_hafalan: 'Muroja\'ah penuh 10 halaman (1/2 Juz)',
      materi_fokus: 'Penguatan kelancaran hafalan dan persiapan Ujian Akhir.',
    },
    {
      week_number: 13,
      title: 'Pekan 13 — Ujian Akhir & Evaluasi',
      phase: 'ujian',
      target_hafalan: 'Ujian Lisan & Ujian Tulis Akhir Juz',
      materi_fokus: 'Evaluasi akhir bersama Mu\'allimah penguji dan keputusan kelanjutan batch.',
    },
  ];

  const saved: CurriculumWeekRow[] = [];
  for (let i = 0; i < template.length; i++) {
    const item = template[i];
    const startDate = addDays(normalizedStart, i * 7);
    const endDate = addDays(startDate, 6);

    const row = await queryOne<CurriculumWeekRow>(
      `INSERT INTO mti_curriculum_weeks (
         batch_id, week_number, title, phase, start_date, end_date,
         target_hafalan, materi_fokus, is_published, created_by, updated_at
       )
       VALUES ($1, $2, $3, $4, $5::date, $6::date, $7, $8, TRUE, $9, NOW())
       ON CONFLICT (batch_id, week_number)
       DO UPDATE SET
         title = EXCLUDED.title,
         phase = EXCLUDED.phase,
         start_date = EXCLUDED.start_date,
         end_date = EXCLUDED.end_date,
         target_hafalan = EXCLUDED.target_hafalan,
         materi_fokus = EXCLUDED.materi_fokus,
         is_published = TRUE,
         updated_at = NOW()
       RETURNING id, batch_id, week_number, title, phase,
                 to_char(start_date, 'YYYY-MM-DD') AS start_date,
                 to_char(end_date, 'YYYY-MM-DD') AS end_date,
                 target_hafalan, materi_fokus, notes, is_published`,
      [
        batchId,
        item.week_number,
        item.title,
        item.phase,
        startDate,
        endDate,
        item.target_hafalan,
        item.materi_fokus,
        createdBy,
      ]
    );

    if (row) saved.push(row);
  }

  return saved;
}
