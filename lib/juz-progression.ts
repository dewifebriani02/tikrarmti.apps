/**
 * Pure domain utilities for MTI Juz Progression, Teaching Eligibility (#8 & #9),
 * Juz 30 Completion Gate (#6), and Special Halaqah Detection (#5).
 *
 * Confirmed MTI Domain Rules:
 * 1. "Selesai Juz X di MTI":
 *    - Lulus gabungan (XA + XB, misal 30A + 30B), ATAU
 *    - Sudah pernah lulus dengan nilai minimal 80 pada ujian tulisan 1 juz penuh pada juz tersebut.
 * 2. Hierarki Juz MTI:
 *    - Juz 30 adalah dasar (basic) — wajib lulus Juz 30 dulu sebagai basic.
 *    - Setelah Juz 30 terdapat 2 jalur yang SETARA (paralel):
 *      • Jalur Belakang: 29 → 28 → 27 → 26 → ... → 16 (nomor juz makin kecil = makin tinggi)
 *      • Jalur Depan   :  1 →  2 →  3 →  4 → ... → 15 (nomor juz makin besar = makin tinggi)
 * 3. Syarat Mengajar Juz X bagi Alumni:
 *    - Sudah selesai Juz X di MTI, ATAU
 *    - Sedang aktif menjalankan program Juz yang lebih tinggi di MTI:
 *      • Untuk Juz 30: sedang di Juz 29 dst (Jalur Belakang) ATAU Juz 1 dst (Jalur Depan).
 *      • Untuk Juz 29: sedang di Juz 28, 27, 26... (lebih tinggi di Jalur Belakang).
 *      • Untuk Juz 1 : sedang di Juz 2, 3, 4... (lebih tinggi di Jalur Depan).
 *      • Begitu seterusnya.
 */

export type JuzTrack = 'base' | 'back' | 'front';

export interface ParsedJuzCode {
  juzNumber: number;
  part: 'A' | 'B' | 'FULL';
  raw: string;
}

export interface TeachingJuzEligibilityResult {
  juzNumber: number;
  eligible: boolean;
  reason: string;
  via?: 'admin' | 'non_alumni_senior' | 'completed_juz' | 'active_higher_juz';
}

export const FULL_JUZ_WRITTEN_EXAM_PASS_SCORE = 80;

/**
 * Parse strings like '30A', '30B', '30', 'Juz 29A', '29 A', '1B', '2' into structured form.
 */
export function parseJuzCode(raw?: string | null): ParsedJuzCode | null {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return null;

  // Match optional "JUZ" prefix, number 1-30, optional A/B suffix
  const match = cleaned.match(/^(?:JUZ\s*)?(\d{1,2})\s*([AB])?$/);
  if (match) {
    const juzNumber = parseInt(match[1], 10);
    if (juzNumber < 1 || juzNumber > 30) return null;
    const part = (match[2] as 'A' | 'B' | undefined) || 'FULL';
    return { juzNumber, part, raw: cleaned };
  }

  // Fallback: extract first number + optional trailing A/B
  const numMatch = cleaned.match(/\b(\d{1,2})([AB])?\b/);
  if (!numMatch) return null;
  const juzNumber = parseInt(numMatch[1], 10);
  if (juzNumber < 1 || juzNumber > 30) return null;
  const part = (numMatch[2] as 'A' | 'B' | undefined) || 'FULL';
  return { juzNumber, part, raw: cleaned };
}

/**
 * Determine which MTI progression track a juz belongs to.
 * - 30: base (basic foundation)
 * - 16..29: back track (29 -> 28 -> 27 -> ... -> 16)
 * - 1..15: front track (1 -> 2 -> 3 -> ... -> 15)
 */
export function getJuzTrack(juzNumber: number): JuzTrack {
  if (juzNumber === 30) return 'base';
  if (juzNumber >= 16 && juzNumber <= 29) return 'back';
  return 'front';
}

/**
 * Returns true if `activeJuz` is STRICTLY higher than `targetJuz` in MTI's curriculum hierarchy.
 *
 * - Target 30: any active juz in 29..16 (back track) OR 1..15 (front track) is strictly higher.
 * - Target in back track (29..16): strictly higher means activeJuz is in back track AND activeJuz < targetJuz.
 * - Target in front track (1..15): strictly higher means activeJuz is in front track AND activeJuz > targetJuz.
 *
 * Note: Back track and Front track are equal/parallel, so Juz 1 is NOT higher than Juz 29 and vice versa.
 */
