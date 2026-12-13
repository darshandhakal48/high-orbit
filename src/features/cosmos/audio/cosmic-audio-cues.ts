import type { TuningFrequency } from "../timeline/hud-telemetry";

import {
  generatePaulKelletPinkNoise,
  getAmbientFrequencies,
} from "./audio-cue-engine";

export interface AudioBusRefs {
  ctx: AudioContext;
  mixBus: GainNode;
  reverbSend: GainNode;
  delaySend: GainNode;
  pinkNoiseBuffer: AudioBuffer | null;
  tuningHz: TuningFrequency;
}

export function autoDisconnect(
  source: AudioScheduledSourceNode,
  nodes: AudioNode[],
): void {
  source.onended = (): void => {
    for (const n of nodes) {
      try {
        n.disconnect();
      } catch {
        // already disconnected
      }
    }
  };
}

export function createSoftKneeCurve(samples = 1024): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * 1.18) / Math.tanh(1.18);
  }
  return curve;
}

export function createPinkNoiseAudioBuffer(
  ctx: AudioContext,
  seconds = 4,
): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  buffer.getChannelData(0).set(generatePaulKelletPinkNoise(length));
  buffer.getChannelData(1).set(generatePaulKelletPinkNoise(length));
  return buffer;
}

export function createSpaceReverbImpulse(
  ctx: AudioContext,
  durationSec = 2.6,
): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const pink = generatePaulKelletPinkNoise(length);
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const attack = Math.min(1, i / (ctx.sampleRate * 0.045));
      const decay = Math.pow(1 - t, 2.75);
      lp = lp * 0.84 + pink[i] * 0.16;
      data[i] = lp * attack * decay * 1.35;
    }
  }
  return impulse;
}

export function playWelcomeBloom(bus: AudioBusRefs): void {
  const { ctx, mixBus, reverbSend, delaySend, tuningHz } = bus;
  const now = ctx.currentTime;
  const freqs = getAmbientFrequencies(tuningHz);
  const notes = [freqs.bellScale[0], freqs.bellScale[2], freqs.bellScale[3]];

  notes.forEach((hz, i) => {
    const start = now + i * 0.11;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(hz, start);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(0.065 / (1 + i * 0.2), start + 0.14);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 2.4);

    osc.connect(env);
    env.connect(mixBus);
    env.connect(delaySend);
    env.connect(reverbSend);

    osc.start(start);
    osc.stop(start + 2.5);
    autoDisconnect(osc, [osc, env]);
  });
}

export function playCelestialBellNote(
  bus: AudioBusRefs,
  currentHarmonics: number,
  lastBellIndex: number,
): number {
  const { ctx, mixBus, delaySend, reverbSend, tuningHz } = bus;
  const now = ctx.currentTime;
  const scale = getAmbientFrequencies(tuningHz).bellScale;

  let idx = Math.floor(Math.random() * scale.length);
  if (idx === lastBellIndex) {
    idx =
      (idx + 1 + Math.floor(Math.random() * (scale.length - 1))) %
      scale.length;
  }
  const freq = scale[idx];

  const fundOsc = ctx.createOscillator();
  fundOsc.type = "sine";
  fundOsc.frequency.setValueAtTime(freq, now);

  const toneOsc = ctx.createOscillator();
  toneOsc.type = "triangle";
  toneOsc.frequency.setValueAtTime(freq * 2, now);
  toneOsc.detune.setValueAtTime(2.5, now);

  const toneGain = ctx.createGain();
  toneGain.gain.setValueAtTime(0.08 + currentHarmonics * 0.1, now);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(Math.min(640, freq * 2.2), now);
  lp.Q.setValueAtTime(0.9, now);

  const env = ctx.createGain();
  const peak = 0.085 + currentHarmonics * 0.035;
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(peak, now + 0.12);
  env.gain.exponentialRampToValueAtTime(0.0001, now + 0.12 + 2.8);

  const pan = ctx.createStereoPanner();
  pan.pan.setValueAtTime((Math.random() * 2 - 1) * 0.45, now);

  fundOsc.connect(lp);
  toneOsc.connect(toneGain);
  toneGain.connect(lp);
  lp.connect(env);
  env.connect(pan);
  pan.connect(mixBus);
  pan.connect(delaySend);
  pan.connect(reverbSend);

  const stopAt = now + 3.05;
  fundOsc.start(now);
  toneOsc.start(now);
  fundOsc.stop(stopAt);
  toneOsc.stop(stopAt);

  autoDisconnect(fundOsc, [fundOsc, toneOsc, toneGain, lp, env, pan]);
  return idx;
}

