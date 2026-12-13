export interface CinematicExportFrame {
  progress: number;
  percent: number;
  done: boolean;
}

export const CINEMATIC_EXPORT_DURATION_SEC = 24;
export const CINEMATIC_INTRO_HOLD_SEC = 0.8;
export const CINEMATIC_OUTRO_HOLD_SEC = 1.6;

/**
 * Pure cinematic timeline sampler for exporting the entire animation from 0% to 100%.
 */
export function sampleCinematicExportProgress(
  elapsedSec: number,
  totalDurationSec = CINEMATIC_EXPORT_DURATION_SEC,
): CinematicExportFrame {
  const safeDuration = Math.max(4, totalDurationSec);
  const t = Math.max(0, Number.isFinite(elapsedSec) ? elapsedSec : 0);

  if (t >= safeDuration) {
    return { progress: 1, percent: 100, done: true };
  }

  const introHold = Math.min(CINEMATIC_INTRO_HOLD_SEC, safeDuration * 0.08);
  const outroHold = Math.min(CINEMATIC_OUTRO_HOLD_SEC, safeDuration * 0.12);
  const travelSpan = Math.max(0.1, safeDuration - introHold - outroHold);

  let progress = 0;
  if (t <= introHold) {
    progress = 0;
  } else if (t >= introHold + travelSpan) {
    progress = 1;
  } else {
    const u = (t - introHold) / travelSpan;
    const smooth = u * u * (3 - 2 * u);
    progress = u * 0.78 + smooth * 0.22;
  }

  const percent = Math.min(
    99,
    Math.max(0, Math.round((t / safeDuration) * 100)),
  );
  return {
    progress: Math.min(1, Math.max(0, progress)),
    percent,
    done: false,
  };
}

export interface VideoMimeSelection {
  mimeType: string;
  extension: "webm" | "mp4";
}

const PREFERRED_VIDEO_MIMES: ReadonlyArray<VideoMimeSelection> = [
  { mimeType: "video/webm;codecs=vp9,opus", extension: "webm" },
  { mimeType: "video/webm;codecs=vp8,opus", extension: "webm" },
  { mimeType: "video/webm;codecs=vp9", extension: "webm" },
  { mimeType: "video/webm;codecs=vp8", extension: "webm" },
  { mimeType: "video/webm", extension: "webm" },
  { mimeType: "video/mp4", extension: "mp4" },
];

/**
 * Picks the highest-quality MediaRecorder container/codec supported by the current browser.
 */
export function pickSupportedVideoMimeType(
  isTypeSupported: (mime: string) => boolean,
  hasAudioTrack: boolean,
): VideoMimeSelection {
  for (const candidate of PREFERRED_VIDEO_MIMES) {
    if (!hasAudioTrack && candidate.mimeType.includes("opus")) {
      continue;
    }
    try {
      if (isTypeSupported(candidate.mimeType)) {
        return candidate;
      }
    } catch {
      // ignore unsupported probe errors
    }
  }
  return { mimeType: "", extension: "webm" };
}

