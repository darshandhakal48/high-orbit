import * as THREE from "three";

import {
  PIPE_SMOKE_FRAGMENT,
  PIPE_SMOKE_VERTEX,
  PIPE_WISP_FRAGMENT,
  PIPE_WISP_VERTEX,
} from "./cosmic-bong-shaders";

export interface PipeSmokeSystem {
  update: (
    elapsed: number,
    activeSmoke: number,
    inhaleSmokeProgress: number,
  ) => void;
}

function buildNeckSmokeGeometry(
  neckCurve: THREE.CatmullRomCurve3,
): THREE.BufferGeometry {
  const neckSmokeSegs = 40;
  const neckSmokeRadial = 20;
  const neckSmokeFrames = neckCurve.computeFrenetFrames(neckSmokeSegs, false);
  const neckSmokePos: number[] = [];
  const neckSmokeUvs: number[] = [];
  const neckSmokeIdx: number[] = [];
  const neckSmokePt = new THREE.Vector3();

  for (let i = 0; i <= neckSmokeSegs; i++) {
    const t = i / neckSmokeSegs;
    neckCurve.getPointAt(t, neckSmokePt);
    const nVec = neckSmokeFrames.normals[i];
    const bVec = neckSmokeFrames.binormals[i];
    const rad = THREE.MathUtils.lerp(0.54, 0.31, Math.pow(t, 0.75));
    for (let j = 0; j <= neckSmokeRadial; j++) {
      const v = j / neckSmokeRadial;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      neckSmokePos.push(
        neckSmokePt.x + rad * (cosT * nVec.x + sinT * bVec.x),
        neckSmokePt.y + rad * (cosT * nVec.y + sinT * bVec.y),
        neckSmokePt.z + rad * (cosT * nVec.z + sinT * bVec.z),
      );
      neckSmokeUvs.push(t, v);
    }
  }
  for (let i = 0; i < neckSmokeSegs; i++) {
    for (let j = 0; j < neckSmokeRadial; j++) {
      const a = i * (neckSmokeRadial + 1) + j;
      const b = (i + 1) * (neckSmokeRadial + 1) + j;
      const c = (i + 1) * (neckSmokeRadial + 1) + (j + 1);
      const d = i * (neckSmokeRadial + 1) + (j + 1);
      neckSmokeIdx.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(neckSmokePos, 3),
  );
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(neckSmokeUvs, 2));
  geo.setIndex(neckSmokeIdx);
  geo.computeVertexNormals();
  return geo;
}

function createZoneMesh(params: {
  geo: THREE.BufferGeometry;
  uTime: { value: number };
  mode: number;
  root: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
}): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial } {
  const { geo, uTime, mode, root, disposables } = params;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      uIntensity: { value: 0 },
      uFill: { value: 0 },
      uMode: { value: mode },
    },
    vertexShader: PIPE_SMOKE_VERTEX,
    fragmentShader: PIPE_SMOKE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.FrontSide,
  });
  disposables.push(geo, mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5;
  mesh.visible = false;
  root.add(mesh);
  return { mesh, mat };
}

interface WispArrays {
  count: number;
  pos: Float32Array;
  size: Float32Array;
  alpha: Float32Array;
  seed: Float32Array;
  speed: Float32Array;
  phase: Float32Array;
  rad: Float32Array;
  posAttr: THREE.BufferAttribute;
  sizeAttr: THREE.BufferAttribute;
  alphaAttr: THREE.BufferAttribute;
  wispPoints: THREE.Points;
}

