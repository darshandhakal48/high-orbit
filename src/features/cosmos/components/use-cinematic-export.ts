"use client";

import type Lenis from "lenis";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

import type { CosmicAudioEngine } from "../audio/cosmic-audio";
import {
  CINEMATIC_EXPORT_DURATION_SEC,
  pickSupportedVideoMimeType,
  sampleCinematicExportProgress,
} from "../scene/cinematic-export";
import type { SolarSystemController } from "../scene/solar-system-scene";
import type { HudTelemetryState } from "../timeline/hud-telemetry";
import {
  SCENE_CHAPTERS,
  getActiveChapter,
  type SceneChapter,
} from "../timeline/scroll-timeline";

export type CinematicExportState = "idle" | "recording" | "saved" | "error";

interface UseCinematicExportParams {
  sceneControllerRef: RefObject<SolarSystemController | null>;
  audioRef: RefObject<CosmicAudioEngine | null>;
  lenisRef: RefObject<Lenis | null>;
  scrollProgressRef: RefObject<number>;
  syncAudioChoreography: (progress: number) => void;
  setScrollProgress: (progress: number) => void;
  setActiveChapter: (chapter: SceneChapter) => void;
  clearFocusedPlanet: () => void;
}

export interface UseCinematicExportResult {
  exportState: CinematicExportState;
  exportPercent: number;
  exportError: string | null;
  isExportingRef: RefObject<boolean>;
  startExport: () => Promise<void>;
  cancelExport: () => void;
}