export function isJuzStrictlyHigher(activeJuz: number, targetJuz: number): boolean {
  if (activeJuz < 1 || activeJuz > 30 || targetJuz < 1 || targetJuz > 30) return false;
  if (activeJuz === targetJuz) return false;

  if (targetJuz === 30) {
    return activeJuz >= 1 && activeJuz <= 29;
  }

  const targetTrack = getJuzTrack(targetJuz);
  const activeTrack = getJuzTrack(activeJuz);

  if (targetTrack !== activeTrack) {
    return false;
  }

  if (targetTrack === 'back') {
    // 29 -> 28 -> 27 -> ... -> 16
    return activeJuz < targetJuz;
  }

  // Front track: 1 -> 2 -> 3 -> ... -> 15
  return activeJuz > targetJuz;
}

/**
 * Compute full completed juz numbers from half-parts and full-juz completions.
 * A juz N is completed if:
 *  - it is in `fullCompletedJuzs` (e.g., full-juz written exam >= 80 or full-juz certificate), OR
 *  - BOTH `${N}A` AND `${N}B` exist in `completedHalfParts`.
 */
export function computeCompletedJuzNumbers(input: {
  completedHalfParts: Iterable<string>;
  fullCompletedJuzs: Iterable<number>;
}): number[] {
  const halfSet = new Set<string>();
  for (const code of Array.from(input.completedHalfParts)) {
    const parsed = parseJuzCode(code);
    if (parsed && (parsed.part === 'A' || parsed.part === 'B')) {
      halfSet.add(`${parsed.juzNumber}${parsed.part}`);
    }
  }

  const completed = new Set<number>();
  for (const n of Array.from(input.fullCompletedJuzs)) {
    if (Number.isInteger(n) && n >= 1 && n <= 30) {
      completed.add(n);
    }
  }

  for (let n = 1; n <= 30; n++) {
    if (halfSet.has(`${n}A`) && halfSet.has(`${n}B`)) {
      completed.add(n);
    }
  }

  return Array.from(completed).sort((a, b) => a - b);
}

/**
 * Evaluate whether a user is eligible to teach a specific Juz number (1..30)
 * in Tikrar Tahfidz (#8 & #9).
 */
export function evaluateTeachingJuzEligibility(
  targetJuz: number,
  params: {
    isAdmin?: boolean;
    isAlumni: boolean;
    isRegisteredMuallimahRole?: boolean;
    completedJuzs: number[];
    activeJuzs: number[];
  }
): TeachingJuzEligibilityResult {
  if (params.isAdmin) {
    return {
      juzNumber: targetJuz,
      eligible: true,
      via: 'admin',
      reason: 'Akses Admin',
    };
  }

  // Non-alumni senior Mu'allimah (external ustadzah already registered as muallimah, not MTI alumni)
  if (!params.isAlumni && params.isRegisteredMuallimahRole) {
    return {
      juzNumber: targetJuz,
      eligible: true,
      via: 'non_alumni_senior',
      reason: "Mu'allimah Senior Terdaftar (Non-Alumni)",
    };
  }

  const completedSet = new Set(params.completedJuzs);
  const activeHigherJuz = params.activeJuzs.find((active) => isJuzStrictlyHigher(active, targetJuz));

  if (completedSet.has(targetJuz)) {
    return {
      juzNumber: targetJuz,
      eligible: true,
      via: 'completed_juz',
      reason: `Sudah menyelesaikan Juz ${targetJuz} di MTI`,
    };
  }

  if (activeHigherJuz !== undefined) {
    return {
      juzNumber: targetJuz,
      eligible: true,
      via: 'active_higher_juz',
      reason: `Sedang menjalankan program Juz ${activeHigherJuz} (lebih tinggi dari Juz ${targetJuz})`,
    };
  }

  // Construct clear domain explanation
  if (targetJuz === 30) {
    return {
      juzNumber: targetJuz,
      eligible: false,
      reason:
        'Syarat mengajar Juz 30: harus sudah selesai Juz 30 di MTI (lulus gabungan 30A+30B atau ujian tulisan 1 juz penuh nilai ≥ 80) atau sedang menjalankan program Juz 29 dst / Juz 1 dst.',
    };
  }

  const track = getJuzTrack(targetJuz);
  const higherExample =
    track === 'back'
      ? `Juz ${targetJuz - 1} dst`
      : `Juz ${targetJuz + 1} dst`;

  return {
    juzNumber: targetJuz,
    eligible: false,
    reason: `Syarat mengajar Juz ${targetJuz}: harus sudah selesai Juz ${targetJuz} di MTI (lulus gabungan ${targetJuz}A+${targetJuz}B atau ujian tulisan 1 juz penuh nilai ≥ 80) atau sedang menjalankan program ${higherExample}.`,
  };
}

/**
 * Detect whether a halaqah name represents the special Halaqah 'Mu'allimah Tikrar Tahfidz' (#5)
 * which must ONLY appear for registered Mu'allimah who are NOT Alumni.
 */
export function isMuallimahTikrarHalaqahName(name?: string | null): boolean {
  if (!name || typeof name !== 'string') return false;
  const normalized = name
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return normalized.includes('muallimah tikrar tahfidz');
}
