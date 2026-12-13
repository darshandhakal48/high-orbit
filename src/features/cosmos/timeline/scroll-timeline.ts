export interface SceneChapter {
  index: number;
  code: string;
  title: string;
  caption: string;
  startProgress: number;
  endProgress: number;
}

export interface CameraKeyframe {
  progress: number;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export const SCENE_CHAPTERS: readonly SceneChapter[] = [
  {
    index: 1,
    code: "01 / 06",
    title: "Easy Orbit",
    caption: "Slow golden sunshine, drifting planets, and good cosmic vibes.",
    startProgress: 0.0,
    endProgress: 0.07,
  },
  {
    index: 2,
    code: "02 / 06",
    title: "Glass & Sunshine",
    caption:
      "The sun melts into hand-blown glass filled with cool starry water.",
    startProgress: 0.07,
    endProgress: 0.25,
  },
  {
    index: 3,
    code: "03 / 06",
    title: "Stargazer Rises",
    caption:
      "A chill spirit of stardust and crystal floats up from the quiet dark.",
    startProgress: 0.25,
    endProgress: 0.4,
  },
  {
    index: 4,
    code: "04 / 06",
    title: "Pack the Earth",
    caption:
      "Gentle fingers pick up little blue Earth and drop it right into the bowl.",
    startProgress: 0.4,
    endProgress: 0.58,
  },
  {
    index: 5,
    code: "05 / 06",
    title: "Spark & Pull",
    caption:
      "Warm red eyes light the bowl while sweet milky smoke rolls up the glass.",
    startProgress: 0.58,
    endProgress: 0.76,
  },
  {
    index: 6,
    code: "06 / 06",
    title: "Good Vibes Out",
    caption:
      "Colors drift free on the exhale and paint the whole sky in groovy waves.",
    startProgress: 0.76,
    endProgress: 1.0,
  },
] as const;

export const CAMERA_KEYFRAMES: readonly CameraKeyframe[] = [
  {
    progress: 0.0,
    position: [0, 20.5, 48],
    target: [0, -0.5, 0],
    fov: 46,
  },
  {
    progress: 0.24,
    position: [8.4, 2.2, 16.8],
    target: [0, 0.3, 0.2],
    fov: 42,
  },
  {
    progress: 0.4,
    position: [10.6, 5.8, 26.8],
    target: [0.0, 3.4, -4.8],
    fov: 45,
  },
  {
    progress: 0.55,
    position: [-10.8, 6.0, 23.6],
    target: [-1.0, 3.8, -4.2],
    fov: 44,
  },
  {
    progress: 0.68,
    position: [16.2, 6.6, 10.6],
    target: [0.0, 4.9, -5.2],
    fov: 43,
  },
  {
    progress: 0.84,
    position: [-16.6, 8.6, 24.4],
    target: [0.0, 4.6, -5.2],
    fov: 46,
  },
  {
    progress: 1.0,
    position: [-6.0, 14.2, 40.0],
    target: [0.0, 3.0, -3.0],
    fov: 52,
  },
] as const;

export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

function smoothstep01(t: number): number {
  const x = clampProgress(t);
  return x * x * (3 - 2 * x);
}

/**
 * Resolves the active scene chapter for a normalized scroll progress in [0, 1].
 */
export function getActiveChapter(progress: number): SceneChapter {
  const p = clampProgress(progress);
  for (let i = SCENE_CHAPTERS.length - 1; i >= 0; i--) {
    if (p >= SCENE_CHAPTERS[i].startProgress) {
      return SCENE_CHAPTERS[i];
    }
  }
  return SCENE_CHAPTERS[0];
}

/**
 * Smoothly interpolates the camera pose along the master scroll trajectory.
 */
export function sampleCameraPose(
  progress: number,
  viewportWidth: number,
): CameraPose {
  const p = clampProgress(progress);
  let k0 = CAMERA_KEYFRAMES[0];
  let k1 = CAMERA_KEYFRAMES[CAMERA_KEYFRAMES.length - 1];

  for (let i = 0; i < CAMERA_KEYFRAMES.length - 1; i++) {
    const curr = CAMERA_KEYFRAMES[i];
    const next = CAMERA_KEYFRAMES[i + 1];
    if (p >= curr.progress && p <= next.progress) {
      k0 = curr;
      k1 = next;
      break;
    }
  }

  const span = Math.max(0.0001, k1.progress - k0.progress);
  const localT = smoothstep01((p - k0.progress) / span);

  const isMobile = viewportWidth > 0 && viewportWidth < 768;
  const distanceScale = isMobile ? 1.38 : 1.0;
  const fovBoost = isMobile ? 10 : 0;

  return {
    position: [
      (k0.position[0] + (k1.position[0] - k0.position[0]) * localT) *
        distanceScale,
      (k0.position[1] + (k1.position[1] - k0.position[1]) * localT) *
        distanceScale,
      (k0.position[2] + (k1.position[2] - k0.position[2]) * localT) *
        distanceScale,
    ],
    target: [
      k0.target[0] + (k1.target[0] - k0.target[0]) * localT,
      k0.target[1] + (k1.target[1] - k0.target[1]) * localT,
      k0.target[2] + (k1.target[2] - k0.target[2]) * localT,
    ],
    fov: k0.fov + (k1.fov - k0.fov) * localT + fovBoost,
  };
}

