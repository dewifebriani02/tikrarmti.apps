import { execFile } from 'child_process';
import { mkdir, readFile, stat, unlink, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join, resolve, sep } from 'path';
import { promisify } from 'util';
import { randomUUID } from 'crypto';
import { GoogleGenerativeAI, SchemaType, type ResponseSchema } from '@google/generative-ai';
import { unwrapAudioBytes } from '@/lib/audio-playback';

const execFileAsync = promisify(execFile);

const UPLOAD_DIR = resolve(process.env.UPLOAD_DIR || join(process.cwd(), 'public', 'uploads'));
const MAX_AUDIO_BYTES = 25 * 1024 * 1024; // 25 MB inline audio cap
const FFMPEG_BIN = process.env.FFMPEG_PATH?.trim() || 'ffmpeg';
const PRODUCTION_HOSTS = ['markaztikrar.id', 'www.markaztikrar.id'];

// Fast multimodal flash-lite (~5-7s per VN, validated on 218 Batch 4 VNs) with full flash fallbacks
const ORAL_AI_MODEL_CANDIDATES = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
  'gemini-2.5-flash',
];

const EXT_TO_GEMINI_MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  opus: 'audio/ogg',
  wav: 'audio/wav',
  webm: 'audio/webm',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  amr: 'audio/amr',
  '3gp': 'audio/3gpp',
};

export type AudioQualityType = 'clear' | 'noisy' | 'low_volume' | 'unintelligible';
export type CompletenessType = 'complete' | 'partial' | 'wrong_verse' | 'empty';
export type FluencyType = 'fluent' | 'minor_hesitation' | 'halting';

export interface OralAiDraftResult {
  errors: {
    makhraj: number;
    sifat: number;
    mad: number;
    ghunnah: number;
    harakat: number;
    itmamul_harakat: number;
  };
  calculated_score: number;
  recommended_status: 'pass' | 'fail';
  audio_quality: AudioQualityType;
  completeness: CompletenessType;
  fluency: FluencyType;
  highlights: string[];
  draft_notes: string;
  needs_extra_review: boolean;
  model_used: string;
}

interface RawGeminiOralDraft {
  audio_quality?: string;
  completeness?: string;
  fluency?: string;
  makhraj_errors?: unknown;
  sifat_errors?: unknown;
  mad_errors?: unknown;
  ghunnah_errors?: unknown;
  harakat_errors?: unknown;
  itmamul_harakat_errors?: unknown;
  highlights?: unknown;
  draft_notes_for_thalibah?: unknown;
}

export class OralAiCopilotError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'OralAiCopilotError';
    this.statusCode = statusCode;
  }
}

function getAllowedHosts(appUrl: string): Set<string> {
  const hosts = new Set<string>(PRODUCTION_HOSTS);
  try {
    hosts.add(new URL(appUrl).host);
  } catch {
    // ignore malformed URL
  }
  if (process.env.NODE_ENV !== 'production') {
    hosts.add('localhost:3000');
    hosts.add('localhost');
  }
  return hosts;
}

function clampCategoryError(val: unknown): number {
  const parsed = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.min(5, Math.round(parsed)));
}

export function computeFormulaScore(errors: OralAiDraftResult['errors']): number {
  const pointsPerCategory = 100 / 6;
  const penaltyPerError = pointsPerCategory / 5;
  const keys: Array<keyof OralAiDraftResult['errors']> = [
    'makhraj',
    'sifat',
    'mad',
    'ghunnah',
    'harakat',
    'itmamul_harakat',
  ];

  const total = keys.reduce((sum, key) => {
    const count = errors[key];
    if (count >= 5) return sum;
    return sum + Math.max(0, pointsPerCategory - count * penaltyPerError);
  }, 0);

  return Math.round(total * 100) / 100;
}