export function playCue1BongMaterialize(bus: AudioBusRefs): void {
  const { ctx, mixBus, delaySend, reverbSend, pinkNoiseBuffer, tuningHz } =
    bus;
  const now = ctx.currentTime;
  const arpeggio = getAmbientFrequencies(tuningHz).bongArpeggio;

  arpeggio.forEach((hz, idx) => {
    const start = now + idx * 0.07;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(hz, start);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(0.085 - idx * 0.01, start + 0.035);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 1.85);

    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(-0.3 + idx * 0.2, start);

    osc.connect(env);
    env.connect(pan);
    pan.connect(mixBus);
    pan.connect(delaySend);
    pan.connect(reverbSend);

    osc.start(start);
    osc.stop(start + 1.95);
    autoDisconnect(osc, [osc, env, pan]);
  });

  if (pinkNoiseBuffer) {
    const src = ctx.createBufferSource();
    src.buffer = pinkNoiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.setValueAtTime(6.5, now);
    bp.frequency.setValueAtTime(1200, now);
    bp.frequency.exponentialRampToValueAtTime(3200, now + 0.9);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.11, now + 0.14);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    src.connect(bp);
    bp.connect(env);
    env.connect(delaySend);
    env.connect(reverbSend);

    src.start(now, Math.random() * 1.5, 1.25);
    autoDisconnect(src, [src, bp, env]);
  }
}

export function playCue2CelestialArrival(bus: AudioBusRefs): void {
  const { ctx, mixBus, reverbSend, pinkNoiseBuffer, tuningHz } = bus;
  const now = ctx.currentTime;
  const freqs = getAmbientFrequencies(tuningHz);

  const subOsc = ctx.createOscillator();
  subOsc.type = "sine";
  subOsc.frequency.setValueAtTime(freqs.presenceSubStart, now);
  subOsc.frequency.exponentialRampToValueAtTime(
    freqs.presenceSubEnd,
    now + 1.4,
  );

  const subLp = ctx.createBiquadFilter();
  subLp.type = "lowpass";
  subLp.frequency.setValueAtTime(220, now);

  const subEnv = ctx.createGain();
  subEnv.gain.setValueAtTime(0.0001, now);
  subEnv.gain.linearRampToValueAtTime(0.24, now + 0.55);
  subEnv.gain.exponentialRampToValueAtTime(0.0001, now + 2.15);

  subOsc.connect(subLp);
  subLp.connect(subEnv);
  subEnv.connect(mixBus);
  subEnv.connect(reverbSend);
  subOsc.start(now);
  subOsc.stop(now + 2.25);
  autoDisconnect(subOsc, [subOsc, subLp, subEnv]);

  if (pinkNoiseBuffer) {
    const breathSrc = ctx.createBufferSource();
    breathSrc.buffer = pinkNoiseBuffer;

    const breathLp = ctx.createBiquadFilter();
    breathLp.type = "lowpass";
    breathLp.Q.setValueAtTime(1.4, now);
    breathLp.frequency.setValueAtTime(140, now);
    breathLp.frequency.exponentialRampToValueAtTime(420, now + 0.85);
    breathLp.frequency.exponentialRampToValueAtTime(180, now + 2.0);

    const breathEnv = ctx.createGain();
    breathEnv.gain.setValueAtTime(0.0001, now);
    breathEnv.gain.linearRampToValueAtTime(0.18, now + 0.65);
    breathEnv.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);

    breathSrc.connect(breathLp);
    breathLp.connect(breathEnv);
    breathEnv.connect(mixBus);
    breathEnv.connect(reverbSend);

    breathSrc.start(now, Math.random() * 1.2, 2.2);
    autoDisconnect(breathSrc, [breathSrc, breathLp, breathEnv]);
  }
}

