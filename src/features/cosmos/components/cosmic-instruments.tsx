"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useId, useRef, type JSX, type RefObject } from "react";

import {
  buildOscilloscopePath,
  getAstrologicalPhase,
  sampleIdleSpectrum,
  type TuningFrequency,
} from "../timeline/hud-telemetry";

interface CosmicSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  accentColor?: string;
  onChange: (nextValue: number) => void;
}

export function CosmicSlider({
  label,
  value,
  min,
  max,
  step,
  displayValue,
  accentColor = "#f5b855",
  onChange,
}: CosmicSliderProps): JSX.Element {
  const inputId = useId();
  const ratio = Math.min(
    1,
    Math.max(0, (value - min) / Math.max(0.0001, max - min)),
  );

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="font-telemetry text-[10px] tracking-[0.14em] text-[#cfc6b8] uppercase"
        >
          {label}
        </label>
        <span className="font-telemetry text-[11px] font-medium text-[#fff6e6]">
          {displayValue}
        </span>
      </div>

      <div className="relative flex h-[18px] items-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 h-[3px] overflow-hidden rounded-full bg-[#fff6e6]/12"
        >
          <div
            className="h-full origin-left rounded-full"
            style={{
              width: `${(ratio * 100).toFixed(1)}%`,
              background: `linear-gradient(90deg, rgba(155, 107, 255, 0.85), ${accentColor})`,
            }}
          />
        </div>
        <input
          id={inputId}
          aria-label={label}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            onChange(parseFloat(e.target.value));
          }}
          className="cosmic-slider relative z-10"
        />
      </div>
    </div>
  );
}

const ZODIAC_TICKS = Array.from({ length: 12 }, (_, i) => {
  const rad = (i / 12) * Math.PI * 2;
  return {
    id: `zodiac-${i}`,
    x1: 28 + Math.cos(rad) * 19,
    y1: 28 + Math.sin(rad) * 19,
    x2: 28 + Math.cos(rad) * 23,
    y2: 28 + Math.sin(rad) * 23,
    major: i % 3 === 0,
  };
});

function RotaryAstroDial({ angleDeg }: { angleDeg: number }): JSX.Element {
  return (
    <div
      className="flex h-[56px] w-[56px] shrink-0 items-center justify-center rounded-full"
      style={{
        backgroundColor: "rgba(5, 7, 14, 0.88)",
        border: "1px solid rgba(245, 184, 85, 0.26)",
      }}
    >
      <svg viewBox="0 0 56 56" className="h-[52px] w-[52px]" aria-hidden="true">
        <circle
          cx="28"
          cy="28"
          r="22"
          fill="none"
          stroke="rgba(245,184,85,0.28)"
          strokeWidth="0.8"
          strokeDasharray="2 3"
        />
        <circle
          cx="28"
          cy="28"
          r="14"
          fill="none"
          stroke="rgba(155,107,255,0.34)"
          strokeWidth="0.7"
        />
        {ZODIAC_TICKS.map((tick) => (
          <line
            key={tick.id}
            x1={tick.x1}
            y1={tick.y1}
            x2={tick.x2}
            y2={tick.y2}
            stroke={tick.major ? "#f5b855" : "rgba(255,246,230,0.35)"}
            strokeWidth={tick.major ? "1.1" : "0.6"}
          />
        ))}
        <g transform={`rotate(${angleDeg.toFixed(1)} 28 28)`}>
          <line
            x1="28"
            y1="28"
            x2="28"
            y2="9"
            stroke="#f5b855"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="28" cy="10" r="2.2" fill="#3be8d0" />
        </g>
        <circle cx="28" cy="28" r="2.5" fill="#fff6e6" />
      </svg>
    </div>
  );
}

interface OscilloscopeAstroDialProps {
  scrollProgress: number;
  harmonics: number;
  puffActivityRef: RefObject<number>;
  getFrequencyBars: (count: number) => number[] | null;
}

function useOscilloscopeAnimation({
  scrollProgress,
  harmonics,
  puffActivityRef,
  getFrequencyBars,
}: Omit<OscilloscopeAstroDialProps, "harmonics"> & { harmonics: number }) {
  const wavePrimaryRef = useRef<SVGPathElement | null>(null);
  const waveHarmonicRef = useRef<SVGPathElement | null>(null);
  const scrollRef = useRef(scrollProgress);
  const harmonicsRef = useRef(harmonics);

  useEffect(() => {
    scrollRef.current = scrollProgress;
  }, [scrollProgress]);

  useEffect(() => {
    harmonicsRef.current = harmonics;
  }, [harmonics]);

  useEffect(() => {
    let phase = 0;
    const timer = window.setInterval(() => {
      phase += 0.22;
      const liveBars = getFrequencyBars(8);
      const audioEnergy = liveBars
        ? liveBars.reduce((acc, v) => acc + v, 0) / liveBars.length
        : 0.24;
      const activity = Math.min(
        1,
        audioEnergy * 0.75 +
          scrollRef.current * 0.35 +
          puffActivityRef.current * 0.65,
      );

      wavePrimaryRef.current?.setAttribute(
        "d",
        buildOscilloscopePath({
          width: 136,
          height: 54,
          phase,
          harmonics: harmonicsRef.current,
          activity,
          samples: 40,
        }),
      );
      waveHarmonicRef.current?.setAttribute(
        "d",
        buildOscilloscopePath({
          width: 136,
          height: 54,
          phase: -phase * 0.78 + 1.1,
          harmonics: Math.min(1, harmonicsRef.current + 0.25),
          activity: activity * 0.72,
          samples: 40,
        }),
      );
    }, 66);

    return () => {
      window.clearInterval(timer);
    };
  }, [getFrequencyBars, puffActivityRef]);

  return { wavePrimaryRef, waveHarmonicRef };
}

