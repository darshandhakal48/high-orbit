/**
 * Custom GLSL shaders for HIGH ORBIT // SOL-420.
 */

export const GLSL_NOISE_3D = /* glsl */ `
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3D(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);

  return mix(
    mix(
      mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
      mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x),
      f.y
    ),
    mix(
      mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
      mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x),
      f.y
    ),
    f.z
  );
}

float fbm3(vec3 p) {
  float value = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 3; i++) {
    value += amp * noise3D(p);
    p = p * 2.03 + vec3(17.1, 31.7, 11.3);
    amp *= 0.5;
  }
  return value;
}
`;

export const STARFIELD_VERTEX_SHADER = /* glsl */ `
attribute float aSize;
attribute float aPhase;
attribute vec3 aColor;

uniform float uTime;
uniform float uPixelRatio;
uniform float uPsychedelic;
uniform float uPsychedelicRadius;
uniform vec3 uExhaleOrigin;

varying vec3 vColor;
varying float vTwinkle;

void main() {
  float distFromExhale = distance(position, uExhaleOrigin);
  float localWave = uPsychedelic * smoothstep(uPsychedelicRadius + 24.0, uPsychedelicRadius - 18.0, distFromExhale);

  float twinkle = 0.68 + 0.32 * sin(uTime * (1.2 + fract(aPhase) * 2.4 + localWave * 2.0) + aPhase * 6.2831);
  vTwinkle = twinkle;

  vec3 aurora = 0.55 + 0.45 * cos(uTime * 0.9 + aPhase * 6.2831 + vec3(0.0, 2.1, 4.2));
  vColor = mix(aColor, aurora * 1.25, localWave * 0.8);

  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  float dist = max(1.0, -mvPosition.z);
  float boostSize = 1.0 + localWave * 0.38;
  gl_PointSize = clamp(aSize * boostSize * uPixelRatio * (210.0 / dist) * (0.85 + 0.25 * twinkle), 1.2, 16.0);
  gl_Position = projectionMatrix * mvPosition;
}
`;

export const STARFIELD_FRAGMENT_SHADER = /* glsl */ `
varying vec3 vColor;
varying float vTwinkle;

void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float d = length(uv);
  if (d > 0.5) discard;

  float core = smoothstep(0.18, 0.0, d);
  float halo = pow(max(0.0, 1.0 - d * 2.0), 2.6);
  float crossSpike = exp(-abs(uv.x) * 26.0) * exp(-abs(uv.y) * 5.0)
                   + exp(-abs(uv.y) * 26.0) * exp(-abs(uv.x) * 5.0);

  float alpha = clamp((halo * 0.85 + core * 0.9 + crossSpike * 0.22) * vTwinkle, 0.0, 1.0);
  vec3 col = mix(vColor, vec3(1.0, 0.98, 0.94), core * 0.65);

  gl_FragColor = vec4(col * (0.9 + 0.45 * vTwinkle), alpha);
}
`;

