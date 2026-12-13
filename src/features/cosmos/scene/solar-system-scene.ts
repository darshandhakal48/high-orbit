import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

import {
  resolveRenderProfile,
  type QualityMode,
  type RenderProfile,
} from "../config/render-profile";
import { PSYCHEDELIC_POST_SHADER } from "../config/shaders";
import { computeOrbitPosition, type PlanetId } from "../config/solar-data";
import { blendEarthHarvestAngle } from "../ik/arm-ik";
import {
  computeEarthFlightPosition,
  computeEarthFollowCamera,
} from "../ik/head-tracking";
import {
  sampleBongMaterialization,
  type BongMaterializationState,
} from "../timeline/bong-timeline";
import {
  sampleCelestialChoreography,
  type CelestialChoreographyState,
} from "../timeline/celestial-timeline";
import { sampleCameraPose } from "../timeline/scroll-timeline";

import {
  createCelestialBeing,
  type CelestialBeingController,
} from "./celestial-being";
import { createCosmicBong, type CosmicBongController } from "./cosmic-bong";
import { createEarthFire, type EarthFireController } from "./earth-fire";
import {
  createPsychedelicSmoke,
  type PsychedelicSmokeController,
} from "./psychedelic-smoke";
import {
  createNebulaBackdrop,
  createPlanetsAndOrbits,
  createStarfield,
  createSunGroup,
  detectSoftwareWebGL,
  type PlanetRuntime,
} from "./solar-system-builders";

export interface SolarSystemController {
  setScrollProgress: (progress: number) => void;
  setPointer: (nx: number, ny: number) => void;
  setOrbitalScale: (scale: number) => void;
  setSpeedMultiplier: (multiplier: number) => void;
  setSmokeTurbulence: (turbulence: number) => void;
  setLightEmission: (emission: number) => void;
  setExtraPuffBoost: (boost: number) => void;
  setFocusedPlanet: (planetId: PlanetId | null) => void;
  getCanvas: () => HTMLCanvasElement | null;
  snapToProgress: (progress: number) => void;
  dispose: () => void;
}

export interface SolarSystemOptions {
  qualityMode?: QualityMode;
  onReady?: () => void;
  onWebGLError?: (message: string) => void;
}

const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3(0, -0.5, 0);
const _sunPos = new THREE.Vector3(0, 0, 0);
const _lipsPos = new THREE.Vector3(0, 4.45, -9.0);
const _bowlPos = new THREE.Vector3(0.0, 4.44, 2.35);
const _gripPos = new THREE.Vector3(0.56, 0.65, -0.24);
const _earthOrbitPos = new THREE.Vector3();
const _earthCurrentPos = new THREE.Vector3();
const _bongTargetPos = new THREE.Vector3();
const _mouthpieceLocal = new THREE.Vector3();
const _mouthpieceRotated = new THREE.Vector3();
const _bongQuat = new THREE.Quaternion();
const _bongEuler = new THREE.Euler();
const _focusedPlanetPos = new THREE.Vector3();
const _exhaleOrigin = new THREE.Vector3(0, 4.45, -9.0);

const EARTH_HARVEST_ANGLE = Math.PI + 0.16;

const NOOP_CONTROLLER: SolarSystemController = {
  setScrollProgress: () => undefined,
  setPointer: () => undefined,
  setOrbitalScale: () => undefined,
  setSpeedMultiplier: () => undefined,
  setSmokeTurbulence: () => undefined,
  setLightEmission: () => undefined,
  setExtraPuffBoost: () => undefined,
  setFocusedPlanet: () => undefined,
  getCanvas: () => null,
  snapToProgress: () => undefined,
  dispose: () => undefined,
};

