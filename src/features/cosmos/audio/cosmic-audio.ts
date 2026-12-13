import type { TuningFrequency } from "../timeline/hud-telemetry";

import {
  AudioCueTracker,
  MASTER_DEFAULT_GAIN,
  getAmbientFrequencies,
  type AudioCueId,
} from "./audio-cue-engine";
import {
  createPinkNoiseAudioBuffer,
  createSoftKneeCurve,
  createSpaceReverbImpulse,
  playCelestialBellNote,
  playCue1BongMaterialize,
  playCue2CelestialArrival,
  playCue3EarthLoadAndClink,
  playCue4EyeLaserOnset,
  playCue5ExhaleAndAurora,
  playWelcomeBloom,
  spawnWarmWaterBubble,
  type AudioBusRefs,
} from "./cosmic-audio-cues";

export interface AudioChoreographyFrame {
  scrollProgress: number;
  eyeIgnition: number;
  waterBubbleIntensity: number;
  exhaleIntensity: number;
  smokeTurbulence: number;
  isPuffHolding?: boolean;
}

export interface CosmicAudioOptions {
  onCueTriggered?: (cue: AudioCueId) => void;
}

/**
 * Pure Web Audio API synthesis engine for HIGH ORBIT // SOL-420.
 */
export class CosmicAudioEngine {
  private ctx: AudioContext | null = null;
  private mixBus: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private captureDest: MediaStreamAudioDestinationNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;

  private reverbSend: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;

  private padFilter: BiquadFilterNode | null = null;
  private padRootOscs: OscillatorNode[] = [];
  private padFifthOscs: OscillatorNode[] = [];
  private padHarmonicGlowGain: GainNode | null = null;
  private padHarmonicGlowOsc: OscillatorNode | null = null;

  private beamRootOsc: OscillatorNode | null = null;
  private beamOctaveOsc: OscillatorNode | null = null;
  private beamFilter: BiquadFilterNode | null = null;
  private beamGain: GainNode | null = null;

  private exhaleBedFilter: BiquadFilterNode | null = null;
  private exhaleBedGain: GainNode | null = null;

  private readonly cueTracker = new AudioCueTracker();
  private bellTimer: number | null = null;
  private bubbleTimer: number | null = null;
  private muteSuspendTimer: number | null = null;

  private bubbleIntensity = 0;
  private currentHarmonics = 0.42;
  private tuningHz: TuningFrequency = 432;
  private isPuffHolding = false;
  private muted = true;
  private initialized = false;
  private lastBellIndex = -1;
  private readonly onCueTriggered?: (cue: AudioCueId) => void;

  private persistentNodes: AudioNode[] = [];
  private persistentSources: AudioScheduledSourceNode[] = [];

  constructor(options?: CosmicAudioOptions) {
    this.onCueTriggered = options?.onCueTriggered;
  }

  public async ignite(): Promise<boolean> {
    if (typeof window === "undefined") {
      return false;
    }

    try {
      this.clearMuteSuspendTimer();
      if (!this.ctx) {
        const win = window as Window & {
          AudioContext?: typeof AudioContext;
          webkitAudioContext?: typeof AudioContext;
        };
        const AudioCtx = win.AudioContext ?? win.webkitAudioContext;
        if (!AudioCtx) {
          return false;
        }
        this.ctx = new AudioCtx();
      }

      const ctx = this.ctx;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      if (!this.initialized) {
        this.buildAudioGraph(ctx);
        this.initialized = true;
      }

      this.muted = false;
      this.rampMasterGain(MASTER_DEFAULT_GAIN, 1.0);
      const bus = this.getBusRefs();
      if (bus) {
        playWelcomeBloom(bus);
      }
      this.scheduleNextBell(1400);
      this.scheduleNextBubble(90);
      return true;
    } catch {
      return false;
    }
  }

