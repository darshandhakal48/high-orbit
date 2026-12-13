"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type JSX,
  type RefObject,
} from "react";

import type { AudioCueId } from "../audio/audio-cue-engine";
import { CosmicAudioEngine } from "../audio/cosmic-audio";
import {
  shouldRecommendLowQuality,
  type QualityMode,
} from "../config/render-profile";
import {
  createSolarSystemScene,
  type SolarSystemController,
} from "../scene/solar-system-scene";
import { sampleCelestialChoreography } from "../timeline/celestial-timeline";
import {
  DEFAULT_HUD_STATE,
  type HudTelemetryState,
} from "../timeline/hud-telemetry";
import {
  SCENE_CHAPTERS,
  getActiveChapter,
  type SceneChapter,
} from "../timeline/scroll-timeline";

import { CosmicHud } from "./cosmic-hud";
import { useCinematicExport } from "./use-cinematic-export";

gsap.registerPlugin(ScrollTrigger);

function resolveBongPhase(scrollProgress: number): string {
  if (scrollProgress < 0.01) {
    return "dormant";
  }
  if (scrollProgress < 0.24) {
    return "materializing";
  }
  return "materialized";
}

function resolveActPhase(scrollProgress: number): string {
  if (scrollProgress < 0.25) {
    return "bong";
  }
  if (scrollProgress < 0.4) {
    return "deity-emerge";
  }
  if (scrollProgress < 0.55) {
    return "earth-harvest";
  }
  if (scrollProgress < 0.75) {
    return "eye-ignition";
  }
  return "psychedelic-exhale";
}

function applyNumericHudSideEffect(params: {
  key: keyof HudTelemetryState;
  value: number;
  scene: SolarSystemController | null;
  audio: CosmicAudioEngine | null;
  smokeTurbulenceRef: RefObject<number>;
}): void {
  const { key, value, scene, audio, smokeTurbulenceRef } = params;
  const numericHandlers: Partial<Record<keyof HudTelemetryState, () => void>> = {
    orbitalScale: () => {
      scene?.setOrbitalScale(value);
    },
    smokeTurbulence: () => {
      smokeTurbulenceRef.current = value;
      scene?.setSmokeTurbulence(value);
    },
    gravitySpeed: () => {
      scene?.setSpeedMultiplier(value);
    },
    celestialHarmonics: () => {
      audio?.setHarmonics(value);
    },
    lightEmission: () => {
      scene?.setLightEmission(value);
    },
  };
  numericHandlers[key]?.();
}

function applyHudSideEffect<K extends keyof HudTelemetryState>(params: {
  key: K;
  value: HudTelemetryState[K];
  scene: SolarSystemController | null;
  audio: CosmicAudioEngine | null;
  smokeTurbulenceRef: RefObject<number>;
}): void {
  const { key, value, scene, audio, smokeTurbulenceRef } = params;
  if (typeof value === "number") {
    if (key === "tuningHz" && (value === 432 || value === 528)) {
      audio?.setTuning(value);
      return;
    }
    applyNumericHudSideEffect({ key, value, scene, audio, smokeTurbulenceRef });
    return;
  }
  if (key === "focusedPlanet") {
    scene?.setFocusedPlanet(value);
  }
}

