import * as THREE from "three";

import {
  ATMO_FRAGMENT_SHADER,
  ATMO_VERTEX_SHADER,
  EARTH_CLOUDS_FRAGMENT,
  EARTH_CLOUDS_VERTEX,
  MOON_FRAGMENT_SHADER,
  MOON_VERTEX_SHADER,
  NEBULA_FRAGMENT_SHADER,
  NEBULA_VERTEX_SHADER,
  ORBIT_RING_FRAGMENT,
  ORBIT_RING_VERTEX,
  PLANET_FRAGMENT_SHADER,
  PLANET_VERTEX_SHADER,
  RING_FRAGMENT_SHADER,
  RING_VERTEX_SHADER,
  STARFIELD_FRAGMENT_SHADER,
  STARFIELD_VERTEX_SHADER,
  SUN_CORONA_FRAGMENT,
  SUN_CORONA_VERTEX,
  SUN_SURFACE_FRAGMENT,
  SUN_SURFACE_VERTEX,
} from "../config/shaders";
import {
  PLANETS,
  SUN_RADIUS,
  computeOrbitPosition,
  generateOrbitRingPoints,
  type PlanetShaderType,
} from "../config/solar-data";

export interface PlanetRuntime {
  spec: (typeof PLANETS)[number];
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  planetMaterial: THREE.ShaderMaterial;
  cloudMesh?: THREE.Mesh;
  cloudMaterial?: THREE.ShaderMaterial;
  ringMaterial?: THREE.ShaderMaterial;
  planetCenterVec?: THREE.Vector3;
  moonPivot?: THREE.Group;
}

const SHADER_TYPE_INDEX: Record<PlanetShaderType, number> = {
  rocky: 0,
  venusian: 1,
  earth: 2,
  martian: 3,
  jovian: 4,
  saturnian: 5,
  ice: 6,
};

export function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement("canvas");
    const gl =
      probeCanvas.getContext("webgl2") ?? probeCanvas.getContext("webgl");
    if (!gl) {
      return true;
    }
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function createNebulaBackdrop(
  scene: THREE.Scene,
  disposables: Array<{ dispose: () => void }>,
): THREE.ShaderMaterial {
  const geo = new THREE.SphereGeometry(270, 32, 24);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uPsychedelic: { value: 0 },
      uPsychedelicRadius: { value: 0 },
    },
    vertexShader: NEBULA_VERTEX_SHADER,
    fragmentShader: NEBULA_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
  });
  scene.add(new THREE.Mesh(geo, mat));
  disposables.push(geo, mat);
  return mat;
}

function pickStarColor(pick: number, palette: THREE.Color[]): THREE.Color {
  if (pick < 0.36) {
    return palette[0];
  }
  if (pick < 0.62) {
    return palette[1];
  }
  if (pick < 0.8) {
    return palette[2];
  }
  if (pick < 0.92) {
    return palette[3];
  }
  return palette[4];
}

export function createStarfield(params: {
  scene: THREE.Scene;
  dpr: number;
  exhaleOrigin: THREE.Vector3;
  disposables: Array<{ dispose: () => void }>;
  starCount?: number;
}): { starPoints: THREE.Points; starMat: THREE.ShaderMaterial } {
  const { scene, dpr, exhaleOrigin, disposables, starCount = 4200 } = params;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);

  const starPalette = [
    new THREE.Color("#fff7ea"),
    new THREE.Color("#ffdca4"),
    new THREE.Color("#cfe2ff"),
    new THREE.Color("#f0be86"),
    new THREE.Color("#a8c7ff"),
  ];

  const galUp = new THREE.Vector3(-0.34, 0.87, -0.36).normalize();
  const galRight = new THREE.Vector3(0, 1, 0).cross(galUp).normalize();
  const galFwd = new THREE.Vector3().crossVectors(galUp, galRight).normalize();
  const starDir = new THREE.Vector3();

  let seed = 4202026;
  const nextRand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < starCount; i++) {
    const r = 76 + nextRand() * 172;
    const inMilkyWay = i < starCount * 0.45;

    if (inMilkyWay) {
      const lon = nextRand() * Math.PI * 2;
      const latSpread = (nextRand() + nextRand() + nextRand() - 1.5) * 0.24;
      const cosLat = Math.cos(latSpread);
      starDir
        .set(0, 0, 0)
        .addScaledVector(galRight, Math.cos(lon) * cosLat)
        .addScaledVector(galFwd, Math.sin(lon) * cosLat)
        .addScaledVector(galUp, Math.sin(latSpread))
        .normalize();
      starPositions[i * 3] = starDir.x * r;
      starPositions[i * 3 + 1] = starDir.y * r;
      starPositions[i * 3 + 2] = starDir.z * r;
    } else {
      const u = nextRand() * 2 - 1;
      const theta = nextRand() * Math.PI * 2;
      const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));
      starPositions[i * 3] = r * sinPhi * Math.cos(theta);
      starPositions[i * 3 + 1] = r * u * 0.92;
      starPositions[i * 3 + 2] = r * sinPhi * Math.sin(theta);
    }

    const color = pickStarColor(nextRand(), starPalette);
    starColors[i * 3] = color.r;
    starColors[i * 3 + 1] = color.g;
    starColors[i * 3 + 2] = color.b;
    starSizes[i] = inMilkyWay
      ? 0.75 + Math.pow(nextRand(), 3.2) * 3.4
      : 0.9 + Math.pow(nextRand(), 2.9) * 4.4;
    starPhases[i] = nextRand();
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute("aColor", new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute("aSize", new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute("aPhase", new THREE.BufferAttribute(starPhases, 1));

  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: dpr },
      uPsychedelic: { value: 0 },
      uPsychedelicRadius: { value: 0 },
      uExhaleOrigin: { value: exhaleOrigin },
    },
    vertexShader: STARFIELD_VERTEX_SHADER,
    fragmentShader: STARFIELD_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const starPoints = new THREE.Points(starGeo, starMat);
  scene.add(starPoints);
  disposables.push(starGeo, starMat);
  return { starPoints, starMat };
}

