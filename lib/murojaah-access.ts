// Akses Murojaah 40x / Murojaah Warrior.
// Sementara hanya untuk thalibah resmi (sudah diterima/aktif), alumni, dan muallimah (serta staf/admin).
// Pengguna umum (akun baru / pendaftar yang masih pending seleksi, walau kolom users.role = 'thalibah')
// disembunyikan sampai alur pembayaran infaq Rp25.000 siap.

import { queryOne } from '@/lib/db';
import { hasMurojaahRole } from '@/lib/murojaah-access-client';

/**
 * Cek sisi server:
 * 1) Role staf/pengajar/raisah/admin, ATAU
 * 2) Thalibah aktif / alumni resmi (pendaftaran disetujui/lulus, anggota halaqah, atau daftar ulang disetujui).
 */
export async function canAccessMurojaah40x(user: {
  id: string;
  role?: string | null;
  roles?: string[] | null;
}): Promise<boolean> {
  const roles = [...(user.roles || []), ...(user.role ? [user.role] : [])];
  if (hasMurojaahRole(roles)) return true;

  const officialMember = await queryOne(
    `SELECT 1 AS ok
     WHERE EXISTS (
       SELECT 1
       FROM pendaftaran_tikrar_tahfidz p
       WHERE p.user_id = $1
         AND p.status IN ('approved', 'graduated')
     )
     OR EXISTS (
       SELECT 1
       FROM pendaftaran_tikrar_tahfidz p
       JOIN batches b ON b.id = p.batch_id
       WHERE p.user_id = $1
         AND p.selection_status IN ('approved', 'selected', 'passed')
         AND (b.status IN ('closed', 'ongoing') OR (b.end_date IS NOT NULL AND b.end_date < NOW()))
     )
     OR EXISTS (
       SELECT 1
       FROM halaqah_students hs
       WHERE hs.thalibah_id = $1
         AND hs.status IN ('active', 'graduated')
     )
     OR EXISTS (
       SELECT 1
       FROM daftar_ulang_submissions du
       WHERE du.user_id = $1
         AND du.status = 'approved'
     )`,
    [user.id]
  );

  return Boolean(officialMember);
}

export const MUROJAAH_RESTRICTED_MESSAGE =
  "Muraja'ah 40x saat ini khusus untuk thalibah, alumni, dan muallimah MTI.";
