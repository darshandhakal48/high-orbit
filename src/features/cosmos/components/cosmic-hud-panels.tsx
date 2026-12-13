"use client";

import {
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Film,
  RotateCcw,
  Square,
} from "lucide-react";
import type { JSX, RefObject } from "react";

import { PLANETS } from "../config/solar-data";
import {
  cyclePlanetSelection,
  type HudTelemetryState,
  type TuningFrequency,
} from "../timeline/hud-telemetry";

import {
  AudioSpectrumVisualizer,
  CosmicSlider,
  OscilloscopeAstroDial,
} from "./cosmic-instruments";
import type { CinematicExportState } from "./use-cinematic-export";

export const DARK_GLASS_PANEL_STYLE = {
  backgroundColor: "rgba(10, 12, 20, 0.78)",
  border: "1px solid rgba(245, 184, 85, 0.22)",
  boxShadow:
    "inset 0 1px 0 rgba(255, 246, 230, 0.08), 0 14px 36px rgba(0, 0, 0, 0.45)",
} as const;

export function getExportLabel(
  isRecording: boolean,
  isSaved: boolean,
  exportPercent: number,
  idleLabel: string,
): string {
  if (isRecording) {
    return `Stop Export (${exportPercent}%)`;
  }
  if (isSaved) {
    return "Video Saved";
  }
  return idleLabel;
}

export function getExportBorder(
  isRecording: boolean,
  isSaved: boolean,
  fallback = "1px solid rgba(245, 184, 85, 0.3)",
): string {
  if (isRecording) {
    return "1px solid rgba(255, 120, 92, 0.6)";
  }
  if (isSaved) {
    return "1px solid rgba(59, 232, 208, 0.5)";
  }
  return fallback;
}

export function ExportStatusIcon({
  isRecording,
  isSaved,
}: {
  isRecording: boolean;
  isSaved: boolean;
}): JSX.Element {
  if (isRecording) {
    return (
      <Square
        className="h-3 w-3 shrink-0 fill-current text-[#ff8766]"
        aria-hidden="true"
      />
    );
  }
  if (isSaved) {
    return (
      <Check className="h-3.5 w-3.5 shrink-0 text-[#3be8d0]" aria-hidden="true" />
    );
  }
  return (
    <Film className="h-3.5 w-3.5 shrink-0 text-[#f5b855]" aria-hidden="true" />
  );
}

interface CelestialDeckBodyProps {
  hudState: HudTelemetryState;
  scrollProgress: number;
  puffActivityRef: RefObject<number>;
  getFrequencyBars: (count: number) => number[] | null;
  onUpdateHud: <K extends keyof HudTelemetryState>(
    key: K,
    value: HudTelemetryState[K],
  ) => void;
}

export function CelestialDeckBody({
  hudState,
  scrollProgress,
  puffActivityRef,
  getFrequencyBars,
  onUpdateHud,
}: CelestialDeckBodyProps): JSX.Element {
  return (
    <div className="space-y-3">
      <CosmicSlider
        label="Orbital Scale"
        value={hudState.orbitalScale}
        min={0.5}
        max={1.8}
        step={0.05}
        displayValue={`${hudState.orbitalScale.toFixed(2)}×`}
        accentColor="#f5b855"
        onChange={(v) => {
          onUpdateHud("orbitalScale", v);
        }}
      />
      <CosmicSlider
        label="Smoke Turbulence"
        value={hudState.smokeTurbulence}
        min={0.2}
        max={2.4}
        step={0.05}
        displayValue={`${Math.round((hudState.smokeTurbulence / 2.4) * 100)}%`}
        accentColor="#c084fc"
        onChange={(v) => {
          onUpdateHud("smokeTurbulence", v);
        }}
      />
      <CosmicSlider
        label="Gravity"
        value={hudState.gravitySpeed}
        min={0}
        max={3.0}
        step={0.05}
        displayValue={`${hudState.gravitySpeed.toFixed(2)}g`}
        accentColor="#3be8d0"
        onChange={(v) => {
          onUpdateHud("gravitySpeed", v);
        }}
      />
      <CosmicSlider
        label="Celestial Harmonics"
        value={hudState.celestialHarmonics}
        min={0}
        max={1}
        step={0.02}
        displayValue={`${Math.round(hudState.celestialHarmonics * 100)}%`}
        accentColor="#ff944d"
        onChange={(v) => {
          onUpdateHud("celestialHarmonics", v);
        }}
      />

      <OscilloscopeAstroDial
        scrollProgress={scrollProgress}
        harmonics={hudState.celestialHarmonics}
        puffActivityRef={puffActivityRef}
        getFrequencyBars={getFrequencyBars}
      />
    </div>
  );
}

