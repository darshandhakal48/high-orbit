"use client";

import {
  ArrowDown,
  ExternalLink,
  EyeOff,
  Gauge,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type JSX, type RefObject } from "react";

import type { QualityMode } from "../config/render-profile";
import type { HudTelemetryState } from "../timeline/hud-telemetry";
import type { SceneChapter } from "../timeline/scroll-timeline";

import {
  AstralConsoleBody,
  CelestialDeckBody,
  DARK_GLASS_PANEL_STYLE,
} from "./cosmic-hud-panels";
import type { CinematicExportState } from "./use-cinematic-export";

interface CosmicHudProps {
  hudState: HudTelemetryState;
  activeChapter: SceneChapter;
  scrollProgress: number;
  scrollProgressBarRef?: RefObject<HTMLDivElement | null>;
  qualityMode: QualityMode;
  recommendLowQuality: boolean;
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
  onToggleQuality: () => void;
  onSelectLowQuality: () => void;
  onDismissRecommendation: () => void;
  onToggleAudio: () => void;
  onRestartAnimation: () => void;
  onStartExport: () => void;
  onCancelExport: () => void;
}

function QualityToggleButton({
  qualityMode,
  compact = false,
  onToggleQuality,
}: {
  qualityMode: QualityMode;
  compact?: boolean;
  onToggleQuality: () => void;
}): JSX.Element {
  const isHigh = qualityMode === "high";
  let label = isHigh ? "High Quality" : "Low Quality";
  if (compact) {
    label = isHigh ? "High" : "Low";
  }
  return (
    <button
      type="button"
      data-testid={compact ? "mobile-quality-toggle" : "quality-toggle-button"}
      data-quality-mode={qualityMode}
      onClick={onToggleQuality}
      aria-label={
        isHigh
          ? "Switch to Lower Quality for smoother performance"
          : "Switch to Higher Quality with full shaders"
      }
      aria-pressed={!isHigh}
      className={
        compact
          ? "font-telemetry inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[10px] tracking-[0.08em] uppercase transition-colors"
          : "font-telemetry inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-[11px] tracking-[0.11em] whitespace-nowrap uppercase transition-colors focus-visible:outline-2 focus-visible:outline-[#f5b855]"
      }
      style={{
        ...DARK_GLASS_PANEL_STYLE,
        color: isHigh ? "#fff6e6" : "#3be8d0",
        border: isHigh
          ? "1px solid rgba(245, 184, 85, 0.36)"
          : "1px solid rgba(59, 232, 208, 0.45)",
      }}
    >
      {isHigh ? (
        <Sparkles className="h-3.5 w-3.5 text-[#f5b855]" aria-hidden="true" />
      ) : (
        <Gauge className="h-3.5 w-3.5 text-[#3be8d0]" aria-hidden="true" />
      )}
      <span>{label}</span>
    </button>
  );
}

function LowQualityRecommendationPill({
  onSelectLowQuality,
  onDismiss,
}: {
  onSelectLowQuality: () => void;
  onDismiss: () => void;
}): JSX.Element {
  return (
    <div
      role="status"
      data-testid="low-quality-recommendation"
      className="font-telemetry flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[10px] tracking-[0.06em] text-[#e8decb]"
      style={{
        backgroundColor: "rgba(10, 14, 24, 0.9)",
        border: "1px solid rgba(59, 232, 208, 0.4)",
        boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
      }}
    >
      <span className="text-[#cfc6b8]">Lagging on mobile?</span>
      <button
        type="button"
        onClick={onSelectLowQuality}
        className="cursor-pointer rounded-md bg-[#3be8d0]/20 px-2 py-0.5 font-semibold text-[#3be8d0] uppercase transition-colors hover:bg-[#3be8d0]/30"
      >
        Use Low Quality
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss quality recommendation"
        className="inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded text-[#a69e92] hover:text-[#fff6e6]"
      >
        <X className="h-3 w-3" aria-hidden="true" />
      </button>
    </div>
  );
}

