// Akses Murojaah 40x / Murojaah Warrior.
// Sementara hanya untuk thalibah, alumni, dan muallimah (serta staf/admin).
// Pengguna umum (calon thalibah tanpa riwayat program) disembunyikan sampai
// alur pembayaran infaq Rp25.000 siap.

import { queryOne } from '@/lib/db';
import { hasMurojaahRole } from '@/lib/murojaah-access-client';

/** Cek sisi server: role, lalu riwayat alumni (pernah diterima/lulus di batch yang sudah berjalan/berakhir). */
export async function canAccessMurojaah40x(user: {
  id: string;
  role?: string | null;
  roles?: string[] | null;
}): Promise<boolean> {
  const roles = [...(user.roles || []), ...(user.role ? [user.role] : [])];
  if (hasMurojaahRole(roles)) return true;

  const alumniReg = await queryOne(
    `SELECT p.id
     FROM pendaftaran_tikrar_tahfidz p
     JOIN batches b ON b.id = p.batch_id
     WHERE p.user_id = $1
       AND (p.status IN ('approved', 'graduated') OR p.selection_status IN ('approved', 'selected'))
       AND (b.status IN ('closed', 'ongoing') OR (b.end_date IS NOT NULL AND b.end_date < NOW()))
     LIMIT 1`,
    [user.id]
  );
  return Boolean(alumniReg);
}

export const MUROJAAH_RESTRICTED_MESSAGE =
  "Muraja'ah 40x saat ini khusus untuk thalibah, alumni, dan muallimah MTI.";