async function transcodeBufferToMp3(sourceBytes: Uint8Array): Promise<Uint8Array | null> {
  const workDir = join(tmpdir(), 'mti-oral-ai-transcode');
  await mkdir(workDir, { recursive: true });
  const id = randomUUID();
  const inPath = join(workDir, `${id}.input`);
  const outPath = join(workDir, `${id}.mp3`);

  try {
    await writeFile(inPath, sourceBytes);
    await execFileAsync(
      FFMPEG_BIN,
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-i',
        inPath,
        '-vn',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '96k',
        '-ar',
        '44100',
        '-ac',
        '1',
        outPath,
      ],
      { timeout: 25_000 }
    );
    const out = await readFile(outPath);
    return out.byteLength > 0 ? new Uint8Array(out) : null;
  } catch {
    return null;
  } finally {
    await unlink(inPath).catch(() => undefined);
    await unlink(outPath).catch(() => undefined);
  }
}

async function loadOralSubmissionAudio(
  oralSubmissionUrl: string
): Promise<{ bytes: Uint8Array<ArrayBuffer>; mimeType: string }> {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || `https://${PRODUCTION_HOSTS[0]}`;

  let target: URL;
  try {
    target = new URL(oralSubmissionUrl.trim(), appUrl);
  } catch {
    throw new OralAiCopilotError('URL rekaman VN tidak valid.', 400);
  }

  const isAllowedOrigin =
    (target.protocol === 'https:' || target.protocol === 'http:') &&
    !target.username &&
    !target.password &&
    getAllowedHosts(appUrl).has(target.host);

  if (!isAllowedOrigin || !target.pathname.startsWith('/uploads/')) {
    throw new OralAiCopilotError('Lokasi file rekaman VN tidak diizinkan.', 403);
  }

  let relativePart: string;
  try {
    relativePart = decodeURIComponent(target.pathname.slice('/uploads/'.length));
  } catch {
    throw new OralAiCopilotError('Path file rekaman VN tidak valid.', 400);
  }

  const ext = relativePart.split('.').pop()?.toLowerCase() || '';
  const fallbackMime = EXT_TO_GEMINI_MIME[ext] || 'audio/webm';

  const localFilePath = resolve(UPLOAD_DIR, relativePart);
  if (!localFilePath.startsWith(UPLOAD_DIR + sep)) {
    throw new OralAiCopilotError('Akses path rekaman VN ditolak.', 403);
  }

  let rawBytes: Uint8Array<ArrayBuffer>;
  const fileStat = await stat(localFilePath).catch(() => null);
  if (fileStat?.isFile()) {
    if (fileStat.size === 0) {
      throw new OralAiCopilotError('File rekaman VN kosong (0 byte). Silakan minta thalibah merekam ulang.', 422);
    }
    if (fileStat.size > MAX_AUDIO_BYTES) {
      throw new OralAiCopilotError('Ukuran file rekaman VN melebihi batas analisis (25 MB).', 413);
    }
    rawBytes = new Uint8Array(await readFile(localFilePath));
  } else {
    // Fallback for local dev environment fetching from production markaztikrar.id
    const remoteUrl = new URL(target.pathname, `https://${PRODUCTION_HOSTS[0]}`).toString();
    const res = await fetch(remoteUrl, { redirect: 'error' }).catch(() => null);
    if (!res || !res.ok) {
      throw new OralAiCopilotError(
        'File rekaman VN tidak ditemukan di server. Silakan minta thalibah merekam ulang.',
        404
      );
    }
    const buf = await res.arrayBuffer();
    if (buf.byteLength === 0) {
      throw new OralAiCopilotError('File rekaman VN kosong (0 byte). Silakan minta thalibah merekam ulang.', 422);
    }
    if (buf.byteLength > MAX_AUDIO_BYTES) {
      throw new OralAiCopilotError('Ukuran file rekaman VN melebihi batas analisis (25 MB).', 413);
    }
    rawBytes = new Uint8Array(buf);
  }

  const unwrapped = unwrapAudioBytes(rawBytes);
  const resolvedMime = unwrapped.mime === 'audio/opus'
    ? 'audio/ogg'
    : (unwrapped.mime || fallbackMime);

  return {
    bytes: unwrapped.bytes,
    mimeType: resolvedMime,
  };
}