function DesktopCollapsedActions({
  hudState,
  qualityMode,
  recommendLowQuality,
  audioActive,
  onToggleQuality,
  onSelectLowQuality,
  onDismissRecommendation,
  onToggleAudio,
}: Pick<
  CosmicHudProps,
  | "hudState"
  | "qualityMode"
  | "recommendLowQuality"
  | "audioActive"
  | "onToggleQuality"
  | "onSelectLowQuality"
  | "onDismissRecommendation"
  | "onToggleAudio"
>): JSX.Element {
  return (
    <div className="pointer-events-auto flex flex-col items-end gap-1.5">
      <div className="flex items-center justify-end gap-2">
        <QualityToggleButton
          qualityMode={qualityMode}
          onToggleQuality={onToggleQuality}
        />

        <button
          type="button"
          onClick={onToggleAudio}
          aria-label={audioActive ? "Mute cosmic audio" : "Enable cosmic audio"}
          aria-pressed={audioActive}
          className="font-telemetry inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-[11px] tracking-[0.1em] text-[#f5efe3] focus-visible:outline-2 focus-visible:outline-[#f5b855]"
          style={DARK_GLASS_PANEL_STYLE}
        >
          {audioActive ? (
            <Volume2 className="h-3.5 w-3.5 text-[#f5b855]" aria-hidden="true" />
          ) : (
            <VolumeX className="h-3.5 w-3.5 text-[#a69e92]" aria-hidden="true" />
          )}
          <span>{audioActive ? `${hudState.tuningHz} Hz` : "Muted"}</span>
        </button>
      </div>
      {recommendLowQuality && (
        <LowQualityRecommendationPill
          onSelectLowQuality={onSelectLowQuality}
          onDismiss={onDismissRecommendation}
        />
      )}
    </div>
  );
}

function DesktopAstralConsolePanel(
  props: CosmicHudProps,
): JSX.Element {
  return (
    <aside
      aria-label="Planetary focus and audio ignition controls"
      data-testid="astral-console-panel"
      className="pointer-events-auto w-[284px] shrink-0"
    >
      <div className="rounded-2xl p-3.5" style={DARK_GLASS_PANEL_STYLE}>
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#fff6e6]/10 pb-2.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <Sparkles
              className="h-3.5 w-3.5 shrink-0 text-[#f5b855]"
              aria-hidden="true"
            />
            <span className="font-telemetry truncate text-[10px] tracking-[0.16em] text-[#e8decb] uppercase">
              Astral Console
            </span>
          </div>
          <span className="font-telemetry text-[10px] text-[#3be8d0]">
            {props.hudState.tuningHz} Hz
          </span>
        </div>
        <AstralConsoleBody {...props} />
      </div>
    </aside>
  );
}

function DesktopHudBar(
  props: CosmicHudProps & {
    panelsVisible: boolean;
    onSetPanelsVisible: (visible: boolean) => void;
  },
): JSX.Element {
  const {
    panelsVisible,
    onSetPanelsVisible,
    hudState,
    scrollProgress,
    qualityMode,
    recommendLowQuality,
    audioActive,
    puffActivityRef,
    getFrequencyBars,
    onUpdateHud,
    onToggleQuality,
    onSelectLowQuality,
    onDismissRecommendation,
    onToggleAudio,
  } = props;

  return (
    <div className="hidden items-start justify-between gap-6 md:flex">
      {panelsVisible ? (
        <aside
          aria-label="Orbital telemetry controls"
          data-testid="celestial-deck-panel"
          className="pointer-events-auto w-[280px] shrink-0"
        >
          <div className="rounded-2xl p-3.5" style={DARK_GLASS_PANEL_STYLE}>
            <div className="mb-3 flex items-center justify-between gap-1.5 border-b border-[#fff6e6]/10 pb-2.5">
              <div className="min-w-0">
                <p className="font-telemetry text-[9px] tracking-[0.11em] whitespace-nowrap text-[#f5b855] uppercase">
                  PROJECT: HIGH ORBIT // SOL-420
                </p>
                <p className="font-editorial mt-0.5 text-sm leading-tight font-semibold text-[#fff6e6]">
                  Celestial Deck
                </p>
              </div>
              <button
                type="button"
                data-testid="toggle-hud-panels"
                onClick={() => {
                  onSetPanelsVisible(false);
                }}
                aria-label="Hide Celestial Deck and Astral Console"
                aria-expanded={true}
                className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#d9c49e] transition-colors hover:bg-[#fff6e6]/10 hover:text-[#fff6e6] focus-visible:outline-2 focus-visible:outline-[#f5b855]"
              >
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <CelestialDeckBody
              hudState={hudState}
              scrollProgress={scrollProgress}
              puffActivityRef={puffActivityRef}
              getFrequencyBars={getFrequencyBars}
              onUpdateHud={onUpdateHud}
            />
          </div>
        </aside>
      ) : (
        <div className="pointer-events-auto flex items-center">
          <button
            type="button"
            data-testid="toggle-hud-panels"
            onClick={() => {
              onSetPanelsVisible(true);
            }}
            aria-label="Show Celestial Deck and Astral Console"
            aria-expanded={false}
            className="font-telemetry inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-[11px] tracking-[0.12em] text-[#f5efe3] uppercase transition-colors hover:text-[#fff6e6] focus-visible:outline-2 focus-visible:outline-[#f5b855]"
            style={DARK_GLASS_PANEL_STYLE}
          >
            <SlidersHorizontal
              className="h-3.5 w-3.5 text-[#f5b855]"
              aria-hidden="true"
            />
            <span>Controls</span>
          </button>
        </div>
      )}

      {panelsVisible ? (
        <DesktopAstralConsolePanel {...props} />
      ) : (
        <DesktopCollapsedActions
          hudState={hudState}
          qualityMode={qualityMode}
          recommendLowQuality={recommendLowQuality}
          audioActive={audioActive}
          onToggleQuality={onToggleQuality}
          onSelectLowQuality={onSelectLowQuality}
          onDismissRecommendation={onDismissRecommendation}
          onToggleAudio={onToggleAudio}
        />
      )}
    </div>
  );
}