function updateEarthRuntime(params: {
  rt: PlanetRuntime;
  elapsed: number;
  earthFreeOrbitTime: number;
  earthSpinPhase: number;
  currentOrbitScale: number;
  choreo: CelestialChoreographyState;
}): number {
  const {
    rt,
    elapsed,
    earthFreeOrbitTime,
    earthSpinPhase,
    currentOrbitScale,
    choreo,
  } = params;
  const freeAngle =
    rt.spec.initialPhase + earthFreeOrbitTime * rt.spec.orbitSpeed;
  const earthAngle = blendEarthHarvestAngle(
    freeAngle,
    EARTH_HARVEST_ANGLE,
    choreo.earthOrbitLock,
  );
  const r = rt.spec.orbitRadius * currentOrbitScale;
  const ex = Math.cos(earthAngle) * r;
  const ezFlat = Math.sin(earthAngle) * r;
  const ey = ezFlat * Math.sin(rt.spec.orbitInclination);
  const ez = ezFlat * Math.cos(rt.spec.orbitInclination);
  _earthOrbitPos.set(ex, ey, ez);

  let earthCurrentRadius = rt.spec.radius;
  if (choreo.earthCarryProgress > 0.001) {
    const flight = computeEarthFlightPosition(
      _earthOrbitPos,
      _bowlPos,
      choreo.earthCarryProgress,
    );
    _earthCurrentPos.set(flight.x, flight.y, flight.z);
    rt.group.position.copy(_earthCurrentPos);
    const midLiftBoost = Math.sin(choreo.earthCarryProgress * Math.PI) * 0.16;
    const scaleFactor =
      THREE.MathUtils.lerp(1.0, 0.78, choreo.earthCarryProgress) +
      midLiftBoost;
    rt.group.scale.setScalar(scaleFactor);
    earthCurrentRadius = rt.spec.radius * scaleFactor;
    if (rt.moonPivot) {
      rt.moonPivot.visible = choreo.earthCarryProgress < 0.25;
    }
  } else {
    _earthCurrentPos.copy(_earthOrbitPos);
    rt.group.position.copy(_earthOrbitPos);
    rt.group.scale.setScalar(1.0);
    if (rt.moonPivot) {
      rt.moonPivot.visible = true;
    }
  }

  rt.planetMaterial.uniforms.uIgnite.value = choreo.earthFireIntensity;
  if (rt.cloudMaterial) {
    rt.cloudMaterial.uniforms.uIgnite.value = choreo.earthFireIntensity;
    rt.cloudMaterial.uniforms.uTime.value = elapsed;
  }
  rt.bodyMesh.rotation.y = earthSpinPhase * rt.spec.rotationSpeed;
  if (rt.cloudMesh) {
    rt.cloudMesh.rotation.y = earthSpinPhase * (rt.spec.rotationSpeed * 1.24);
  }
  return earthCurrentRadius;
}

function updateCameraRig(params: {
  camera: THREE.PerspectiveCamera;
  scrollProgress: number;
  viewportWidth: number;
  choreo: CelestialChoreographyState;
  focusedFound: boolean;
  focusedPlanetRadius: number;
  smoothPointerX: number;
  smoothPointerY: number;
  elapsed: number;
  rawDt: number;
}): void {
  const {
    camera,
    scrollProgress,
    viewportWidth,
    choreo,
    focusedFound,
    focusedPlanetRadius,
    smoothPointerX,
    smoothPointerY,
    elapsed,
    rawDt,
  } = params;

  const basePose = sampleCameraPose(scrollProgress, viewportWidth);
  const pose = computeEarthFollowCamera({
    basePose,
    earthPos: _earthCurrentPos,
    bowlPos: _bowlPos,
    followWeight: choreo.earthCameraFocus,
    viewportWidth,
  });

  const parallaxDamp =
    1.0 - Math.max(choreo.earthCameraFocus * 0.7, choreo.eyeIgnition * 0.65);
  const parallaxX = smoothPointerX * 2.5 * parallaxDamp;
  const parallaxY = smoothPointerY * 1.5 * parallaxDamp;

  if (focusedFound) {
    const focusDist = Math.max(4.6, focusedPlanetRadius * 3.9 + 2.4);
    _targetCamPos.set(
      _focusedPlanetPos.x + focusDist * 0.62 + parallaxX * 0.45,
      _focusedPlanetPos.y + focusDist * 0.34 + parallaxY * 0.45,
      _focusedPlanetPos.z + focusDist,
    );
    _targetLookAt.copy(_focusedPlanetPos);
  } else {
    const psychoSwayX =
      Math.sin(elapsed * 0.65) * 1.15 * choreo.psychedelicWave;
    const psychoSwayY = Math.cos(elapsed * 0.5) * 0.7 * choreo.psychedelicWave;
    _targetCamPos.set(
      pose.position[0] + parallaxX + psychoSwayX,
      pose.position[1] + parallaxY + psychoSwayY,
      pose.position[2],
    );
    _targetLookAt.set(pose.target[0], pose.target[1], pose.target[2]);
  }

  const camDamp = 4.2 + choreo.earthCameraFocus * 2.4;
  camera.position.x = THREE.MathUtils.damp(
    camera.position.x,
    _targetCamPos.x,
    camDamp,
    rawDt,
  );
  camera.position.y = THREE.MathUtils.damp(
    camera.position.y,
    _targetCamPos.y,
    camDamp,
    rawDt,
  );
  camera.position.z = THREE.MathUtils.damp(
    camera.position.z,
    _targetCamPos.z,
    camDamp,
    rawDt,
  );

  const lookDamp = 4.8 + choreo.earthCameraFocus * 3.0;
  _currentLookAt.x = THREE.MathUtils.damp(
    _currentLookAt.x,
    _targetLookAt.x,
    lookDamp,
    rawDt,
  );
  _currentLookAt.y = THREE.MathUtils.damp(
    _currentLookAt.y,
    _targetLookAt.y,
    lookDamp,
    rawDt,
  );
  _currentLookAt.z = THREE.MathUtils.damp(
    _currentLookAt.z,
    _targetLookAt.z,
    lookDamp,
    rawDt,
  );

  const targetFov = pose.fov + choreo.psychedelicWave * 3.5;
  const nextFov = THREE.MathUtils.damp(camera.fov, targetFov, 4.2, rawDt);
  if (Math.abs(nextFov - camera.fov) > 0.01) {
    camera.fov = nextFov;
    camera.updateProjectionMatrix();
  }
  camera.lookAt(_currentLookAt);
}