export function createSunGroup(
  solarSystemGroup: THREE.Group,
  disposables: Array<{ dispose: () => void }>,
  sunSegments = 48,
): {
  sunGroup: THREE.Group;
  sunMesh: THREE.Mesh;
  sunMat: THREE.ShaderMaterial;
  coronaMat: THREE.ShaderMaterial;
} {
  const sunGroup = new THREE.Group();
  solarSystemGroup.add(sunGroup);

  const sunGeo = new THREE.SphereGeometry(SUN_RADIUS, sunSegments, sunSegments);
  const sunMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: SUN_SURFACE_VERTEX,
    fragmentShader: SUN_SURFACE_FRAGMENT,
    transparent: true,
    depthWrite: true,
  });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunGroup.add(sunMesh);

  const coronaGeo = new THREE.PlaneGeometry(SUN_RADIUS * 6.4, SUN_RADIUS * 6.4);
  const coronaMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: SUN_CORONA_VERTEX,
    fragmentShader: SUN_CORONA_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const coronaMesh = new THREE.Mesh(coronaGeo, coronaMat);
  coronaMesh.renderOrder = 2;
  sunGroup.add(coronaMesh);
  disposables.push(sunGeo, sunMat, coronaGeo, coronaMat);

  return { sunGroup, sunMesh, sunMat, coronaMat };
}

function getOrbitHex(id: string, index: number): number {
  if (id === "earth") {
    return 0x7fd4f5;
  }
  if (id === "saturn") {
    return 0xe2c794;
  }
  return index % 2 === 0 ? 0xd6c3a1 : 0x9ab0d6;
}