function MobileHudHeader({
  tuningHz,
  qualityMode,
  recommendLowQuality,
  audioActive,
  onToggleQuality,
  onSelectLowQuality,
  onDismissRecommendation,
  onToggleAudio,
}: {
  tuningHz: number;
  qualityMode: QualityMode;
  recommendLowQuality: boolean;
  audioActive: boolean;
  onToggleQuality: () => void;
  onSelectLowQuality: () => void;
  onDismissRecommendation: () => void;
  onToggleAudio: () => void;
}): JSX.Element {
  return (
    <header className="flex flex-col gap-2 md:hidden">
      <div className="flex items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-baseline gap-2">
          <span className="font-editorial text-base font-semibold tracking-tight whitespace-nowrap text-[#fff6e6]">
            High Orbit
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <QualityToggleButton
            qualityMode={qualityMode}
            compact={true}
            onToggleQuality={onToggleQuality}
          />

          <button
            type="button"
            onClick={onToggleAudio}
            aria-label={audioActive ? "Mute cosmic audio" : "Enable cosmic audio"}
            aria-pressed={audioActive}
            className="font-telemetry inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] tracking-[0.08em] text-[#f5efe3]"
            style={DARK_GLASS_PANEL_STYLE}
          >
            {audioActive ? (
              <>
                <Volume2
                  className="h-3.5 w-3.5 text-[#3be8d0]"
                  aria-hidden="true"
                />
                <span>{tuningHz} Hz</span>
              </>
            ) : (
              <>
                <VolumeX
                  className="h-3.5 w-3.5 text-[#a69e92]"
                  aria-hidden="true"
                />
                <span>Muted</span>
              </>
            )}
          </button>
        </div>
      </div>

      {recommendLowQuality && (
        <div className="pointer-events-auto flex justify-end">
          <LowQualityRecommendationPill
            onSelectLowQuality={onSelectLowQuality}
            onDismiss={onDismissRecommendation}
          />
        </div>
      )}
    </header>
  );
}

function CreatorCreditLink(): JSX.Element {
  return (
    <a
      href="https://www.instagram.com/muktinath_darsan/"
      target="_blank"
      rel="noopener noreferrer"
      data-testid="creator-credit-link"
      aria-label="Created by biramichu — open Instagram profile in a new tab"
      className="font-telemetry pointer-events-auto mt-1.5 inline-flex items-center gap-1.5 text-[10px] tracking-[0.12em] text-[#d9c49e] transition-colors hover:text-[#f5b855] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5b855]"
    >
      <span>Created by</span>
      <span className="font-semibold text-[#fff6e6] underline decoration-[#f5b855]/60 underline-offset-2">
        biramichu
      </span>
      <ExternalLink className="h-2.5 w-2.5 text-[#f5b855]" aria-hidden="true" />
    </a>
  );
}

