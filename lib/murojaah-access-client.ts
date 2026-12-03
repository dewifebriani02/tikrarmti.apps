// Helper akses Murojaah 40x yang aman dipakai di klien (tanpa akses database).
import { extractRoles } from '@/lib/roles';

// Role yang selalu boleh mengakses Murojaah 40x / Murojaah Warrior.
export const MUROJAAH_ALLOWED_ROLES = [
  'super_admin',
  'admin',
  'musyrifah',
  'muallimah',
  'roisah',
  'raisah',
  'thalibah',
];

export function hasMurojaahRole(roles: string[] | string | null | undefined): boolean {
  return extractRoles(roles).some((r) => MUROJAAH_ALLOWED_ROLES.includes(r));
}