export const NEBULA_VERTEX_SHADER = /* glsl */ `
varying vec3 vDir;

void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const NEBULA_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform float uScroll;
uniform float uPsychedelic;
uniform float uPsychedelicRadius;

varying vec3 vDir;

${GLSL_NOISE_3D}

void main() {
  vec3 dir = normalize(vDir);
  float t = uTime * 0.012;

  vec3 galUp = normalize(vec3(-0.34, 0.87, -0.36));
  vec3 galRight = normalize(cross(vec3(0.0, 1.0, 0.0), galUp));
  vec3 galFwd = normalize(cross(galUp, galRight));

  float galLat = dot(dir, galUp);
  float galLon = atan(dot(dir, galRight), dot(dir, galFwd));

  vec3 deepVoid = vec3(0.010, 0.014, 0.028);
  vec3 cosmicNavy = vec3(0.022, 0.032, 0.064);
  float outerHalo = exp(-pow(galLat * 2.4, 2.0));
  vec3 col = mix(deepVoid, cosmicNavy, outerHalo * 0.72);

  vec3 pBand = dir * 3.2 + vec3(t * 0.4, -t * 0.25, t * 0.2);
  float n1 = fbm3(pBand);
  float n2 = fbm3(dir * 6.8 + vec3(n1 * 1.35) - vec3(t * 0.35, 0.0, t * 0.2));
  float fineCloud = fbm3(dir * 14.5 + vec3(n2 * 0.9));
  float starMottle = noise3D(dir * 52.0) * noise3D(dir * 96.0);

  float bandWarp = (n1 - 0.5) * 0.16;
  float warpedLat = galLat + bandWarp;
  float wideBand = exp(-pow(warpedLat * 4.2, 2.0));
  float coreBand = exp(-pow(warpedLat * 8.4, 2.0));
  float coreBulge = 0.58 + 0.42 * cos(galLon + 0.65);

  float riftNoise = fbm3(dir * 5.6 + vec3(n2 * 1.15, 2.4, -1.7));
  float riftCenter = exp(-pow((warpedLat + (riftNoise - 0.5) * 0.14) * 14.0, 2.0));
  float darkRift = smoothstep(0.32, 0.72, riftNoise) * riftCenter;

  vec3 slateHalo = vec3(0.06, 0.085, 0.155);
  vec3 warmBrownDust = vec3(0.28, 0.165, 0.092);
  vec3 amberDustLane = vec3(0.46, 0.275, 0.142);
  vec3 starCloudCore = vec3(0.68, 0.63, 0.56);

  float cloudStructure = smoothstep(0.28, 0.82, n1 * 0.55 + n2 * 0.45);
  float fineFilaments = smoothstep(0.38, 0.86, fineCloud);

  col += slateHalo * wideBand * cloudStructure * 0.52;

  float dustMask = wideBand * smoothstep(0.36, 0.84, n2 * 0.68 + fineCloud * 0.44);
  col += warmBrownDust * dustMask * (0.48 + 0.16 * coreBulge);
  col += amberDustLane * coreBand * smoothstep(0.48, 0.88, n1 * n2 * 1.85) * (0.44 + 0.14 * coreBulge + uScroll * 0.05);

  float starCloudMask = coreBand * fineFilaments * coreBulge;
  col += starCloudCore * starCloudMask * (0.24 + starMottle * 0.68);

  col = mix(col, vec3(0.012, 0.011, 0.018), darkRift * 0.78);

  float microStars = smoothstep(0.87, 0.985, noise3D(dir * 165.0)) * (0.25 + wideBand * 0.75);
  col += vec3(0.86, 0.84, 0.80) * microStars * 0.42;

  if (uPsychedelic > 0.001 && uPsychedelicRadius > 0.001) {
    vec3 exhaleFront = normalize(vec3(0.0, 0.22, 0.97));
    float angularDist = acos(clamp(dot(dir, exhaleFront), -1.0, 1.0)) / 3.14159265;
    float normSpread = clamp((uPsychedelicRadius - 18.0) / 240.0, 0.0, 1.25);
    float domeWave = smoothstep(normSpread + 0.18, normSpread - 0.18, angularDist + (n1 - 0.5) * 0.16);
    float localPsycho = uPsychedelic * domeWave;

    float wave = sin(dir.x * 5.0 + dir.y * 4.0 + n2 * 5.2 - uTime * 0.65);
    vec3 auroraA = vec3(0.86, 0.20, 0.66);
    vec3 auroraB = vec3(0.14, 0.82, 0.76);
    vec3 auroraC = vec3(0.96, 0.64, 0.20);
    vec3 psycho = mix(auroraA, auroraB, smoothstep(-0.7, 0.7, wave));
    psycho = mix(psycho, auroraC, smoothstep(0.45, 0.88, n1 * n2 * 1.9));
    col += psycho * localPsycho * (0.09 + 0.19 * smoothstep(0.38, 0.84, n2));
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

export const SUN_SURFACE_VERTEX = /* glsl */ `
varying vec3 vNormal;
varying vec3 vPos;
varying vec3 vWorldPos;

