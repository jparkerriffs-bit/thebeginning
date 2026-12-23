/**
 * Populous: The Beginning–inspired Web Audio sound engine.
 *
 * Combines:
 * - Authentic bundled clips (/assets/aistudio/fgtalarm_e4f0ce8f.wav, plus optional
 *   /assets/audio/ka.wav & taka.wav if provided).
 * - Warm island canyon echo & master compressor bus.
 * - Formant-synthesized Shaman incantations ("Ka!", "Ta-ka!", "Tsu-na-ma!", "Sho-ka!",
 *   "Tus-cat-si!", "Tu-sa!", "Joo-wai!", "La-ka-ii!", "Fi-ro!", "Vol-ka!").
 * - Woody tribal percussion (djembe drums, carved woodblocks, kalimba/marimba clicks,
 *   war-horns, temple bells, timber clatter, water plunges, and elemental cataclysms).
 */

type VariantClipKey =
  | 'general_select'
  | 'general_affirm'
  | 'general_scream'
  | 'general_die'
  | 'blast_cast'
  | 'convert_cast'
  | 'lightning_cast'
  | 'swarm_cast'
  | 'firestorm_cast'
  | 'landbridge_cast'
  | 'earthquake_cast'
  | 'volcano_cast'
  | 'volcano_erupt'
  | 'volcano_rise'
  | 'ghost_army_cast'
  | 'ghost_die'
  | 'wildman_eat'
  | 'building_fire'
  | 'guard_tower_bell'
  | 'punch'
  | 'select_knight'
  | 'bldg_select'
  | 'bldg_rotate'
  | 'bldg_stamp'
  | 'spell_select'
  | 'general_reincarnate'
  | 'fight_alarm';

const VARIANT_CLIPS: Record<VariantClipKey, string[]> = {
  general_select: [
    '/assets/audio/general_select_1.wav',
    '/assets/audio/general_select_2.wav',
  ],
  general_affirm: [
    '/assets/audio/general_affirm_1.wav',
    '/assets/audio/general_affirm_2.wav',
  ],
  general_scream: [
    '/assets/audio/general_scream_1.wav',
    '/assets/audio/general_scream_2.wav',
  ],
  general_die: ['/assets/audio/general_die.wav'],
  blast_cast: [
    '/assets/audio/blast_cast_1.wav',
    '/assets/audio/blast_cast_2.wav',
  ],
  convert_cast: ['/assets/audio/convert_cast.wav'],
  lightning_cast: [
    '/assets/audio/lightning_cast_1.wav',
    '/assets/audio/lightning_cast_2.wav',
  ],
  swarm_cast: [
    '/assets/audio/swarm_cast_1.wav',
    '/assets/audio/swarm_cast_2.wav',
  ],
  firestorm_cast: [
    '/assets/audio/firestorm_cast_1.wav',
    '/assets/audio/firestorm_cast_2.wav',
  ],
  landbridge_cast: [
    '/assets/audio/landbridge_cast_1.wav',
    '/assets/audio/landbridge_cast_2.wav',
  ],
  earthquake_cast: [
    '/assets/audio/earthquake_cast_1.wav',
    '/assets/audio/earthquake_cast_2.wav',
  ],
  volcano_cast: [
    '/assets/audio/volcano_cast_1.wav',
    '/assets/audio/volcano_cast_2.wav',
  ],
  volcano_erupt: ['/assets/audio/volcano_erupt.wav'],
  volcano_rise: ['/assets/audio/volcano_rise.wav'],
  ghost_army_cast: ['/assets/audio/ghost_army_cast.wav'],
  ghost_die: [
    '/assets/audio/ghost_die_1.wav',
    '/assets/audio/ghost_die_2.wav',
    '/assets/audio/ghost_die_3.wav',
  ],
  wildman_eat: [
    '/assets/audio/wildman_eat_1.wav',
    '/assets/audio/wildman_eat_2.wav',
    '/assets/audio/wildman_eat_3.wav',
    '/assets/audio/wildman_eat_4.wav',
  ],
  building_fire: [
    '/assets/audio/building_fire_1.wav',
    '/assets/audio/building_fire_2.wav',
    '/assets/audio/building_fire_3.wav',
    '/assets/audio/building_fire_4.wav',
  ],
  guard_tower_bell: [
    '/assets/audio/guard_tower_bell_1.wav',
    '/assets/audio/guard_tower_bell_2.wav',
  ],
  punch: [
    '/assets/audio/punch_1.wav',
    '/assets/audio/punch_2.wav',
    '/assets/audio/punch_3.wav',
    '/assets/audio/punch_4.wav',
    '/assets/audio/punch_5.wav',
    '/assets/audio/punch_6.wav',
    '/assets/audio/punch_7.wav',
  ],
  select_knight: [
    '/assets/audio/select_knight1.wav',
    '/assets/audio/select_knight2.wav',
    '/assets/audio/select_knight3.wav',
    '/assets/audio/select_knight4.wav',
    '/assets/audio/select_knight5.wav',
  ],
  bldg_select: ['/assets/audio/bldg_select.wav'],
  bldg_rotate: ['/assets/audio/bldg_rotate.wav'],
  bldg_stamp: ['/assets/audio/bldg_stamp.wav'],
  spell_select: ['/assets/audio/spell_select.wav'],
  general_reincarnate: ['/assets/audio/general_reincarnate.wav'],
  fight_alarm: ['/assets/aistudio/fgtalarm_e4f0ce8f.wav'],
};

interface FormantSyllable {
  delay: number;
  dur: number;
  pitchStart: number;
  pitchEnd: number;
  f1: number;
  f2: number;
  plosive?: number; // brief consonant burst freq (e.g. 'k' / 't' / 'sh')
  amp?: number;
}

export class SoundEffects {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private echoSend: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private variantBuffers = new Map<VariantClipKey, AudioBuffer[]>();
  private bundledLoaded = false;
  private preloadPromise: Promise<void> | null = null;
  private lastGhostDeathAtMs = 0;
  private lastWildmanEatAtMs = 0;
  private lastBuildingFireAtMs = 0;
  private lastPunchAtMs = 0;
  private listenerX = 0;
  private listenerZ = 0;
  private listenerReady = false;
  private spatialGainScale = 1.0;
  private ambientNoiseBuf: AudioBuffer | null = null;
  private ambientInitialized = false;
  private ambientWindSource: AudioBufferSourceNode | null = null;
  private ambientWindFilter: BiquadFilterNode | null = null;
  private ambientWindGain: GainNode | null = null;
  private ambientWaterRainSource: AudioBufferSourceNode | null = null;
  private ambientWaterRainFilter: BiquadFilterNode | null = null;
  private ambientWaterRainGain: GainNode | null = null;
  private ambientHutRainSource: AudioBufferSourceNode | null = null;
  private ambientHutRainFilter: BiquadFilterNode | null = null;
  private ambientHutRainGain: GainNode | null = null;
  private ambientVillageSource: AudioBufferSourceNode | null = null;
  private ambientVillageFilter: BiquadFilterNode | null = null;
  private ambientVillageGain: GainNode | null = null;
  private soundscapeCrackleTimer = 0;
  private soundscapeFluteTimer = 2.4;
  private soundscapeDrumTimer = 1.6;
  private soundscapeCrowTimer = 3.2;
  private soundscapeChopTimer = 0.8;
  private lastSpellCueAtMs = 0;
  private lastCrumbleAtMs = 0;
  public enabled = true;

  public setListenerPosition(x: number, z: number): void {
    this.listenerX = x;
    this.listenerZ = z;
    this.listenerReady = true;
  }

  public computeSpatialGain(worldX: number, worldZ: number): number {
    if (!this.listenerReady) return 1.0;
    const dist = Math.hypot(worldX - this.listenerX, worldZ - this.listenerZ);
    // Full presence in main camera focus; smooth steep drop-off when off-camera (~-28 dB floor)
    if (dist <= 22) return 1.0;
    if (dist >= 56) return 0.04;
    const t = (dist - 22) / (56 - 22);
    const curve = Math.pow(1 - t, 2.35);
    return 0.04 + 0.96 * curve;
  }

  /**
   * Executes a sound callback spatially attenuated to the main camera's focus position.
   * Sounds near the camera play cleanly; off-camera sounds drop massively.
   */
  public at(
    pos: { x: number; z: number } | null | undefined,
    fn: () => void,
    extraGain = 1.0,
  ): void {
    const prev = this.spatialGainScale;
    const spatial = pos ? this.computeSpatialGain(pos.x, pos.z) : 1.0;
    this.spatialGainScale = Math.max(0.001, spatial * extraGain);
    try {
      fn();
    } finally {
      this.spatialGainScale = prev;
    }
  }