function createWispParticles(
  root: THREE.Group,
  pixelRatio: number,
  particleScale: number,
  disposables: Array<{ dispose: () => void }>,
): WispArrays {
  const count = Math.max(80, Math.round(220 * particleScale));
  const pos = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const alpha = new Float32Array(count);
  const seed = new Float32Array(count);
  const speed = new Float32Array(count);
  const phase = new Float32Array(count);
  const rad = new Float32Array(count);

  let pwSeed = 420991;
  const nextPw = (): number => {
    pwSeed = (pwSeed * 1664525 + 1013904223) >>> 0;
    return pwSeed / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    seed[i] = nextPw();
    phase[i] = i / count + (nextPw() - 0.5) * 0.02;
    speed[i] = 0.28 + nextPw() * 0.22;
    rad[i] = 0.22 + nextPw() * 0.78;
    size[i] = 1.6;
    alpha[i] = 0;
  }

  const wispGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  const sizeAttr = new THREE.BufferAttribute(size, 1);
  const alphaAttr = new THREE.BufferAttribute(alpha, 1);
  wispGeo.setAttribute("position", posAttr);
  wispGeo.setAttribute("aSize", sizeAttr);
  wispGeo.setAttribute("aAlpha", alphaAttr);
  wispGeo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));

  const wispMat = new THREE.ShaderMaterial({
    uniforms: { uPixelRatio: { value: pixelRatio } },
    vertexShader: PIPE_WISP_VERTEX,
    fragmentShader: PIPE_WISP_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  disposables.push(wispGeo, wispMat);

  const wispPoints = new THREE.Points(wispGeo, wispMat);
  wispPoints.frustumCulled = false;
  wispPoints.renderOrder = 5;
  wispPoints.visible = false;
  root.add(wispPoints);

  return {
    count,
    pos,
    size,
    alpha,
    seed,
    speed,
    phase,
    rad,
    posAttr,
    sizeAttr,
    alphaAttr,
    wispPoints,
  };
}

function updateSingleWisp(params: {
  i: number;
  wisps: WispArrays;
  elapsed: number;
  activeSmoke: number;
  inhaleSmokeProgress: number;
  downstemCurve: THREE.CatmullRomCurve3;
  neckCurve: THREE.CatmullRomCurve3;
  mouthTangent: THREE.Vector3;
  wispPt: THREE.Vector3;
}): void {
  const {
    i,
    wisps,
    elapsed,
    activeSmoke,
    inhaleSmokeProgress,
    downstemCurve,
    neckCurve,
    mouthTangent,
    wispPt,
  } = params;
  const s = (wisps.phase[i] + elapsed * wisps.speed[i]) % 1.0;
  const frontVis =
    s <= inhaleSmokeProgress
      ? Math.min(1, (inhaleSmokeProgress - s) / 0.12)
      : 0;
  if (frontVis <= 0.005) {
    wisps.alpha[i] = 0;
    return;
  }

  const seedVal = wisps.seed[i];
  const radFactor = wisps.rad[i];
  if (s < 0.28) {
    const u = s / 0.28;
    downstemCurve.getPointAt(THREE.MathUtils.lerp(0.98, 0.28, u), wispPt);
    const ang = seedVal * 25.0 + elapsed * 5.2;
    const r = 0.075 * radFactor;
    wisps.pos[i * 3] = wispPt.x + Math.cos(ang) * r;
    wisps.pos[i * 3 + 1] = wispPt.y;
    wisps.pos[i * 3 + 2] = wispPt.z + Math.sin(ang) * r;
    wisps.size[i] = 0.9 + radFactor * 0.65;
    wisps.alpha[i] = 0.56 * activeSmoke * frontVis * Math.sin(u * Math.PI);
  } else if (s < 0.56) {
    const u = (s - 0.28) / 0.28;
    const r = THREE.MathUtils.lerp(1.42, 0.4, u) * (0.25 + 0.65 * radFactor);
    const ang = seedVal * 31.4 + elapsed * 3.4 + u * 4.2;
    wisps.pos[i * 3] = Math.cos(ang) * r;
    wisps.pos[i * 3 + 1] = THREE.MathUtils.lerp(-1.48, -0.38, u);
    wisps.pos[i * 3 + 2] = Math.sin(ang) * r;
    wisps.size[i] = 2.6 + (1.0 - u * 0.45) * 1.9 * radFactor;
    wisps.alpha[i] = 0.44 * activeSmoke * frontVis;
  } else {
    const u = (s - 0.56) / 0.44;
    neckCurve.getPointAt(Math.min(1.0, u), wispPt);
    const swirlR = THREE.MathUtils.lerp(0.32, 0.14, u) * radFactor;
    const ang = seedVal * 19.8 + elapsed * 5.6 + u * 6.5;
    const lipCarry = u > 0.92 ? ((u - 0.92) / 0.08) * 0.28 : 0;
    wisps.pos[i * 3] =
      wispPt.x + Math.cos(ang) * swirlR + mouthTangent.x * lipCarry;
    wisps.pos[i * 3 + 1] = wispPt.y + mouthTangent.y * lipCarry;
    wisps.pos[i * 3 + 2] =
      wispPt.z + Math.sin(ang) * swirlR + mouthTangent.z * lipCarry;
    wisps.size[i] =
      THREE.MathUtils.lerp(2.2, 1.35, u) * (0.75 + 0.4 * radFactor);
    const lipFade = u > 0.88 ? 1.0 - (u - 0.88) / 0.12 : 1.0;
    wisps.alpha[i] = 0.58 * activeSmoke * frontVis * lipFade;
  }
}

export interface CreatePipeSmokeParams {
  root: THREE.Group;
  downstemCurve: THREE.CatmullRomCurve3;
  neckCurve: THREE.CatmullRomCurve3;
  mouthTangent: THREE.Vector3;
  uTime: { value: number };
  pixelRatio: number;
  particleScale?: number;
  disposables: Array<{ dispose: () => void }>;
}

/**
 * Builds the 3-zone internal bong pipe smoke (downstem -> chamber -> bent neck) and wisps.
 */
export function createPipeSmokeSystem({
  root,
  downstemCurve,
  neckCurve,
  mouthTangent,
  uTime,
  pixelRatio,
  particleScale = 1,
  disposables,
}: CreatePipeSmokeParams): PipeSmokeSystem {
  const downstem = createZoneMesh({
    geo: new THREE.TubeGeometry(downstemCurve, 42, 0.165, 14, false),
    uTime,
    mode: 0.0,
    root,
    disposables,
  });

  const chamberGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.01, -1.52),
      new THREE.Vector2(1.82, -1.52),
      new THREE.Vector2(1.7, -1.2),
      new THREE.Vector2(1.02, -0.62),
      new THREE.Vector2(0.56, -0.36),
      new THREE.Vector2(0.01, -0.36),
    ],
    44,
  );
  chamberGeo.computeVertexNormals();
  const chamber = createZoneMesh({
    geo: chamberGeo,
    uTime,
    mode: 1.0,
    root,
    disposables,
  });
  const neck = createZoneMesh({
    geo: buildNeckSmokeGeometry(neckCurve),
    uTime,
    mode: 2.0,
    root,
    disposables,
  });

  const wisps = createWispParticles(root, pixelRatio, particleScale, disposables);
  const wispPt = new THREE.Vector3();

  return {
    update(
      elapsed: number,
      activeSmoke: number,
      inhaleSmokeProgress: number,
    ): void {
      const show = activeSmoke > 0.005 && inhaleSmokeProgress > 0.005;
      downstem.mesh.visible = show;
      chamber.mesh.visible = show;
      neck.mesh.visible = show;
      wisps.wispPoints.visible = show;
      if (!show) {
        return;
      }

      downstem.mat.uniforms.uIntensity.value = activeSmoke;
      downstem.mat.uniforms.uFill.value = THREE.MathUtils.smoothstep(
        inhaleSmokeProgress,
        0.0,
        0.36,
      );
      chamber.mat.uniforms.uIntensity.value = activeSmoke;
      chamber.mat.uniforms.uFill.value = THREE.MathUtils.smoothstep(
        inhaleSmokeProgress,
        0.2,
        0.64,
      );
      neck.mat.uniforms.uIntensity.value = activeSmoke;
      neck.mat.uniforms.uFill.value = THREE.MathUtils.smoothstep(
        inhaleSmokeProgress,
        0.42,
        0.96,
      );

      for (let i = 0; i < wisps.count; i++) {
        updateSingleWisp({
          i,
          wisps,
          elapsed,
          activeSmoke,
          inhaleSmokeProgress,
          downstemCurve,
          neckCurve,
          mouthTangent,
          wispPt,
        });
      }
      wisps.posAttr.needsUpdate = true;
      wisps.sizeAttr.needsUpdate = true;
      wisps.alphaAttr.needsUpdate = true;
    },
  };
}
