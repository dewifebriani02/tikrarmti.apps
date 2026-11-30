// Helper: resolve the juz that should drive the final (written) exam.
//
// The juz chosen at registration (pendaftaran_tikrar_tahfidz.chosen_juz) can be
// changed by the thalibah during daftar ulang, which is stored in
// daftar_ulang_submissions.confirmed_chosen_juz. The final exam must follow the
// daftar ulang choice and fall back to the registration value when there is none.

export async function getEffectiveChosenJuz(
  supabaseAdmin: any,
  userId: string,
  registration: { id: string; chosen_juz?: string | null }
): Promise<string> {
  const fallback = registration.chosen_juz || '';

  try {
    const { data } = await supabaseAdmin
      .from('daftar_ulang_submissions')
      .select('confirmed_chosen_juz')
      .eq('user_id', userId)
      .eq('registration_id', registration.id)
      .maybeSingle();

    const confirmed = typeof data?.confirmed_chosen_juz === 'string' ? data.confirmed_chosen_juz.trim() : '';
    return confirmed || fallback;
  } catch {
    return fallback;
  }
}