export function playCue3EarthLoadAndClink(bus: AudioBusRefs): void {
  const { ctx, mixBus, reverbSend } = bus;
  const now = ctx.currentTime;

  const pullOsc = ctx.createOscillator();
  pullOsc.type = "sine";
  pullOsc.frequency.setValueAtTime(180, now);
  pullOsc.frequency.exponentialRampToValueAtTime(320, now + 0.25);

  const pullLp = ctx.createBiquadFilter();
  pullLp.type = "lowpass";
  pullLp.frequency.setValueAtTime(480, now);

  const pullEnv = ctx.createGain();
  pullEnv.gain.setValueAtTime(0.0001, now);
  pullEnv.gain.linearRampToValueAtTime(0.15, now + 0.08);
  pullEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

  pullOsc.connect(pullLp);
  pullLp.connect(pullEnv);
  pullEnv.connect(mixBus);
  pullEnv.connect(reverbSend);
  pullOsc.start(now);
  pullOsc.stop(now + 0.31);
  autoDisconnect(pullOsc, [pullOsc, pullLp, pullEnv]);

  const clinkStart = now + 0.23;
  const partials = [
    { hz: 2480, gain: 0.12 },
    { hz: 4190, gain: 0.075 },
  ];

  for (const p of partials) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(p.hz, clinkStart);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, clinkStart);
    env.gain.linearRampToValueAtTime(p.gain, clinkStart + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, clinkStart + 0.067);

    osc.connect(env);
    env.connect(mixBus);
    env.connect(reverbSend);
    osc.start(clinkStart);
    osc.stop(clinkStart + 0.08);
    autoDisconnect(osc, [osc, env]);
  }
}