void main() {
  vPos = normalize(position);
  vNormal = normalize(normalMatrix * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const SUN_SURFACE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uMorph;
uniform float uOpacity;

varying vec3 vNormal;
varying vec3 vPos;
varying vec3 vWorldPos;

${GLSL_NOISE_3D}

void main() {
  if (uOpacity <= 0.005) discard;

  vec3 p = vPos * (3.8 + uMorph * 2.2);
  float twist = uMorph * 3.8 * vPos.y;
  float ct = cos(twist);
  float st = sin(twist);
  vec3 twistedPos = vec3(vPos.x * ct - vPos.z * st, vPos.y, vPos.x * st + vPos.z * ct);

  float warp = fbm3(p + vec3(uTime * 0.16, -uTime * (0.12 + uMorph * 0.45), uTime * 0.08));
  float cells = fbm3(twistedPos * 5.2 + vec3(warp * 2.4) - vec3(uTime * 0.2, uTime * 0.14, 0.0));
  float flares = fbm3(twistedPos * 8.5 + vec3(cells * 1.4, -uTime * 0.28, uTime * 0.16));

  float morphMask = smoothstep(uMorph * 1.15 - 0.18, uMorph * 1.15 + 0.16, cells * 0.72 + (1.0 - abs(vPos.y) * 0.35) * 0.28);
  if (uMorph > 0.05 && morphMask < 0.03) discard;

  vec3 deepOrange = vec3(0.92, 0.24, 0.04);
  vec3 warmAmber = vec3(1.0, 0.58, 0.12);
  vec3 radiantGold = vec3(1.0, 0.88, 0.45);
  vec3 solarWhite = vec3(1.0, 0.98, 0.88);
  vec3 liquidViolet = vec3(0.76, 0.38, 1.0);
  vec3 liquidCyan = vec3(0.28, 0.94, 0.88);

  vec3 col = mix(deepOrange, warmAmber, smoothstep(0.24, 0.56, cells));
  col = mix(col, radiantGold, smoothstep(0.50, 0.78, cells * 0.65 + flares * 0.45));
  col = mix(col, solarWhite, smoothstep(0.76, 0.94, flares));

  vec3 glassPlasma = mix(liquidViolet, liquidCyan, smoothstep(0.3, 0.8, flares));
  col = mix(col, mix(radiantGold, glassPlasma, 0.65) * 1.35, smoothstep(0.15, 0.85, uMorph));

  vec3 viewDir = normalize(cameraPosition - vWorldPos);
  vec3 worldNorm = normalize(vPos);
  float ndotv = max(0.0, dot(worldNorm, viewDir));
  float rim = pow(1.0 - ndotv, 2.4);
  col *= (0.86 + 0.28 * ndotv);
  col += mix(vec3(1.0, 0.68, 0.24), liquidViolet, uMorph) * rim * (0.85 + uMorph * 1.1);

  float alpha = clamp(uOpacity * (1.0 - uMorph * 0.25) * mix(1.0, morphMask, smoothstep(0.05, 0.35, uMorph)), 0.0, 1.0);
  gl_FragColor = vec4(col * (1.25 + uMorph * 0.45), alpha);
}
`;

export const SUN_CORONA_VERTEX = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 scale = vec3(
    length(modelMatrix[0].xyz),
    length(modelMatrix[1].xyz),
    length(modelMatrix[2].xyz)
  );
  vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mvCenter.xy += position.xy * scale.xy;
  gl_Position = projectionMatrix * mvCenter;
}
`;

export const SUN_CORONA_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uMorph;
uniform float uOpacity;

varying vec2 vUv;

void main() {
  if (uOpacity <= 0.005) discard;

  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r >= 1.0) discard;

  float angle = atan(p.y, p.x) + uMorph * (2.6 - r * 1.8);
  float rayA = 0.5 + 0.5 * sin(angle * 7.0 + uTime * (0.45 + uMorph * 2.2));
  float rayB = 0.5 + 0.5 * cos(angle * 13.0 - uTime * (0.32 + uMorph * 1.8));
  float rays = mix(0.82, 1.24, rayA * 0.6 + rayB * 0.4);

  float edgeFade = smoothstep(1.0, 0.32, r);
  float coreGlow = exp(-r * 3.4) * (1.15 + sin(uMorph * 3.14159) * 0.55);
  float outerAura = exp(-r * 1.95) * 0.48 * rays;

  vec3 innerGold = vec3(1.0, 0.88, 0.48);
  vec3 warmAmber = vec3(1.0, 0.54, 0.16);
  vec3 outerRose = vec3(0.82, 0.28, 0.38);
  vec3 morphViolet = vec3(0.68, 0.36, 1.0);

  vec3 col = mix(innerGold, warmAmber, smoothstep(0.18, 0.56, r));
  col = mix(col, mix(outerRose, morphViolet, uMorph), smoothstep(0.45, 0.92, r));

  float alpha = clamp((coreGlow + outerAura) * edgeFade * uOpacity, 0.0, 0.94);
  gl_FragColor = vec4(col, alpha);
}
`;

export const PLANET_VERTEX_SHADER = /* glsl */ `
varying vec3 vLocalDir;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vLocalDir = normalize(position);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const PLANET_FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform int uPlanetType;
uniform vec3 uSunPosition;
uniform vec3 uColorPrimary;
uniform vec3 uColorSecondary;
uniform vec3 uColorAccent;
uniform vec3 uAtmosphereColor;
uniform float uAtmosphereIntensity;
uniform float uIgnite;

varying vec3 vLocalDir;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

${GLSL_NOISE_3D}

void main() {
  vec3 p = normalize(vLocalDir);
  vec3 N = normalize(vWorldNormal);
  vec3 L = normalize(uSunPosition - vWorldPos);
  vec3 V = normalize(cameraPosition - vWorldPos);

  float ndotl = dot(N, L);
  float diffuse = smoothstep(-0.18, 0.85, ndotl);
  float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.2);
  float sunRim = smoothstep(-0.25, 0.6, ndotl);

  vec3 surfaceColor = uColorPrimary;
  float specularStrength = 0.06;
  vec3 nightEmissive = vec3(0.0);

  if (uPlanetType == 0) {
    float base = fbm3(p * 4.8);
    float cratersA = noise3D(p * 14.5);
    float cratersB = noise3D(p * 28.0);
    float ridge = smoothstep(0.32, 0.76, base);
    surfaceColor = mix(uColorSecondary, uColorPrimary, ridge);
    surfaceColor = mix(surfaceColor, uColorAccent, smoothstep(0.64, 0.88, cratersA) * 0.48);
    surfaceColor *= 0.78 + 0.34 * smoothstep(0.22, 0.78, cratersB);
  } else if (uPlanetType == 1) {
    float swirlA = fbm3(p * 3.6 + vec3(uTime * 0.032, 0.0, 0.0));
    float swirlB = fbm3(p * 7.8 + vec3(swirlA * 1.6, -uTime * 0.018, 0.0));
    float band = sin(p.y * 11.5 + swirlA * 5.2 + swirlB * 1.4) * 0.5 + 0.5;
    surfaceColor = mix(uColorSecondary, uColorPrimary, band);
    surfaceColor = mix(surfaceColor, uColorAccent, smoothstep(0.48, 0.84, swirlB) * 0.68);
    specularStrength = 0.16;
  } else if (uPlanetType == 2) {
    float cont = fbm3(p * 2.95 + vec3(1.4, -0.8, 2.1));
    float detail = fbm3(p * 9.5 + vec3(cont * 0.65));
    float micro = noise3D(p * 26.0);
    float elevation = cont * 0.74 + detail * 0.21 + micro * 0.05;
    float landMask = smoothstep(0.492, 0.518, elevation);

    vec3 abyssOcean = vec3(0.025, 0.14, 0.36);
    vec3 deepOcean = vec3(0.045, 0.24, 0.49);
    vec3 reefTurquoise = vec3(0.08, 0.52, 0.68);
    vec3 oceanCol = mix(abyssOcean, deepOcean, smoothstep(0.26, 0.45, elevation));
    oceanCol = mix(oceanCol, reefTurquoise, smoothstep(0.45, 0.502, elevation) * 0.85);

    vec3 emeraldForest = vec3(0.11, 0.44, 0.24);
    vec3 savannaGold = vec3(0.74, 0.58, 0.32);
    vec3 highlandRock = vec3(0.52, 0.47, 0.42);
    vec3 alpineSnow = vec3(0.94, 0.96, 1.0);
    float arid = smoothstep(0.42, 0.75, fbm3(p * 4.4 + vec3(9.1))) * (1.0 - abs(p.y) * 1.1);
    vec3 landCol = mix(emeraldForest, savannaGold, arid * 0.82);
    landCol = mix(landCol, highlandRock, smoothstep(0.64, 0.76, elevation));
    landCol = mix(landCol, alpineSnow, smoothstep(0.76, 0.84, elevation));

    float polar = smoothstep(0.75, 0.87, abs(p.y) + detail * 0.11);
    surfaceColor = mix(oceanCol, landCol, landMask);
    surfaceColor = mix(surfaceColor, vec3(0.93, 0.97, 1.0), polar);
    specularStrength = mix(0.64, 0.05, landMask) * (1.0 - polar * 0.85);

    float nightMask = smoothstep(0.08, -0.26, ndotl);
    float coastalZone = landMask * smoothstep(0.65, 0.505, elevation) * (1.0 - polar);
    float cityClusters = smoothstep(0.56, 0.82, noise3D(p * 28.0)) * smoothstep(0.4, 0.74, noise3D(p * 58.0));
    float cityGlow = nightMask * coastalZone * cityClusters;
    nightEmissive = vec3(1.0, 0.78, 0.38) * cityGlow * 2.6;

    float twilight = exp(-pow((ndotl + 0.04) * 5.2, 2.0)) * 0.24;
    nightEmissive += vec3(1.0, 0.45, 0.18) * twilight;

    if (uIgnite > 0.001) {
      float burnPatch = smoothstep(-0.08, 0.72, p.y * 0.86 + (detail - 0.5) * 0.28);
      float emberNoise = fbm3(p * 9.5 + vec3(uTime * 0.36, -uTime * 0.28, uTime * 0.18));
      float microCoal = noise3D(p * 25.0 + vec3(uTime * 0.48));
      float pulse = 0.82 + 0.18 * sin(uTime * 8.2 + emberNoise * 9.5);

      float charMask = smoothstep(0.14, 0.58, burnPatch) * uIgnite;
      surfaceColor = mix(surfaceColor, vec3(0.05, 0.03, 0.04), charMask * 0.88);

      float cherryCore = smoothstep(0.24, 0.78, burnPatch) * smoothstep(0.28, 0.74, emberNoise * 0.72 + microCoal * 0.38);
      vec3 deepCherry = vec3(0.95, 0.08, 0.02);
      vec3 moltenOrange = vec3(1.0, 0.45, 0.06);
      vec3 hotAmber = vec3(1.0, 0.86, 0.32);
      vec3 emberCol = mix(deepCherry, moltenOrange, smoothstep(0.36, 0.68, emberNoise));
      emberCol = mix(emberCol, hotAmber, smoothstep(0.7, 0.92, emberNoise * microCoal * 1.55));
      nightEmissive += emberCol * uIgnite * (0.45 + 1.85 * cherryCore) * pulse * smoothstep(0.06, 0.5, burnPatch);
    }
  } else if (uPlanetType == 3) {
    float terrain = fbm3(p * 4.2);
    float canyon = fbm3(p * 12.5);
    float dust = noise3D(p * 24.0);
    surfaceColor = mix(uColorSecondary, uColorPrimary, smoothstep(0.28, 0.7, terrain));
    surfaceColor = mix(surfaceColor, uColorAccent, smoothstep(0.54, 0.82, canyon) * 0.62);
    surfaceColor *= 0.88 + 0.2 * dust;
    float cap = smoothstep(0.82, 0.91, abs(p.y) + terrain * 0.07);
    surfaceColor = mix(surfaceColor, vec3(0.96, 0.9, 0.85), cap);
  } else if (uPlanetType == 4) {
    float turb = fbm3(vec3(p.x * 3.8, p.y * 9.5, p.z * 3.8) + vec3(uTime * 0.025, 0.0, 0.0));
    float eddies = fbm3(vec3(p.x * 9.0, p.y * 16.0, p.z * 9.0) - vec3(uTime * 0.03, 0.0, 0.0));
    float yBand = p.y * 15.0 + (turb - 0.5) * 3.5 + (eddies - 0.5) * 0.9;
    float stripes = sin(yBand) * 0.5 + 0.5;
    float fineStripes = sin(yBand * 2.6 + turb * 4.4) * 0.5 + 0.5;

    vec3 cream = vec3(0.94, 0.85, 0.71);
    vec3 ochre = vec3(0.76, 0.48, 0.28);
    surfaceColor = mix(uColorSecondary, uColorPrimary, stripes);
    surfaceColor = mix(surfaceColor, cream, fineStripes * 0.42);
    surfaceColor = mix(surfaceColor, ochre, smoothstep(0.58, 0.86, eddies) * 0.28);

    vec3 spotCenter = normalize(vec3(0.75, -0.34, 0.56));
    vec3 delta = p - spotCenter;
    float spotDist = length(vec3(delta.x * 1.0, delta.y * 1.9, delta.z * 1.0));
    float spotMask = smoothstep(0.24, 0.05, spotDist);
    float spotSwirl = fbm3(p * 20.0 + vec3(uTime * 0.05));
    surfaceColor = mix(surfaceColor, mix(uColorAccent, vec3(0.98, 0.68, 0.44), spotSwirl * 0.52), spotMask * 0.9);
    specularStrength = 0.12;
  } else if (uPlanetType == 5) {
    float wisp = fbm3(vec3(p.x * 2.6, p.y * 10.5, p.z * 2.6));
    float band = sin(p.y * 18.0 + wisp * 2.1) * 0.5 + 0.5;
    float fine = sin(p.y * 34.0 - wisp * 2.8) * 0.5 + 0.5;
    surfaceColor = mix(uColorSecondary, uColorPrimary, band);
    surfaceColor = mix(surfaceColor, uColorAccent, smoothstep(0.5, 0.88, wisp) * 0.38 + fine * 0.12);
    specularStrength = 0.14;
  } else {
    float swirl = fbm3(vec3(p.x * 3.0, p.y * 7.2, p.z * 3.0) + vec3(uTime * 0.024, 0.0, 0.0));
    float band = sin(p.y * 11.5 + swirl * 2.8) * 0.5 + 0.5;
    surfaceColor = mix(uColorSecondary, uColorPrimary, band);
    float streak = smoothstep(0.65, 0.88, fbm3(vec3(p.x * 3.4, p.y * 16.0, p.z * 3.4)));
    surfaceColor = mix(surfaceColor, uColorAccent, streak * 0.58);
    specularStrength = 0.2;
  }

  vec3 H = normalize(L + V);
  float spec = pow(max(0.0, dot(N, H)), 46.0) * specularStrength * max(0.0, ndotl);
  vec3 ambientBounce = vec3(0.08, 0.095, 0.145) * surfaceColor;
  vec3 lit = surfaceColor * (0.11 + diffuse * 1.12) + ambientBounce + vec3(1.0, 0.96, 0.89) * spec;

  lit += uAtmosphereColor * fresnel * uAtmosphereIntensity * (0.28 + 0.72 * sunRim);
  lit += nightEmissive;

  gl_FragColor = vec4(lit, 1.0);
}
`;

export const MOON_VERTEX_SHADER = /* glsl */ `
varying vec3 vLocalDir;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vLocalDir = normalize(position);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const MOON_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uSunPosition;