  public preload(): void {
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Master bus with gentle limiter + dark island canyon slapback echo
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 18;
      comp.ratio.value = 4.5;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;

      const master = ctx.createGain();
      master.gain.value = 0.92;
      master.connect(comp);
      comp.connect(ctx.destination);
      this.masterGain = master;

      // Tribal canyon echo bus (warm filtered dual-tap delay)
      const echoInput = ctx.createGain();
      echoInput.gain.value = 0.28;
      const delayA = ctx.createDelay(0.6);
      delayA.delayTime.value = 0.135;
      const delayB = ctx.createDelay(0.6);
      delayB.delayTime.value = 0.285;
      const echoLp = ctx.createBiquadFilter();
      echoLp.type = 'lowpass';
      echoLp.frequency.value = 1650;
      const fb = ctx.createGain();
      fb.gain.value = 0.24;

      echoInput.connect(delayA);
      echoInput.connect(delayB);
      delayA.connect(echoLp);
      delayB.connect(echoLp);
      echoLp.connect(fb);
      fb.connect(delayA);
      echoLp.connect(master);
      this.echoSend = echoInput;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.bundledLoaded) {
      this.bundledLoaded = true;
      this.preloadPromise = this.preloadBundledClips();
    }
    return this.ctx;
  }

  private out(ctx: AudioContext): AudioNode {
    const dest = this.masterGain ?? ctx.destination;
    if (Math.abs(this.spatialGainScale - 1.0) < 0.001) return dest;
    const g = ctx.createGain();
    g.gain.value = this.spatialGainScale;
    g.connect(dest);
    return g;
  }

  private echo(ctx: AudioContext): AudioNode {
    const dest = this.echoSend ?? this.masterGain ?? ctx.destination;
    if (Math.abs(this.spatialGainScale - 1.0) < 0.001) return dest;
    const g = ctx.createGain();
    g.gain.value = this.spatialGainScale;
    g.connect(dest);
    return g;
  }

  private async preloadBundledClips(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx) return;

    const keys = Object.keys(VARIANT_CLIPS) as VariantClipKey[];
    await Promise.all(
      keys.map(async (key) => {
        const urls = VARIANT_CLIPS[key];
        const loaded: AudioBuffer[] = [];
        for (const url of urls) {
          if (this.ctx !== ctx) return;
          try {
            const res = await fetch(url);
            if (!res.ok || this.ctx !== ctx) continue;
            const ct = res.headers.get('content-type') ?? '';
            if (ct.includes('text/html')) continue;
            const ab = await res.arrayBuffer();
            if (this.ctx !== ctx) return;
            const decoded = await ctx.decodeAudioData(ab);
            loaded.push(decoded);
          } catch {
            // Ignore individual clip load error
          }
        }
        if (loaded.length > 0 && this.ctx === ctx) {
          this.variantBuffers.set(key, loaded);
        }
      }),
    );
  }

  private playBundledSlot(
    key: VariantClipKey,
    volume = 0.92,
    delaySeconds = 0,
  ): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const spatialScale = this.spatialGainScale;
    const effectiveVol = volume * spatialScale;
    const dest = this.masterGain ?? ctx.destination;
    const list = this.variantBuffers.get(key);
    if (list && list.length > 0) {
      const chosen = list[Math.floor(Math.random() * list.length)];
      const src = ctx.createBufferSource();
      src.buffer = chosen;
      const gain = ctx.createGain();
      gain.gain.value = effectiveVol;
      src.connect(gain);
      gain.connect(dest);
      src.start(ctx.currentTime + Math.max(0, delaySeconds));
      return true;
    }
    if (this.preloadPromise && VARIANT_CLIPS[key]?.length > 0) {
      void this.preloadPromise.then(() => {
        if (!this.enabled || this.ctx !== ctx || ctx.state === 'closed') return;
        const ready = this.variantBuffers.get(key);
        if (!ready || ready.length === 0) return;
        const chosen = ready[Math.floor(Math.random() * ready.length)];
        const src = ctx.createBufferSource();
        src.buffer = chosen;
        const gain = ctx.createGain();
        gain.gain.value = effectiveVol;
        src.connect(gain);
        gain.connect(dest);
        src.start(ctx.currentTime + Math.max(0, delaySeconds));
      });
      return true;
    }
    return false;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuf && this.noiseBuf.sampleRate === ctx.sampleRate) {
      return this.noiseBuf;
    }
    const len = Math.floor(ctx.sampleRate * 1.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    this.noiseBuf = buf;
    return buf;
  }

  /**
   * Synthesizes a Populous-style resonant wooden tribal drum (djembe / hand-drum).
   */
  private playTribalDrum(
    ctx: AudioContext,
    startTime: number,
    pitchStart: number,
    pitchEnd: number,
    dur: number,
    amp: number,
    withEcho = false,
  ): void {
    const osc = ctx.createOscillator();
    const bodyLp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitchStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(28, pitchEnd),
      startTime + dur * 0.72,
    );
    bodyLp.type = 'lowpass';
    bodyLp.frequency.setValueAtTime(Math.min(1800, pitchStart * 3.8), startTime);
    bodyLp.Q.value = 1.6;
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(amp, startTime + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
    osc.connect(bodyLp);
    bodyLp.connect(g);
    g.connect(this.out(ctx));
    if (withEcho) g.connect(this.echo(ctx));
    osc.start(startTime);
    osc.stop(startTime + dur + 0.02);

    // Subtle skin slap transient
    const slap = ctx.createBufferSource();
    slap.buffer = this.getNoiseBuffer(ctx);
    const slapBp = ctx.createBiquadFilter();
    slapBp.type = 'bandpass';
    slapBp.frequency.value = pitchStart * 4.5;
    slapBp.Q.value = 2.2;
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.001, startTime);
    sGain.gain.linearRampToValueAtTime(amp * 0.32, startTime + 0.003);
    sGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.032);
    slap.connect(slapBp);
    slapBp.connect(sGain);
    sGain.connect(this.out(ctx));
    slap.start(startTime, Math.random() * 0.4, 0.04);
  }

  /**
   * Synthesizes a carved hollow woodblock / kalimba tap (iconic Populous UI & order sound).
   */
  private playWoodTap(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    dur: number,
    amp: number,
  ): void {
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.92, startTime + dur);

    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2.58, startTime);

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq * 1.15, startTime);
    bp.Q.value = 2.4;

    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(amp, startTime + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    osc.connect(bp);
    overtone.connect(bp);
    bp.connect(g);
    g.connect(this.out(ctx));

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + dur + 0.015);
    overtone.stop(startTime + dur + 0.015);
  }

  /**
   * Formant vocal synthesizer for the Populous Shaman's unmistakable breathy
   * tribal spell incantations ("Ka!", "Ta-ka!", "Tsu-na-ma!", "Sho-ka!", etc.).
   */
  private playShamanChant(
    ctx: AudioContext,
    baseTime: number,
    syllables: FormantSyllable[],
  ): void {
    for (const syl of syllables) {
      const t0 = baseTime + syl.delay;
      const dur = syl.dur;
      const amp = syl.amp ?? 0.14;

      // Consonant plosive / breath attack ('k', 't', 'sh', 'f')
      if (syl.plosive) {
        const cNoise = ctx.createBufferSource();
        cNoise.buffer = this.getNoiseBuffer(ctx);
        const cBp = ctx.createBiquadFilter();
        cBp.type = 'bandpass';
        cBp.frequency.setValueAtTime(syl.plosive, t0);
        cBp.Q.value = 2.4;
        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(0.001, t0);
        cGain.gain.linearRampToValueAtTime(amp * 0.52, t0 + 0.008);
        cGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.045);
        cNoise.connect(cBp);
        cBp.connect(cGain);
        cGain.connect(this.out(ctx));
        cGain.connect(this.echo(ctx));
        cNoise.start(t0, Math.random() * 0.5, 0.055);
      }

      // Glottal voice source (sawtooth + subtle vibrato + breathy whisper layer)
      const voice = ctx.createOscillator();
      voice.type = 'sawtooth';
      voice.frequency.setValueAtTime(syl.pitchStart, t0);
      voice.frequency.exponentialRampToValueAtTime(syl.pitchEnd, t0 + dur);

      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      vib.frequency.value = 5.8;
      vibGain.gain.value = 4.2;
      vib.connect(vibGain);
      vibGain.connect(voice.frequency);

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(syl.f1, t0);
      f1.Q.value = 4.5;

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(syl.f2, t0);
      f2.Q.value = 5.5;

      const vGain = ctx.createGain();
      vGain.gain.setValueAtTime(0.001, t0);
      vGain.gain.linearRampToValueAtTime(amp, t0 + 0.022);
      vGain.gain.setValueAtTime(amp * 0.82, t0 + dur * 0.62);
      vGain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      voice.connect(f1);
      voice.connect(f2);
      f1.connect(vGain);
      f2.connect(vGain);
      vGain.connect(this.out(ctx));
      vGain.connect(this.echo(ctx));

      voice.start(t0);
      vib.start(t0);
      voice.stop(t0 + dur + 0.02);
      vib.stop(t0 + dur + 0.02);
    }
  }

  /**
   * Populous Shaman Select: randomly plays one of the two authentic General voice clips.
   */
  public playGeneralSelect(): void {
    if (this.playBundledSlot('general_select', 0.95)) return;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playTribalDrum(ctx, now, 148, 66, 0.19, 0.2, true);
    this.playShamanChant(ctx, now + 0.015, [
      {
        delay: 0,
        dur: 0.16,
        pitchStart: 278,
        pitchEnd: 242,
        f1: 760,
        f2: 1260,
        plosive: 2400,
        amp: 0.15,
      },
    ]);

    // Mystical bone-flute shimmer overtone
    const chime = ctx.createOscillator();
    const cGain = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(587.33, now + 0.02);
    chime.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    cGain.gain.setValueAtTime(0.001, now + 0.02);
    cGain.gain.linearRampToValueAtTime(0.055, now + 0.04);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    chime.connect(cGain);
    cGain.connect(this.echo(ctx));
    chime.start(now + 0.02);
    chime.stop(now + 0.24);
  }

  /**
   * Populous Shaman Affirm (move/garrison order confirmation): randomly plays one of the two "Ka!" clips.
   */
  public playGeneralAffirm(): void {
    if (this.playBundledSlot('general_affirm', 0.95)) return;
    this.playMoveOrder();
  }

  /**
   * Populous Unit / Building Select: warm hollow carved-wood kalimba double-tap.
   */
  public playSelect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playWoodTap(ctx, now, 420, 0.075, 0.15);
    this.playWoodTap(ctx, now + 0.042, 630, 0.095, 0.11);
  }

  /**
   * Populous Move / Work Order: earthy hand-drum + woody acknowledgment "tuk-tok".
   */
  public playMoveOrder(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playTribalDrum(ctx, now, 195, 118, 0.085, 0.13);
    this.playWoodTap(ctx, now + 0.028, 365, 0.068, 0.11);
  }

  /**
   * Populous Deselect / Cancel: crisp muted wooden rim-tap downward.
   */
  public playDeselect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playWoodTap(ctx, now, 310, 0.055, 0.095);
    this.playWoodTap(ctx, now + 0.032, 215, 0.065, 0.075);
  }

  /**
   * Populous Brave / Knight Selection & Affirmation: cycles randomly across select_knight1..5.
   */
  public playKnightSelect(): void {
    if (this.playBundledSlot('select_knight', 0.95)) return;
    this.playSelect();
  }

  public playKnightAffirm(): void {
    if (this.playBundledSlot('select_knight', 0.95)) return;
    this.playMoveOrder();
  }

  /**
   * Populous Building Plan Rotate (Spacebar / Rotate button).
   */
  public playBuildingRotate(): void {
    if (this.playBundledSlot('bldg_rotate', 0.95)) return;
    this.playSelect();
  }

  /**
   * Populous Building / Hut Panel Selection (-22 dB) when left-clicking a Hut or Training Hut in the Hut Panel.
   */
  public playBuildingSelect(): void {
    if (this.playBundledSlot('bldg_select', Math.pow(10, -22 / 20))) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const boost = Math.pow(10, 1 / 20);
    this.playWoodTap(ctx, now, 420, 0.075, 0.15 * boost);
    this.playWoodTap(ctx, now + 0.042, 630, 0.095, 0.11 * boost);
  }

  /**
   * Populous Building Plan Placed: wooden stakes driven into earth (+1 dB)!
   */
  public playBuildingPlace(): void {
    if (this.playBundledSlot('bldg_stamp', 0.95 * Math.pow(10, 1 / 20))) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const boost = Math.pow(10, 1 / 20);

    this.playTribalDrum(ctx, now, 155, 78, 0.11, 0.18 * boost);
    this.playWoodTap(ctx, now + 0.045, 510, 0.07, 0.14 * boost);
    this.playWoodTap(ctx, now + 0.095, 390, 0.085, 0.12 * boost);
  }

  /**
   * Populous Building Dismantled: cascading wooden planks & debris clatter.
   */
  public playDismantle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const clatters = [
      [0, 420, 0.07, 0.14],
      [0.055, 310, 0.08, 0.13],
      [0.115, 250, 0.09, 0.12],
      [0.18, 195, 0.11, 0.1],
    ] as const;
    for (const [offset, freq, dur, amp] of clatters) {
      this.playWoodTap(ctx, now + offset, freq, dur, amp);
    }
    this.playTribalDrum(ctx, now + 0.04, 120, 48, 0.24, 0.16);
  }

  /**
   * Populous Specialist Graduated: rousing tribal drum + Warrior horn or Firewarrior chime.
   */
  public playUnitTrained(role: 'warrior' | 'firewarrior'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playTribalDrum(ctx, now, 150, 74, 0.16, 0.18, true);
    this.playTribalDrum(ctx, now + 0.11, 185, 86, 0.22, 0.2, true);

    if (role === 'warrior') {
      // Brass tribal horn 5th leap
      const horn = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      horn.type = 'sawtooth';
      horn.frequency.setValueAtTime(220, now + 0.06);
      horn.frequency.setValueAtTime(329.63, now + 0.18);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1050, now + 0.06);
      g.gain.setValueAtTime(0.001, now + 0.06);
      g.gain.linearRampToValueAtTime(0.11, now + 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      horn.connect(lp);
      lp.connect(g);
      g.connect(this.out(ctx));
      g.connect(this.echo(ctx));
      horn.start(now + 0.06);
      horn.stop(now + 0.5);
    } else {
      // Firewarrior crackling flame-chime flourish
      for (const [offset, freq] of [
        [0.04, 523.25],
        [0.12, 659.25],
        [0.2, 783.99],
      ] as const) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + offset);
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.095, now + offset + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.28);
        osc.connect(g);
        g.connect(this.out(ctx));
        g.connect(this.echo(ctx));
        osc.start(now + offset);
        osc.stop(now + offset + 0.3);
      }
    }
  }

  /**
   * Populous Spell Panel Armed (-22 dB): custom spell selection clip when left-clicking any spell.
   */
  public playSpellSelect(): void {
    if (this.playBundledSlot('spell_select', Math.pow(10, -22 / 20))) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [440, 659.25, 880];
    notes.forEach((freq, i) => {
      const t0 = now + i * 0.036;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.065 - i * 0.01, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.19);
      osc.connect(g);
      g.connect(this.out(ctx));
      g.connect(this.echo(ctx));
      osc.start(t0);
      osc.stop(t0 + 0.21);
    });
  }

  /**
   * Populous Earthquake ("La-ka-ii!"): Shaman incantation + colossal tectonic rumble + rock fractures.
   */
  public playEarthquake(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playShamanChant(ctx, now, [
      {
        delay: 0,
        dur: 0.13,
        pitchStart: 250,
        pitchEnd: 235,
        f1: 720,
        f2: 1220,
        amp: 0.13,
      },
      {
        delay: 0.12,
        dur: 0.14,
        pitchStart: 270,
        pitchEnd: 245,
        f1: 760,
        f2: 1300,
        plosive: 2300,
        amp: 0.15,
      },
      {
        delay: 0.26,
        dur: 0.24,
        pitchStart: 300,
        pitchEnd: 205,
        f1: 380,
        f2: 2150,
        amp: 0.14,
      },
    ]);

    // Deep tectonic rumbling noise with rhythmic seismic surges
    const bufLen = Math.floor(ctx.sampleRate * 1.75);
    const quakeBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const ch = quakeBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      const env =
        Math.min(1, i / (ctx.sampleRate * 0.12)) * Math.exp((-i / bufLen) * 2.0);
      const tremor = 0.62 + 0.38 * Math.sin((i / ctx.sampleRate) * 42);
      ch[i] = (Math.random() * 2 - 1) * env * tremor;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = quakeBuf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, now);
    lp.frequency.exponentialRampToValueAtTime(70, now + 1.65);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.36, now + 0.08);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.72);
    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(this.out(ctx));
    nGain.connect(this.echo(ctx));
    noise.start(now);

    // Subterranean bass groan + stone fissure cracks
    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(64, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.5);
    const subLp = ctx.createBiquadFilter();
    subLp.type = 'lowpass';
    subLp.frequency.setValueAtTime(115, now);
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.28, now + 0.07);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
    sub.connect(subLp);
    subLp.connect(sGain);
    sGain.connect(this.out(ctx));
    sub.start(now);
    sub.stop(now + 1.6);

    for (const crackAt of [0.08, 0.36, 0.72]) {
      this.playTribalDrum(ctx, now + crackAt, 180, 42, 0.34, 0.2, true);
    }
  }

  public playSpellCast(
    kind:
      | 'convert'
      | 'blast'
      | 'ghost_army'
      | 'swarm'
      | 'lightning'
      | 'landbridge'
      | 'tornado'
      | 'flatten'
      | 'erode'
      | 'earthquake'
      | 'firestorm'
      | 'volcano',
  ): void {
    if (kind === 'swarm') {
      this.playBundledSlot('swarm_cast', 0.95);
      return;
    }
    if (kind === 'earthquake') {
      if (this.playBundledSlot('earthquake_cast', 0.95)) return;
      this.playEarthquake();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'ghost_army') {
      if (this.playBundledSlot('ghost_army_cast', 0.95)) return;
      // Fallback synthesis if clip unavailable
      this.playShamanChant(ctx, now, [
        {
          delay: 0,
          dur: 0.14,
          pitchStart: 270,
          pitchEnd: 255,
          f1: 360,
          f2: 880,
          plosive: 3100,
          amp: 0.14,
        },
        {
          delay: 0.13,
          dur: 0.24,
          pitchStart: 295,
          pitchEnd: 225,
          f1: 740,
          f2: 1240,
          plosive: 4600,
          amp: 0.14,
        },
      ]);
      const freqs = [392, 466.16, 587.33, 783.99];
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const t0 = now + 0.06 + idx * 0.055;
        osc.frequency.setValueAtTime(freq * 0.96, t0);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.04, t0 + 0.7);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.linearRampToValueAtTime(0.055, t0 + 0.12);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.85);
        osc.connect(g);
        g.connect(this.out(ctx));
        g.connect(this.echo(ctx));
        osc.start(t0);
        osc.stop(t0 + 0.88);
      });
      return;
    }

    if (kind === 'tornado') {
      // "Joo-wai!" + howling resonant cyclone wind with swirling LFO pitch
      this.playShamanChant(ctx, now, [
        {
          delay: 0,
          dur: 0.15,
          pitchStart: 255,
          pitchEnd: 280,
          f1: 350,
          f2: 920,
          plosive: 2800,
          amp: 0.14,
        },
        {
          delay: 0.14,
          dur: 0.24,
          pitchStart: 295,
          pitchEnd: 240,
          f1: 700,
          f2: 1650,
          amp: 0.14,
        },
      ]);

      const wind = ctx.createBufferSource();
      wind.buffer = this.getNoiseBuffer(ctx);
      wind.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 4.2;
      bp.frequency.setValueAtTime(260, now);
      bp.frequency.exponentialRampToValueAtTime(840, now + 0.55);
      bp.frequency.exponentialRampToValueAtTime(320, now + 1.35);

      const swirlLfo = ctx.createOscillator();
      const swirlDepth = ctx.createGain();
      swirlLfo.frequency.value = 6.5;
      swirlDepth.gain.value = 140;
      swirlLfo.connect(swirlDepth);
      swirlDepth.connect(bp.frequency);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.42);
      wind.connect(bp);
      bp.connect(g);
      g.connect(this.out(ctx));
      g.connect(this.echo(ctx));
      wind.start(now);
      swirlLfo.start(now);
      wind.stop(now + 1.45);
      swirlLfo.stop(now + 1.45);
      return;
    }

    if (kind === 'firestorm') {
      if (this.playBundledSlot('firestorm_cast', 0.95)) return;
      // "Fi-ro!" + sky-rending fiery meteor whoosh + roaring flames
      this.playShamanChant(ctx, now, [
        {
          delay: 0,
          dur: 0.14,
          pitchStart: 295,
          pitchEnd: 325,
          f1: 390,
          f2: 2100,
          plosive: 4200,
          amp: 0.15,
        },
        {
          delay: 0.13,
          dur: 0.24,
          pitchStart: 320,
          pitchEnd: 230,
          f1: 540,
          f2: 960,
          amp: 0.15,
        },
      ]);

      const roar = ctx.createBufferSource();
      roar.buffer = this.getNoiseBuffer(ctx);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1280, now);
      lp.frequency.exponentialRampToValueAtTime(240, now + 1.15);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      roar.connect(lp);
      lp.connect(g);
      g.connect(this.out(ctx));
      g.connect(this.echo(ctx));
      roar.start(now);
      roar.stop(now + 1.22);

      this.playTribalDrum(ctx, now + 0.04, 145, 38, 0.65, 0.24, true);
      return;
    }

    if (kind === 'volcano') {
      const playedCast = this.playBundledSlot('volcano_cast', 0.95);
      const playedErupt = this.playBundledSlot('volcano_erupt', 0.95, 0.65);
      const playedRise = this.playBundledSlot('volcano_rise', 0.85, 1.05);
      if (playedCast || playedErupt || playedRise) return;
      // "Vol-ka!" + cataclysmic volcanic eruption + surging magma roar
      this.playShamanChant(ctx, now, [
        {
          delay: 0,
          dur: 0.17,
          pitchStart: 235,
          pitchEnd: 215,
          f1: 520,
          f2: 900,
          amp: 0.16,
        },
        {
          delay: 0.16,
          dur: 0.26,
          pitchStart: 270,
          pitchEnd: 175,
          f1: 760,
          f2: 1240,
          plosive: 2200,
          amp: 0.17,
        },
      ]);
      this.playEarthquake();
      const magma = ctx.createBufferSource();
      magma.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(680, now + 0.08);
      bp.frequency.exponentialRampToValueAtTime(160, now + 1.5);
      bp.Q.value = 1.2;
      const mGain = ctx.createGain();
      mGain.gain.setValueAtTime(0.001, now + 0.08);
      mGain.gain.linearRampToValueAtTime(0.26, now + 0.18);
      mGain.gain.exponentialRampToValueAtTime(0.001, now + 1.58);
      magma.connect(bp);
      bp.connect(mGain);
      mGain.connect(this.out(ctx));
      mGain.connect(this.echo(ctx));
      magma.start(now + 0.08);
      magma.stop(now + 1.6);
      return;
    }

    if (kind === 'erode') {
      // Populous Erode — sinking earth rumble + rushing sea surf washing over sunken land
      this.playShamanChant(ctx, now, [
        {
          delay: 0,
          dur: 0.14,
          pitchStart: 255,
          pitchEnd: 215,
          f1: 420,
          f2: 1120,
          amp: 0.14,
        },
        {
          delay: 0.14,
          dur: 0.22,
          pitchStart: 225,
          pitchEnd: 165,
          f1: 560,
          f2: 940,
          amp: 0.15,
        },
      ]);
      const wash = ctx.createBufferSource();
      wash.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(620, now + 0.04);
      bp.frequency.exponentialRampToValueAtTime(160, now + 0.95);
      bp.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + 0.04);
      g.gain.linearRampToValueAtTime(0.14, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
      wash.connect(bp);
      bp.connect(g);
      g.connect(this.out(ctx));
      g.connect(this.echo(ctx));
      wash.start(now + 0.04);
      wash.stop(now + 0.9);
      return;
    }

    if (kind === 'flatten') {
      // Populous Flatten ("Tu-sa!") — deep earth-leveling rumble & settling stone thud
      this.playShamanChant(ctx, now, [
        {
          delay: 0,
          dur: 0.13,
          pitchStart: 265,
          pitchEnd: 245,
          f1: 390,
          f2: 920,
          plosive: 3100,
          amp: 0.15,
        },
        {
          delay: 0.12,
          dur: 0.19,
          pitchStart: 275,
          pitchEnd: 210,
          f1: 720,
          f2: 1260,
          plosive: 4500,
          amp: 0.15,
        },
      ]);
      const rumble = ctx.createBufferSource();
      rumble.buffer = this.getNoiseBuffer(ctx);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(340, now);
      lp.frequency.exponentialRampToValueAtTime(110, now + 0.72);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
      rumble.connect(lp);
      lp.connect(g);
      g.connect(this.out(ctx));
      rumble.start(now);
      rumble.stop(now + 0.78);
      this.playTribalDrum(ctx, now + 0.05, 132, 46, 0.36, 0.22, true);
      return;
    }

    if (kind === 'landbridge') {
      if (this.playBundledSlot('landbridge_cast', 0.95)) return;
      // "Tus-cat-si!" + rising earth rumble + stone steps climbing from the sea
      this.playShamanChant(ctx, now, [
        {
          delay: 0,
          dur: 0.12,
          pitchStart: 255,
          pitchEnd: 265,
          f1: 420,
          f2: 980,
          plosive: 3200,
          amp: 0.14,
        },
        {
          delay: 0.11,
          dur: 0.13,
          pitchStart: 275,
          pitchEnd: 260,
          f1: 740,
          f2: 1320,
          plosive: 2500,
          amp: 0.15,
        },
        {
          delay: 0.24,
          dur: 0.18,
          pitchStart: 300,
          pitchEnd: 265,
          f1: 360,
          f2: 2250,
          plosive: 4800,
          amp: 0.14,
        },
      ]);

      // Rising earthen marimba steps (no earth-crashing rumble)
      const notes = [196, 246.94, 293.66, 392, 493.88];
      notes.forEach((freq, idx) => {
        this.playWoodTap(ctx, now + 0.08 + idx * 0.075, freq, 0.18, 0.1);
      });
      return;
    }

    if (kind === 'lightning') {
      // Earth-splitting sky lightning crack + high-voltage sizzle + canyon thunderclap
      const bufferSize = Math.floor(ctx.sampleRate * 0.85);
      const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const channel = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const decay = Math.exp((-i / bufferSize) * 3.1);
        const crackle = i < ctx.sampleRate * 0.06 ? 1.45 : 0.85 + 0.15 * Math.sin(i * 0.05);
        channel[i] = (Math.random() * 2 - 1) * decay * crackle;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.setValueAtTime(3100, now);
      band.frequency.exponentialRampToValueAtTime(140, now + 0.72);
      band.Q.value = 0.9;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.32, now + 0.003);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.82);
      noise.connect(band);
      band.connect(nGain);
      nGain.connect(this.out(ctx));
      nGain.connect(this.echo(ctx));
      noise.start(now);

      const zap = ctx.createOscillator();
      const zGain = ctx.createGain();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(2100, now);
      zap.frequency.exponentialRampToValueAtTime(68, now + 0.26);
      zGain.gain.setValueAtTime(0.001, now);
      zGain.gain.linearRampToValueAtTime(0.16, now + 0.004);
      zGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      zap.connect(zGain);
      zGain.connect(this.out(ctx));
      zap.start(now);
      zap.stop(now + 0.3);

      this.playTribalDrum(ctx, now + 0.01, 130, 32, 0.72, 0.26, true);
      return;
    }

    if (kind === 'blast') {
      if (this.playBundledSlot('blast_cast', 0.95)) {
        return;
      }

      // Iconic Populous Shaman "Ta-ka!" + fiery fireball pop & whoosh
      this.playShamanChant(ctx, now, [
        {
          delay: 0,
          dur: 0.1,
          pitchStart: 295,
          pitchEnd: 270,
          f1: 760,
          f2: 1280,
          plosive: 3400,
          amp: 0.16,
        },
        {
          delay: 0.095,
          dur: 0.13,
          pitchStart: 325,
          pitchEnd: 240,
          f1: 780,
          f2: 1320,
          plosive: 2500,
          amp: 0.17,
        },
      ]);

      const fireNoise = ctx.createBufferSource();
      fireNoise.buffer = this.getNoiseBuffer(ctx);
      const fireFilter = ctx.createBiquadFilter();
      fireFilter.type = 'bandpass';
      fireFilter.frequency.setValueAtTime(980, now + 0.04);
      fireFilter.frequency.exponentialRampToValueAtTime(140, now + 0.38);
      fireFilter.Q.value = 1.1;
      const fireNoiseGain = ctx.createGain();
      fireNoiseGain.gain.setValueAtTime(0.001, now + 0.04);
      fireNoiseGain.gain.linearRampToValueAtTime(0.22, now + 0.06);
      fireNoiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      fireNoise.connect(fireFilter);
      fireFilter.connect(fireNoiseGain);
      fireNoiseGain.connect(this.out(ctx));
      fireNoiseGain.connect(this.echo(ctx));
      fireNoise.start(now + 0.04, 0.05, 0.42);

      this.playTribalDrum(ctx, now + 0.04, 230, 52, 0.3, 0.2);
      return;
    }

    // Default: Convert ("Tsu-na-ma!") — Shaman chant + spiraling Populous spirit chimes
    if (this.playBundledSlot('convert_cast', 0.95)) return;
    this.playShamanChant(ctx, now, [
      {
        delay: 0,
        dur: 0.11,
        pitchStart: 270,
        pitchEnd: 285,
        f1: 380,
        f2: 960,
        plosive: 4600,
        amp: 0.14,
      },
      {
        delay: 0.1,
        dur: 0.12,
        pitchStart: 295,
        pitchEnd: 280,
        f1: 720,
        f2: 1260,
        amp: 0.15,
      },
      {
        delay: 0.21,
        dur: 0.18,
        pitchStart: 315,
        pitchEnd: 255,
        f1: 760,
        f2: 1220,
        amp: 0.14,
      },
    ]);

    const spiritNotes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    spiritNotes.forEach((freq, idx) => {
      const t0 = now + 0.04 + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, t0 + 0.28);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.068, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
      osc.connect(g);
      g.connect(this.out(ctx));
      g.connect(this.echo(ctx));
      osc.start(t0);
      osc.stop(t0 + 0.36);
    });
  }

  /**
   * Populous Water Plunge / Drowning: unmistakable "bloop-SPLSH!" when a follower lands in the sea.
   */
  public playWaterSplash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Bubble plunge bloop (down then quick pop up)
    const bloop = ctx.createOscillator();
    const bGain = ctx.createGain();
    bloop.type = 'sine';
    bloop.frequency.setValueAtTime(340, now);
    bloop.frequency.exponentialRampToValueAtTime(115, now + 0.09);
    bloop.frequency.exponentialRampToValueAtTime(460, now + 0.18);
    bGain.gain.setValueAtTime(0.001, now);
    bGain.gain.linearRampToValueAtTime(0.14, now + 0.015);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    bloop.connect(bGain);
    bGain.connect(this.out(ctx));
    bloop.start(now);
    bloop.stop(now + 0.24);

    // Water spray splash burst
    const spray = ctx.createBufferSource();
    spray.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, now);
    bp.frequency.exponentialRampToValueAtTime(480, now + 0.34);
    bp.Q.value = 0.85;
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.001, now);
    sGain.gain.linearRampToValueAtTime(0.18, now + 0.02);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    spray.connect(bp);
    bp.connect(sGain);
    sGain.connect(this.out(ctx));
    spray.start(now, Math.random() * 0.4, 0.38);
  }

  public playBlastTrick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const [offset, freq] of [
      [0, 587.33],
      [0.055, 880],
      [0.11, 1174.66],
    ] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.095, now + offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.24);
      osc.connect(gain);
      gain.connect(this.out(ctx));
      gain.connect(this.echo(ctx));
      osc.start(now + offset);
      osc.stop(now + offset + 0.26);
    }
  }

  /**
   * Populous Lightning Cast Call ("Sho-ka!") + rising sky-bolt static charge.
   */
  public playLightningCharge(): void {
    if (this.playBundledSlot('lightning_cast', 0.95)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playShamanChant(ctx, now, [
      {
        delay: 0,
        dur: 0.12,
        pitchStart: 280,
        pitchEnd: 300,
        f1: 520,
        f2: 1020,
        plosive: 4200,
        amp: 0.15,
      },
      {
        delay: 0.11,
        dur: 0.14,
        pitchStart: 325,
        pitchEnd: 255,
        f1: 780,
        f2: 1320,
        plosive: 2600,
        amp: 0.16,
      },
    ]);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 0.22);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1050, now);
    bp.Q.value = 3.2;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(bp);
    bp.connect(gain);
    gain.connect(this.out(ctx));
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playLightningBounce(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const [offset, fStart, fEnd] of [
      [0, 920, 1860],
      [0.045, 1380, 2400],
    ] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(fStart, now + offset);
      osc.frequency.exponentialRampToValueAtTime(fEnd, now + offset + 0.14);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.11, now + offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.19);
      osc.connect(gain);
      gain.connect(this.out(ctx));
      gain.connect(this.echo(ctx));
      osc.start(now + offset);
      osc.stop(now + offset + 0.21);
    }
  }

  /**
   * Populous Guard Order: assertive double tribal war-drum ("dum-DUM!") + wooden shield tap.
   */
  public playGuardOrder(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playTribalDrum(ctx, now, 165, 82, 0.12, 0.18, true);
    this.playTribalDrum(ctx, now + 0.1, 215, 96, 0.18, 0.21, true);
    this.playWoodTap(ctx, now + 0.1, 580, 0.08, 0.11);
  }

  /**
   * Populous Melee Punch: cycles randomly across 7 authentic punch clips with short debounce.
   */
  public playPunch(volume = 0.86): void {
    const nowMs = performance.now();
    if (nowMs - this.lastPunchAtMs < 75) return;
    this.lastPunchAtMs = nowMs;
    this.playBundledSlot('punch', volume);
  }

  /**
   * Populous Burning Building: crackling fire clips while huts/towers are ablaze.
   */
  public playBuildingFire(volume = 0.85): void {
    const nowMs = performance.now();
    if (nowMs - this.lastBuildingFireAtMs < 1450) return;
    this.lastBuildingFireAtMs = nowMs;
    this.playBundledSlot('building_fire', volume);
  }

  /**
   * Populous Wildman Tree Eating: plays when a visible Wildman forages/munches on a tree.
   */
  public playWildmanEat(volume = 0.78): void {
    const nowMs = performance.now();
    if (nowMs - this.lastWildmanEatAtMs < 1100) return;
    this.lastWildmanEatAtMs = nowMs;
    this.playBundledSlot('wildman_eat', volume);
  }

  /**
   * Populous Ghost Army Death: spectral shriek when a Ghost Army unit is killed.
   */
  public playGhostDeath(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastGhostDeathAtMs < 90) return;
    this.lastGhostDeathAtMs = nowMs;
    this.playBundledSlot('ghost_die', 0.92);
  }

  /**
   * Populous Shaman Scream (-1 dB): plays when a General is blasted, attacked, or caught in a close encounter.
   */
  public playGeneralScream(): void {
    this.playBundledSlot('general_scream', 0.95 * Math.pow(10, -1 / 20));
  }

  /**
   * Populous Shaman Death: anguished falling vocal wail + solemn tribal gong & fading bass drum.
   */
  public playGeneralDeath(): void {
    if (this.playBundledSlot('general_die', 0.95)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playShamanChant(ctx, now, [
      {
        delay: 0,
        dur: 0.56,
        pitchStart: 360,
        pitchEnd: 135,
        f1: 720,
        f2: 1180,
        amp: 0.19,
      },
    ]);

    this.playTribalDrum(ctx, now + 0.02, 118, 36, 0.72, 0.26, true);

    // Solemn dark metallic tribal gong resonance
    for (const [mult, amp] of [
      [1.0, 0.11],
      [1.47, 0.06],
      [2.13, 0.04],
    ] as const) {
      const gong = ctx.createOscillator();
      const g = ctx.createGain();
      gong.type = 'sine';
      gong.frequency.setValueAtTime(110 * mult, now + 0.04);
      g.gain.setValueAtTime(0.001, now + 0.04);
      g.gain.linearRampToValueAtTime(amp, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      gong.connect(g);
      g.connect(this.out(ctx));
      g.connect(this.echo(ctx));
      gong.start(now + 0.04);
      gong.stop(now + 1.18);
    }
  }

  /**
   * Populous Circle of Reincarnation: mystical ascending spirit choir + sparkling chime + war-drum!
   */
  public playReincarnate(): void {
    if (this.playBundledSlot('general_reincarnate', 0.95)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playTribalDrum(ctx, now, 130, 58, 0.35, 0.2, true);
    const notes = [293.66, 369.99, 440, 587.33, 739.99, 880];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.085, t0 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.48);
      osc.connect(g);
      g.connect(this.out(ctx));
      g.connect(this.echo(ctx));
      osc.start(t0);
      osc.stop(t0 + 0.52);
    });
  }

  /**
   * Populous Watchtower Alarm: uses authentic bundled fgtalarm WAV when loaded,
   * with a crisp triple metallic temple-bell clang fallback.
   */
  public playThreeBellAlarm(): void {
    if (this.playBundledSlot('guard_tower_bell', 0.92)) return;
    if (this.playBundledSlot('fight_alarm', 0.8)) return;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t0 = now + i * 0.24;
      const baseFreq = i === 2 ? 932 : 830;
      const partials = [
        { mult: 1.0, amp: 0.13, dur: 0.45 },
        { mult: 2.02, amp: 0.068, dur: 0.32 },
        { mult: 2.98, amp: 0.042, dur: 0.22 },
      ];
      for (const p of partials) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = p.mult === 1.0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(baseFreq * p.mult, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(p.amp, t0 + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + p.dur);
        osc.connect(gain);
        gain.connect(this.out(ctx));
        gain.connect(this.echo(ctx));
        osc.start(t0);
        osc.stop(t0 + p.dur + 0.02);
      }
    }
  }

  /**
   * Populous Call to Arms: deep resonant tribal war-horn blast + rallying djembe roll.
   */
  public playCallToArms(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playTribalDrum(ctx, now, 155, 72, 0.16, 0.19, true);
    this.playTribalDrum(ctx, now + 0.14, 175, 78, 0.2, 0.21, true);

    for (const [offset, freq, dur] of [
      [0, 220, 0.24],
      [0.18, 329.63, 0.52],
    ] as const) {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc2.frequency.setValueAtTime(freq * 1.006, now + offset);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(980, now + offset);
      lp.frequency.exponentialRampToValueAtTime(620, now + offset + dur);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.12, now + offset + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(lp);
      osc2.connect(lp);
      lp.connect(gain);
      gain.connect(this.out(ctx));
      gain.connect(this.echo(ctx));
      osc.start(now + offset);
      osc2.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
      osc2.stop(now + offset + dur + 0.02);
    }
  }

  /**
   * Populous Firewarrior Fireball: snappy fiery "phew-FWOOSH!" launch pop.
   */
  public playFirewarriorBlast(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1320, now);
    bp.frequency.exponentialRampToValueAtTime(220, now + 0.24);
    bp.Q.value = 1.5;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.13, now + 0.01);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.out(ctx));
    nGain.connect(this.echo(ctx));
    noise.start(now, 0, 0.28);

    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.2);
    oGain.gain.setValueAtTime(0.001, now);
    oGain.gain.linearRampToValueAtTime(0.11, now + 0.008);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(oGain);
    oGain.connect(this.out(ctx));
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /**
   * Populous Firestorm / Volcano Meteor Impact: deep volcanic boom + roaring flame crackle.
   */
  public playFirestormImpact(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.playTribalDrum(ctx, now, 155, 32, 0.52, 0.25, true);

    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.62);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.21, now + 0.015);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(this.out(ctx));
    nGain.connect(this.echo(ctx));
    noise.start(now, 0, 0.68);
  }

  private computeStereoPan(worldX?: number): number {
    if (worldX === undefined || !this.listenerReady) return 0;
    const dx = worldX - this.listenerX;
    return Math.max(-0.85, Math.min(0.85, dx / 26));
  }

  private getAmbientNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.ambientNoiseBuf && this.ambientNoiseBuf.sampleRate === ctx.sampleRate) {
      return this.ambientNoiseBuf;
    }
    // 4-second seamless pink/brown filtered noise loop for smooth wind & rain beds
    const dur = 4.0;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        b3 = 0.85 * b3 + white * 0.075;
        data[i] = (b0 + b1 + b2 + b3 + white * 0.09) * 0.45;
      }
      // Crossfade last 0.12s into first 0.12s so looping is click-free
      const fadeSamples = Math.floor(ctx.sampleRate * 0.12);
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        data[i] = data[i] * t + data[len - fadeSamples + i] * (1 - t);
      }
    }
    this.ambientNoiseBuf = buf;
    return buf;
  }

  private ensureAmbientNodes(ctx: AudioContext): boolean {
    if (this.ambientInitialized) return true;
    if (ctx.state !== 'running') return false;
    const dest = this.masterGain ?? ctx.destination;
    const loopBuf = this.getAmbientNoiseBuffer(ctx);

    // 1. Altitude-responsive wind layer (bandpass shifts higher & wider as camera pulls up)
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = loopBuf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 340;
    windFilter.Q.value = 1.45;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.0001;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(dest);
    windSrc.start();

    // 2. Rain pattering on water surface (airy high-mid shimmer)
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = loopBuf;
    waterSrc.loop = true;
    const waterFilter = ctx.createBiquadFilter();
    waterFilter.type = 'highpass';
    waterFilter.frequency.value = 1550;
    waterFilter.Q.value = 0.7;
    const waterGain = ctx.createGain();
    waterGain.gain.value = 0.0001;
    waterSrc.connect(waterFilter);
    waterFilter.connect(waterGain);
    waterGain.connect(dest);
    waterSrc.start(0, 1.3);

    // 3. Rain pattering on thatch/timber hut roofs (warm resonant wooden mid-band)
    const hutSrc = ctx.createBufferSource();
    hutSrc.buffer = loopBuf;
    hutSrc.loop = true;
    const hutFilter = ctx.createBiquadFilter();
    hutFilter.type = 'bandpass';
    hutFilter.frequency.value = 740;
    hutFilter.Q.value = 1.85;
    const hutGain = ctx.createGain();
    hutGain.gain.value = 0.0001;
    hutSrc.connect(hutFilter);
    hutFilter.connect(hutGain);
    hutGain.connect(dest);
    hutSrc.start(0, 2.7);

    // 4. Warm hushed village hearth & murmuring bed (low-passed cozy campfire rumble + soft voice murmur)
    const villageSrc = ctx.createBufferSource();
    villageSrc.buffer = loopBuf;
    villageSrc.loop = true;
    const villageFilter = ctx.createBiquadFilter();
    villageFilter.type = 'bandpass';
    villageFilter.frequency.value = 340;
    villageFilter.Q.value = 1.45;
    const villageGain = ctx.createGain();
    villageGain.gain.value = 0.0001;
    villageSrc.connect(villageFilter);
    villageFilter.connect(villageGain);
    villageGain.connect(dest);
    villageSrc.start(0, 0.65);

    this.ambientWindSource = windSrc;
    this.ambientWindFilter = windFilter;
    this.ambientWindGain = windGain;
    this.ambientWaterRainSource = waterSrc;
    this.ambientWaterRainFilter = waterFilter;
    this.ambientWaterRainGain = waterGain;
    this.ambientHutRainSource = hutSrc;
    this.ambientHutRainFilter = hutFilter;
    this.ambientHutRainGain = hutGain;
    this.ambientVillageSource = villageSrc;
    this.ambientVillageFilter = villageFilter;
    this.ambientVillageGain = villageGain;
    this.ambientInitialized = true;
    return true;
  }

  private playVillageFireCrackle(ctx: AudioContext, level: number): void {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 2400 + Math.random() * 2600;
    hp.Q.value = 3.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(level * (0.025 + Math.random() * 0.022), now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.045 + Math.random() * 0.03);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.out(ctx));
    src.start(now, Math.random() * 0.4, 0.09);
  }

  private playVillageFluteNote(ctx: AudioContext, level: number): void {
    const now = ctx.currentTime;
    // Soft Pacific-Northwest cedar flute pentatonic scale
    const pentatonic = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
    const f0 = pentatonic[Math.floor(Math.random() * pentatonic.length)]!;
    const f1 = pentatonic[Math.floor(Math.random() * pentatonic.length)]!;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f1, now + 0.55);

    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.frequency.value = 4.8;
    vibGain.gain.value = 3.5;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(level * 0.026, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 1.15);

    osc.connect(g);
    g.connect(this.out(ctx));
    g.connect(this.echo(ctx));
    vib.start(now);
    osc.start(now);
    vib.stop(now + 1.2);
    osc.stop(now + 1.2);
  }

  private playVillageDrumPulse(ctx: AudioContext, level: number): void {
    const now = ctx.currentTime;
    for (const [offset, pitch, amp] of [
      [0, 108, 1.0],
      [0.24, 92, 0.65],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, now + offset);
      osc.frequency.exponentialRampToValueAtTime(52, now + offset + 0.16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0008, now + offset);
      g.gain.linearRampToValueAtTime(level * 0.036 * amp, now + offset + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.19);
      osc.connect(g);
      g.connect(this.out(ctx));
      osc.start(now + offset);
      osc.stop(now + offset + 0.21);
    }
  }

  private playDistantWoodChop(ctx: AudioContext, level: number): void {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220 + Math.random() * 55, now);
    osc.frequency.exponentialRampToValueAtTime(78, now + 0.065);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(level * 0.04, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.08);
    osc.connect(g);
    g.connect(this.out(ctx));
    osc.start(now);
    osc.stop(now + 0.09);
  }

  private playDistantCrowCall(ctx: AudioContext, level: number): void {
    const now = ctx.currentTime;
    const caws = Math.random() < 0.5 ? 2 : 1;
    for (let c = 0; c < caws; c++) {
      const t0 = now + c * 0.34;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(780 + Math.random() * 90, t0);
      osc.frequency.exponentialRampToValueAtTime(520, t0 + 0.22);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1180;
      bp.Q.value = 3.2;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0005, t0);
      g.gain.linearRampToValueAtTime(level * 0.022, t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.25);

      osc.connect(bp);
      bp.connect(g);
      g.connect(this.out(ctx));
      g.connect(this.echo(ctx));
      osc.start(t0);
      osc.stop(t0 + 0.27);
    }
  }

  /**
   * Layered spatial ambient bed + camera-zoom localized soundscape:
   * - Zoomed in near village: crackling fires, distant wooden flutes & tribal drums, chopping wood, soft murmuring
   * - Zoomed out: expansive altitude wind + distant crow calls
   */
  public updateAmbientAudio(params: {
    cameraZoom: number;
    rainIntensity: number;
    windStrength: number;
    waterRatio: number;
    hutProximity: number;
    villageDensity?: number;
    activeChopping?: number;
    dt?: number;
  }): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.enabled || ctx.state !== 'running') {
      if (this.ambientInitialized) {
        const now = ctx.currentTime;
        this.ambientWindGain?.gain.setTargetAtTime(0.0001, now, 0.18);
        this.ambientWaterRainGain?.gain.setTargetAtTime(0.0001, now, 0.18);
        this.ambientHutRainGain?.gain.setTargetAtTime(0.0001, now, 0.18);
        this.ambientVillageGain?.gain.setTargetAtTime(0.0001, now, 0.18);
      }
      return;
    }
    if (!this.ensureAmbientNodes(ctx)) return;

    const now = ctx.currentTime;
    const stepDt = params.dt ?? 0.14;
    // Normalize camera altitude (typical zoom range ~14..52 -> 0..1)
    const alt01 = Math.max(0, Math.min(1, (params.cameraZoom - 14) / 36));
    const closeZoom = 1 - alt01;
    const rain = Math.max(0, Math.min(1, params.rainIntensity));
    const wind = Math.max(0, Math.min(1.2, params.windStrength));
    const water = Math.max(0, Math.min(1, params.waterRatio));
    const hutProx = Math.max(0, Math.min(1, params.hutProximity));
    const villagePresence = Math.max(
      0,
      Math.min(1, (params.villageDensity ?? hutProx) * Math.pow(closeZoom, 1.15)),
    );
    const activeChopping = params.activeChopping ?? 0;

    // Wind: deeper hushed breeze close to village (~240 Hz), airier mountain wind high up (~720 Hz)
    const targetWindFreq = 240 + alt01 * 480 + wind * 110;
    const targetWindGain = (0.016 + alt01 * 0.048 + wind * 0.018) * (1 + rain * 0.25);
    this.ambientWindFilter?.frequency.setTargetAtTime(targetWindFreq, now, 0.28);
    this.ambientWindGain?.gain.setTargetAtTime(
      Math.min(0.082, targetWindGain),
      now,
      0.32,
    );

    // Rain on open water: silvery high-pass splash shimmer
    const targetWaterGain = rain * (0.018 + water * 0.056) * (1.0 - alt01 * 0.35);
    this.ambientWaterRainFilter?.frequency.setTargetAtTime(
      1450 + water * 550,
      now,
      0.25,
    );
    this.ambientWaterRainGain?.gain.setTargetAtTime(
      Math.max(0.0001, Math.min(0.078, targetWaterGain)),
      now,
      0.28,
    );

    // Rain on hut roofs: warm resonant wood/thatch pattering when camera hovers near settlement
    const targetHutGain = rain * hutProx * 0.082 * (1.0 - alt01 * 0.48);
    this.ambientHutRainFilter?.frequency.setTargetAtTime(
      680 + hutProx * 190,
      now,
      0.25,
    );
    this.ambientHutRainGain?.gain.setTargetAtTime(
      Math.max(0.0001, Math.min(0.085, targetHutGain)),
      now,
      0.28,
    );

    // Warm village hearth & murmuring bed when zoomed in on a settlement
    const targetVillageGain = villagePresence * 0.045 * (1 - rain * 0.35);
    this.ambientVillageFilter?.frequency.setTargetAtTime(
      310 + Math.sin(now * 0.9) * 55,
      now,
      0.24,
    );
    this.ambientVillageGain?.gain.setTargetAtTime(
      Math.max(0.0001, targetVillageGain),
      now,
      0.28,
    );

    // Localized one-shot soundscape cues tied to zoom & village activity
    if (villagePresence > 0.16) {
      this.soundscapeCrackleTimer -= stepDt;
      if (this.soundscapeCrackleTimer <= 0) {
        this.soundscapeCrackleTimer = 0.28 + Math.random() * 0.55;
        this.playVillageFireCrackle(ctx, villagePresence);
      }

      this.soundscapeFluteTimer -= stepDt;
      if (this.soundscapeFluteTimer <= 0) {
        this.soundscapeFluteTimer = 6.5 + Math.random() * 8.0;
        this.playVillageFluteNote(ctx, villagePresence);
      }

      this.soundscapeDrumTimer -= stepDt;
      if (this.soundscapeDrumTimer <= 0) {
        this.soundscapeDrumTimer = 4.2 + Math.random() * 5.2;
        this.playVillageDrumPulse(ctx, villagePresence);
      }

      if (activeChopping > 0) {
        this.soundscapeChopTimer -= stepDt;
        if (this.soundscapeChopTimer <= 0) {
          this.soundscapeChopTimer = 0.68 + Math.random() * 0.55;
          this.playDistantWoodChop(ctx, villagePresence);
        }
      }
    }

    // Zoomed-out wilderness crow calls
    if (alt01 > 0.38) {
      this.soundscapeCrowTimer -= stepDt;
      if (this.soundscapeCrowTimer <= 0) {
        this.soundscapeCrowTimer = 5.5 + Math.random() * 7.5;
        this.playDistantCrowCall(ctx, alt01);
      }
    }
  }

  /** Crisp taut bowstring twang + feathered arrow air whistle for Loki Archers */
  public playArrowShot(worldX?: number, worldZ?: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const spatial =
      worldX !== undefined && worldZ !== undefined
        ? this.computeSpatialGain(worldX, worldZ)
        : 1.0;
    if (spatial < 0.06) return;

    const target = this.out(ctx);
    // 1. Bowstring pluck
    const pluck = ctx.createOscillator();
    pluck.type = 'triangle';
    pluck.frequency.setValueAtTime(240 + Math.random() * 35, now);
    pluck.frequency.exponentialRampToValueAtTime(105, now + 0.09);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(0.001, now);
    pg.gain.linearRampToValueAtTime(0.16 * spatial, now + 0.005);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    pluck.connect(pg);
    pg.connect(target);
    pluck.start(now);
    pluck.stop(now + 0.12);

    // 2. Crisp feathered arrow air whoosh
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now);
    bp.frequency.exponentialRampToValueAtTime(980, now + 0.14);
    bp.Q.value = 2.4;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.11 * spatial, now + 0.015);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(target);
    noise.start(now, Math.random() * 0.25, 0.16);
  }

  /**
   * Weighty crumbling earth/rock audio for Land Bridge, Flatten, Volcano, Erode, and Earthquake.
   */
  public playTerraformCrumble(
    kind: 'landbridge' | 'flatten' | 'volcano' | 'erode' | 'earthquake',
    worldX?: number,
    worldZ?: number,
  ): void {
    // Erode and Landbridge intentionally omit the heavy rock-crashing crumble audio
    if (kind === 'erode' || kind === 'landbridge') return;
    const nowMs = performance.now();
    if (nowMs - this.lastCrumbleAtMs < 90) return;
    this.lastCrumbleAtMs = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const spatial =
      worldX !== undefined && worldZ !== undefined
        ? this.computeSpatialGain(worldX, worldZ)
        : 1.0;
    if (spatial < 0.05) return;

    const panner =
      typeof ctx.createStereoPanner === 'function'
        ? ctx.createStereoPanner()
        : null;
    if (panner) {
      panner.pan.value = this.computeStereoPan(worldX);
      panner.connect(this.out(ctx));
    }
    const targetNode: AudioNode = panner ?? this.out(ctx);

    // 1. Sub-bass tectonic heave
    const heaveDur = kind === 'volcano' ? 1.15 : 0.68;
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'triangle';
    if (kind === 'volcano') {
      subOsc.frequency.setValueAtTime(64, now);
      subOsc.frequency.exponentialRampToValueAtTime(28, now + heaveDur);
    } else {
      subOsc.frequency.setValueAtTime(84, now);
      subOsc.frequency.exponentialRampToValueAtTime(34, now + heaveDur);
    }
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(
      (kind === 'volcano' ? 0.24 : 0.17) * spatial,
      now + 0.04,
    );
    subGain.gain.exponentialRampToValueAtTime(0.001, now + heaveDur);
    subOsc.connect(subGain);
    subGain.connect(targetNode);
    subOsc.start(now);
    subOsc.stop(now + heaveDur + 0.04);

    // 2. Bandpass gravelly crumble / shifting dirt wash
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.95;
    bp.frequency.setValueAtTime(kind === 'flatten' ? 540 : 780, now);
    bp.frequency.exponentialRampToValueAtTime(
      kind === 'volcano' ? 180 : 240,
      now + heaveDur,
    );
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(
      (kind === 'volcano' ? 0.22 : 0.15) * spatial,
      now + 0.03,
    );
    nGain.gain.exponentialRampToValueAtTime(0.001, now + heaveDur);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(targetNode);
    nGain.connect(this.echo(ctx));
    noise.start(now, 0, heaveDur + 0.04);

    // 3. Staggered tumbling rock/clod fractures
    const rockCount = kind === 'volcano' ? 5 : 3;
    for (let i = 0; i < rockCount; i++) {
      const t0 = now + 0.06 + i * 0.11 + Math.random() * 0.04;
      const rNoise = ctx.createBufferSource();
      rNoise.buffer = this.getNoiseBuffer(ctx);
      const rFilter = ctx.createBiquadFilter();
      rFilter.type = 'bandpass';
      rFilter.frequency.value = 280 + Math.random() * 420;
      rFilter.Q.value = 2.4;
      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.001, t0);
      rGain.gain.linearRampToValueAtTime(0.095 * spatial, t0 + 0.012);
      rGain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
      rNoise.connect(rFilter);
      rFilter.connect(rGain);
      rGain.connect(targetNode);
      rNoise.start(t0, Math.random() * 0.3, 0.16);
    }
  }

  /**
   * Subtle directional stereo-panned shimmer/chime cue when a Shaman spell charges or fires.
   */
  public playSpellChargeCue(
    worldX: number,
    worldZ: number,
    spellKind = 'default',
  ): void {
    const nowMs = performance.now();
    if (nowMs - this.lastSpellCueAtMs < 180) return;
    this.lastSpellCueAtMs = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;
    const spatial = this.computeSpatialGain(worldX, worldZ);
    // Keep subtle directional presence even at mid-distance so player feels off-screen spell activity
    const presence = Math.max(0.18, spatial) * 0.065;
    const now = ctx.currentTime;

    const panner =
      typeof ctx.createStereoPanner === 'function'
        ? ctx.createStereoPanner()
        : null;
    if (panner) {
      panner.pan.value = this.computeStereoPan(worldX);
      panner.connect(this.out(ctx));
      panner.connect(this.echo(ctx));
    }
    const targetNode: AudioNode = panner ?? this.out(ctx);

    const baseFreq =
      spellKind === 'volcano' || spellKind === 'firestorm'
        ? 392
        : spellKind === 'lightning' || spellKind === 'tornado'
          ? 659.25
          : spellKind === 'landbridge' || spellKind === 'flatten' || spellKind === 'earthquake'
            ? 329.63
            : 523.25;

    for (const [offset, mult] of [
      [0, 1.0],
      [0.065, 1.5],
    ] as const) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * mult, now + offset);
      osc.frequency.exponentialRampToValueAtTime(
        baseFreq * mult * 1.12,
        now + offset + 0.24,
      );
      g.gain.setValueAtTime(0.0008, now + offset);
      g.gain.linearRampToValueAtTime(presence, now + offset + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.3);
      osc.connect(g);
      g.connect(targetNode);
      osc.start(now + offset);
      osc.stop(now + offset + 0.32);
    }
  }

  /** Bright metallic arcane deflect ring for Spell Parrying */
  public playSpellParry(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const target = this.out(ctx);
    const echo = this.echo(ctx);

    for (const [offset, fStart, fEnd, type, gainPeak] of [
      [0, 680, 1520, 'triangle', 0.24],
      [0.025, 1020, 2240, 'sine', 0.18],
      [0.055, 1360, 1980, 'sine', 0.12],
    ] as const) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(fStart, now + offset);
      osc.frequency.exponentialRampToValueAtTime(fEnd, now + offset + 0.28);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(gainPeak, now + offset + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.34);
      osc.connect(g);
      g.connect(target);
      g.connect(echo);
      osc.start(now + offset);
      osc.stop(now + offset + 0.36);
    }
  }

  /** Deep tectonic snap + splash for Counter-Sculpting trench drops & bridge collapses */
  public playCounterSculpt(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const target = this.out(ctx);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.24);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(target);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  /** Deep tribal war-horn for Armageddon waves and Fire Giant Boss announcements */
  public playWaveHorn(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const target = this.out(ctx);
    const echo = this.echo(ctx);

    for (const [freq, peak] of [
      [110, 0.22],
      [164.81, 0.14],
      [220, 0.08],
    ] as const) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 0.96, now);
      osc.frequency.linearRampToValueAtTime(freq, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, now + 0.95);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 1.0);
      osc.connect(filter);
      filter.connect(g);
      g.connect(target);
      g.connect(echo);
      osc.start(now);
      osc.stop(now + 1.05);
    }
  }

  public dispose(): void {
    for (const src of [
      this.ambientWindSource,
      this.ambientWaterRainSource,
      this.ambientHutRainSource,
      this.ambientVillageSource,
    ]) {
      try {
        src?.stop();
      } catch {
        // Ignore already stopped sources
      }
    }
    this.ambientWindSource?.disconnect();
    this.ambientWindFilter?.disconnect();
    this.ambientWindGain?.disconnect();
    this.ambientWaterRainSource?.disconnect();
    this.ambientWaterRainFilter?.disconnect();
    this.ambientWaterRainGain?.disconnect();
    this.ambientHutRainSource?.disconnect();
    this.ambientHutRainFilter?.disconnect();
    this.ambientHutRainGain?.disconnect();
    this.ambientVillageSource?.disconnect();
    this.ambientVillageFilter?.disconnect();
    this.ambientVillageGain?.disconnect();
    this.ambientWindSource = null;
    this.ambientWindFilter = null;
    this.ambientWindGain = null;
    this.ambientWaterRainSource = null;
    this.ambientWaterRainFilter = null;
    this.ambientWaterRainGain = null;
    this.ambientHutRainSource = null;
    this.ambientHutRainFilter = null;
    this.ambientHutRainGain = null;
    this.ambientVillageSource = null;
    this.ambientVillageFilter = null;
    this.ambientVillageGain = null;
    this.ambientNoiseBuf = null;
    this.ambientInitialized = false;

    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
    this.echoSend = null;
    this.noiseBuf = null;
    this.variantBuffers.clear();
    this.bundledLoaded = false;
    this.preloadPromise = null;
  }
}
