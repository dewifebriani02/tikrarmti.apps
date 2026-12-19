import { withAhad } from '@/lib/utils/day-name';
import { query, queryOne } from '@/lib/db';

export const ALUMNI_ACCESS_SETTING_KEY = 'alumni_registration_window';

export interface AlumniRegistrationWindow {
  enabled: boolean;
  batch_id: string | null;
  batch_name?: string | null;
  opened_at: string | null;
  expires_at: string | null;
  duration_hours: number;
  opened_by: string | null;
  opened_by_name?: string | null;
}

export interface AlumniAccessEvaluation {
  window: AlumniRegistrationWindow | null;
  isWindowActive: boolean;
  remainingSeconds: number;
  expiresAtWib: string | null;
  isAlumni: boolean;
  isAllowedByAlumniWindow: boolean;
}

export function formatWibDateTime(isoStr?: string | null): string | null {
  if (!isoStr) return null;
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return null;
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

export function isWindowCurrentlyActive(
  win: AlumniRegistrationWindow | null,
  targetBatchId?: string | null
): boolean {
  if (!win || !win.enabled || !win.expires_at) return false;
  const expiresMs = new Date(win.expires_at).getTime();
  if (!Number.isFinite(expiresMs) || expiresMs <= Date.now()) return false;
  if (targetBatchId && win.batch_id && win.batch_id !== targetBatchId) return false;
  return true;
}

type DateLike = string | Date | null | undefined;

// registration_*_date are `timestamptz` columns: on the server node-pg returns them as
// Date objects, while the browser receives ISO strings. Normalize both to the same
// ISO string so server and client agree on the WIB day boundary.
function toDateString(value: DateLike): string | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value.toISOString() : null;
  }
  return String(value);
}

export function isBatchRegistrationOpenForPublic(batch: {
  status?: string | null;
  registration_start_date?: DateLike;
  registration_end_date?: DateLike;
} | null | undefined): boolean {
  if (!batch) return false;
  if (batch.status === 'closed' || batch.status === 'completed') return false;

  const now = new Date();
  const parseEndWib = (value: DateLike) => {
    const dateStr = toDateString(value);
    if (!dateStr) return null;
    const match = dateStr.match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? new Date(`${match[1]}T23:59:59+07:00`) : new Date(dateStr);
  };
  const parseStartWib = (value: DateLike) => {
    const dateStr = toDateString(value);
    if (!dateStr) return null;
    const match = dateStr.match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? new Date(`${match[1]}T00:00:00+07:00`) : new Date(dateStr);
  };

  const regStart = parseStartWib(batch.registration_start_date);
  const regEnd = parseEndWib(batch.registration_end_date);

  if (regEnd) {
    if (regStart) {
      return now >= regStart && now <= regEnd;
    }
    return now <= regEnd;
  }

  return batch.status === 'open';
}

export async function getAlumniRegistrationWindow(): Promise<AlumniRegistrationWindow | null> {
  try {
    const row = await queryOne(
      'SELECT value FROM system_settings WHERE key = $1',
      [ALUMNI_ACCESS_SETTING_KEY]
    );
    if (!row?.value) return null;
    const parsed =
      typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
    if (!parsed || typeof parsed !== 'object') return null;

    return {
      enabled: Boolean(parsed.enabled),
      batch_id: parsed.batch_id || null,
      batch_name: parsed.batch_name || null,
      opened_at: parsed.opened_at || null,
      expires_at: parsed.expires_at || null,
      duration_hours: Number(parsed.duration_hours) || 24,
      opened_by: parsed.opened_by || null,
      opened_by_name: parsed.opened_by_name || null,
    };
  } catch (err) {
    console.error('[AlumniAccess] Failed reading alumni_registration_window:', err);
    return null;
  }
}

export async function saveAlumniRegistrationWindow(
  win: AlumniRegistrationWindow
): Promise<AlumniRegistrationWindow> {
  await query(
    `INSERT INTO system_settings (key, value, updated_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [ALUMNI_ACCESS_SETTING_KEY, JSON.stringify(win)]
  );
  return win;
}

export async function isUserAlumniForBatch(
  userId: string,
  targetBatchId?: string | null
): Promise<boolean> {
  if (!userId) return false;

  try {
    const params: any[] = [userId];
    const batchClausePtt = targetBatchId ? 'AND ptt.batch_id != $2' : '';
    const batchClauseDu = targetBatchId ? 'AND du.batch_id != $2' : '';
    if (targetBatchId) params.push(targetBatchId);

    const row = await queryOne(
      `SELECT (
         EXISTS (
           SELECT 1 FROM pendaftaran_tikrar_tahfidz ptt
           WHERE ptt.user_id = $1
             ${batchClausePtt}
             AND ptt.status = 'approved'
             AND ptt.selection_status = 'selected'
         )
         OR EXISTS (
           SELECT 1 FROM daftar_ulang_submissions du
           WHERE du.user_id = $1
             ${batchClauseDu}
             AND du.status IN ('submitted', 'approved')
         )
       ) AS is_alumni`,
      params
    );

    return Boolean(row?.is_alumni);
  } catch (err) {
    console.error('[AlumniAccess] Failed checking alumni status:', err);
    return false;
  }
}

export async function evaluateUserAlumniAccess(
  userId?: string | null,
  targetBatchId?: string | null
): Promise<AlumniAccessEvaluation> {
  const win = await getAlumniRegistrationWindow();
  const isWindowActive = isWindowCurrentlyActive(win, targetBatchId);
  const remainingSeconds =
    isWindowActive && win?.expires_at
      ? Math.max(0, Math.floor((new Date(win.expires_at).getTime() - Date.now()) / 1000))
      : 0;

  const effectiveBatchId = targetBatchId || win?.batch_id || null;
  const isAlumni = userId ? await isUserAlumniForBatch(userId, effectiveBatchId) : false;

  return {
    window: win,
    isWindowActive,
    remainingSeconds,
    expiresAtWib: isWindowActive && win?.expires_at ? formatWibDateTime(win.expires_at) : null,
    isAlumni,
    isAllowedByAlumniWindow: isWindowActive && isAlumni,
  };
}