  private getBusRefs(): AudioBusRefs | null {
    if (!this.ctx || !this.mixBus || !this.reverbSend || !this.delaySend) {
      return null;
    }
    return {
      ctx: this.ctx,
      mixBus: this.mixBus,
      reverbSend: this.reverbSend,
      delaySend: this.delaySend,
      pinkNoiseBuffer: this.pinkNoiseBuffer,
      tuningHz: this.tuningHz,
    };
  }

  private registerNode<T extends AudioNode>(node: T): T {
    this.persistentNodes.push(node);
    return node;
  }

  private registerSource<T extends AudioScheduledSourceNode>(src: T): T {
    this.persistentSources.push(src);
    this.persistentNodes.push(src);
    return src;
  }

  private buildAudioGraph(ctx: AudioContext): void {
    const now = ctx.currentTime;
    const mixBus = this.registerNode(ctx.createGain());
    mixBus.gain.setValueAtTime(0.92, now);
    this.mixBus = mixBus;

    const warmthShaper = this.registerNode(ctx.createWaveShaper());
    warmthShaper.curve = createSoftKneeCurve();
    warmthShaper.oversample = "2x";

    const compressor = this.registerNode(ctx.createDynamicsCompressor());
    compressor.threshold.setValueAtTime(-16, now);
    compressor.knee.setValueAtTime(24, now);
    compressor.ratio.setValueAtTime(3.5, now);
    compressor.attack.setValueAtTime(0.012, now);
    compressor.release.setValueAtTime(0.18, now);

    const masterGain = this.registerNode(ctx.createGain());
    masterGain.gain.setValueAtTime(0.0001, now);
    this.masterGain = masterGain;

    const analyser = this.registerNode(ctx.createAnalyser());
    analyser.fftSize = 64;
    analyser.smoothingTimeConstant = 0.8;
    this.analyser = analyser;
    this.freqBins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

    mixBus.connect(warmthShaper);
    warmthShaper.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);

