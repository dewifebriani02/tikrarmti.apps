import { query, queryOne } from '@/lib/db';
import { getPrimaryRole } from '@/lib/roles';

const STAFF_ROLES = new Set([
  'super_admin',
  'admin',
  'roisah',
  'raisah',
  'musyrifah',
  'muallimah',
  'pengurus',
]);

const ALLOWED_DB_ROLES = new Set([
  'super_admin',
  'admin',
  'musyrifah',
  'raisah',
  'roisah',
  'muallimah',
  'thalibah',
  'calon_thalibah',
  'pengurus',
]);

interface UserRoleRow {
  id: string;
  role: string | null;
  roles: string[] | null;
}

export function hasStaffRole(user: { role?: string | null; roles?: string[] | null }): boolean {
  if (user.role && STAFF_ROLES.has(user.role)) return true;
  if (Array.isArray(user.roles) && user.roles.some((r) => STAFF_ROLES.has(r))) return true;
  return false;
}

/**
 * Mengecek apakah user memiliki riwayat resmi sebagai thalibah / alumni MTI
 * (daftar ulang disetujui, anggota halaqah aktif/lulus, Pra-Tikrar disetujui,
 * atau sudah resmi diterima di batch ongoing/closed sebelumnya).
 */
export async function hasOfficialThalibahHistory(
  userId: string,
  excludeBatchId?: string | null
): Promise<boolean> {
  const row = await queryOne(
    `SELECT 1 AS ok
     WHERE EXISTS (
       SELECT 1
       FROM daftar_ulang_submissions du
       WHERE du.user_id = $1
         AND du.status = 'approved'
     )
     OR EXISTS (
       SELECT 1
       FROM halaqah_students hs
       WHERE hs.thalibah_id = $1
         AND hs.status IN ('active', 'graduated')
     )
     OR EXISTS (
       SELECT 1
       FROM pendaftaran_tikrar_tahfidz p
       LEFT JOIN batches b ON b.id = p.batch_id
       WHERE p.user_id = $1
         AND ($2::uuid IS NULL OR p.batch_id != $2::uuid)
         AND (
           p.status = 'graduated'
           OR p.selection_status = 'passed'
           OR (p.status = 'approved' AND p.selection_status = 'waitlist')
           OR (
             COALESCE(b.status, '') IN ('ongoing', 'closed')
             AND (
               p.status = 'approved'
               OR p.selection_status IN ('selected', 'waitlist', 'passed')
             )
           )
         )
     )`,
    [userId, excludeBatchId || null]
  );

  return Boolean(row);
}

/**
 * Dipanggil saat user mendaftar batch baru (Tikrar Tahfidz / Pra-Tikrar).
 * Jika user BUKAN staf dan BELUM pernah resmi menjadi thalibah/alumni di batch sebelumnya,
 * pastikan role dikembalikan ke `calon_thalibah` sampai lulus Daftar Ulang / ditempatkan di Pra-Tikrar.
 */
export async function ensureCalonThalibahIfUnapproved(
  userId: string,
  currentBatchId?: string | null
): Promise<boolean> {
  const user = await queryOne<UserRoleRow>(
    'SELECT id, role, roles FROM users WHERE id = $1',
    [userId]
  );
  if (!user) return false;
  if (hasStaffRole(user)) return false;

  const isOfficial = await hasOfficialThalibahHistory(userId, currentBatchId);
  if (isOfficial) return false;

  const currentRoles = Array.isArray(user.roles) ? user.roles : [];
  if (
    user.role === 'calon_thalibah' &&
    currentRoles.length === 1 &&
    currentRoles[0] === 'calon_thalibah'
  ) {
    return false;
  }

  await query(
    `UPDATE users
     SET role = 'calon_thalibah',
         roles = ARRAY['calon_thalibah']::text[],
         updated_at = NOW()
     WHERE id = $1`,
    [userId]
  );

  return true;
}

/**
 * Meng-upgrade `calon_thalibah` menjadi `thalibah` resmi tanpa menghapus role staf
 * (muallimah, musyrifah, raisah, admin, dll.) jika user memiliki multi-role.
 * Trigger database `trg_assign_nit_users` otomatis menerbitkan NIT jika belum ada.
 */
export async function upgradeUserToThalibah(userId: string): Promise<boolean> {
  const user = await queryOne<UserRoleRow>(
    'SELECT id, role, roles FROM users WHERE id = $1',
    [userId]
  );
  if (!user) return false;

  const rawRoles = [
    ...(Array.isArray(user.roles) ? user.roles : []),
    ...(user.role ? [user.role] : []),
  ];

  const newRoles = Array.from(
    new Set(
      rawRoles
        .filter((r) => ALLOWED_DB_ROLES.has(r) && r !== 'calon_thalibah')
        .concat('thalibah')
    )
  );

  const newPrimaryRole = getPrimaryRole(newRoles);
  const currentRoles = Array.isArray(user.roles) ? user.roles : [];
  const rolesUnchanged =
    user.role === newPrimaryRole &&
    currentRoles.length === newRoles.length &&
    newRoles.every((r) => currentRoles.includes(r));

  if (rolesUnchanged) return false;

  await query(
    `UPDATE users
     SET role = $1,
         roles = $2::text[],
         updated_at = NOW()
     WHERE id = $3`,
    [newPrimaryRole, newRoles, userId]
  );

  return true;
}

/**
 * Meng-upgrade seluruh pemilik registrasi (mis. saat ditempatkan ke Pra-Tikrar / waitlist).
 */
export async function upgradeRegistrationsUsersToThalibah(
  registrationIds: string[]
): Promise<number> {
  if (!registrationIds || registrationIds.length === 0) return 0;

  const { rows } = await query<{ user_id: string }>(
    `SELECT DISTINCT user_id
     FROM pendaftaran_tikrar_tahfidz
     WHERE id = ANY($1::uuid[])
       AND user_id IS NOT NULL`,
    [registrationIds]
  );

  let upgradedCount = 0;
  for (const row of rows) {
    const changed = await upgradeUserToThalibah(row.user_id);
    if (changed) upgradedCount++;
  }

  return upgradedCount;
}
