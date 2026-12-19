/**
 * MTI writes Sunday as "Ahad", never "Minggu". The id-ID locale of Intl/toLocale*
 * always produces "Minggu" (long) / "Min" (short), so pass any weekday-formatted
 * string through this before showing or sending it.
 */
export function withAhad(text: string): string {
  return text
    .replace(/Minggu/g, 'Ahad')
    .replace(/MINGGU/g, 'AHAD')
    .replace(/\bMin\b/g, 'Ahd');
}