const ORAL_DRAFT_RESPONSE_SCHEMA: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    audio_quality: {
      type: SchemaType.STRING,
      format: 'enum',
      enum: ['clear', 'noisy', 'low_volume', 'unintelligible'],
      description: 'Kualitas kejernihan rekaman suara peserta.',
    },
    completeness: {
      type: SchemaType.STRING,
      format: 'enum',
      enum: ['complete', 'partial', 'wrong_verse', 'empty'],
      description: 'Kelengkapan bacaan QS. Al-Fath ayat 29 dari awal (Muhammadur rasulullah) sampai akhir (wa ajran azhima).',
    },
    fluency: {
      type: SchemaType.STRING,
      format: 'enum',
      enum: ['fluent', 'minor_hesitation', 'halting'],
      description: 'Kelancaran tilawah/hafalan.',
    },
    makhraj_errors: {
      type: SchemaType.INTEGER,
      description: 'Jumlah kesalahan makharijul huruf (0 sampai 5).',
    },
    sifat_errors: {
      type: SchemaType.INTEGER,
      description: 'Jumlah kesalahan sifatul huruf termasuk tafkhim/tarqiq dan qalqalah/pantulan huruf sukun (0 sampai 5).',
    },
    mad_errors: {
      type: SchemaType.INTEGER,
      description: 'Jumlah kesalahan panjang pendek mad: mad wajib muttashil, mad shilah thawilah/qashirah, mad badal, mad thabii, mad iwadh (0 sampai 5).',
    },
    ghunnah_errors: {
      type: SchemaType.INTEGER,
      description: 'Jumlah kesalahan dengung/ghunnah: idgham bighunnah, idgham mimi, ikhfa, nun/mim tasydid, atau berdengung di idgham bilaghunnah (0 sampai 5).',
    },
    harakat_errors: {
      type: SchemaType.INTEGER,
      description: 'Jumlah kesalahan tanda baca/lahn jaliy: tertukar fathah/kasrah/dhammah/sukun/tasydid, kata terlewat, atau ayat terpotong (0 sampai 5).',
    },
    itmamul_harakat_errors: {
      type: SchemaType.INTEGER,
      description: 'Jumlah kesalahan kesempurnaan harakat: vokal dhammah kurang monyong/miring o, kasrah miring e, fathah kurang terbuka, atau tawallud/memantul di sukun non-qalqalah (0 sampai 5).',
    },
    highlights: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
      description: '2 sampai 4 poin ringkas temuan diagnostik spesifik (sebutkan lafaz/kata di QS. Al-Fath: 29) untuk bahan pertimbangan Ustadzah penguji.',
    },
    draft_notes_for_thalibah: {
      type: SchemaType.STRING,
      description: 'Draf catatan penilaian untuk peserta (2-3 kalimat bahasa Indonesia, sopan, hangat khas Ustadzah MTI dengan sapaan Ukhti, menyebutkan apresiasi + poin perbaikan tajwid spesifik + motivasi).',
    },
  },
  required: [
    'audio_quality',
    'completeness',
    'fluency',
    'makhraj_errors',
    'sifat_errors',
    'mad_errors',
    'ghunnah_errors',
    'harakat_errors',
    'itmamul_harakat_errors',
    'highlights',
    'draft_notes_for_thalibah',
  ],
};