varying vec3 vLocalDir;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

${GLSL_NOISE_3D}

void main() {
  vec3 p = normalize(vLocalDir);
  vec3 N = normalize(vWorldNormal);
  vec3 L = normalize(uSunPosition - vWorldPos);

  float maria = fbm3(p * 3.4 + vec3(2.1, -1.3, 0.7));
  float highlands = fbm3(p * 10.5);
  float microCrater = noise3D(p * 28.0);

  vec3 darkBasalt = vec3(0.28, 0.29, 0.34);
  vec3 regolith = vec3(0.72, 0.71, 0.69);
  vec3 brightRim = vec3(0.9, 0.89, 0.86);

  vec3 col = mix(darkBasalt, regolith, smoothstep(0.36, 0.64, maria));
  col = mix(col, brightRim, smoothstep(0.62, 0.88, highlands) * 0.42);
  col *= 0.82 + 0.3 * smoothstep(0.25, 0.8, microCrater);

  float diffuse = smoothstep(-0.14, 0.86, dot(N, L));
  vec3 lit = col * (0.14 + diffuse * 1.06);
  gl_FragColor = vec4(lit, 1.0);
}
`;

export const EARTH_CLOUDS_VERTEX = /* glsl */ `
varying vec3 vLocalDir;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vLocalDir = normalize(position);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const EARTH_CLOUDS_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec3 uSunPosition;
uniform float uIgnite;