function useCosmosScrollTrack(params: {
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  scrollProgressBarRef: RefObject<HTMLDivElement | null>;
  sceneControllerRef: RefObject<SolarSystemController | null>;
  lenisRef: RefObject<Lenis | null>;
  scrollProgressRef: RefObject<number>;
  isExportingRef: RefObject<boolean>;
  syncAudioChoreography: (progress: number) => void;
  setScrollProgress: (progress: number) => void;
  setActiveChapter: (chapter: SceneChapter) => void;
}): void {
  const {
    scrollContainerRef,
    scrollProgressBarRef,
    sceneControllerRef,
    lenisRef,
    scrollProgressRef,
    isExportingRef,
    syncAudioChoreography,
    setScrollProgress,
    setActiveChapter,
  } = params;

  useEffect(() => {
    const trackEl = scrollContainerRef.current;
    if (!trackEl) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.1,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.25,
    });
    lenisRef.current = lenis;
    lenis.on("scroll", () => {
      ScrollTrigger.update();
    });

    const onGsapTick = (time: number): void => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(onGsapTick);
    gsap.ticker.lagSmoothing(0);

    let lastChapterIdx = 1;
    let lastCompleted = false;
    let lastIntroHint = true;

    const proxy = { progress: 0 };
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: trackEl,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.65,
        onUpdate: (self) => {
          if (isExportingRef.current) {
            return;
          }
          const p = self.progress;
          scrollProgressRef.current = p;
          sceneControllerRef.current?.setScrollProgress(p);
          syncAudioChoreography(p);

          if (scrollProgressBarRef.current) {
            scrollProgressBarRef.current.style.transform = `scaleX(${Math.max(0.06, p)})`;
          }

          const chapter = getActiveChapter(p);
          const completed = p >= 0.96;
          const introHint = p < 0.08;
          if (
            chapter.index !== lastChapterIdx ||
            completed !== lastCompleted ||
            introHint !== lastIntroHint
          ) {
            lastChapterIdx = chapter.index;
            lastCompleted = completed;
            lastIntroHint = introHint;
            setScrollProgress(p);
            setActiveChapter(chapter);
          }
        },
      },
    });
    tl.to(proxy, { progress: 1, ease: "none", duration: 1 });

    const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
    const handlePointerMove = (e: PointerEvent): void => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -((e.clientY / window.innerHeight) * 2 - 1);
      sceneControllerRef.current?.setPointer(nx, ny);
    };
    if (!isCoarsePointer) {
      window.addEventListener("pointermove", handlePointerMove, {
        passive: true,
      });
    }

    return () => {
      if (!isCoarsePointer) {
        window.removeEventListener("pointermove", handlePointerMove);
      }
      tl.scrollTrigger?.kill();
      tl.kill();
      gsap.ticker.remove(onGsapTick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [
    isExportingRef,
    lenisRef,
    sceneControllerRef,
    scrollContainerRef,
    scrollProgressBarRef,
    scrollProgressRef,
    setActiveChapter,
    setScrollProgress,
    syncAudioChoreography,
  ]);
}

function useCosmosSceneLifecycle(params: {
  canvasMountRef: RefObject<HTMLDivElement | null>;
  sceneControllerRef: RefObject<SolarSystemController | null>;
  audioRef: RefObject<CosmicAudioEngine | null>;
  scrollProgressRef: RefObject<number>;
  hudStateRef: RefObject<HudTelemetryState>;
  qualityMode: QualityMode;
  audioActive: boolean;
  syncAudioChoreography: (progress: number) => void;
  setSceneReady: (ready: boolean) => void;
  setWebglError: (msg: string) => void;
}): void {
  const {
    canvasMountRef,
    sceneControllerRef,
    audioRef,
    scrollProgressRef,
    hudStateRef,
    qualityMode,
    audioActive,
    syncAudioChoreography,
    setSceneReady,
    setWebglError,
  } = params;

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) {
      return;
    }
    const controller = createSolarSystemScene(mountEl, {
      qualityMode,
      onReady: () => {
        setSceneReady(true);
      },
      onWebGLError: (msg) => {
        setWebglError(msg);
      },
    });
    const hud = hudStateRef.current;
    controller.setOrbitalScale(hud.orbitalScale);
    controller.setSmokeTurbulence(hud.smokeTurbulence);
    controller.setSpeedMultiplier(hud.gravitySpeed);
    controller.setLightEmission(hud.lightEmission);
    controller.snapToProgress(scrollProgressRef.current);
    controller.setFocusedPlanet(hud.focusedPlanet);
    sceneControllerRef.current = controller;

    return () => {
      controller.dispose();
      sceneControllerRef.current = null;
    };
  }, [
    canvasMountRef,
    hudStateRef,
    qualityMode,
    sceneControllerRef,
    scrollProgressRef,
    setSceneReady,
    setWebglError,
  ]);

  useEffect(() => {
    return () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, [audioRef]);

  useEffect(() => {
    if (!audioActive) {
      return;
    }
    const timer = window.setInterval(() => {
      syncAudioChoreography(scrollProgressRef.current);
    }, 50);

    return () => {
      window.clearInterval(timer);
    };
  }, [audioActive, scrollProgressRef, syncAudioChoreography]);
}