const SYSTEM_PROMPT = `Anda adalah Co-Pilot Penguji Tahsin & Tajwid (Mujawwidah) resmi Markaz Tikrar Indonesia (MTI) untuk seleksi lisan calon thalibah.
Tugas Anda adalah menyimak rekaman Voice Note (VN) bacaan **QS. Al-Fath ayat 29** (Riwayat Hafsh 'an 'Ashim) secara teliti, objektif, dan jujur untuk menyusun **DRAF** penilaian 6 kategori tajwid beserta catatan perbaikan bagi Ustadzah penguji.

TEKS ACUAN QS. AL-FATH AYAT 29:
مُحَمَّدٌ رَّسُولُ اللَّهِ ۚ وَالَّذِينَ مَعَهُ أَشِدَّاءُ عَلَى الْكُفَّارِ رُحَمَاءُ بَيْنَهُمْ ۖ تَرَاهُمْ رُكَّعًا سُجَّدًا يَبْتَغُونَ فَضْلًا مِّنَ اللَّهِ وَرِضْوَانًا ۖ سِيمَاهُمْ فِي وُجُوهِهِم مِّنْ أَثَرِ السُّجُودِ ۚ ذَٰلِكَ مَثَلُهُمْ فِي التَّوْرَاةِ ۚ وَمَثَلُهُمْ فِي الْإِنجِيلِ كَزَرْعٍ أَخْرَجَ شَطْأَهُ فَآزَرَهُ فَاسْتَغْلَظَ فَاسْتَوَىٰ عَلَىٰ سُوقِهِ يُعْجِبُ الزُّرَّاعَ لِيَغِيظَ بِهِمُ الْكُفَّارَ ۗ وَعَدَ اللَّهُ الَّذِينَ آمَنُوا وَعَمِلُوا الصَّالِحَاتِ مِنْهُم مَّغْفِرَةً وَأَجْرًا عَظِيمًا

RUBRIK RESMI MTI (6 KATEGORI × 16.67 POIN = 100 POIN | KKM LULUS ≥ 80):
- Setiap kategori dinilai dengan jumlah kesalahan bulat antara 0 sampai 5.
- 1 kesalahan mengurangi 3.33 poin pada kategori tersebut; ≥ 5 kesalahan = 0 poin untuk kategori tersebut.
- Total kesalahan seluruh kategori ≤ 6 kesalahan menghasilkan skor ≥ 80 (LULUS); total kesalahan ≥ 7 menghasilkan skor < 80 (TIDAK LULUS).

TITIK KRUSIAL PENILAIAN PADA QS. AL-FATH AYAT 29 (JANGAN TERLALU LONGGAR):
1. KELENGKAPAN & HARAKAT (harakat_errors):
   - Cek apakah bacaan tuntas dari "Muhammadur rasulullah..." sampai "...wa ajran 'azhima". Jika terpotong/tidak selesai, berikan minimal 3-5 kesalahan pada harakat_errors (dan kategori terkait) serta tandai completeness="partial". Jika kosong/tidak terdengar bacaan, completeness="empty" dan beri 5 kesalahan di semua kategori. Jika salah ayat, completeness="wrong_verse" dan beri 5 kesalahan di semua kategori.
   - Cek ketepatan harakat & tasydid pada lafaz rawan salah baca: "أَشِدَّاءُ", "رُكَّعًا سُجَّدًا", "شَطْأَهُ" (syath-ahu, hamzah fathah bukan dhammah/sukun terbalik), "فَآزَرَهُ", "فَاسْتَغْلَظَ", "سُوقِهِ", "يُعْجِبُ الزُّرَّاعَ", "لِيَغِيظَ بِهِمُ الْكُفَّارَ".
2. MAKHRAJ (makhraj_errors):
   - Ketepatan huruf ح (مُحَمَّدٌ, رُحَمَاءُ, الصَّالِحَاتِ), ع (مَعَهُ, رُكَّعًا, كَزَرْعٍ, يُعْجِبُ, الزُّرَّاعَ, وَعَدَ, عَظِيمًا), ض (فَضْلًا, وَرِضْوَانًا), ث (أَثَرِ, مَثَلُهُمْ), خ & غ (أَخْرَجَ, فَاسْتَغْلَظَ, لِيَغِيظَ, مَّغْفِرَةً), ظ (فَاسْتَغْلَظَ, لِيَغِيظَ, عَظِيمًا), serta hamzah sukun pada "شَطْأَهُ".
3. SIFAT HURUF (sifat_errors):
   - Ketebalan/ketipisan (tafkhim/tarqiq) huruf isti'la, lam jalalah, dan ra'.
   - Qalqalah pada ب sukun ("يَبْتَغُونَ") dan ط sukun ("شَطْأَهُ", tanpa berlebihan), serta TIDAK memantulkan huruf sukun non-qalqalah seperti ض ("فَضْلًا", "وَرِضْوَانًا"), خ ("أَخْرَجَ"), غ ("فَاسْتَغْلَظَ", "مَّغْفِرَةً"), ع ("يُعْجِبُ"), ن/م sukun.
4. MAD (mad_errors):
   - Mad Wajib Muttashil 4-5 harakat konsisten pada "أَشِدَّاءُ" dan "رُحَمَاءُ".
   - Mad Shilah Thawilah 4-5 harakat pada "مَعَهُ أَشِدَّاءُ" (karena bertemu hamzah), dan Mad Shilah Qashirah 2 harakat pada "شَطْأَهُ فَآزَرَهُ", "فَآزَرَهُ فَاسْتَغْلَظَ", "سُوقِهِ يُعْجِبُ" (jangan dipanjangkan lebih dari 2 harakat atau dihilangkan).
   - Mad Badal 2 harakat ("فَآزَرَهُ", "آمَنُوا"), konsistensi Mad Thabi'i, dan Mad 'Iwadh 2 harakat saat waqaf ("وَرِضْوَانًا", "عَظِيمًا").
5. GHUNNAH (ghunnah_errors):
   - Tempo dengung (2 harakat sempurna) pada nun/mim tasydid ("مُحَمَّدٌ"), idgham bighunnah ("سُجَّدًا يَبْتَغُونَ", "فَضْلًا مِّنَ", "مَّغْفِرَةً وَأَجْرًا"), idgham mimi ("وُجُوهِهِم مِّنْ", "مِنْهُم مَّغْفِرَةً"), ikhfa' ("رُكَّعًا سُجَّدًا", "الْإِنجِيلِ"), serta TIDAK menahan dengung pada idgham bilaghunnah ("مُحَمَّدٌ رَّسُولُ") maupun izhar ("كَزَرْعٍ أَخْرَجَ", "مِنْ أَثَرِ", "مِنْهُم").
6. ITMAMUL HARAKAT (itmamul_harakat_errors):
   - Kesempurnaan vokal dhammah (bibir monyong sempurna, tidak miring ke 'o'), kasrah (tidak miring ke 'e'), fathah (jelas, tidak mengambang), dan perpindahan antar-harakat yang bersih.

PEDOMAN PENULISAN CATATAN:
- Pada "highlights": tulis 2-4 poin singkat & tajam khusus untuk Ustadzah penguji (sebutkan kata spesifik di ayat yang perlu disimak, misal: "Mad shilah qashirah pada syath-ahu terdengar kepanjangan" atau "Huruf dhad sukun pada fadhlan sedikit memantul").
- Pada "draft_notes_for_thalibah": tulis 2-3 kalimat bahasa Indonesia yang santun, hangat, membangun, menggunakan sapaan "Ukhti" (tanpa menyebut kata "AI" atau "sistem"), siap dikirim sebagai catatan koreksi resmi penguji MTI.`;