varying vec3 vLocalDir;
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

${GLSL_NOISE_3D}

void main() {
  vec3 p = normalize(vLocalDir);
  float swirl = fbm3(p * 3.4 + vec3(uTime * 0.04, 0.0, -uTime * 0.025));
  float clouds = fbm3(p * 6.2 + vec3(swirl * 1.4, -uTime * 0.02, uTime * 0.03));
  float mask = smoothstep(0.49, 0.76, clouds);

  vec3 N = normalize(vWorldNormal);
  vec3 L = normalize(uSunPosition - vWorldPos);
  float ndotl = dot(N, L);
  float lit = smoothstep(-0.22, 0.65, ndotl);

  vec3 dayCol = vec3(0.98, 0.97, 0.95);
  vec3 duskCol = vec3(0.55, 0.42, 0.56);
  vec3 col = mix(duskCol * 0.25, dayCol, lit);
  col = mix(col, vec3(1.0, 0.65, 0.28), uIgnite * 0.72);

  gl_FragColor = vec4(col, mask * (0.22 + 0.62 * lit));
}
`;

export const ATMO_VERTEX_SHADER = /* glsl */ `
varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const ATMO_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uSunPosition;
uniform float uIntensity;

varying vec3 vWorldNormal;
varying vec3 vWorldPos;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSunPosition - vWorldPos);

  float ndotv = clamp(dot(-N, V), 0.0, 1.0);
  float halo = pow(ndotv, 2.8) * smoothstep(0.0, 0.35, ndotv);
  float sunSide = smoothstep(-0.35, 0.72, dot(N, L));
  float alpha = halo * uIntensity * (0.3 + 0.7 * sunSide);

  gl_FragColor = vec4(uColor, alpha);
}
`;

export const RING_VERTEX_SHADER = /* glsl */ `
varying vec3 vLocalPos;
varying vec3 vWorldPos;