interface SceneHandles {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sunLight: THREE.PointLight;
  frontFillLight: THREE.PointLight;
  bowlEmberLight: THREE.PointLight;
  nebulaMat: THREE.ShaderMaterial;
  starPoints: THREE.Points;
  starMat: THREE.ShaderMaterial;
  sunGroup: THREE.Group;
  sunMesh: THREE.Mesh;
  sunMat: THREE.ShaderMaterial;
  coronaMat: THREE.ShaderMaterial;
  orbitLinesGroup: THREE.Group;
  orbitRingMaterials: THREE.ShaderMaterial[];
  planetRuntimes: PlanetRuntime[];
  focusHaloMesh: THREE.Mesh;
  cosmicBong: CosmicBongController;
  celestialBeing: CelestialBeingController;
  earthFire: EarthFireController;
  psychedelicSmoke: PsychedelicSmokeController;
  composer: EffectComposer | null;
  bloomPass: UnrealBloomPass | null;
  shimmerPass: ShaderPass | null;
}

function createPostComposer(params: {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  width: number;
  height: number;
  usePostProcessing: boolean;
}): {
  composer: EffectComposer | null;
  bloomPass: UnrealBloomPass | null;
  shimmerPass: ShaderPass | null;
} {
  const { renderer, scene, camera, width, height, usePostProcessing } = params;
  if (!usePostProcessing) {
    return { composer: null, bloomPass: null, shimmerPass: null };
  }
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.46,
    0.65,
    0.72,
  );
  composer.addPass(bloomPass);
  const shimmerPass = new ShaderPass(PSYCHEDELIC_POST_SHADER);
  shimmerPass.enabled = false;
  composer.addPass(shimmerPass);
  composer.addPass(new OutputPass());
  renderer.compile(scene, camera);
  return { composer, bloomPass, shimmerPass };
}