    this.pinkNoiseBuffer = createPinkNoiseAudioBuffer(ctx, 4);
    const reverbSend = this.buildReverbSend(ctx, mixBus, now);
    this.buildDelaySend(ctx, mixBus, reverbSend, now);
    this.buildPadAndVelvetBed(ctx, mixBus, reverbSend, now);
    this.buildBeamAndExhaleBeds(ctx, mixBus, reverbSend, now);
    this.setHarmonics(this.currentHarmonics);
  }

  private buildReverbSend(
    ctx: AudioContext,
    mixBus: GainNode,
    now: number,
  ): GainNode {
    const reverbSend = this.registerNode(ctx.createGain());
    reverbSend.gain.setValueAtTime(0.85, now);
    this.reverbSend = reverbSend;

    const convolver = this.registerNode(ctx.createConvolver());
    convolver.buffer = createSpaceReverbImpulse(ctx, 2.6);

    const reverbTone = this.registerNode(ctx.createBiquadFilter());
    reverbTone.type = "lowpass";
    reverbTone.frequency.setValueAtTime(1150, now);

    const reverbReturn = this.registerNode(ctx.createGain());
    reverbReturn.gain.setValueAtTime(0.32, now);

    reverbSend.connect(convolver);
    convolver.connect(reverbTone);
    reverbTone.connect(reverbReturn);
    reverbReturn.connect(mixBus);
    return reverbSend;
  }

  private buildDelaySend(
    ctx: AudioContext,
    mixBus: GainNode,
    reverbSend: GainNode,
    now: number,
  ): GainNode {
    const delaySend = this.registerNode(ctx.createGain());
    delaySend.gain.setValueAtTime(0.8, now);
    this.delaySend = delaySend;

    const delayL = this.registerNode(ctx.createDelay(1.0));
    delayL.delayTime.setValueAtTime(0.38, now);
    const delayR = this.registerNode(ctx.createDelay(1.0));
    delayR.delayTime.setValueAtTime(0.38, now);

    const delayToneL = this.registerNode(ctx.createBiquadFilter());
    delayToneL.type = "lowpass";
    delayToneL.frequency.setValueAtTime(900, now);
    const delayToneR = this.registerNode(ctx.createBiquadFilter());
    delayToneR.type = "lowpass";
    delayToneR.frequency.setValueAtTime(900, now);

    const fbLtoR = this.registerNode(ctx.createGain());
    fbLtoR.gain.setValueAtTime(0.35, now);
    const fbRtoL = this.registerNode(ctx.createGain());
    fbRtoL.gain.setValueAtTime(0.35, now);

    const panL = this.registerNode(ctx.createStereoPanner());
    panL.pan.setValueAtTime(-0.62, now);
    const panR = this.registerNode(ctx.createStereoPanner());
    panR.pan.setValueAtTime(0.62, now);

    const delayReturn = this.registerNode(ctx.createGain());
    delayReturn.gain.setValueAtTime(0.36, now);

    delaySend.connect(delayL);
    delayL.connect(delayToneL);
    delayToneL.connect(panL);
    delayToneL.connect(fbLtoR);
    fbLtoR.connect(delayR);

    delayR.connect(delayToneR);
    delayToneR.connect(panR);
    delayToneR.connect(fbRtoL);
    fbRtoL.connect(delayL);

    panL.connect(delayReturn);
    panR.connect(delayReturn);
    delayReturn.connect(mixBus);
    delayReturn.connect(reverbSend);
    return delaySend;
  }

  private buildPadAndVelvetBed(
    ctx: AudioContext,
    mixBus: GainNode,
    reverbSend: GainNode,
    now: number,
  ): void {
    const freqs = getAmbientFrequencies(this.tuningHz);
    const padFilter = this.registerNode(ctx.createBiquadFilter());
    padFilter.type = "lowpass";
    padFilter.frequency.setValueAtTime(300, now);
    padFilter.Q.setValueAtTime(1.15, now);
    this.padFilter = padFilter;

    const padPanner = this.registerNode(ctx.createStereoPanner());
    padPanner.pan.setValueAtTime(0, now);

    const padOut = this.registerNode(ctx.createGain());
    padOut.gain.setValueAtTime(0.42, now);

    padFilter.connect(padPanner);
    padPanner.connect(padOut);
    padOut.connect(mixBus);
    padOut.connect(reverbSend);

    for (const det of [-3.5, 3.5]) {
      const osc = this.registerSource(ctx.createOscillator());
      const g = this.registerNode(ctx.createGain());
      osc.type = "sine";
      osc.frequency.setValueAtTime(freqs.padRoot, now);
      osc.detune.setValueAtTime(det, now);
      g.gain.setValueAtTime(0.24, now);
      osc.connect(g);
      g.connect(padFilter);
      osc.start(now);
      this.padRootOscs.push(osc);
    }

    for (const det of [-4.2, 4.2]) {
      const osc = this.registerSource(ctx.createOscillator());
      const g = this.registerNode(ctx.createGain());
      osc.type = "sine";
      osc.frequency.setValueAtTime(freqs.padFifth, now);
      osc.detune.setValueAtTime(det, now);
      g.gain.setValueAtTime(0.15, now);
      osc.connect(g);
      g.connect(padFilter);
      osc.start(now);
      this.padFifthOscs.push(osc);
    }

    const glowOsc = this.registerSource(ctx.createOscillator());
    const glowGain = this.registerNode(ctx.createGain());
    glowOsc.type = "triangle";
    glowOsc.frequency.setValueAtTime(freqs.padRoot * 2, now);
    glowOsc.detune.setValueAtTime(2.5, now);
    glowGain.gain.setValueAtTime(0.025 + this.currentHarmonics * 0.05, now);
    glowOsc.connect(glowGain);
    glowGain.connect(padFilter);
    glowOsc.start(now);
    this.padHarmonicGlowOsc = glowOsc;
    this.padHarmonicGlowGain = glowGain;

    const padLfo = this.registerSource(ctx.createOscillator());
    padLfo.type = "sine";
    padLfo.frequency.setValueAtTime(0.08, now);
    const padCutoffDepth = this.registerNode(ctx.createGain());
    padCutoffDepth.gain.setValueAtTime(80, now);
    const padPanDepth = this.registerNode(ctx.createGain());
    padPanDepth.gain.setValueAtTime(0.28, now);
    padLfo.connect(padCutoffDepth);
    padCutoffDepth.connect(padFilter.frequency);
    padLfo.connect(padPanDepth);
    padPanDepth.connect(padPanner.pan);
    padLfo.start(now);

    const velvetSrc = this.registerSource(ctx.createBufferSource());
    velvetSrc.buffer = this.pinkNoiseBuffer;
    velvetSrc.loop = true;
    const velvetFilter = this.registerNode(ctx.createBiquadFilter());
    velvetFilter.type = "lowpass";
    velvetFilter.frequency.setValueAtTime(280, now);
    velvetFilter.Q.setValueAtTime(0.7, now);
    const velvetGain = this.registerNode(ctx.createGain());
    velvetGain.gain.setValueAtTime(0.04, now);
    velvetSrc.connect(velvetFilter);
    velvetFilter.connect(velvetGain);
    velvetGain.connect(mixBus);
    velvetSrc.start(now);
  }

  private buildBeamAndExhaleBeds(
    ctx: AudioContext,
    mixBus: GainNode,
    reverbSend: GainNode,
    now: number,
  ): void {
    const freqs = getAmbientFrequencies(this.tuningHz);
    const beamFilter = this.registerNode(ctx.createBiquadFilter());
    beamFilter.type = "lowpass";
    beamFilter.frequency.setValueAtTime(480, now);
    beamFilter.Q.setValueAtTime(1.8, now);
    this.beamFilter = beamFilter;

    const beamShimmerGain = this.registerNode(ctx.createGain());
    beamShimmerGain.gain.setValueAtTime(0.85, now);

    const beamGain = this.registerNode(ctx.createGain());
    beamGain.gain.setValueAtTime(0.0001, now);
    this.beamGain = beamGain;

    const beamRootOsc = this.registerSource(ctx.createOscillator());
    const beamRootG = this.registerNode(ctx.createGain());
    beamRootOsc.type = "sine";
    beamRootOsc.frequency.setValueAtTime(freqs.laserBeamRoot, now);
    beamRootG.gain.setValueAtTime(0.24, now);
    beamRootOsc.connect(beamRootG);
    beamRootG.connect(beamFilter);
    beamRootOsc.start(now);
    this.beamRootOsc = beamRootOsc;

    const beamOctOsc = this.registerSource(ctx.createOscillator());
    const beamOctG = this.registerNode(ctx.createGain());
    beamOctOsc.type = "triangle";
    beamOctOsc.frequency.setValueAtTime(freqs.laserBeamOctave, now);
    beamOctOsc.detune.setValueAtTime(3.5, now);
    beamOctG.gain.setValueAtTime(0.11, now);
    beamOctOsc.connect(beamOctG);
    beamOctG.connect(beamFilter);
    beamOctOsc.start(now);
    this.beamOctaveOsc = beamOctOsc;

    const beamLfo = this.registerSource(ctx.createOscillator());
    beamLfo.type = "sine";
    beamLfo.frequency.setValueAtTime(14, now);
    const beamAmpDepth = this.registerNode(ctx.createGain());
    beamAmpDepth.gain.setValueAtTime(0.14, now);
    const beamCutDepth = this.registerNode(ctx.createGain());
    beamCutDepth.gain.setValueAtTime(65, now);
    beamLfo.connect(beamAmpDepth);
    beamAmpDepth.connect(beamShimmerGain.gain);
    beamLfo.connect(beamCutDepth);
    beamCutDepth.connect(beamFilter.frequency);
    beamLfo.start(now);

    beamFilter.connect(beamShimmerGain);
    beamShimmerGain.connect(beamGain);
    beamGain.connect(mixBus);
    beamGain.connect(reverbSend);

    const exhaleBedSrc = this.registerSource(ctx.createBufferSource());
    exhaleBedSrc.buffer = this.pinkNoiseBuffer;
    exhaleBedSrc.loop = true;

    const exhaleBedFilter = this.registerNode(ctx.createBiquadFilter());
    exhaleBedFilter.type = "bandpass";
    exhaleBedFilter.frequency.setValueAtTime(260, now);
    exhaleBedFilter.Q.setValueAtTime(1.2, now);

    const exhaleBedGain = this.registerNode(ctx.createGain());
    exhaleBedGain.gain.setValueAtTime(0.0001, now);

    exhaleBedSrc.connect(exhaleBedFilter);
    exhaleBedFilter.connect(exhaleBedGain);
    exhaleBedGain.connect(mixBus);
    exhaleBedGain.connect(reverbSend);
    exhaleBedSrc.start(now);

    this.exhaleBedFilter = exhaleBedFilter;
    this.exhaleBedGain = exhaleBedGain;
  }

  private scheduleNextBell(overrideDelayMs?: number): void {
    if (typeof window === "undefined") {
      return;
    }
    if (this.bellTimer !== null) {
      window.clearTimeout(this.bellTimer);
      this.bellTimer = null;
    }
    const delayMs = overrideDelayMs ?? 4000 + Math.random() * 3000;
    this.bellTimer = window.setTimeout(() => {
      this.bellTimer = null;
      if (this.muted || this.ctx?.state !== "running") {
        return;
      }
      const bus = this.getBusRefs();
      if (bus) {
        this.lastBellIndex = playCelestialBellNote(
          bus,
          this.currentHarmonics,
          this.lastBellIndex,
        );
      }
      this.scheduleNextBell();
    }, delayMs);
  }

  private scheduleNextBubble(overrideDelayMs?: number): void {
    if (typeof window === "undefined") {
      return;
    }
    if (this.bubbleTimer !== null) {
      window.clearTimeout(this.bubbleTimer);
      this.bubbleTimer = null;
    }
    const baseDelay = overrideDelayMs ?? Math.round(60 + Math.random() * 70);
    this.bubbleTimer = window.setTimeout(() => {
      this.bubbleTimer = null;
      if (this.muted || this.ctx?.state !== "running") {
        return;
      }
      const bus = this.getBusRefs();
      if (bus && this.bubbleIntensity >= 0.08) {
        spawnWarmWaterBubble(bus, this.bubbleIntensity);
      }
      this.scheduleNextBubble();
    }, baseDelay);
  }

  private dispatchCue(cue: AudioCueId): void {
    if (this.muted || this.ctx?.state !== "running") {
      return;
    }
    const bus = this.getBusRefs();
    if (!bus) {
      return;
    }
    this.onCueTriggered?.(cue);

    switch (cue) {
      case "bong_materialize":
        playCue1BongMaterialize(bus);
        break;
      case "celestial_arrival":
        playCue2CelestialArrival(bus);
        break;
      case "earth_load":
        playCue3EarthLoadAndClink(bus);
        break;
      case "eye_laser_onset":
        playCue4EyeLaserOnset(bus);
        break;
      case "exhale_climax":
        playCue5ExhaleAndAurora(bus);
        break;
    }
  }

  public setPuffHold(holding: boolean): void {
    if (holding === this.isPuffHolding) {
      return;
    }
    this.isPuffHolding = holding;
    if (this.muted || !this.ctx) {
      return;
    }

    const nowMs =
      typeof performance !== "undefined" ? performance.now() : Date.now();
    if (holding) {
      if (this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      this.bubbleIntensity = 0.95;
      if (this.cueTracker.canFireCue("eye_laser_onset", nowMs)) {
        this.cueTracker.markCueFired("eye_laser_onset", nowMs);
        this.dispatchCue("eye_laser_onset");
      } else {
        const bus = this.getBusRefs();
        if (bus) {
          spawnWarmWaterBubble(bus, 0.95);
        }
      }
      this.applyBeamGain(1.0);
      this.scheduleNextBubble(55);
    } else {
      this.applyBeamGain(0);
      if (this.cueTracker.canFireCue("exhale_climax", nowMs)) {
        this.cueTracker.markCueFired("exhale_climax", nowMs);
        this.dispatchCue("exhale_climax");
      }
    }
  }

  public triggerPuffFlare(): void {
    this.setPuffHold(true);
  }

  public resetScrollCueProgress(progress = 0): void {
    this.cueTracker.reset(progress);
  }

  private applyBeamGain(intensity: number): void {
    if (!this.ctx || !this.beamGain || !this.beamFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    const clamped = Math.min(1, Math.max(0, intensity));
    this.beamGain.gain.setTargetAtTime(
      Math.max(0.0001, clamped * 0.34),
      now,
      0.08,
    );
    this.beamFilter.frequency.setTargetAtTime(320 + clamped * 280, now, 0.1);
  }

  public updateChoreography(frame: AudioChoreographyFrame): void {
    const nowMs =
      typeof performance !== "undefined" ? performance.now() : Date.now();
    const holding = frame.isPuffHolding ?? this.isPuffHolding;
    const evalResult = this.cueTracker.step(
      frame.scrollProgress,
      nowMs,
      holding,
    );

    const visualBubbles = Math.min(1, Math.max(0, frame.waterBubbleIntensity));
    this.bubbleIntensity = holding
      ? 0.95
      : Math.max(evalResult.bubbleIntensity, visualBubbles * 0.78);

    if (this.muted || this.ctx?.state !== "running") {
      return;
    }

    for (const cue of evalResult.triggeredCues) {
      this.dispatchCue(cue);
    }

    const now = this.ctx.currentTime;
    const p = Math.min(1, Math.max(0, frame.scrollProgress));

    if (this.padFilter) {
      const baseCutoff = 260 + p * 85 + this.currentHarmonics * 65;
      this.padFilter.frequency.setTargetAtTime(baseCutoff, now, 0.25);
    }

    const combinedLaser = holding
      ? 1.0
      : Math.max(evalResult.laserIntensity, frame.eyeIgnition * 0.85);
    this.applyBeamGain(combinedLaser);

    if (this.exhaleBedGain && this.exhaleBedFilter) {
      const exhaleLvl = Math.max(
        evalResult.exhaleBedIntensity,
        frame.exhaleIntensity * 0.55,
      );
      const targetWind = Math.max(0.0001, exhaleLvl * 0.16);
      const windFreq =
        195 +
        exhaleLvl * 165 +
        frame.smokeTurbulence * 48 +
        evalResult.scrollVelocity * 35;
      this.exhaleBedGain.gain.setTargetAtTime(targetWind, now, 0.22);
      this.exhaleBedFilter.frequency.setTargetAtTime(
        Math.min(620, windFreq),
        now,
        0.22,
      );
    }
  }

  public setTuning(hz: TuningFrequency): void {
    this.tuningHz = hz;
    if (!this.ctx || !this.initialized) {
      return;
    }
    const now = this.ctx.currentTime;
    const f = getAmbientFrequencies(hz);

    for (const osc of this.padRootOscs) {
      osc.frequency.setTargetAtTime(f.padRoot, now, 0.28);
    }
    for (const osc of this.padFifthOscs) {
      osc.frequency.setTargetAtTime(f.padFifth, now, 0.28);
    }
    this.padHarmonicGlowOsc?.frequency.setTargetAtTime(
      f.padRoot * 2,
      now,
      0.28,
    );
    this.beamRootOsc?.frequency.setTargetAtTime(f.laserBeamRoot, now, 0.22);
    this.beamOctaveOsc?.frequency.setTargetAtTime(f.laserBeamOctave, now, 0.22);
  }

  public setHarmonics(value: number): void {
    this.currentHarmonics = Math.min(1, Math.max(0, value));
    if (!this.ctx || !this.initialized) {
      return;
    }
    const now = this.ctx.currentTime;
    this.padFilter?.Q.setTargetAtTime(
      0.9 + this.currentHarmonics * 1.4,
      now,
      0.18,
    );
    this.padHarmonicGlowGain?.gain.setTargetAtTime(
      0.015 + this.currentHarmonics * 0.065,
      now,
      0.18,
    );
  }

  private rampMasterGain(target: number, durationSec: number): void {
    if (!this.ctx || !this.masterGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const safeTarget = Math.max(0.0001, target);
    const param = this.masterGain.gain;
    const current = Math.max(0.0001, param.value);
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
    param.exponentialRampToValueAtTime(
      safeTarget,
      now + Math.max(0.03, durationSec),
    );
  }

  private clearMuteSuspendTimer(): void {
    if (this.muteSuspendTimer !== null && typeof window !== "undefined") {
      window.clearTimeout(this.muteSuspendTimer);
      this.muteSuspendTimer = null;
    }
  }

  private stopSchedulers(): void {
    if (typeof window === "undefined") {
      return;
    }
    if (this.bellTimer !== null) {
      window.clearTimeout(this.bellTimer);
      this.bellTimer = null;
    }
    if (this.bubbleTimer !== null) {
      window.clearTimeout(this.bubbleTimer);
      this.bubbleTimer = null;
    }
  }

  public async setMuted(nextMuted: boolean): Promise<boolean> {
    if (!nextMuted && !this.initialized) {
      return this.ignite();
    }

    this.clearMuteSuspendTimer();
    this.muted = nextMuted;

    if (!nextMuted) {
      if (this.ctx?.state === "suspended") {
        await this.ctx.resume();
      }
      this.rampMasterGain(MASTER_DEFAULT_GAIN, 0.45);
      this.scheduleNextBell(1800);
      this.scheduleNextBubble(90);
    } else {
      this.stopSchedulers();
      this.rampMasterGain(0.0001, 0.35);
      if (typeof window !== "undefined" && this.ctx) {
        const ctxRef = this.ctx;
        this.muteSuspendTimer = window.setTimeout(() => {
          this.muteSuspendTimer = null;
          if (this.muted && ctxRef.state === "running") {
            ctxRef.suspend().catch(() => undefined);
          }
        }, 420);
      }
    }

    return !this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getFrequencyBars(barCount: number): number[] | null {
    if (!this.analyser || !this.freqBins || this.muted) {
      return null;
    }
    this.analyser.getByteFrequencyData(this.freqBins);
    const bars: number[] = [];
    const usableBins = Math.min(this.freqBins.length, 24);
    for (let i = 0; i < barCount; i++) {
      const binIdx = Math.min(
        usableBins - 1,
        Math.floor((i / barCount) * usableBins),
      );
      const norm = this.freqBins[binIdx] / 255;
      bars.push(Math.min(1, Math.max(0.06, norm * 1.45)));
    }
    return bars;
  }

  public getAudioStream(): MediaStream | null {
    if (this.muted || !this.ctx || !this.analyser) {
      return null;
    }
    try {
      if (!this.captureDest) {
        this.captureDest = this.ctx.createMediaStreamDestination();
        this.analyser.connect(this.captureDest);
      }
      return this.captureDest.stream;
    } catch {
      return null;
    }
  }

  public dispose(): void {
    this.clearMuteSuspendTimer();
    this.stopSchedulers();
    this.muted = true;
    this.isPuffHolding = false;

    for (const src of this.persistentSources) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    for (const node of this.persistentNodes) {
      try {
        node.disconnect();
      } catch {
        // already disconnected
      }
    }
    this.persistentSources = [];
    this.persistentNodes = [];
    this.padRootOscs = [];
    this.padFifthOscs = [];
    this.padFilter = null;
    this.padHarmonicGlowGain = null;
    this.padHarmonicGlowOsc = null;
    this.beamRootOsc = null;
    this.beamOctaveOsc = null;
    this.beamFilter = null;
    this.beamGain = null;
    this.exhaleBedFilter = null;
    this.exhaleBedGain = null;
    this.reverbSend = null;
    this.delaySend = null;
    this.mixBus = null;
    this.masterGain = null;
    this.analyser = null;
    this.pinkNoiseBuffer = null;

    if (this.captureDest) {
      try {
        this.captureDest.disconnect();
      } catch {
        // already disconnected
      }
      this.captureDest = null;
    }

    if (this.ctx) {
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
    this.initialized = false;
  }
}