void main() {
  vLocalPos = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const RING_FRAGMENT_SHADER = /* glsl */ `
uniform float uInnerRadius;
uniform float uOuterRadius;
uniform vec3 uTint;
uniform vec3 uPlanetCenter;
uniform float uPlanetRadius;
uniform vec3 uSunPosition;
uniform float uOpacity;

varying vec3 vLocalPos;
varying vec3 vWorldPos;

void main() {
  float dist = length(vLocalPos.xy);
  float t = clamp((dist - uInnerRadius) / max(0.001, uOuterRadius - uInnerRadius), 0.0, 1.0);

  float edgeFade = smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.9, t);

  float bandA = sin(t * 68.0) * 0.5 + 0.5;
  float bandB = sin(t * 145.0 + 1.3) * 0.5 + 0.5;
  float bandC = cos(t * 24.0) * 0.5 + 0.5;
  float density = 0.45 + 0.32 * bandA + 0.14 * bandB + 0.22 * bandC;

  float cassini = 1.0 - 0.88 * exp(-pow((t - 0.62) / 0.036, 2.0));
  float encke = 1.0 - 0.62 * exp(-pow((t - 0.85) / 0.012, 2.0));
  density *= cassini * encke;

  vec3 goldBand = uTint;
  vec3 warmCream = vec3(1.0, 0.94, 0.82);
  vec3 lilacDust = vec3(0.74, 0.64, 0.86);
  vec3 col = mix(goldBand, warmCream, bandA * 0.55);
  col = mix(col, lilacDust, smoothstep(0.72, 0.96, t) * 0.28);

  vec3 toSun = normalize(uSunPosition - vWorldPos);
  vec3 rel = vWorldPos - uPlanetCenter;
  float proj = dot(rel, toSun);
  float shadow = 1.0;
  if (proj < 0.0) {
    float perpDist = length(rel - toSun * proj);
    shadow = smoothstep(uPlanetRadius * 0.94, uPlanetRadius * 1.08, perpDist);
    shadow = mix(0.16, 1.0, shadow);
  }

  float alpha = clamp(density * edgeFade * uOpacity, 0.0, 0.92);
  if (alpha < 0.01) discard;

  gl_FragColor = vec4(col * shadow, alpha);
}
`;

export const ORBIT_RING_VERTEX = /* glsl */ `
uniform float uTime;
uniform float uPsychedelic;
uniform float uPsychedelicRadius;
uniform vec3 uExhaleOrigin;
uniform float uOrbitRadius;

varying float vAngle;
varying float vWave;
varying float vLocalPsycho;
varying float vWaveFront;

void main() {
  vec3 pos = position;
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  float distFromExhale = distance(wp.xyz, uExhaleOrigin);

  float radialReach = smoothstep(uPsychedelicRadius + 6.5, uPsychedelicRadius - 6.5, distFromExhale);
  float localPsycho = uPsychedelic * radialReach;
  float frontRim = exp(-pow((distFromExhale - uPsychedelicRadius) / 4.2, 2.0)) * uPsychedelic * smoothstep(0.5, 4.0, uPsychedelicRadius);
  vLocalPsycho = localPsycho;
  vWaveFront = frontRim;

  float angle = atan(pos.z, pos.x);
  vAngle = angle;

  float wave = sin(angle * 6.0 - uTime * 3.4 + uOrbitRadius * 0.28) * 0.5
             + cos(angle * 3.0 + uTime * 2.1 - uOrbitRadius * 0.16) * 0.5;
  pos.y += wave * localPsycho * 0.55;
  vWave = wave;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const ORBIT_RING_FRAGMENT = /* glsl */ `
uniform vec3 uBaseColor;
uniform float uBaseOpacity;
uniform float uTime;
uniform float uOrbitRadius;

varying float vAngle;
varying float vWave;
varying float vLocalPsycho;
varying float vWaveFront;

void main() {
  vec3 rainbow = 0.55 + 0.45 * cos(vAngle * 2.0 + uOrbitRadius * 0.18 - uTime * 2.2 + vec3(0.0, 2.094, 4.188));
  float pulse = 0.65 + 0.35 * sin(uOrbitRadius * 0.35 - uTime * 3.8);

  vec3 col = mix(uBaseColor, rainbow * 1.28, vLocalPsycho * 0.9);
  col += vec3(1.0, 0.88, 0.96) * vWaveFront * 0.65;
  float alpha = mix(uBaseOpacity, clamp(uBaseOpacity + 0.24 * pulse + 0.1 * abs(vWave), 0.1, 0.56), vLocalPsycho);
  alpha = clamp(alpha + vWaveFront * 0.22, 0.0, 0.72);

  gl_FragColor = vec4(col, alpha);
}
`;

export const GRAVITY_RIPPLE_VERTEX = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const GRAVITY_RIPPLE_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uIntensity;
uniform vec3 uColorA;
uniform vec3 uColorB;

varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0 || uIntensity <= 0.001) discard;

  float rings = sin(r * 24.0 - uTime * 6.0) * 0.5 + 0.5;
  float mask = smoothstep(1.0, 0.15, r) * smoothstep(0.08, 0.28, r);
  vec3 col = mix(uColorA, uColorB, r);
  float alpha = mask * pow(rings, 2.0) * uIntensity * 0.85;
  gl_FragColor = vec4(col, alpha);
}
`;

export const PSYCHEDELIC_POST_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uIntensity: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uIntensity;
    varying vec2 vUv;

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);
      vec2 dir = dist > 0.0001 ? centered / dist : vec2(0.0);

      float ripple = sin(dist * 22.0 - uTime * 3.8) * 0.0035 * uIntensity * smoothstep(0.05, 0.75, dist);
      vec2 warpedUv = clamp(vUv + dir * ripple, 0.001, 0.999);

      float chroma = (0.0022 + 0.0055 * dist) * uIntensity;
      float r = texture2D(tDiffuse, clamp(warpedUv + dir * chroma, 0.001, 0.999)).r;
      float g = texture2D(tDiffuse, warpedUv).g;
      float b = texture2D(tDiffuse, clamp(warpedUv - dir * chroma, 0.001, 0.999)).b;

      gl_FragColor = vec4(r, g, b, 1.0);
    }
  `,
};