function PlanetOrbitButtons({
  focusedPlanet,
  onSelectPlanet,
}: {
  focusedPlanet: HudTelemetryState["focusedPlanet"];
  onSelectPlanet: (planet: HudTelemetryState["focusedPlanet"]) => void;
}): JSX.Element {
  return (
    <div
      className="flex flex-nowrap items-center justify-center gap-[4px]"
      role="group"
      aria-label="Select solar system body"
    >
      <button
        type="button"
        onClick={() => {
          onSelectPlanet(null);
        }}
        aria-label="Free Orbit overview"
        aria-pressed={focusedPlanet === null}
        title="Free Orbit"
        className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full transition-transform focus-visible:outline-2 focus-visible:outline-[#f5b855]"
        style={{
          backgroundColor:
            focusedPlanet === null
              ? "rgba(245, 184, 85, 0.25)"
              : "transparent",
          border:
            focusedPlanet === null
              ? "1px solid #f5b855"
              : "1px solid rgba(255,246,230,0.16)",
        }}
      >
        <Compass className="h-3 w-3 text-[#f5b855]" aria-hidden="true" />
      </button>

      {PLANETS.map((planet) => {
        const isSelected = focusedPlanet === planet.id;
        const sizePx =
          planet.id === "jupiter" || planet.id === "saturn" ? 11 : 9;
        return (
          <button
            key={planet.id}
            type="button"
            onClick={() => {
              onSelectPlanet(isSelected ? null : planet.id);
            }}
            aria-label={`Focus ${planet.name}`}
            aria-pressed={isSelected}
            title={planet.name}
            className="relative inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full transition-transform hover:scale-125 focus-visible:outline-2 focus-visible:outline-[#f5b855]"
            style={{
              boxShadow: isSelected
                ? "0 0 0 1.5px #fff6e6, 0 0 8px rgba(245,184,85,0.75)"
                : "none",
            }}
          >
            <span
              aria-hidden="true"
              className="block rounded-full"
              style={{
                width: sizePx,
                height: sizePx,
                background: `radial-gradient(circle at 32% 32%, ${planet.colorAccent}, ${planet.colorPrimary} 68%, ${planet.colorSecondary})`,
              }}
            />
            {planet.id === "saturn" && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute h-[4px] w-[15px] -rotate-12 rounded-full border border-[#ebd3a7]/80"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

function PlanetLockSection({
  focusedPlanet,
  onSelectPlanet,
}: {
  focusedPlanet: HudTelemetryState["focusedPlanet"];
  onSelectPlanet: (planet: HudTelemetryState["focusedPlanet"]) => void;
}): JSX.Element {
  const selectedPlanetSpec = focusedPlanet
    ? (PLANETS.find((p) => p.id === focusedPlanet) ?? null)
    : null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="font-telemetry text-[10px] tracking-[0.14em] text-[#cfc6b8] uppercase">
          Planet Lock
        </span>
        <span
          data-testid="focused-planet-label"
          className="font-telemetry max-w-[130px] truncate text-[10px] tracking-[0.1em] text-[#f5b855]"
        >
          {selectedPlanetSpec ? selectedPlanetSpec.name : "Free Orbit"}
        </span>
      </div>

      <div
        className="flex items-center justify-between gap-1 rounded-lg px-1.5 py-1.5"
        style={{
          backgroundColor: "rgba(5, 7, 14, 0.85)",
          border: "1px solid rgba(245, 184, 85, 0.2)",
        }}
      >
        <button
          type="button"
          onClick={() => {
            onSelectPlanet(cyclePlanetSelection(focusedPlanet, -1));
          }}
          aria-label="Previous planet"
          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[#d9c49e] transition-colors hover:bg-[#fff6e6]/10 hover:text-[#fff6e6] focus-visible:outline-2 focus-visible:outline-[#f5b855]"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <PlanetOrbitButtons
          focusedPlanet={focusedPlanet}
          onSelectPlanet={onSelectPlanet}
        />

        <button
          type="button"
          onClick={() => {
            onSelectPlanet(cyclePlanetSelection(focusedPlanet, 1));
          }}
          aria-label="Next planet"
          className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[#d9c49e] transition-colors hover:bg-[#fff6e6]/10 hover:text-[#fff6e6] focus-visible:outline-2 focus-visible:outline-[#f5b855]"
        >
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <p className="font-telemetry truncate text-[9px] tracking-[0.1em] text-[#a69e92]">
        {selectedPlanetSpec
          ? selectedPlanetSpec.subtitle
          : "Scroll-driven cosmic ride"}
      </p>
    </div>
  );
}

function ExportActionBlock({
  exportState,
  exportPercent,
  exportError,
  onStartExport,
  onCancelExport,
}: {
  exportState: CinematicExportState;
  exportPercent: number;
  exportError: string | null;
  onStartExport: () => void;
  onCancelExport: () => void;
}): JSX.Element {
  const isRecording = exportState === "recording";
  const isSaved = exportState === "saved";

  let exportBg = "rgba(15, 18, 30, 0.85)";
  if (isRecording) {
    exportBg = "rgba(255, 92, 66, 0.2)";
  } else if (isSaved) {
    exportBg = "rgba(59, 232, 208, 0.18)";
  }

  return (
    <>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          data-testid="export-video-button"
          data-export-state={exportState}
          onClick={isRecording ? onCancelExport : onStartExport}
          aria-label={
            isRecording
              ? `Stop cinematic video export (${exportPercent}%)`
              : "Export full cinematic video from start to finish"
          }
          className="font-telemetry relative inline-flex min-h-[38px] flex-1 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl px-3 py-2 text-[10px] font-semibold tracking-[0.11em] whitespace-nowrap uppercase transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5b855]"
          style={{
            backgroundColor: exportBg,
            color: isSaved ? "#3be8d0" : "#f5efe3",
            border: getExportBorder(isRecording, isSaved),
          }}
        >
          {isRecording && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 bg-[#ff7b54]/20 transition-all duration-150"
              style={{ width: `${Math.max(4, exportPercent)}%` }}
            />
          )}
          <span className="relative inline-flex items-center gap-1.5">
            <ExportStatusIcon isRecording={isRecording} isSaved={isSaved} />
            <span>
              {getExportLabel(
                isRecording,
                isSaved,
                exportPercent,
                "Export Full Video",
              )}
            </span>
          </span>
        </button>
      </div>
      {exportError && (
        <p
          role="status"
          className="font-telemetry text-[9px] leading-snug text-[#ff9b7b]"
        >
          {exportError}
        </p>
      )}
    </>
  );
}

function ReplayAndExportSection(params: {
  animationCompleted: boolean;
  exportState: CinematicExportState;
  exportPercent: number;
  exportError: string | null;
  onRestartAnimation: () => void;
  onStartExport: () => void;
  onCancelExport: () => void;
}): JSX.Element {
  const {
    animationCompleted,
    exportState,
    exportPercent,
    exportError,
    onRestartAnimation,
    onStartExport,
    onCancelExport,
  } = params;

  return (
    <div className="space-y-2 pt-1">
      {animationCompleted && (
        <button
          type="button"
          data-testid="restart-animation-button"
          onClick={onRestartAnimation}
          aria-label="Restart animation from Scene 01"
          className="font-telemetry relative inline-flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl px-3 py-2.5 text-[10px] font-semibold tracking-[0.11em] whitespace-nowrap text-[#fff6e6] uppercase transition-transform select-none hover:scale-[1.01] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5b855] active:scale-[0.98]"
          style={{
            background:
              "linear-gradient(135deg, rgba(245, 184, 85, 0.22) 0%, rgba(155, 107, 255, 0.24) 100%)",
            border: "1px solid rgba(245, 184, 85, 0.5)",
            boxShadow: "inset 0 1px 0 rgba(255, 246, 230, 0.14)",
          }}
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[#f5b855]" aria-hidden="true" />
          <span>Restart Animation</span>
        </button>
      )}

      <ExportActionBlock
        exportState={exportState}
        exportPercent={exportPercent}
        exportError={exportError}
        onStartExport={onStartExport}
        onCancelExport={onCancelExport}
      />
    </div>
  );
}

interface AstralConsoleBodyProps {
  hudState: HudTelemetryState;
  scrollProgress: number;
  audioActive: boolean;
  exportState: CinematicExportState;
  exportPercent: number;
  exportError: string | null;
  puffActivityRef: RefObject<number>;
  getFrequencyBars: (count: number) => number[] | null;
  onUpdateHud: <K extends keyof HudTelemetryState>(
    key: K,
    value: HudTelemetryState[K],
  ) => void;
  onToggleAudio: () => void;
  onRestartAnimation: () => void;
  onStartExport: () => void;
  onCancelExport: () => void;
}

export function AstralConsoleBody({
  hudState,
  scrollProgress,
  audioActive,
  exportState,
  exportPercent,
  exportError,
  puffActivityRef,
  getFrequencyBars,
  onUpdateHud,
  onToggleAudio,
  onRestartAnimation,
  onStartExport,
  onCancelExport,
}: AstralConsoleBodyProps): JSX.Element {
  return (
    <div className="space-y-3.5">
      <PlanetLockSection
        focusedPlanet={hudState.focusedPlanet}
        onSelectPlanet={(planet) => {
          onUpdateHud("focusedPlanet", planet);
        }}
      />

      <div className="border-t border-[#fff6e6]/10 pt-2.5">
        <AudioSpectrumVisualizer
          audioActive={audioActive}
          tuningHz={hudState.tuningHz}
          harmonics={hudState.celestialHarmonics}
          puffActivityRef={puffActivityRef}
          getFrequencyBars={getFrequencyBars}
          onSelectTuning={(hz: TuningFrequency) => {
            onUpdateHud("tuningHz", hz);
          }}
          onToggleAudio={onToggleAudio}
        />
      </div>

      <div className="border-t border-[#fff6e6]/10 pt-2.5">
        <CosmicSlider
          label="Light Emission"
          value={hudState.lightEmission}
          min={0.2}
          max={1.8}
          step={0.05}
          displayValue={`${Math.round(hudState.lightEmission * 100)}%`}
          accentColor="#ffcf75"
          onChange={(v) => {
            onUpdateHud("lightEmission", v);
          }}
        />
      </div>

      <ReplayAndExportSection
        animationCompleted={scrollProgress >= 0.96}
        exportState={exportState}
        exportPercent={exportPercent}
        exportError={exportError}
        onRestartAnimation={onRestartAnimation}
        onStartExport={onStartExport}
        onCancelExport={onCancelExport}
      />
    </div>
  );
}