export function playCue4EyeLaserOnset(bus: AudioBusRefs): void {
  const { ctx, mixBus, reverbSend, delaySend, tuningHz } = bus;
  const now = ctx.currentTime;
  const freqs = getAmbientFrequencies(tuningHz);

  const triOsc = ctx.createOscillator();
  triOsc.type = "triangle";
  triOsc.frequency.setValueAtTime(freqs.laserZapStart, now);
  triOsc.frequency.exponentialRampToValueAtTime(freqs.laserZapEnd, now + 0.18);

  const sineOsc = ctx.createOscillator();
  sineOsc.type = "sine";
  sineOsc.frequency.setValueAtTime(freqs.laserZapStart * 0.5, now);
  sineOsc.frequency.exponentialRampToValueAtTime(freqs.laserZapEnd, now + 0.18);

  const vibOsc = ctx.createOscillator();
  vibOsc.type = "sine";
  vibOsc.frequency.setValueAtTime(18, now);

  const vibDepth = ctx.createGain();
  vibDepth.gain.setValueAtTime(26, now);
  vibOsc.connect(vibDepth);
  vibDepth.connect(triOsc.frequency);
  vibDepth.connect(sineOsc.frequency);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.setValueAtTime(1.6, now);
  lp.frequency.setValueAtTime(1450, now);
  lp.frequency.exponentialRampToValueAtTime(520, now + 0.24);

  const triG = ctx.createGain();
  triG.gain.setValueAtTime(0.45, now);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(0.16, now + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

  triOsc.connect(triG);
  triG.connect(lp);
  sineOsc.connect(lp);
  lp.connect(env);
  env.connect(mixBus);
  env.connect(delaySend);
  env.connect(reverbSend);

  const stopAt = now + 0.38;
  triOsc.start(now);
  sineOsc.start(now);
  vibOsc.start(now);
  triOsc.stop(stopAt);
  sineOsc.stop(stopAt);
  vibOsc.stop(stopAt);
  autoDisconnect(triOsc, [triOsc, sineOsc, vibOsc, vibDepth, triG, lp, env]);
}

export function spawnWarmWaterBubble(
  bus: AudioBusRefs,
  intensity: number,
): void {
  const { ctx, mixBus, reverbSend, pinkNoiseBuffer } = bus;
  const now = ctx.currentTime;
  const dur = 0.035 + Math.random() * 0.04;
  const highVariant = Math.random() > 0.5;
  const startFreq = highVariant
    ? 310 + Math.random() * 65
    : 235 + Math.random() * 55;
  const endFreq = highVariant
    ? 720 + Math.random() * 110
    : 575 + Math.random() * 90;
  const vol = (0.075 + Math.random() * 0.045) * Math.min(1, intensity);

  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(920, now);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(vol, now + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  const pan = ctx.createStereoPanner();
  pan.pan.setValueAtTime((Math.random() * 2 - 1) * 0.25, now);

  osc.connect(lp);
  lp.connect(env);
  env.connect(pan);
  pan.connect(mixBus);
  pan.connect(reverbSend);

  osc.start(now);
  osc.stop(now + dur + 0.015);
  autoDisconnect(osc, [osc, lp, env, pan]);

  if (pinkNoiseBuffer) {
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = pinkNoiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.setValueAtTime(4.2, now);
    bp.frequency.setValueAtTime(startFreq * 1.15, now);
    bp.frequency.exponentialRampToValueAtTime(endFreq * 1.05, now + dur);

    const nEnv = ctx.createGain();
    nEnv.gain.setValueAtTime(0.0001, now);
    nEnv.gain.linearRampToValueAtTime(vol * 0.85, now + 0.007);
    nEnv.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    nSrc.connect(bp);
    bp.connect(nEnv);
    nEnv.connect(mixBus);
    nSrc.start(now, Math.random() * 2.0, dur + 0.01);
    autoDisconnect(nSrc, [nSrc, bp, nEnv]);
  }
}

export function playCue5ExhaleAndAurora(bus: AudioBusRefs): void {
  const { ctx, mixBus, reverbSend, delaySend, pinkNoiseBuffer, tuningHz } =
    bus;
  const now = ctx.currentTime;

  if (pinkNoiseBuffer) {
    const breathSrc = ctx.createBufferSource();
    breathSrc.buffer = pinkNoiseBuffer;

    const bpLow = ctx.createBiquadFilter();
    bpLow.type = "bandpass";
    bpLow.Q.setValueAtTime(1.65, now);
    bpLow.frequency.setValueAtTime(320, now);
    bpLow.frequency.exponentialRampToValueAtTime(170, now + 2.65);

    const bpHigh = ctx.createBiquadFilter();
    bpHigh.type = "bandpass";
    bpHigh.Q.setValueAtTime(1.85, now);
    bpHigh.frequency.setValueAtTime(740, now);
    bpHigh.frequency.exponentialRampToValueAtTime(210, now + 2.65);

    const panL = ctx.createStereoPanner();
    panL.pan.setValueAtTime(-0.34, now);
    const panR = ctx.createStereoPanner();
    panR.pan.setValueAtTime(0.34, now);

    const breathEnv = ctx.createGain();
    breathEnv.gain.setValueAtTime(0.0001, now);
    breathEnv.gain.linearRampToValueAtTime(0.24, now + 0.45);
    breathEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.45 + 2.2);

    breathSrc.connect(bpLow);
    breathSrc.connect(bpHigh);
    bpLow.connect(panL);
    bpHigh.connect(panR);
    panL.connect(breathEnv);
    panR.connect(breathEnv);
    breathEnv.connect(mixBus);
    breathEnv.connect(reverbSend);

    breathSrc.start(now, Math.random(), 2.75);
    autoDisconnect(breathSrc, [
      breathSrc,
      bpLow,
      bpHigh,
      panL,
      panR,
      breathEnv,
    ]);
  }

  const chord = getAmbientFrequencies(tuningHz).auroraChord;
  chord.forEach((hz, idx) => {
    const start = now + 0.18 + idx * 0.055;
    const osc = ctx.createOscillator();
    osc.type = idx % 2 === 0 ? "sine" : "triangle";
    osc.frequency.setValueAtTime(hz, start);
    osc.detune.setValueAtTime((idx - 2) * 3.2, start);

    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(580, start);
    lp.Q.setValueAtTime(0.85, start);

    const env = ctx.createGain();
    const notePeak = 0.062 - idx * 0.005;
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(notePeak, start + 0.75);
    env.gain.exponentialRampToValueAtTime(0.0001, start + 3.9);

    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(-0.5 + idx * 0.25, start);

    osc.connect(lp);
    lp.connect(env);
    env.connect(pan);
    pan.connect(mixBus);
    pan.connect(reverbSend);
    pan.connect(delaySend);

    osc.start(start);
    osc.stop(start + 4.05);
    autoDisconnect(osc, [osc, lp, env, pan]);
  });
}

