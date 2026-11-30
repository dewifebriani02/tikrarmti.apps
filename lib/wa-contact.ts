import { query } from '@/lib/db';

// Nomor WhatsApp resmi MTI yang mengirim pesan sistem (WatZap).
// Peserta/calon peserta harus menyimpannya di kontak agar pesan tidak dianggap spam/diblokir.
export const MTI_WA_DIGITS = '628138884240';
export const MTI_WA_DISPLAY = '0813-8888-4240';
export const MTI_WA_LINK = `https://wa.me/${MTI_WA_DIGITS}`;

let columnEnsured = false;

/** users.wa_contact_saved_at: waktu user mengonfirmasi sudah menyimpan nomor MTI (NULL = belum). */
export async function ensureWaContactColumn(): Promise<void> {
  if (columnEnsured) return;
  await query(`ALTER TABLE public.users ADD COLUMN IF NOT EXISTS wa_contact_saved_at TIMESTAMPTZ NULL`);
  columnEnsured = true;
}