function createPlanetOrbitRing(params: {
  spec: (typeof PLANETS)[number];
  index: number;
  orbitLinesGroup: THREE.Group;
  exhaleOrigin: THREE.Vector3;
  orbitRingMaterials: THREE.ShaderMaterial[];
  disposables: Array<{ dispose: () => void }>;
}): void {
  const {
    spec,
    index,
    orbitLinesGroup,
    exhaleOrigin,
    orbitRingMaterials,
    disposables,
  } = params;
  const ringPts = generateOrbitRingPoints(
    spec.orbitRadius,
    spec.orbitInclination,
    160,
  );
  const orbitPositions = new Float32Array(ringPts.length * 3);
  for (let j = 0; j < ringPts.length; j++) {
    orbitPositions[j * 3] = ringPts[j].x;
    orbitPositions[j * 3 + 1] = ringPts[j].y;
    orbitPositions[j * 3 + 2] = ringPts[j].z;
  }
  const orbitGeo = new THREE.BufferGeometry();
  orbitGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(orbitPositions, 3),
  );
  const orbitMat = new THREE.ShaderMaterial({
    uniforms: {
      uBaseColor: { value: new THREE.Color(getOrbitHex(spec.id, index)) },
      uBaseOpacity: { value: spec.id === "earth" ? 0.088 : 0.056 },
      uTime: { value: 0 },
      uPsychedelic: { value: 0 },
      uPsychedelicRadius: { value: 0 },
      uExhaleOrigin: { value: exhaleOrigin },
      uOrbitRadius: { value: spec.orbitRadius },
    },
    vertexShader: ORBIT_RING_VERTEX,
    fragmentShader: ORBIT_RING_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  orbitRingMaterials.push(orbitMat);
  orbitLinesGroup.add(new THREE.LineLoop(orbitGeo, orbitMat));
  disposables.push(orbitGeo, orbitMat);
}

function attachEarthFeatures(params: {
  spec: (typeof PLANETS)[number];
  planetGroup: THREE.Group;
  tiltGroup: THREE.Group;
  sunPos: THREE.Vector3;
  unitSphereGeo: THREE.SphereGeometry;
  moonGeo: THREE.SphereGeometry;
  moonMat: THREE.ShaderMaterial;
  runtime: PlanetRuntime;
  disposables: Array<{ dispose: () => void }>;
}): void {
  const {
    spec,
    planetGroup,
    tiltGroup,
    sunPos,
    unitSphereGeo,
    moonGeo,
    moonMat,
    runtime,
    disposables,
  } = params;
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunPosition: { value: sunPos },
      uIgnite: { value: 0 },
    },
    vertexShader: EARTH_CLOUDS_VERTEX,
    fragmentShader: EARTH_CLOUDS_FRAGMENT,
    transparent: true,
    depthWrite: false,
  });
  disposables.push(cloudMat);
  const cloudMesh = new THREE.Mesh(unitSphereGeo, cloudMat);
  cloudMesh.scale.setScalar(spec.radius * 1.028);
  tiltGroup.add(cloudMesh);
  runtime.cloudMesh = cloudMesh;
  runtime.cloudMaterial = cloudMat;

  if (spec.hasMoon) {
    const moonPivot = new THREE.Group();
    moonPivot.rotation.z = 0.09;
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonMesh.position.set(spec.radius * 2.15, 0, 0);
    moonPivot.add(moonMesh);
    planetGroup.add(moonPivot);
    runtime.moonPivot = moonPivot;
  }
}

function attachPlanetRings(params: {
  spec: (typeof PLANETS)[number];
  tiltGroup: THREE.Group;
  sunPos: THREE.Vector3;
  ringSegments: number;
  runtime: PlanetRuntime;
  disposables: Array<{ dispose: () => void }>;
}): void {
  const { spec, tiltGroup, sunPos, ringSegments, runtime, disposables } =
    params;
  if (!spec.hasRings || !spec.ringInner || !spec.ringOuter) return;

  const planetCenterVec = new THREE.Vector3();
  const ringGeo = new THREE.RingGeometry(
    spec.ringInner,
    spec.ringOuter,
    ringSegments,
    1,
  );
  const ringMat = new THREE.ShaderMaterial({
    uniforms: {
      uInnerRadius: { value: spec.ringInner },
      uOuterRadius: { value: spec.ringOuter },
      uTint: { value: new THREE.Color(spec.ringTint ?? "#ebd3a7") },
      uPlanetCenter: { value: planetCenterVec },
      uPlanetRadius: { value: spec.radius },
      uSunPosition: { value: sunPos },
      uOpacity: { value: spec.id === "saturn" ? 0.86 : 0.32 },
    },
    vertexShader: RING_VERTEX_SHADER,
    fragmentShader: RING_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposables.push(ringGeo, ringMat);
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = Math.PI / 2;
  tiltGroup.add(ringMesh);
  runtime.ringMaterial = ringMat;
  runtime.planetCenterVec = planetCenterVec;
}

function createSinglePlanetRuntime(params: {
  spec: (typeof PLANETS)[number];
  index: number;
  solarSystemGroup: THREE.Group;
  orbitLinesGroup: THREE.Group;
  sunPos: THREE.Vector3;
  exhaleOrigin: THREE.Vector3;
  unitSphereGeo: THREE.SphereGeometry;
  unitAtmoGeo: THREE.SphereGeometry;
  moonGeo: THREE.SphereGeometry;
  moonMat: THREE.ShaderMaterial;
  ringSegments: number;
  orbitRingMaterials: THREE.ShaderMaterial[];
  disposables: Array<{ dispose: () => void }>;
}): PlanetRuntime {
  const {
    spec,
    index,
    solarSystemGroup,
    orbitLinesGroup,
    sunPos,
    exhaleOrigin,
    unitSphereGeo,
    unitAtmoGeo,
    moonGeo,
    moonMat,
    ringSegments,
    orbitRingMaterials,
    disposables,
  } = params;

  createPlanetOrbitRing({
    spec,
    index,
    orbitLinesGroup,
    exhaleOrigin,
    orbitRingMaterials,
    disposables,
  });

  const planetGroup = new THREE.Group();
  planetGroup.name = `planet-${spec.id}`;
  solarSystemGroup.add(planetGroup);

  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.z = spec.axialTilt;
  planetGroup.add(tiltGroup);

  const planetMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPlanetType: { value: SHADER_TYPE_INDEX[spec.shaderType] },
      uSunPosition: { value: sunPos },
      uColorPrimary: { value: new THREE.Color(spec.colorPrimary) },
      uColorSecondary: { value: new THREE.Color(spec.colorSecondary) },
      uColorAccent: { value: new THREE.Color(spec.colorAccent) },
      uAtmosphereColor: { value: new THREE.Color(spec.atmosphereColor) },
      uAtmosphereIntensity: { value: spec.atmosphereIntensity },
      uIgnite: { value: 0 },
    },
    vertexShader: PLANET_VERTEX_SHADER,
    fragmentShader: PLANET_FRAGMENT_SHADER,
  });
  const bodyMesh = new THREE.Mesh(unitSphereGeo, planetMaterial);
  bodyMesh.scale.setScalar(spec.radius);

  const atmoMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(spec.atmosphereColor) },
      uSunPosition: { value: sunPos },
      uIntensity: { value: spec.atmosphereIntensity * 0.75 },
    },
    vertexShader: ATMO_VERTEX_SHADER,
    fragmentShader: ATMO_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
  });
  const atmoMesh = new THREE.Mesh(unitAtmoGeo, atmoMat);
  atmoMesh.scale.setScalar(spec.radius);
  tiltGroup.add(bodyMesh, atmoMesh);
  disposables.push(planetMaterial, atmoMat);

  const runtime: PlanetRuntime = {
    spec,
    group: planetGroup,
    bodyMesh,
    planetMaterial,
  };

  if (spec.id === "earth") {
    attachEarthFeatures({
      spec,
      planetGroup,
      tiltGroup,
      sunPos,
      unitSphereGeo,
      moonGeo,
      moonMat,
      runtime,
      disposables,
    });
  }

  attachPlanetRings({
    spec,
    tiltGroup,
    sunPos,
    ringSegments,
    runtime,
    disposables,
  });

  const initPos = computeOrbitPosition(spec, 0, 1, 1);
  planetGroup.position.set(initPos.x, initPos.y, initPos.z);
  runtime.planetCenterVec?.set(initPos.x, initPos.y, initPos.z);
  return runtime;
}