function useCosmosInteractionHandlers(params: {
  audioRef: RefObject<CosmicAudioEngine | null>;
  sceneControllerRef: RefObject<SolarSystemController | null>;
  scrollProgressRef: RefObject<number>;
  smokeTurbulenceRef: RefObject<number>;
  puffBoostRef: RefObject<number>;
  hudState: HudTelemetryState;
  audioActive: boolean;
  setAudioActive: (active: boolean) => void;
  setHudState: (
    updater: (prev: HudTelemetryState) => HudTelemetryState,
  ) => void;
  setLastAudioCue: (cue: AudioCueId | null) => void;
}) {
  const {
    audioRef,
    sceneControllerRef,
    scrollProgressRef,
    smokeTurbulenceRef,
    puffBoostRef,
    hudState,
    audioActive,
    setAudioActive,
    setHudState,
    setLastAudioCue,
  } = params;

  const ensureAudioEngine = useCallback((): CosmicAudioEngine => {
    audioRef.current ??= new CosmicAudioEngine({
      onCueTriggered: (cue) => {
        setLastAudioCue(cue);
      },
    });
    return audioRef.current;
  }, [audioRef, setLastAudioCue]);

  const syncAudioChoreography = useCallback(
    (progress: number): void => {
      const audio = audioRef.current;
      if (!audio) return;
      const choreo = sampleCelestialChoreography(progress, puffBoostRef.current);
      audio.updateChoreography({
        scrollProgress: progress,
        eyeIgnition: choreo.eyeIgnition,
        waterBubbleIntensity: choreo.waterBubbleIntensity,
        exhaleIntensity: choreo.exhaleIntensity,
        smokeTurbulence: smokeTurbulenceRef.current,
        isPuffHolding: false,
      });
    },
    [audioRef, puffBoostRef, smokeTurbulenceRef],
  );

  const handleToggleAudio = useCallback(async (): Promise<void> => {
    const audio = ensureAudioEngine();
    audio.setTuning(hudState.tuningHz);
    audio.setHarmonics(hudState.celestialHarmonics);
    const nextMuted = audioActive;
    if (!nextMuted) {
      audio.resetScrollCueProgress(scrollProgressRef.current);
    }
    setAudioActive(await audio.setMuted(nextMuted));
  }, [
    audioActive,
    ensureAudioEngine,
    hudState.celestialHarmonics,
    hudState.tuningHz,
    scrollProgressRef,
    setAudioActive,
  ]);

  const handleUpdateHud = useCallback(
    <K extends keyof HudTelemetryState>(
      key: K,
      value: HudTelemetryState[K],
    ): void => {
      setHudState((prev) => ({ ...prev, [key]: value }));
      applyHudSideEffect({
        key,
        value,
        scene: sceneControllerRef.current,
        audio: audioRef.current,
        smokeTurbulenceRef,
      });
    },
    [audioRef, sceneControllerRef, setHudState, smokeTurbulenceRef],
  );

  const getFrequencyBars = useCallback(
    (count: number): number[] | null =>
      audioRef.current?.getFrequencyBars(count) ?? null,
    [audioRef],
  );
  return {
    syncAudioChoreography, handleToggleAudio,
    handleUpdateHud, getFrequencyBars,
  };
}

function CosmosSceneOverlay({
  canvasMountRef,
  webglError,
  hudProps,
}: {
  canvasMountRef: RefObject<HTMLDivElement | null>;
  webglError: string | null;
  hudProps: React.ComponentProps<typeof CosmicHud>;
}): JSX.Element {
  return (
    <>
      <div
        ref={canvasMountRef}
        className="fixed inset-0 z-0 h-screen w-screen overflow-hidden"
        aria-label="Procedural 3D Solar System Canvas"
      />
      {webglError && (
        <div
          role="alert"
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#05060d] p-6 text-center"
        >
          <div className="max-w-md rounded-xl border border-[#f5b855]/30 bg-[#0a0c14] p-6">
            <h2 className="font-editorial mb-2 text-2xl text-[#fff6e6]">
              WebGL Viewport Unavailable
            </h2>
            <p className="text-sm text-[#cfc6b8]">
              Your browser could not initialize a 3D WebGL context ({webglError}
              ). Enable hardware acceleration and reload to explore High Orbit.
            </p>
          </div>
        </div>
      )}
      <CosmicHud {...hudProps} />
    </>
  );
}

function useQualityPreference() {
  const [qualityMode, setQualityMode] = useState<QualityMode>("high");
  const [recommendationDismissed, setRecommendationDismissed] =
    useState<boolean>(false);

  const isLowQualityRecommended = useSyncExternalStore(
    () => () => {},
    () => shouldRecommendLowQuality(),
    () => false,
  );
  const recommendLowQuality =
    isLowQualityRecommended &&
    !recommendationDismissed &&
    qualityMode === "high";

  return {
    qualityMode,
    recommendLowQuality,
    toggleQuality: () => {
      setQualityMode((prev) => (prev === "high" ? "low" : "high"));
    },
    selectLowQuality: () => {
      setQualityMode("low");
      setRecommendationDismissed(true);
    },
    dismissRecommendation: () => {
      setRecommendationDismissed(true);
    },
  };
}