function HudFooter({
  activeChapter,
  scrollProgress,
  scrollProgressBarRef,
  mobileDrawerOpen,
  onRestartAnimation,
  onOpenMobileDrawer,
}: {
  activeChapter: SceneChapter;
  scrollProgress: number;
  scrollProgressBarRef?: RefObject<HTMLDivElement | null>;
  mobileDrawerOpen: boolean;
  onRestartAnimation: () => void;
  onOpenMobileDrawer: () => void;
}): JSX.Element {
  return (
    <footer className="flex items-end justify-between gap-3">
      <div className="max-w-[215px] sm:max-w-md">
        <p className="font-telemetry mb-0.5 text-[10px] tracking-[0.16em] text-[#f5b855] sm:mb-1 sm:text-[11px]">
          Scene {String(activeChapter.index).padStart(2, "0")}
        </p>
        <h2 className="font-editorial text-xl leading-tight font-semibold text-[#fff6e6] sm:text-3xl">
          {activeChapter.title}
        </h2>
        <p className="mt-1 hidden text-xs leading-snug text-[#cfc6b8] sm:block sm:text-sm">
          {activeChapter.caption}
        </p>
        <CreatorCreditLink />
      </div>

      <div className="flex shrink-0 flex-col items-end gap-2">
        {scrollProgress < 0.08 && (
          <div className="font-telemetry hidden items-center gap-1.5 text-[11px] tracking-[0.14em] text-[#d9c49e] md:flex">
            <span>Scroll to Drift</span>
            <ArrowDown
              className="h-3.5 w-3.5 text-[#f5b855]"
              aria-hidden="true"
            />
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-2 md:hidden">
          {scrollProgress >= 0.96 && (
            <button
              type="button"
              data-testid="mobile-restart-animation-button"
              onClick={onRestartAnimation}
              aria-label="Restart animation from Scene 01"
              className="font-telemetry inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-[10px] font-semibold tracking-[0.12em] text-[#f5b855] uppercase select-none"
              style={{
                background: "rgba(10, 12, 20, 0.82)",
                border: "1px solid rgba(245, 184, 85, 0.42)",
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Restart</span>
            </button>
          )}

          <button
            type="button"
            data-testid="mobile-telemetry-toggle"
            onClick={onOpenMobileDrawer}
            aria-label="Open telemetry controls"
            aria-expanded={mobileDrawerOpen}
            className="font-telemetry inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-[10px] tracking-[0.12em] text-[#fff6e6] uppercase"
            style={DARK_GLASS_PANEL_STYLE}
          >
            <SlidersHorizontal
              className="h-3.5 w-3.5 text-[#f5b855]"
              aria-hidden="true"
            />
            <span>Controls</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div
            className="hidden h-[2px] w-28 overflow-hidden rounded-full bg-[#fff6e6]/15 sm:block"
            aria-hidden="true"
          >
            <div
              ref={scrollProgressBarRef}
              className="h-full origin-left bg-[#f5b855] transition-transform duration-150"
              style={{
                transform: `scaleX(${Math.max(0.06, scrollProgress)})`,
              }}
            />
          </div>
          <span
            data-testid="scene-counter"
            className="font-telemetry text-xs font-medium tracking-[0.14em] whitespace-nowrap text-[#fff6e6] sm:text-sm"
          >
            {activeChapter.code}
          </span>
        </div>
      </div>
    </footer>
  );
}

function MobileDrawerTabBar({
  mobileTab,
  onSetTab,
}: {
  mobileTab: "telemetry" | "planets";
  onSetTab: (tab: "telemetry" | "planets") => void;
}): JSX.Element {
  return (
    <div
      className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl p-1"
      style={{
        backgroundColor: "rgba(5, 7, 14, 0.85)",
        border: "1px solid rgba(245, 184, 85, 0.16)",
      }}
      role="tablist"
      aria-label="Telemetry sections"
    >
      <button
        type="button"
        role="tab"
        aria-selected={mobileTab === "telemetry"}
        onClick={() => {
          onSetTab("telemetry");
        }}
        className="font-telemetry cursor-pointer rounded-lg py-2 text-[10px] tracking-[0.14em] uppercase transition-colors"
        style={{
          backgroundColor:
            mobileTab === "telemetry"
              ? "rgba(245, 184, 85, 0.2)"
              : "transparent",
          color: mobileTab === "telemetry" ? "#fff6e6" : "#a69e92",
        }}
      >
        Orbit &amp; Dial
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mobileTab === "planets"}
        onClick={() => {
          onSetTab("planets");
        }}
        className="font-telemetry cursor-pointer rounded-lg py-2 text-[10px] tracking-[0.14em] uppercase transition-colors"
        style={{
          backgroundColor:
            mobileTab === "planets" ? "rgba(245, 184, 85, 0.2)" : "transparent",
          color: mobileTab === "planets" ? "#fff6e6" : "#a69e92",
        }}
      >
        Planets &amp; Audio
      </button>
    </div>
  );
}

function MobileTelemetryDrawer(
  props: CosmicHudProps & {
    open: boolean;
    mobileTab: "telemetry" | "planets";
    onSetTab: (tab: "telemetry" | "planets") => void;
    onClose: () => void;
  },
): JSX.Element {
  const {
    open,
    mobileTab,
    onSetTab,
    onClose,
    hudState,
    scrollProgress,
    puffActivityRef,
    getFrequencyBars,
    onUpdateHud,
  } = props;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="pointer-events-auto fixed inset-0 z-30 flex flex-col justify-end bg-[#05060d]/55 md:hidden"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-label="High Orbit mobile telemetry console"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => {
              e.stopPropagation();
            }}
            className="max-h-[70vh] w-full overflow-y-auto rounded-t-3xl px-5 pt-4 pb-6"
            style={{
              backgroundColor: "rgba(10, 12, 20, 0.96)",
              borderTop: "1px solid rgba(245, 184, 85, 0.32)",
              boxShadow: "0 -16px 40px rgba(0, 0, 0, 0.65)",
            }}
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#fff6e6]/10 pb-3">
              <div>
                <p className="font-telemetry text-[9px] tracking-[0.18em] text-[#f5b855] uppercase">
                  PROJECT: HIGH ORBIT // SOL-420
                </p>
                <p className="font-editorial text-base font-semibold text-[#fff6e6]">
                  Cosmic Telemetry
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close telemetry controls"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#fff6e6]/8 text-[#d9c49e] hover:text-[#fff6e6]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <MobileDrawerTabBar mobileTab={mobileTab} onSetTab={onSetTab} />

            {mobileTab === "telemetry" ? (
              <CelestialDeckBody
                hudState={hudState}
                scrollProgress={scrollProgress}
                puffActivityRef={puffActivityRef}
                getFrequencyBars={getFrequencyBars}
                onUpdateHud={onUpdateHud}
              />
            ) : (
              <AstralConsoleBody {...props} />
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function CosmicHud(props: CosmicHudProps): JSX.Element {
  const [panelsVisible, setPanelsVisible] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<"telemetry" | "planets">(
    "telemetry",
  );

  return (
    <motion.div
      data-panels-visible={panelsVisible ? "true" : "false"}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-6 lg:p-7"
    >
      <DesktopHudBar
        {...props}
        panelsVisible={panelsVisible}
        onSetPanelsVisible={setPanelsVisible}
      />

      <MobileHudHeader
        tuningHz={props.hudState.tuningHz}
        qualityMode={props.qualityMode}
        recommendLowQuality={props.recommendLowQuality}
        audioActive={props.audioActive}
        onToggleQuality={props.onToggleQuality}
        onSelectLowQuality={props.onSelectLowQuality}
        onDismissRecommendation={props.onDismissRecommendation}
        onToggleAudio={props.onToggleAudio}
      />

      <HudFooter
        activeChapter={props.activeChapter}
        scrollProgress={props.scrollProgress}
        scrollProgressBarRef={props.scrollProgressBarRef}
        mobileDrawerOpen={mobileDrawerOpen}
        onRestartAnimation={props.onRestartAnimation}
        onOpenMobileDrawer={() => {
          setMobileDrawerOpen(true);
        }}
      />

      <MobileTelemetryDrawer
        {...props}
        open={mobileDrawerOpen}
        mobileTab={mobileTab}
        onSetTab={setMobileTab}
        onClose={() => {
          setMobileDrawerOpen(false);
        }}
      />
    </motion.div>
  );
}
