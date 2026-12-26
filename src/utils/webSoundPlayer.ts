export type VoiceLane = 'main' | 'touch' | 'layer';

interface Voice { node: AudioBufferSourceNode; gain: GainNode; lane: VoiceLane }

/** Kesilen ses tık diye kopmaz: dokunuş hemen, uzun çalan ses yeni sesin altında yavaşça söner. */
const RELEASE_S: Record<VoiceLane, number> = { touch: 0.014, main: 0.16, layer: 0.16 };
const TOUCH_VOICES = 4;
/** İnmeyen ses bu kadar süre yeniden istenmez; çevrimdışıyken her dokunuş bütün sesleri baştan istemesin. */
const RETRY_AFTER_MS = 20_000;

/** One audio context for all short cues. Unlock it on an actual user gesture. */
export function createWebSoundPlayer(
  createContext: () => AudioContext | undefined,
  loadBytes: (source: number) => Promise<ArrayBuffer>,
  now: () => number = () => performance.now(),
) {
  let context: AudioContext | undefined;
  let voices: Voice[] = [];
  const buffers = new Map<number, Promise<AudioBuffer>>();
  const decoded = new Map<number, AudioBuffer>();
  const failedAt = new Map<number, number>();

  function getContext() {
    if (!context || context.state === 'closed') {
      buffers.clear();
      decoded.clear();
      context = createContext();
    }
    return context;
  }

  function unlock() {
    const ctx = getContext();
    if (!ctx || ctx.state === 'running') return Promise.resolve();
    // Call resume now, before storage, network or React continuations.
    try { return ctx.resume().catch(() => {}); } catch { return Promise.resolve(); }
  }

  function load(ctx: AudioContext, source: number) {
    let result = buffers.get(source);
    if (!result) {
      result = loadBytes(source).then((bytes) => ctx.decodeAudioData(bytes)).then((buffer) => {
        if (buffers.get(source) === result) decoded.set(source, buffer);
        failedAt.delete(source);
        return buffer;
      }).catch((error: unknown) => {
        if (buffers.get(source) === result) buffers.delete(source);
        failedAt.set(source, now());
        throw error;
      });
      buffers.set(source, result);
    }
    return result;
  }

  function prepare(sources: number[]) {
    const ctx = getContext();
    if (!ctx) return;
    for (const source of sources) {
      const failed = failedAt.get(source);
      if (failed !== undefined && now() - failed < RETRY_AFTER_MS) continue;
      void load(ctx, source).catch(() => {});
    }
  }

  function release(voice: Voice) {
    voices = voices.filter((item) => item !== voice);
    try {
      const at = context?.currentTime ?? 0;
      voice.gain.gain.setValueAtTime(voice.gain.gain.value, at);
      voice.gain.gain.linearRampToValueAtTime(0, at + RELEASE_S[voice.lane]);
      voice.node.stop(at + RELEASE_S[voice.lane]);
    } catch { /* Already ended. */ }
  }

  function stop(lane?: VoiceLane) {
    for (const voice of voices) if (!lane || voice.lane === lane) release(voice);
  }

  function begin(ctx: AudioContext, buffer: AudioBuffer, lane: VoiceLane) {
    const node = ctx.createBufferSource();
    const gain = ctx.createGain();
    node.buffer = buffer;
    if (lane === 'main') { stop('main'); stop('touch'); }
    if (lane === 'touch') {
      const touches = voices.filter((voice) => voice.lane === 'touch');
      if (touches.length >= TOUCH_VOICES) release(touches[0]);
    }
    const voice: Voice = { node, gain, lane };
    node.connect(gain);
    gain.connect(ctx.destination);
    node.onended = () => {
      voices = voices.filter((item) => item !== voice);
      node.disconnect();
      gain.disconnect();
    };
    voices.push(voice);
    try { node.start(); } catch (error) { release(voice); throw error; }
  }

  /** Ses hazırsa aynı karede başlar; değilse yüklenince, hâlâ geçerliyse. */
  async function play(source: number, allowed: () => boolean, lane: VoiceLane = 'main') {
    const ctx = context;
    if (!ctx || ctx.state === 'closed' || !allowed()) return false;
    try {
      const ready = decoded.get(source);
      if (ready && ctx.state === 'running') {
        begin(ctx, ready, lane);
        return true;
      }
      const buffer = await load(ctx, source);
      if (ctx !== context || ctx.state !== 'running' || !allowed()) return false;
      begin(ctx, buffer, lane);
      return true;
    } catch {
      // A slow, failed tap must not stop a newer timer alert.
      return false;
    }
  }

  return { unlock, prepare, play, stop };
}