export function createPlanetsAndOrbits(params: {
  solarSystemGroup: THREE.Group;
  sunPos: THREE.Vector3;
  exhaleOrigin: THREE.Vector3;
  disposables: Array<{ dispose: () => void }>;
  segments?: {
    sphereSegments?: number;
    atmoSegments?: number;
    moonSegments?: number;
    ringSegments?: number;
  };
}): {
  orbitLinesGroup: THREE.Group;
  orbitRingMaterials: THREE.ShaderMaterial[];
  planetRuntimes: PlanetRuntime[];
} {
  const { solarSystemGroup, sunPos, exhaleOrigin, disposables, segments } =
    params;
  const sphereSeg = segments?.sphereSegments ?? 40;
  const atmoSeg = segments?.atmoSegments ?? 28;
  const moonSeg = segments?.moonSegments ?? 24;
  const ringSeg = segments?.ringSegments ?? 96;
  const unitSphereGeo = new THREE.SphereGeometry(1, sphereSeg, sphereSeg);
  const unitAtmoGeo = new THREE.SphereGeometry(1.16, atmoSeg, atmoSeg);
  const moonGeo = new THREE.SphereGeometry(0.19, moonSeg, moonSeg);
  const moonMat = new THREE.ShaderMaterial({
    uniforms: { uSunPosition: { value: sunPos } },
    vertexShader: MOON_VERTEX_SHADER,
    fragmentShader: MOON_FRAGMENT_SHADER,
  });
  disposables.push(unitSphereGeo, unitAtmoGeo, moonGeo, moonMat);

  const orbitLinesGroup = new THREE.Group();
  solarSystemGroup.add(orbitLinesGroup);
  const orbitRingMaterials: THREE.ShaderMaterial[] = [];
  const planetRuntimes: PlanetRuntime[] = [];

  for (let i = 0; i < PLANETS.length; i++) {
    planetRuntimes.push(
      createSinglePlanetRuntime({
        spec: PLANETS[i],
        index: i,
        solarSystemGroup,
        orbitLinesGroup,
        sunPos,
        exhaleOrigin,
        unitSphereGeo,
        unitAtmoGeo,
        moonGeo,
        moonMat,
        ringSegments: ringSeg,
        orbitRingMaterials,
        disposables,
      }),
    );
  }

  return { orbitLinesGroup, orbitRingMaterials, planetRuntimes };
}