export function SolarSystemExperience(): JSX.Element {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollProgressBarRef = useRef<HTMLDivElement | null>(null);
  const sceneControllerRef = useRef<SolarSystemController | null>(null);
  const audioRef = useRef<CosmicAudioEngine | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  const scrollProgressRef = useRef<number>(0);
  const smokeTurbulenceRef = useRef<number>(DEFAULT_HUD_STATE.smokeTurbulence);
  const puffBoostRef = useRef<number>(0);

  const [audioActive, setAudioActive] = useState<boolean>(false);
  const [sceneReady, setSceneReady] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [activeChapter, setActiveChapter] = useState<SceneChapter>(
    SCENE_CHAPTERS[0],
  );
  const [hudState, setHudState] =
    useState<HudTelemetryState>(DEFAULT_HUD_STATE);
  const hudStateRef = useRef<HudTelemetryState>(DEFAULT_HUD_STATE);
  const [lastAudioCue, setLastAudioCue] = useState<AudioCueId | null>(null);
  const {
    qualityMode, recommendLowQuality, toggleQuality,
    selectLowQuality, dismissRecommendation,
  } = useQualityPreference();

  useEffect(() => {
    hudStateRef.current = hudState;
  }, [hudState]);

  const {
    syncAudioChoreography, handleToggleAudio, handleUpdateHud, getFrequencyBars,
  } = useCosmosInteractionHandlers({
    audioRef, sceneControllerRef, scrollProgressRef, smokeTurbulenceRef,
    puffBoostRef, hudState, audioActive, setAudioActive,
    setHudState, setLastAudioCue,
  });

  const clearFocusedPlanet = useCallback((): void => {
    setHudState((prev) =>
      prev.focusedPlanet !== null ? { ...prev, focusedPlanet: null } : prev,
    );
  }, []);

  const handleRestartAnimation = useCallback((): void => {
    clearFocusedPlanet();
    scrollProgressRef.current = 0;
    sceneControllerRef.current?.snapToProgress(0);
    audioRef.current?.resetScrollCueProgress(0);
    syncAudioChoreography(0);
    setScrollProgress(0);
    setActiveChapter(SCENE_CHAPTERS[0]);
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true });
    } else if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    ScrollTrigger.update();
  }, [clearFocusedPlanet, syncAudioChoreography]);

  const {
    exportState, exportPercent, exportError, isExportingRef,
    startExport, cancelExport,
  } = useCinematicExport({
    sceneControllerRef, audioRef, lenisRef, scrollProgressRef,
    syncAudioChoreography, setScrollProgress, setActiveChapter,
    clearFocusedPlanet,
  });

  useCosmosSceneLifecycle({
    canvasMountRef, sceneControllerRef, audioRef, scrollProgressRef,
    hudStateRef, qualityMode, audioActive, syncAudioChoreography,
    setSceneReady, setWebglError,
  });

  useCosmosScrollTrack({
    scrollContainerRef, scrollProgressBarRef, sceneControllerRef, lenisRef,
    scrollProgressRef, isExportingRef, syncAudioChoreography,
    setScrollProgress, setActiveChapter,
  });

  return (
    <main
      data-scene-ready={sceneReady ? "true" : "false"}
      data-quality-mode={qualityMode}
      data-chapter={activeChapter.code}
      data-scroll-progress={Math.round(scrollProgress * 100)}
      data-bong-phase={resolveBongPhase(scrollProgress)}
      data-act-phase={resolveActPhase(scrollProgress)}
      data-focused-planet={hudState.focusedPlanet ?? "free"}
      data-tuning-hz={hudState.tuningHz}
      data-export-state={exportState}
      data-audio-active={audioActive ? "true" : "false"}
      data-last-audio-cue={lastAudioCue ?? "none"}
      className="relative min-h-screen w-full bg-[#05060d] text-[#f5efe3]"
    >
      <CosmosSceneOverlay
        canvasMountRef={canvasMountRef}
        webglError={webglError}
        hudProps={{
          hudState, activeChapter, scrollProgress, scrollProgressBarRef,
          qualityMode, recommendLowQuality,
          audioActive, exportState, exportPercent, exportError,
          puffActivityRef: puffBoostRef,
          getFrequencyBars,
          onUpdateHud: handleUpdateHud,
          onToggleQuality: toggleQuality,
          onSelectLowQuality: selectLowQuality,
          onDismissRecommendation: dismissRecommendation,
          onToggleAudio: () => { void handleToggleAudio(); },
          onRestartAnimation: handleRestartAnimation,
          onStartExport: () => { void startExport(); },
          onCancelExport: cancelExport,
        }}
      />

      <div
        ref={scrollContainerRef}
        data-testid="cosmos-scroll-track"
        aria-hidden="true"
        className="pointer-events-none relative z-10 h-[600vh] w-full"
      />
    </main>
  );
}