export async function analyzeOralSubmissionWithAi(params: {
  oralSubmissionUrl: string;
  chosenJuz?: string | null;
}): Promise<OralAiDraftResult> {
  const apiKey = process.env.GOOGLE_AI_API_KEY?.trim();
  if (!apiKey) {
    throw new OralAiCopilotError('Konfigurasi GOOGLE_AI_API_KEY belum tersedia di server.', 503);
  }

  let audio = await loadOralSubmissionAudio(params.oralSubmissionUrl);
  const genAI = new GoogleGenerativeAI(apiKey);

  const userPrompt = `Simak rekaman audio QS. Al-Fath ayat 29 calon thalibah berikut${
    params.chosenJuz ? ` (pilihan penempatan: Juz ${params.chosenJuz})` : ''
  }, lalu hasilkan draf penilaian 6 kategori tajwid dan catatan perbaikan sesuai rubrik resmi MTI.`;

  let parsedRaw: RawGeminiOralDraft | null = null;
  let modelUsed = '';
  let lastError: unknown = null;
  let transcodedAttempted = false;

  for (let i = 0; i < ORAL_AI_MODEL_CANDIDATES.length; i++) {
    const modelName = ORAL_AI_MODEL_CANDIDATES[i];
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction: SYSTEM_PROMPT,
        generationConfig: {
          temperature: 0.15,
          responseMimeType: 'application/json',
          responseSchema: ORAL_DRAFT_RESPONSE_SCHEMA,
        },
      });

      const base64Audio = Buffer.from(audio.bytes).toString('base64');
      const result = await model.generateContent(
        [
          {
            inlineData: {
              mimeType: audio.mimeType,
              data: base64Audio,
            },
          },
          { text: userPrompt },
        ],
        { timeout: 45_000 }
      );

      const text = result.response.text()?.trim();
      if (!text) {
        throw new Error('Respons AI kosong');
      }
      parsedRaw = JSON.parse(text) as RawGeminiOralDraft;
      modelUsed = modelName;
      break;
    } catch (err: unknown) {
      lastError = err;
      const errObj = err as { status?: number; message?: string };
      const msg = String(errObj?.message || '');
      const status = errObj?.status;

      // If container/MIME was rejected by Gemini and we haven't transcoded to MP3 yet, transcode once and retry same model
      const isMimeError =
        !transcodedAttempted &&
        audio.mimeType !== 'audio/mpeg' &&
        (status === 400 || /mime|unsupported|decode|audio|invalid argument/i.test(msg));

      if (isMimeError) {
        transcodedAttempted = true;
        const mp3 = await transcodeBufferToMp3(audio.bytes);
        if (mp3) {
          audio = { bytes: mp3 as Uint8Array<ArrayBuffer>, mimeType: 'audio/mpeg' };
          i--; // Retry same model with MP3
          continue;
        }
      }

      console.warn(`[OralAICopilot] Model ${modelName} failed:`, status || msg);
      if (i < ORAL_AI_MODEL_CANDIDATES.length - 1) {
        await new Promise((r) => setTimeout(r, 400));
      }
    }
  }

  if (!parsedRaw) {
    console.error('[OralAICopilot] All Gemini models failed:', lastError);
    throw new OralAiCopilotError(
      'Layanan AI sedang sibuk atau gagal memproses rekaman audio ini. Silakan coba lagi beberapa saat lagi.',
      502
    );
  }

  const errors: OralAiDraftResult['errors'] = {
    makhraj: clampCategoryError(parsedRaw.makhraj_errors),
    sifat: clampCategoryError(parsedRaw.sifat_errors),
    mad: clampCategoryError(parsedRaw.mad_errors),
    ghunnah: clampCategoryError(parsedRaw.ghunnah_errors),
    harakat: clampCategoryError(parsedRaw.harakat_errors),
    itmamul_harakat: clampCategoryError(parsedRaw.itmamul_harakat_errors),
  };

  const calculatedScore = computeFormulaScore(errors);
  const recommendedStatus: 'pass' | 'fail' = calculatedScore >= 80 ? 'pass' : 'fail';

  const validAudioQuality: readonly AudioQualityType[] = ['clear', 'noisy', 'low_volume', 'unintelligible'];
  const validCompleteness: readonly CompletenessType[] = ['complete', 'partial', 'wrong_verse', 'empty'];
  const validFluency: readonly FluencyType[] = ['fluent', 'minor_hesitation', 'halting'];

  const audioQuality: AudioQualityType = validAudioQuality.includes(parsedRaw.audio_quality as AudioQualityType)
    ? (parsedRaw.audio_quality as AudioQualityType)
    : 'clear';
  const completeness: CompletenessType = validCompleteness.includes(parsedRaw.completeness as CompletenessType)
    ? (parsedRaw.completeness as CompletenessType)
    : 'complete';
  const fluency: FluencyType = validFluency.includes(parsedRaw.fluency as FluencyType)
    ? (parsedRaw.fluency as FluencyType)
    : 'fluent';

  const highlights = Array.isArray(parsedRaw.highlights)
    ? parsedRaw.highlights
        .map((h: unknown) => String(h || '').trim())
        .filter(Boolean)
        .slice(0, 5)
    : [];

  const draftNotes = String(parsedRaw.draft_notes_for_thalibah || '').trim();

  const needsExtraReview =
    (calculatedScore >= 76 && calculatedScore <= 86) ||
    completeness !== 'complete' ||
    audioQuality !== 'clear';

  return {
    errors,
    calculated_score: calculatedScore,
    recommended_status: recommendedStatus,
    audio_quality: audioQuality,
    completeness,
    fluency,
    highlights,
    draft_notes: draftNotes,
    needs_extra_review: needsExtraReview,
    model_used: modelUsed,
  };
}
