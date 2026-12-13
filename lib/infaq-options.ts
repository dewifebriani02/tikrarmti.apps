/**
 * Shared helpers for Tikrar / Pra-Tikrar monthly infaq preset options and validation.
 * Prevents invalid low custom values (such as Rp 10.000) while allowing admins
 * to manage the preset nominal options from Pengaturan Formulir Pendaftaran.
 */

export const DEFAULT_INFAQ_PRESETS = ['25.000', '50.000', '100.000'] as const;
export const MIN_INFAQ_AMOUNT = 25_000;
export const MIN_CUSTOM_INFAQ_AMOUNT = 100_000;

export function parseInfaqNumeric(value: string | number | null | undefined): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.floor(value) : 0;
  }
  if (!value) return 0;
  const digits = String(value).replace(/\D/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatInfaqAmount(value: string | number): string {
  const num = parseInfaqNumeric(value);
  if (num <= 0) return '';
  return String(num).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export interface InfaqOptionEntry {
  label: string;
  value: string;
}

/**
 * Extracts preset nominal strings (formatted with dot separators, e.g. '25.000')
 * from a registration question's `options` JSON column.
 * Supports `{ label, value }` objects or plain strings; falls back to defaults.
 */
export function getInfaqPresetsFromOptions(options: unknown): string[] {
  let rawList: unknown = options;
  if (typeof rawList === 'string') {
    try {
      rawList = JSON.parse(rawList);
    } catch {
      rawList = null;
    }
  }

  if (!Array.isArray(rawList) || rawList.length === 0) {
    return [...DEFAULT_INFAQ_PRESETS];
  }

  const seen = new Set<number>();
  const presets: string[] = [];

  for (const item of rawList) {
    const rawVal =
      typeof item === 'string' || typeof item === 'number'
        ? String(item)
        : item && typeof item === 'object'
        ? String((item as any).value ?? (item as any).label ?? '')
        : '';

    const numeric = parseInfaqNumeric(rawVal);
    if (numeric >= MIN_INFAQ_AMOUNT && !seen.has(numeric)) {
      seen.add(numeric);
      presets.push(formatInfaqAmount(numeric));
    }
  }

  return presets.length > 0 ? presets : [...DEFAULT_INFAQ_PRESETS];
}

export function buildDefaultInfaqOptionEntries(): InfaqOptionEntry[] {
  return DEFAULT_INFAQ_PRESETS.map((val) => ({
    label: `Rp ${val}`,
    value: val,
  }));
}

export function isPresetInfaqAmount(amount: string, presets: string[]): boolean {
  const numeric = parseInfaqNumeric(amount);
  if (numeric <= 0) return false;
  return presets.some((preset) => parseInfaqNumeric(preset) === numeric);
}

export function validateInfaqAmount(
  amount: string | null | undefined,
  presets: string[] = [...DEFAULT_INFAQ_PRESETS]
): { valid: boolean; normalized: string; error?: string } {
  const activePresets = presets.length > 0 ? presets : [...DEFAULT_INFAQ_PRESETS];
  const numeric = parseInfaqNumeric(amount);

  if (numeric <= 0) {
    return {
      valid: false,
      normalized: '',
      error: 'Pilih atau masukkan nominal infaq bulanan terlebih dahulu.',
    };
  }

  const matchedPreset = activePresets.find((preset) => parseInfaqNumeric(preset) === numeric);
  if (matchedPreset) {
    return {
      valid: true,
      normalized: formatInfaqAmount(matchedPreset),
    };
  }

  const presetLabel = activePresets.map((p) => `Rp ${p}`).join(' / ');
  const minCustom = Math.max(
    MIN_CUSTOM_INFAQ_AMOUNT,
    ...activePresets.map((p) => parseInfaqNumeric(p))
  );

  if (numeric < MIN_INFAQ_AMOUNT || numeric < minCustom) {
    return {
      valid: false,
      normalized: formatInfaqAmount(numeric),
      error: `Nominal infaq lainnya minimal Rp ${formatInfaqAmount(minCustom)} (atau pilih opsi ${presetLabel}).`,
    };
  }

  return {
    valid: true,
    normalized: formatInfaqAmount(numeric),
  };
}
