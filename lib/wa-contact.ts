import { query } from '@/lib/db';

export {
  MTI_WA_DIGITS,
  MTI_WA_DISPLAY,
  MTI_WA_RAW_LOCAL,
  MTI_WA_E164,
  MTI_WA_E164_COMPACT,
  MTI_WA_CONTACT_NAME,
  MTI_WA_LINK,
  MTI_WA_GREET_TEXT,
  MTI_WA_GREET_LINK,
  MTI_WA_VCF_PATH,
} from '@/lib/wa-contact-constants';

let columnEnsured = false;

/** users.wa_contact_saved_at: waktu user mengonfirmasi sudah menyimpan nomor MTI (NULL = belum). */
export async function ensureWaContactColumn(): Promise<void> {
  if (columnEnsured) return;
  await query(`ALTER TABLE public.users ADD COLUMN IF NOT EXISTS wa_contact_saved_at TIMESTAMPTZ NULL`);
  columnEnsured = true;
}