/**
 * Inline SVG Analog Oscilloscope & Astrological Phase Dial.
 */
export function OscilloscopeAstroDial({
  scrollProgress,
  harmonics,
  puffActivityRef,
  getFrequencyBars,
}: OscilloscopeAstroDialProps): JSX.Element {
  const { wavePrimaryRef, waveHarmonicRef } = useOscilloscopeAnimation({
    scrollProgress,
    harmonics,
    puffActivityRef,
    getFrequencyBars,
  });

  const astro = getAstrologicalPhase(scrollProgress, harmonics);
  const initialPrimary = buildOscilloscopePath({
    width: 136,
    height: 54,
    phase: 0,
    harmonics,
    activity: 0.35,
    samples: 40,
  });
  const initialSecondary = buildOscilloscopePath({
    width: 136,
    height: 54,
    phase: 1.1,
    harmonics: Math.min(1, harmonics + 0.25),
    activity: 0.25,
    samples: 40,
  });

  return (
    <div
      className="mt-3 border-t border-[#fff6e6]/10 pt-3"
      aria-label={`Astrological phase dial: ${astro.constellation}, ${astro.phaseLabel}`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="font-telemetry text-[9px] tracking-[0.12em] whitespace-nowrap text-[#d9c49e] uppercase">
          Oscilloscope · Dial
        </span>
        <span className="font-telemetry text-[9px] tracking-[0.08em] whitespace-nowrap text-[#f5b855]">
          {Math.round(astro.angleDeg)}° {astro.constellation}
        </span>
      </div>

      <div className="flex items-center gap-2.5">
        <div
          className="relative flex-1 overflow-hidden rounded-lg"
          style={{
            backgroundColor: "rgba(5, 7, 14, 0.85)",
            border: "1px solid rgba(245, 184, 85, 0.2)",
          }}
        >
          <svg
            viewBox="0 0 136 54"
            className="block h-[54px] w-full"
            role="img"
            aria-label="Live harmonic oscilloscope waveform"
          >
            <line
              x1="0"
              y1="27"
              x2="136"
              y2="27"
              stroke="rgba(245,184,85,0.16)"
              strokeWidth="0.7"
            />
            <line
              x1="34"
              y1="0"
              x2="34"
              y2="54"
              stroke="rgba(255,246,230,0.08)"
              strokeWidth="0.6"
            />
            <line
              x1="68"
              y1="0"
              x2="68"
              y2="54"
              stroke="rgba(245,184,85,0.14)"
              strokeWidth="0.7"
            />
            <line
              x1="102"
              y1="0"
              x2="102"
              y2="54"
              stroke="rgba(255,246,230,0.08)"
              strokeWidth="0.6"
            />
            <path
              ref={waveHarmonicRef}
              d={initialSecondary}
              fill="none"
              stroke="#9b6bff"
              strokeWidth="1.1"
              strokeOpacity="0.62"
            />
            <path
              ref={wavePrimaryRef}
              d={initialPrimary}
              fill="none"
              stroke="#f5b855"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <RotaryAstroDial angleDeg={astro.angleDeg} />
      </div>

      <p className="font-telemetry mt-1 text-[9px] tracking-[0.12em] text-[#a69e92]">
        Phase · <span className="text-[#e8decb]">{astro.phaseLabel}</span>
      </p>
    </div>
  );
}

interface AudioSpectrumVisualizerProps {
  audioActive: boolean;
  tuningHz: TuningFrequency;
  harmonics: number;
  puffActivityRef: RefObject<number>;
  getFrequencyBars: (count: number) => number[] | null;
  onSelectTuning: (hz: TuningFrequency) => void;
  onToggleAudio: () => void;
}

const BAR_COUNT = 18;
const BAR_SPECS = Array.from({ length: BAR_COUNT }, (_, i) => {
  const ratio = i / (BAR_COUNT - 1);
  let color = "#c084fc";
  if (ratio < 0.35) {
    color = "#f5b855";
  } else if (ratio < 0.7) {
    color = "#3be8d0";
  }
  return { id: `spec-bar-${i}`, index: i, color };
});

function useSpectrumAnimation({
  tuningHz,
  harmonics,
  puffActivityRef,
  getFrequencyBars,
}: Pick<
  AudioSpectrumVisualizerProps,
  "tuningHz" | "harmonics" | "puffActivityRef" | "getFrequencyBars"
>) {
  const barRefs = useRef<Array<HTMLDivElement | null>>([]);
  const tuningRef = useRef(tuningHz);
  const harmonicsRef = useRef(harmonics);

  useEffect(() => {
    tuningRef.current = tuningHz;
  }, [tuningHz]);

  useEffect(() => {
    harmonicsRef.current = harmonics;
  }, [harmonics]);

  useEffect(() => {
    let t = 0;
    const timer = window.setInterval(() => {
      t += 0.085;
      const live = getFrequencyBars(BAR_COUNT);
      const values =
        live ??
        sampleIdleSpectrum({
          barCount: BAR_COUNT,
          elapsed: t,
          harmonics: harmonicsRef.current,
          tuningHz: tuningRef.current,
          activity: puffActivityRef.current,
        });
      for (let i = 0; i < BAR_COUNT; i++) {
        const el = barRefs.current[i];
        if (el) {
          el.style.transform = `scaleY(${values[i].toFixed(3)})`;
        }
      }
    }, 66);

    return () => {
      window.clearInterval(timer);
    };
  }, [getFrequencyBars, puffActivityRef]);

  return barRefs;
}

export function AudioSpectrumVisualizer({
  audioActive,
  tuningHz,
  harmonics,
  puffActivityRef,
  getFrequencyBars,
  onSelectTuning,
  onToggleAudio,
}: AudioSpectrumVisualizerProps): JSX.Element {
  const barRefs = useSpectrumAnimation({
    tuningHz,
    harmonics,
    puffActivityRef,
    getFrequencyBars,
  });

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-telemetry text-[10px] tracking-[0.12em] whitespace-nowrap text-[#cfc6b8] uppercase">
          Audio Freq
        </span>

        <div className="flex shrink-0 items-center gap-1">
          {([432, 528] as const).map((hz) => {
            const selected = tuningHz === hz;
            return (
              <button
                key={hz}
                type="button"
                onClick={() => {
                  onSelectTuning(hz);
                }}
                aria-pressed={selected}
                aria-label={`Tune cosmic drone to ${hz} Hertz`}
                className="font-telemetry cursor-pointer rounded px-2 py-0.5 text-[10px] tracking-[0.04em] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#f5b855]"
                style={{
                  backgroundColor: selected
                    ? "rgba(245, 184, 85, 0.22)"
                    : "rgba(255, 246, 230, 0.06)",
                  color: selected ? "#fff6e6" : "#a69e92",
                  border: selected
                    ? "1px solid rgba(245, 184, 85, 0.55)"
                    : "1px solid rgba(255, 246, 230, 0.1)",
                }}
              >
                {hz} Hz
              </button>
            );
          })}

          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={
              audioActive ? "Mute cosmic audio" : "Unmute cosmic audio"
            }
            aria-pressed={audioActive}
            className="ml-0.5 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded transition-colors focus-visible:outline-2 focus-visible:outline-[#f5b855]"
            style={{
              backgroundColor: audioActive
                ? "rgba(59, 232, 208, 0.16)"
                : "rgba(255, 246, 230, 0.06)",
              border: audioActive
                ? "1px solid rgba(59, 232, 208, 0.45)"
                : "1px solid rgba(255, 246, 230, 0.14)",
            }}
          >
            {audioActive ? (
              <Volume2
                className="h-3.5 w-3.5 text-[#3be8d0]"
                aria-hidden="true"
              />
            ) : (
              <VolumeX
                className="h-3.5 w-3.5 text-[#a69e92]"
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      </div>

      <div
        className="flex h-10 items-end justify-between gap-[3px] rounded-lg px-2 py-1.5"
        style={{
          backgroundColor: "rgba(5, 7, 14, 0.85)",
          border: "1px solid rgba(245, 184, 85, 0.2)",
        }}
        role="img"
        aria-label={
          audioActive
            ? `Active ${tuningHz} Hz audio frequency visualizer`
            : `Muted ${tuningHz} Hz harmonic preview`
        }
      >
        {BAR_SPECS.map((bar) => (
          <div
            key={bar.id}
            ref={(el) => {
              barRefs.current[bar.index] = el;
            }}
            className="h-full flex-1 origin-bottom rounded-t-sm"
            style={{
              backgroundColor: bar.color,
              opacity: audioActive ? 0.92 : 0.48,
              transform: "scaleY(0.18)",
            }}
          />
        ))}
      </div>
    </div>
  );
}
