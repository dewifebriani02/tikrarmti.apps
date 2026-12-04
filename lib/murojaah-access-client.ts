// Helper akses Murojaah 40x yang aman dipakai di klien (tanpa akses database).
import { extractRoles } from '@/lib/roles';

// Role staf/pengajar/ketua kelas yang selalu boleh mengakses Murojaah 40x / Murojaah Warrior.
// Catatan: 'thalibah' TIDAK dimasukkan di sini karena endpoint registrasi publik (/api/auth/register)
// memberi role default 'thalibah' ke semua akun umum baru. Kelayakan thalibah aktif & alumni
// diverifikasi di server lewat riwayat kepesertaan resmi (canAccessMurojaah).
export const MUROJAAH_ALLOWED_ROLES = [
  'super_admin',
  'admin',
  'musyrifah',
  'muallimah',
  'roisah',
  'raisah',
];

export function hasMurojaahRole(roles: string[] | string | null | undefined): boolean {
  return extractRoles(roles).some((r) => MUROJAAH_ALLOWED_ROLES.includes(r));
}

export function canShowMurojaahClient(
  user?: {
    roles?: string[] | null;
    role?: string | null;
    primaryRole?: string | null;
    canAccessMurojaah?: boolean;
  } | null,
  activePersona?: string | null
): boolean {
  if (!user) return false;
  if (activePersona === 'calon_thalibah') return false;
  if (typeof user.canAccessMurojaah === 'boolean') {
    return user.canAccessMurojaah;
  }
  const combinedRoles = [
    ...(user.roles || []),
    ...(user.role ? [user.role] : []),
    ...(user.primaryRole ? [user.primaryRole] : []),
  ];
  return hasMurojaahRole(combinedRoles);
}