function downloadRecordedBlob(
  chunks: BlobPart[],
  mimeType: string,
  extension: string,
): void {
  const blob = new Blob(chunks, { type: mimeType || "video/webm" });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = `high-orbit-sol-420-cinematic.${extension}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 5000);
}

async function waitTwoFrames(): Promise<void> {
  await new Promise<void>((resolve) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        resolve();
      });
    });
  });
}

function createRecorderInstance(
  canvas: HTMLCanvasElement,
  audioStream: MediaStream | null,
): {
  recorder: MediaRecorder;
  videoStream: MediaStream;
  mimeType: string;
  extension: string;
} {
  const videoStream = canvas.captureStream(30);
  const audioTracks = audioStream ? audioStream.getAudioTracks() : [];
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioTracks,
  ]);
  const { mimeType, extension } = pickSupportedVideoMimeType(
    (m) => MediaRecorder.isTypeSupported(m),
    audioTracks.length > 0,
  );
  const recorderOptions: MediaRecorderOptions = mimeType
    ? { mimeType, videoBitsPerSecond: 6_000_000 }
    : { videoBitsPerSecond: 6_000_000 };
  const recorder = new MediaRecorder(combinedStream, recorderOptions);
  return { recorder, videoStream, mimeType, extension };
}

interface ExportRunnerContext {
  canvas: HTMLCanvasElement;
  audioRef: UseCinematicExportParams["audioRef"];
  lenisRef: UseCinematicExportParams["lenisRef"];
  sceneControllerRef: UseCinematicExportParams["sceneControllerRef"];
  scrollProgressRef: UseCinematicExportParams["scrollProgressRef"];
  isExportingRef: RefObject<boolean>;
  exportCancelRef: RefObject<boolean>;
  exportRafRef: RefObject<number | null>;
  exportSavedTimerRef: RefObject<number | null>;
  mediaRecorderRef: RefObject<MediaRecorder | null>;
  exportVideoStreamRef: RefObject<MediaStream | null>;
  syncAudioChoreography: UseCinematicExportParams["syncAudioChoreography"];
  setScrollProgress: UseCinematicExportParams["setScrollProgress"];
  setActiveChapter: UseCinematicExportParams["setActiveChapter"];
  setExportState: (state: CinematicExportState) => void;
  setExportPercent: (percent: number) => void;
  setExportError: (error: string | null) => void;
  stopTracks: () => void;
  cancelExport: () => void;
}

function runRecordedCapture(ctx: ExportRunnerContext): void {
  const { recorder, videoStream, mimeType, extension } = createRecorderInstance(
    ctx.canvas,
    ctx.audioRef.current?.getAudioStream() ?? null,
  );
  ctx.exportVideoStreamRef.current = videoStream;
  ctx.mediaRecorderRef.current = recorder;
  const chunks: BlobPart[] = [];

  recorder.ondataavailable = (ev): void => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  recorder.onerror = (): void => {
    if (ctx.exportCancelRef.current) return;
    ctx.cancelExport();
    ctx.setExportState("error");
    ctx.setExportError("Could not finish recording. Please try again.");
  };

  recorder.onstop = (): void => {
    const wasCanceled = ctx.exportCancelRef.current;
    ctx.stopTracks();
    ctx.mediaRecorderRef.current = null;
    ctx.isExportingRef.current = false;
    ctx.lenisRef.current?.start();
    if (wasCanceled || chunks.length === 0) return;
    downloadRecordedBlob(chunks, mimeType, extension);
    ctx.setExportPercent(100);
    ctx.setExportState("saved");
    ctx.exportSavedTimerRef.current = window.setTimeout(() => {
      ctx.setExportState("idle");
      ctx.setExportPercent(0);
      ctx.exportSavedTimerRef.current = null;
    }, 3600);
  };

  recorder.start(250);
  const startMs = performance.now();
  let lastUiSyncMs = 0;
  let lastChapterIdx = 1;

  const stepExport = (nowMs: number): void => {
    if (ctx.exportCancelRef.current || !ctx.isExportingRef.current) return;
    const frame = sampleCinematicExportProgress(
      (nowMs - startMs) / 1000,
      CINEMATIC_EXPORT_DURATION_SEC,
    );
    ctx.scrollProgressRef.current = frame.progress;
    ctx.sceneControllerRef.current?.setScrollProgress(frame.progress);
    ctx.syncAudioChoreography(frame.progress);

    const chapter = getActiveChapter(frame.progress);
    if (
      chapter.index !== lastChapterIdx ||
      nowMs - lastUiSyncMs > 110 ||
      frame.done
    ) {
      lastChapterIdx = chapter.index;
      lastUiSyncMs = nowMs;
      ctx.setScrollProgress(frame.progress);
      ctx.setActiveChapter(chapter);
      ctx.setExportPercent(frame.percent);
    }

    if (frame.done) {
      ctx.exportRafRef.current = null;
      if (recorder.state !== "inactive") recorder.stop();
      return;
    }
    ctx.exportRafRef.current = window.requestAnimationFrame(stepExport);
  };

  ctx.exportRafRef.current = window.requestAnimationFrame(stepExport);
}

function resolveExportCanvas(
  controller: SolarSystemController | null,
): HTMLCanvasElement | null {
  const canvas = controller?.getCanvas() ?? null;
  if (
    !controller ||
    !canvas ||
    typeof MediaRecorder === "undefined" ||
    typeof canvas.captureStream !== "function"
  ) {
    return null;
  }
  return canvas;
}

/**
 * Manages MediaRecorder capture of the 3D WebGL canvas + Web Audio stream.
 */
export function useCinematicExport({
  sceneControllerRef,
  audioRef,
  lenisRef,
  scrollProgressRef,
  syncAudioChoreography,
  setScrollProgress,
  setActiveChapter,
  clearFocusedPlanet,
}: UseCinematicExportParams): UseCinematicExportResult {
  const isExportingRef = useRef(false);
  const exportCancelRef = useRef(false);
  const exportRafRef = useRef<number | null>(null);
  const exportSavedTimerRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const exportVideoStreamRef = useRef<MediaStream | null>(null);

  const [exportState, setExportState] = useState<CinematicExportState>("idle");
  const [exportPercent, setExportPercent] = useState(0);
  const [exportError, setExportError] = useState<string | null>(null);

  const stopTracks = useCallback((): void => {
    if (exportVideoStreamRef.current) {
      for (const track of exportVideoStreamRef.current.getTracks()) track.stop();
      exportVideoStreamRef.current = null;
    }
  }, []);

  const cancelExport = useCallback((): void => {
    exportCancelRef.current = true;
    isExportingRef.current = false;
    if (exportRafRef.current !== null) {
      window.cancelAnimationFrame(exportRafRef.current);
      exportRafRef.current = null;
    }
    if (exportSavedTimerRef.current !== null) {
      window.clearTimeout(exportSavedTimerRef.current);
      exportSavedTimerRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        // ignore if already stopped
      }
    }
    mediaRecorderRef.current = null;
    stopTracks();
    lenisRef.current?.start();
    setExportState("idle");
    setExportPercent(0);
    setExportError(null);
  }, [lenisRef, stopTracks]);

  useEffect(() => () => { cancelExport(); }, [cancelExport]);

  const startExport = useCallback(async (): Promise<void> => {
    if (isExportingRef.current) return;
    if (exportSavedTimerRef.current !== null) {
      window.clearTimeout(exportSavedTimerRef.current);
      exportSavedTimerRef.current = null;
    }
    const controller = sceneControllerRef.current;
    const canvas = resolveExportCanvas(controller);
    if (!controller || !canvas) {
      setExportState("error");
      setExportError("Video export is not supported in this browser.");
      return;
    }
    isExportingRef.current = true;
    exportCancelRef.current = false;
    setExportError(null);
    setExportPercent(0);
    setExportState("recording");
    lenisRef.current?.stop();
    clearFocusedPlanet();
    scrollProgressRef.current = 0;
    controller.snapToProgress(0);
    audioRef.current?.resetScrollCueProgress(0);
    setScrollProgress(0);
    setActiveChapter(SCENE_CHAPTERS[0]);
    const isCanceledNow = (): boolean => exportCancelRef.current;
    await waitTwoFrames();
    if (isCanceledNow()) return;
    try {
      runRecordedCapture({
        canvas, audioRef, lenisRef, sceneControllerRef, scrollProgressRef,
        isExportingRef, exportCancelRef, exportRafRef, exportSavedTimerRef,
        mediaRecorderRef, exportVideoStreamRef, syncAudioChoreography,
        setScrollProgress, setActiveChapter, setExportState, setExportPercent,
        setExportError, stopTracks, cancelExport,
      });
    } catch {
      cancelExport();
      setExportState("error");
      setExportError("Video capture could not start in this browser.");
    }
  }, [
    audioRef, cancelExport, clearFocusedPlanet, lenisRef, sceneControllerRef,
    scrollProgressRef, setActiveChapter, setScrollProgress, stopTracks,
    syncAudioChoreography,
  ]);

  return {
    exportState,
    exportPercent,
    exportError,
    isExportingRef,
    startExport,
    cancelExport,
  };
}

export type HudUpdater = <K extends keyof HudTelemetryState>(
  key: K,
  value: HudTelemetryState[K],
) => void;