function createSceneGraph(params: {
  renderer: THREE.WebGLRenderer;
  width: number;
  height: number;
  dpr: number;
  profile: RenderProfile;
  disposables: Array<{ dispose: () => void }>;
}): SceneHandles {
  const { renderer, width, height, dpr, profile, disposables } = params;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070d);
  scene.fog = new THREE.FogExp2(0x05070d, 0.0014);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  disposables.push(envTex);
  pmremGenerator.dispose();

  const initialPose = sampleCameraPose(0, width);
  const camera = new THREE.PerspectiveCamera(
    initialPose.fov,
    width / height,
    0.1,
    650,
  );
  camera.position.set(...initialPose.position);
  _currentLookAt.set(...initialPose.target);
  camera.lookAt(_currentLookAt);

  const sunLight = new THREE.PointLight(0xffdfb0, 4.2, 240, 0.75);
  const frontFillLight = new THREE.PointLight(0xdce6f7, 0.92, 95, 1.25);
  frontFillLight.position.set(10, 11, 22);
  const bowlEmberLight = new THREE.PointLight(0xff2814, 0, 28, 1.35);
  scene.add(
    sunLight, frontFillLight, bowlEmberLight,
    new THREE.HemisphereLight(0x88aad9, 0x0b1020, 0.42),
  );

  const nebulaMat = createNebulaBackdrop(scene, disposables);
  const { starPoints, starMat } = createStarfield({
    scene, dpr, exhaleOrigin: _exhaleOrigin, disposables, starCount: profile.starCount,
  });

  const solarSystemGroup = new THREE.Group();
  scene.add(solarSystemGroup);
  const { sunGroup, sunMesh, sunMat, coronaMat } = createSunGroup(
    solarSystemGroup, disposables, profile.sunSegments,
  );
  const { orbitLinesGroup, orbitRingMaterials, planetRuntimes } =
    createPlanetsAndOrbits({
      solarSystemGroup,
      sunPos: _sunPos,
      exhaleOrigin: _exhaleOrigin,
      disposables,
      segments: {
        sphereSegments: profile.sphereSegments,
        atmoSegments: profile.atmoSegments,
        moonSegments: profile.moonSegments,
        ringSegments: profile.ringSegments,
      },
    });

  const focusHaloGeo = new THREE.RingGeometry(1.42, 1.54, 64);
  const focusHaloMat = new THREE.MeshBasicMaterial({
    color: 0xf5b855,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(focusHaloGeo, focusHaloMat);
  const focusHaloMesh = new THREE.Mesh(focusHaloGeo, focusHaloMat);
  focusHaloMesh.visible = false;
  solarSystemGroup.add(focusHaloMesh);

  const cosmicBong = createCosmicBong(
    profile.useTransmission,
    dpr,
    profile.particleScale,
  );
  const celestialBeing = createCelestialBeing(dpr, {
    hairSegments: profile.hairSegments,
    hairRadialSegments: profile.hairRadialSegments,
    onModelLoaded: () => {
      renderer.compile(scene, camera);
    },
  });
  const earthFire = createEarthFire(dpr, profile.particleScale);
  const psychedelicSmoke = createPsychedelicSmoke(
    dpr,
    profile.particleScale,
    profile.maxPointSizeScale,
  );
  scene.add(
    cosmicBong.root,
    celestialBeing.root,
    earthFire.root,
    psychedelicSmoke.root,
  );

  const { composer, bloomPass, shimmerPass } = createPostComposer({
    renderer, scene, camera, width, height, usePostProcessing: profile.usePostProcessing,
  });

  return {
    renderer, scene, camera, sunLight, frontFillLight, bowlEmberLight,
    nebulaMat, starPoints, starMat, sunGroup, sunMesh, sunMat, coronaMat,
    orbitLinesGroup, orbitRingMaterials, planetRuntimes, focusHaloMesh,
    cosmicBong, celestialBeing, earthFire, psychedelicSmoke,
    composer, bloomPass, shimmerPass,
  };
}

function updateEnvironmentAndBong(params: {
  h: SceneHandles;
  elapsed: number;
  rawDt: number;
  scrollProgress: number;
  bongState: BongMaterializationState;
  choreo: CelestialChoreographyState;
  orbitalScale: number;
  smoothPointerX: number;
  smoothPointerY: number;
  lightEmission: number;
}): number {
  const {
    h,
    elapsed,
    rawDt,
    scrollProgress,
    bongState,
    choreo,
    orbitalScale,
    smoothPointerX,
    smoothPointerY,
    lightEmission,
  } = params;

  h.sunGroup.visible = bongState.sunVisible;
  h.sunGroup.scale.set(
    bongState.sunScaleXZ,
    bongState.sunScaleY,
    bongState.sunScaleXZ,
  );
  _sunPos.set(0, 0.8, 0);
  h.sunLight.position.copy(_sunPos);
  h.sunLight.intensity = 4.2 * (0.65 + 0.35 * lightEmission);
  h.frontFillLight.intensity = 0.95 * (0.6 + 0.4 * lightEmission);
  if (bongState.sunVisible) {
    h.sunMat.uniforms.uTime.value = elapsed;
    h.sunMat.uniforms.uMorph.value = bongState.sunMorphProgress;
    h.sunMat.uniforms.uOpacity.value = bongState.sunOpacity;
    h.sunMat.depthWrite = bongState.sunOpacity > 0.72;
    h.coronaMat.uniforms.uTime.value = elapsed;
    h.coronaMat.uniforms.uMorph.value = bongState.sunMorphProgress;
    h.coronaMat.uniforms.uOpacity.value = bongState.sunOpacity;
    h.sunMesh.rotation.y = elapsed * (0.06 + bongState.sunMorphProgress * 1.4);
  }

  h.celestialBeing.getLipsWorldPosition(_lipsPos);
  _exhaleOrigin.copy(_lipsPos);
  const worldPsychoRadius =
    choreo.psychedelicWaveRadius > 0.001
      ? Math.pow(choreo.psychedelicWaveRadius, 1.35) * 290.0
      : 0.0;

  h.starMat.uniforms.uTime.value = elapsed;
  h.starMat.uniforms.uPsychedelic.value = choreo.psychedelicWave;
  h.starMat.uniforms.uPsychedelicRadius.value = worldPsychoRadius;
  h.nebulaMat.uniforms.uTime.value = elapsed;
  h.nebulaMat.uniforms.uScroll.value = scrollProgress;
  h.nebulaMat.uniforms.uPsychedelic.value = choreo.psychedelicWave;
  h.nebulaMat.uniforms.uPsychedelicRadius.value = worldPsychoRadius;
  h.starPoints.rotation.y = elapsed * 0.004;

  const currentOrbitScale = THREE.MathUtils.damp(
    h.orbitLinesGroup.scale.x,
    orbitalScale,
    5,
    rawDt,
  );
  h.orbitLinesGroup.scale.setScalar(currentOrbitScale);

  for (const mat of h.orbitRingMaterials) {
    mat.uniforms.uTime.value = elapsed;
    mat.uniforms.uPsychedelic.value = choreo.psychedelicWave;
    mat.uniforms.uPsychedelicRadius.value = worldPsychoRadius;
  }

  h.cosmicBong.getMouthpieceLocalOffset(_mouthpieceLocal);
  const bongScale = bongState.scale;
  _bongEuler.set(0, bongState.spinAngle, 0, "XYZ");
  _bongQuat.setFromEuler(_bongEuler);
  _mouthpieceRotated
    .copy(_mouthpieceLocal)
    .multiplyScalar(bongScale)
    .applyQuaternion(_bongQuat);

  const mouthRootX = _lipsPos.x - _mouthpieceRotated.x;
  const mouthRootY = _lipsPos.y - _mouthpieceRotated.y - 0.04;
  const mouthRootZ = _lipsPos.z - _mouthpieceRotated.z + 0.22;
  const holdY =
    bongState.emergeY +
    Math.sin(elapsed * 1.15) * 0.12 * bongState.dissolveProgress;

  _bongTargetPos.set(
    THREE.MathUtils.lerp(0, mouthRootX, choreo.bongToLips),
    THREE.MathUtils.lerp(holdY, mouthRootY, choreo.bongToLips),
    THREE.MathUtils.lerp(0, mouthRootZ, choreo.bongToLips),
  );
  h.cosmicBong.root.position.copy(_bongTargetPos);
  h.cosmicBong.root.scale.setScalar(bongScale);
  h.cosmicBong.root.quaternion.copy(_bongQuat);

  h.cosmicBong.update({
    elapsed,
    dt: rawDt,
    matState: bongState,
    ignition: choreo.eyeIgnition,
    bubbleIntensity: choreo.waterBubbleIntensity,
    inhaleSmokeIntensity: choreo.inhaleSmokeIntensity,
    inhaleSmokeProgress: choreo.inhaleSmokeProgress,
    sloshX: smoothPointerX * 0.55 + Math.sin(elapsed * 1.3) * 0.16,
    sloshZ: smoothPointerY * 0.55 + choreo.bongToLips * 0.22,
    lightEmission,
  });

  h.cosmicBong.getBowlWorldPosition(_bowlPos);
  h.cosmicBong.getGripWorldPosition(_gripPos);
  h.bowlEmberLight.position.copy(_bowlPos);
  h.bowlEmberLight.intensity =
    (choreo.eyeIgnition * 3.6 + choreo.earthFireIntensity * 2.8) *
    lightEmission;

  return currentOrbitScale;
}

function updateCelestialAndSmokeStep(params: {
  h: SceneHandles;
  elapsed: number;
  rawDt: number;
  earthCurrentRadius: number;
  bongState: BongMaterializationState;
  choreo: CelestialChoreographyState;
  smokeTurbulence: number;
  lightEmission: number;
}): void {
  const {
    h,
    elapsed,
    rawDt,
    earthCurrentRadius,
    bongState,
    choreo,
    smokeTurbulence,
    lightEmission,
  } = params;

  if (choreo.beingVisible) {
    const headFollowScale = Math.max(0, 1.0 - choreo.bongToLips * 0.95);
    h.celestialBeing.update({
      elapsed,
      dt: rawDt,
      visible: true,
      reveal: choreo.beingReveal,
      headTiltX: choreo.headTiltX,
      mouthOpen: choreo.mouthOpen,
      mouthPucker: choreo.mouthPucker,
      eyeIgnition: choreo.eyeIgnition,
      eyeLookTarget: _earthCurrentPos,
      eyeTrackWeight: choreo.eyeTrackWeight,
      headFollowScale,
      bowlWorldPos: _bowlPos,
      earthWorldPos: _earthCurrentPos,
      earthRadius: earthCurrentRadius,
      rightHandReach: choreo.rightHandReach,
      rightHandHoverLift: choreo.rightHandHoverLift,
      rightHandGrip: choreo.rightHandGrip,
      rightHandSpread: choreo.rightHandSpread,
      rightHandRelax: choreo.rightHandRelax,
      earthCarryProgress: choreo.earthCarryProgress,
      bongGripWorldPos: _gripPos,
      leftHandHold: choreo.leftHandHold,
      bongToLips: choreo.bongToLips,
      lightEmission,
    });
    h.celestialBeing.getLipsWorldPosition(_lipsPos);
  } else {
    h.celestialBeing.root.visible = false;
    if (bongState.visible) {
      _lipsPos.copy(_bowlPos);
      _lipsPos.y += 1.6;
    } else {
      _lipsPos.set(0, 1.4, 0);
      _bowlPos.set(0, 0.2, 0);
    }
  }

  h.psychedelicSmoke.update({
    elapsed,
    exhaleIntensity: choreo.exhaleIntensity,
    psychedelicWave: choreo.psychedelicWave,
    psychedelicWaveRadius: choreo.psychedelicWaveRadius,
    lipsWorldPos: _lipsPos,
    bowlWorldPos: _bowlPos,
    turbulence: smokeTurbulence,
    lightEmission,
  });
}

function updatePlanetsAndActors(params: {
  h: SceneHandles;
  elapsed: number;
  rawDt: number;
  orbitalPhaseTime: number;
  earthFreeOrbitTime: number;
  earthSpinPhase: number;
  currentOrbitScale: number;
  bongState: BongMaterializationState;
  choreo: CelestialChoreographyState;
  focusedPlanetId: PlanetId | null;
  smokeTurbulence: number;
  lightEmission: number;
}): { focusedFound: boolean; focusedPlanetRadius: number } {
  const {
    h,
    elapsed,
    rawDt,
    orbitalPhaseTime,
    earthFreeOrbitTime,
    earthSpinPhase,
    currentOrbitScale,
    bongState,
    choreo,
    focusedPlanetId,
    smokeTurbulence,
    lightEmission,
  } = params;

  let focusedFound = false;
  let focusedPlanetRadius = 1.0;
  let earthCurrentRadius = 0.85;

  for (const rt of h.planetRuntimes) {
    if (rt.spec.id === "earth") {
      earthCurrentRadius = updateEarthRuntime({
        rt,
        elapsed,
        earthFreeOrbitTime,
        earthSpinPhase,
        currentOrbitScale,
        choreo,
      });
    } else {
      const pos = computeOrbitPosition(
        rt.spec,
        orbitalPhaseTime,
        currentOrbitScale,
        1,
      );
      rt.group.position.set(pos.x, pos.y, pos.z);
      rt.bodyMesh.rotation.y = elapsed * rt.spec.rotationSpeed;
    }

    if (focusedPlanetId && rt.spec.id === focusedPlanetId) {
      _focusedPlanetPos.copy(rt.group.position);
      focusedPlanetRadius =
        rt.spec.hasRings && rt.spec.ringOuter
          ? rt.spec.ringOuter * 0.75
          : rt.spec.radius;
      focusedFound = true;
    }

    rt.planetMaterial.uniforms.uTime.value = elapsed;
    if (rt.moonPivot) {
      rt.moonPivot.rotation.y = elapsed * 0.95;
    }
    rt.planetCenterVec?.copy(rt.group.position);
  }

  h.earthFire.update({
    elapsed,
    earthWorldPos: _earthCurrentPos,
    earthRadius: earthCurrentRadius,
    fireIntensity: choreo.earthFireIntensity,
    smokeIntensity: choreo.bowlSmokeIntensity,
  });

  updateCelestialAndSmokeStep({
    h,
    elapsed,
    rawDt,
    earthCurrentRadius,
    bongState,
    choreo,
    smokeTurbulence,
    lightEmission,
  });

  h.focusHaloMesh.visible = focusedFound;
  if (focusedFound) {
    h.focusHaloMesh.position.copy(_focusedPlanetPos);
    const pulse = 1.0 + Math.sin(elapsed * 3.0) * 0.04;
    h.focusHaloMesh.scale.setScalar(focusedPlanetRadius * pulse);
    h.focusHaloMesh.lookAt(h.camera.position);
  }

  if (h.shimmerPass) {
    const activeShimmer = choreo.psychedelicWave > 0.001;
    h.shimmerPass.enabled = activeShimmer;
    if (activeShimmer) {
      h.shimmerPass.uniforms.uTime.value = elapsed;
      h.shimmerPass.uniforms.uIntensity.value = choreo.psychedelicWave;
    }
  }
  if (h.bloomPass) {
    h.bloomPass.strength =
      (0.36 + choreo.eyeIgnition * 0.08 + choreo.psychedelicWave * 0.22) *
      lightEmission;
  }

  return { focusedFound, focusedPlanetRadius };
}

interface SceneMutableState {
  scrollProgress: number;
  targetPointerX: number;
  targetPointerY: number;
  smoothPointerX: number;
  smoothPointerY: number;
  orbitalScale: number;
  speedMultiplier: number;
  smokeTurbulence: number;
  lightEmission: number;
  extraPuffBoost: number;
  focusedPlanetId: PlanetId | null;
  viewportWidth: number;
  disposed: boolean;
  frameId: number;
  lastTimestamp: number;
  elapsed: number;
  orbitalPhaseTime: number;
  earthFreeOrbitTime: number;
  earthSpinPhase: number;
}

function scheduleAfterDrawPoll(
  renderer: THREE.WebGLRenderer,
  state: SceneMutableState,
  cb: () => void,
): void {
  const gl = renderer.getContext();
  if (
    typeof WebGL2RenderingContext === "undefined" ||
    !(gl instanceof WebGL2RenderingContext)
  ) {
    state.frameId = window.setTimeout(cb, 80);
    return;
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = (): void => {
    if (state.disposed) {
      if (sync) gl.deleteSync(sync);
      return;
    }
    const isUnsignaled =
      sync !== null &&
      Number(gl.getSyncParameter(sync, gl.SYNC_STATUS)) === gl.UNSIGNALED;
    if (isUnsignaled) {
      state.frameId = window.setTimeout(poll, 5);
    } else {
      if (sync) gl.deleteSync(sync);
      state.frameId = window.setTimeout(cb, 80);
    }
  };
  state.frameId = window.setTimeout(poll, 5);
}

function buildSceneController(params: {
  container: HTMLElement;
  renderer: THREE.WebGLRenderer;
  h: SceneHandles;
  state: SceneMutableState;
  disposables: Array<{ dispose: () => void }>;
  handleResize: () => void;
  handleContextLost: (e: Event) => void;
  handleContextRestored: () => void;
  handleVisibilityChange: () => void;
}): SolarSystemController {
  const {
    container,
    renderer,
    h,
    state,
    disposables,
    handleResize,
    handleContextLost,
    handleContextRestored,
    handleVisibilityChange,
  } = params;

  return {
    setScrollProgress(progress: number): void {
      state.scrollProgress = Math.min(1, Math.max(0, progress));
    },
    setPointer(nx: number, ny: number): void {
      state.targetPointerX = Math.min(1, Math.max(-1, nx));
      state.targetPointerY = Math.min(1, Math.max(-1, ny));
    },
    setOrbitalScale(scale: number): void {
      state.orbitalScale = Math.min(2.0, Math.max(0.5, scale));
    },
    setSpeedMultiplier(multiplier: number): void {
      state.speedMultiplier = Math.min(4.0, Math.max(0.0, multiplier));
    },
    setSmokeTurbulence(turbulence: number): void {
      state.smokeTurbulence = Math.min(2.5, Math.max(0.2, turbulence));
    },
    setLightEmission(emission: number): void {
      state.lightEmission = Math.min(1.8, Math.max(0.2, emission));
    },
    setExtraPuffBoost(boost: number): void {
      state.extraPuffBoost = Math.min(1.0, Math.max(0.0, boost));
    },
    setFocusedPlanet(planetId: PlanetId | null): void {
      state.focusedPlanetId = planetId;
    },
    getCanvas(): HTMLCanvasElement | null {
      return renderer.domElement;
    },
    snapToProgress(progress: number): void {
      state.scrollProgress = Math.min(1, Math.max(0, progress));
      state.focusedPlanetId = null;
      const snapPose = sampleCameraPose(
        state.scrollProgress,
        state.viewportWidth,
      );
      h.camera.position.set(...snapPose.position);
      _currentLookAt.set(...snapPose.target);
      if (Math.abs(snapPose.fov - h.camera.fov) > 0.01) {
        h.camera.fov = snapPose.fov;
        h.camera.updateProjectionMatrix();
      }
      h.camera.lookAt(_currentLookAt);
    },
    dispose(): void {
      state.disposed = true;
      window.cancelAnimationFrame(state.frameId);
      window.clearTimeout(state.frameId);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      renderer.domElement.removeEventListener(
        "webglcontextlost",
        handleContextLost,
      );
      renderer.domElement.removeEventListener(
        "webglcontextrestored",
        handleContextRestored,
      );
      h.cosmicBong.dispose();
      h.celestialBeing.dispose();
      h.earthFire.dispose();
      h.psychedelicSmoke.dispose();
      h.composer?.dispose();
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}

function stepSceneFrame(params: {
  renderer: THREE.WebGLRenderer;
  h: SceneHandles;
  state: SceneMutableState;
  prefersReducedMotion: boolean;
  isSoftwareGl: boolean;
  renderFrame: () => void;
  tick: () => void;
}): void {
  const {
    renderer,
    h,
    state,
    prefersReducedMotion,
    isSoftwareGl,
    renderFrame,
    tick,
  } = params;
  if (state.disposed) return;

  const now = performance.now();
  const rawDt = Math.min(0.08, Math.max(0.001, (now - state.lastTimestamp) / 1000));
  state.lastTimestamp = now;
  const dt = rawDt * (prefersReducedMotion ? 0.15 : 1.0);
  state.elapsed += dt;

  const bongState = sampleBongMaterialization(state.scrollProgress);
  const choreo = sampleCelestialChoreography(
    state.scrollProgress,
    state.extraPuffBoost,
  );

  const orbitDt = dt * state.speedMultiplier * choreo.harmonicSpeedBoost;
  state.orbitalPhaseTime += orbitDt;
  const earthMoveScale = Math.max(0, 1.0 - choreo.earthOrbitLock);
  state.earthFreeOrbitTime += orbitDt * earthMoveScale;
  state.earthSpinPhase += dt * (0.2 + 0.8 * earthMoveScale);

  const currentOrbitScale = updateEnvironmentAndBong({
    h,
    elapsed: state.elapsed,
    rawDt,
    scrollProgress: state.scrollProgress,
    bongState,
    choreo,
    orbitalScale: state.orbitalScale,
    smoothPointerX: state.smoothPointerX,
    smoothPointerY: state.smoothPointerY,
    lightEmission: state.lightEmission,
  });

  const { focusedFound, focusedPlanetRadius } = updatePlanetsAndActors({
    h,
    elapsed: state.elapsed,
    rawDt,
    orbitalPhaseTime: state.orbitalPhaseTime,
    earthFreeOrbitTime: state.earthFreeOrbitTime,
    earthSpinPhase: state.earthSpinPhase,
    currentOrbitScale,
    bongState,
    choreo,
    focusedPlanetId: state.focusedPlanetId,
    smokeTurbulence: state.smokeTurbulence,
    lightEmission: state.lightEmission,
  });

  state.smoothPointerX = THREE.MathUtils.damp(
    state.smoothPointerX,
    state.targetPointerX,
    4.5,
    rawDt,
  );
  state.smoothPointerY = THREE.MathUtils.damp(
    state.smoothPointerY,
    state.targetPointerY,
    4.5,
    rawDt,
  );

  updateCameraRig({
    camera: h.camera,
    scrollProgress: state.scrollProgress,
    viewportWidth: state.viewportWidth,
    choreo,
    focusedFound,
    focusedPlanetRadius,
    smoothPointerX: state.smoothPointerX,
    smoothPointerY: state.smoothPointerY,
    elapsed: state.elapsed,
    rawDt,
  });

  renderFrame();
  if (isSoftwareGl) {
    scheduleAfterDrawPoll(renderer, state, tick);
  } else {
    state.frameId = window.requestAnimationFrame(tick);
  }
}

function createInitialSceneState(viewportWidth: number): SceneMutableState {
  return {
    scrollProgress: 0,
    targetPointerX: 0,
    targetPointerY: 0,
    smoothPointerX: 0,
    smoothPointerY: 0,
    orbitalScale: 1.0,
    speedMultiplier: 1.0,
    smokeTurbulence: 1.0,
    lightEmission: 0.5,
    extraPuffBoost: 0,
    focusedPlanetId: null,
    viewportWidth,
    disposed: false,
    frameId: 0,
    lastTimestamp: performance.now(),
    elapsed: 0,
    orbitalPhaseTime: 0,
    earthFreeOrbitTime: 0,
    earthSpinPhase: 0,
  };
}

function createSceneRenderer(params: {
  container: HTMLElement;
  width: number;
  height: number;
  dpr: number;
  antialias: boolean;
  onWebGLError?: (msg: string) => void;
}): THREE.WebGLRenderer | null {
  const { container, width, height, dpr, antialias, onWebGLError } = params;
  try {
    const renderer = new THREE.WebGLRenderer({
      antialias,
      powerPreference: "high-performance",
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    renderer.setClearColor(0x05070d, 1);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.setAttribute("data-testid", "cosmos-webgl-canvas");
    container.appendChild(renderer.domElement);
    return renderer;
  } catch (err) {
    onWebGLError?.(
      err instanceof Error ? err.message : "WebGL context unavailable.",
    );
    return null;
  }
}

/**
 * Creates and manages the full Three.js solar system, cosmic bong, and celestial rig.
 */
export function createSolarSystemScene(
  container: HTMLElement,
  options: SolarSystemOptions = {},
): SolarSystemController {
  const isSoftwareGl = detectSoftwareWebGL();
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const profile = resolveRenderProfile({
    qualityMode: options.qualityMode,
    isSoftwareGl,
  });
  const disposables: Array<{ dispose: () => void }> = [];
  const dpr = Math.min(window.devicePixelRatio || 1, profile.maxDpr);

  const maybeRenderer = createSceneRenderer({
    container,
    width,
    height,
    dpr,
    antialias: profile.antialias,
    onWebGLError: options.onWebGLError,
  });
  if (!maybeRenderer) {
    return NOOP_CONTROLLER;
  }
  const renderer = maybeRenderer;

  const h = createSceneGraph({
    renderer,
    width,
    height,
    dpr,
    profile,
    disposables,
  });

  const state = createInitialSceneState(width);

  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const renderFrame = (): void => {
    if (h.composer) {
      h.composer.render();
    } else {
      renderer.render(h.scene, h.camera);
    }
  };

  function tick(): void {
    if (typeof document !== "undefined" && document.hidden) {
      return;
    }
    stepSceneFrame({
      renderer,
      h,
      state,
      prefersReducedMotion,
      isSoftwareGl,
      renderFrame,
      tick,
    });
  }

  function handleResize(): void {
    if (state.disposed) return;
    const w = container.clientWidth || window.innerWidth;
    const hPx = container.clientHeight || window.innerHeight;
    state.viewportWidth = w;
    h.camera.aspect = w / hPx;
    h.camera.updateProjectionMatrix();
    const nextDpr = Math.min(window.devicePixelRatio || 1, profile.maxDpr);
    renderer.setPixelRatio(nextDpr);
    renderer.setSize(w, hPx);
    h.starMat.uniforms.uPixelRatio.value = nextDpr;
    h.composer?.setSize(w, hPx);
    h.bloomPass?.setSize(w, hPx);
  }

  function handleContextLost(e: Event): void {
    e.preventDefault();
    window.cancelAnimationFrame(state.frameId);
    window.clearTimeout(state.frameId);
  }

  function handleContextRestored(): void {
    if (!state.disposed) {
      state.lastTimestamp = performance.now();
      tick();
    }
  }

  function handleVisibilityChange(): void {
    if (!document.hidden && !state.disposed) {
      window.cancelAnimationFrame(state.frameId);
      window.clearTimeout(state.frameId);
      state.lastTimestamp = performance.now();
      tick();
    }
  }

  window.addEventListener("resize", handleResize);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  renderer.domElement.addEventListener("webglcontextlost", handleContextLost);
  renderer.domElement.addEventListener(
    "webglcontextrestored",
    handleContextRestored,
  );

  renderFrame();
  options.onReady?.();
  if (isSoftwareGl) {
    scheduleAfterDrawPoll(renderer, state, tick);
  } else {
    state.frameId = window.requestAnimationFrame(tick);
  }

  return buildSceneController({
    container,
    renderer,
    h,
    state,
    disposables,
    handleResize,
    handleContextLost,
    handleContextRestored,
    handleVisibilityChange,
  });
}
