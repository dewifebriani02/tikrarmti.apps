/**
 * Silence detection for oral-test recordings.
 *
 * Some phones/laptops hand the browser a microphone track that delivers pure digital
 * silence (muted mic, mic held by another app, OS privacy toggle). MediaRecorder still
 * produces a valid file of the right length, so the thalibah uploads a 2-minute recording
 * that has no sound at all. These helpers let the recorder page catch that before upload.
 */

// Peak level below this is inaudible. Normal recitation peaks around -20..0 dBFS; the
// silent recordings seen in production peak around -70 dBFS or lower.
export const SILENT_PEAK_DBFS = -50;
export const SILENT_PEAK_AMPLITUDE = Math.pow(10, SILENT_PEAK_DBFS / 20);
const DECODE_TIMEOUT_MS = 10000;

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext || w.webkitAudioContext || null;
}

/**
 * Decode a recording and return its peak level in dBFS, or null when the browser cannot
 * decode the format (callers must then treat the result as "unknown", never as silent).
 */
export async function measurePeakDbfs(blob: Blob): Promise<number | null> {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return null;

  let ctx: AudioContext | null = null;
  try {
    const buf = await blob.arrayBuffer();
    ctx = new Ctor();
    const decoded: AudioBuffer = await new Promise((resolve, reject) => {
      // Some browsers never settle decodeAudioData for formats they cannot read.
      const timeout = setTimeout(() => reject(new Error('decode timeout')), DECODE_TIMEOUT_MS);
      const ok = (b: AudioBuffer) => { clearTimeout(timeout); resolve(b); };
      const fail = (e: unknown) => { clearTimeout(timeout); reject(e); };
      // Callback form keeps older Safari working; the promise form covers the rest.
      const p = ctx!.decodeAudioData(buf, ok, fail);
      if (p && typeof (p as Promise<AudioBuffer>).then === 'function') {
        (p as Promise<AudioBuffer>).then(ok, fail);
      }
    });
    if (!decoded || decoded.length === 0) return null;

    let peak = 0;
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      const data = decoded.getChannelData(c);
      for (let i = 0; i < data.length; i++) {
        const v = data[i] < 0 ? -data[i] : data[i];
        if (v > peak) peak = v;
      }
    }
    return 20 * Math.log10(peak + 1e-12);
  } catch {
    return null;
  } finally {
    try {
      await ctx?.close();
    } catch {
      /* ignore */
    }
  }
}

/**
 * Watch a live microphone stream and report whether any sound has been captured yet.
 * Returns a stop function. `onSilent(true)` fires once `graceMs` passes with no signal,
 * `onSilent(false)` as soon as sound arrives. Never throws: if the browser lacks Web Audio
 * the monitor simply does nothing.
 */
export function monitorStreamForSilence(
  stream: MediaStream,
  onSilent: (silent: boolean) => void,
  graceMs = 5000
): () => void {
  const Ctor = getAudioContextCtor();
  if (!Ctor) return () => {};

  let ctx: AudioContext | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  try {
    ctx = new Ctor();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    // Contexts created outside a user gesture (iOS Safari) start suspended and would read
    // zeros: try to resume, and only count time while the context is actually running.
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    let runningMs = 0;
    let lastTick = Date.now();
    let lastReported: boolean | null = null;
    let heardSound = false;

    timer = setInterval(() => {
      const now = Date.now();
      const elapsed = now - lastTick;
      lastTick = now;
      if (!ctx || ctx.state !== 'running') return;
      runningMs += elapsed;
      analyser.getFloatTimeDomainData(samples);
      let peak = 0;
      for (let i = 0; i < samples.length; i++) {
        const v = samples[i] < 0 ? -samples[i] : samples[i];
        if (v > peak) peak = v;
      }
      if (peak >= SILENT_PEAK_AMPLITUDE) heardSound = true;

      let silent: boolean | null = null;
      if (heardSound) silent = false;
      else if (runningMs >= graceMs) silent = true;

      if (silent !== null && silent !== lastReported) {
        lastReported = silent;
        onSilent(silent);
      }
    }, 250);
  } catch {
    /* Web Audio unavailable for this stream: no live warning, the post-recording check still runs */
  }

  return () => {
    if (timer) clearInterval(timer);
    try {
      void ctx?.close();
    } catch {
      /* ignore */
    }
  };
}
