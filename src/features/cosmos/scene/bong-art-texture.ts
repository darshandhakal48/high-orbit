import * as THREE from "three";

const LEAF_BLADES = [
  { angle: 0, length: 92, width: 17 },
  { angle: -0.44, length: 78, width: 15 },
  { angle: 0.44, length: 78, width: 15 },
  { angle: -0.92, length: 58, width: 12 },
  { angle: 0.92, length: 58, width: 12 },
  { angle: -1.42, length: 34, width: 8.5 },
  { angle: 1.42, length: 34, width: 8.5 },
] as const;

const STAR_POINTS: ReadonlyArray<readonly [number, number]> = [
  [54, 138],
  [186, 124],
  [332, 124],
  [474, 146],
  [556, 146],
  [694, 124],
  [844, 124],
  [968, 138],
];

function drawOrnamentalBand(
  ctx: CanvasRenderingContext2D,
  width: number,
  yPos: number,
): void {
  const grad = ctx.createLinearGradient(0, yPos, width, yPos);
  grad.addColorStop(0.0, "#ffd36e");
  grad.addColorStop(0.25, "#ff52b8");
  grad.addColorStop(0.5, "#3be8d0");
  grad.addColorStop(0.75, "#b67cff");
  grad.addColorStop(1.0, "#ffd36e");

  ctx.save();
  ctx.strokeStyle = grad;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 8) {
    const wy = yPos + Math.sin((x / width) * Math.PI * 24) * 5.5;
    if (x === 0) {
      ctx.moveTo(x, wy);
    } else {
      ctx.lineTo(x, wy);
    }
  }
  ctx.stroke();

  ctx.fillStyle = "#ffe599";
  for (let i = 0; i < 24; i++) {
    const dx = ((i + 0.5) / 24) * width;
    ctx.beginPath();
    ctx.arc(dx, yPos, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCannabisLeaf(
  ctx: CanvasRenderingContext2D,
  opts: { cx: number; cy: number; scale: number; rotationRad: number },
): void {
  const { cx, cy, scale, rotationRad } = opts;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotationRad);
  ctx.scale(scale, scale);

  ctx.strokeStyle = "#ffd36e";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.quadraticCurveTo(4, 24, -2, 42);
  ctx.stroke();

  for (const b of LEAF_BLADES) {
    ctx.save();
    ctx.rotate(b.angle);

    const grad = ctx.createLinearGradient(0, 0, 0, -b.length);
    grad.addColorStop(0.0, "rgba(20, 218, 142, 0.96)");
    grad.addColorStop(0.42, "rgba(42, 232, 216, 0.94)");
    grad.addColorStop(0.76, "rgba(255, 198, 68, 0.96)");
    grad.addColorStop(1.0, "rgba(255, 76, 190, 0.98)");

    ctx.beginPath();
    ctx.moveTo(0, 0);
    const notches = 5;
    for (let i = 1; i <= notches; i++) {
      const t = i / (notches + 1);
      const y = -b.length * t;
      const w = b.width * Math.sin(t * Math.PI) * 1.1;
      ctx.lineTo(-w, y + 3);
      ctx.lineTo(-w * 0.72, y - 2.5);
    }
    ctx.lineTo(0, -b.length);
    for (let i = notches; i >= 1; i--) {
      const t = i / (notches + 1);
      const y = -b.length * t;
      const w = b.width * Math.sin(t * Math.PI) * 1.1;
      ctx.lineTo(w * 0.72, y - 2.5);
      ctx.lineTo(w, y + 3);
    }
    ctx.closePath();

    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "rgba(10, 6, 22, 0.94)";
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, -b.length * 0.86);
    ctx.strokeStyle = "rgba(255, 240, 175, 0.88)";
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawSkullEyeSockets(ctx: CanvasRenderingContext2D): void {
  for (const side of [-1, 1]) {
    const ex = side * 26;
    const ey = -16;

    ctx.fillStyle = "#ffd36e";
    for (let p = 0; p < 10; p++) {
      const pa = (p / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(
        ex + Math.cos(pa) * 21,
        ey + Math.sin(pa) * 21,
        3.2,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    ctx.beginPath();
    ctx.arc(ex, ey, 17, 0, Math.PI * 2);
    ctx.fillStyle = "#0e0820";
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "#3be8d0";
    ctx.stroke();

    ctx.fillStyle = "#ffdf78";
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const ka = (k / 8) * Math.PI * 2;
      const kr = k % 2 === 0 ? 11 : 4;
      const px = ex + Math.cos(ka) * kr;
      const py = ey + Math.sin(ka) * kr;
      if (k === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.closePath();
    ctx.fill();
  }
}

function drawCosmicSkull(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const rays = 16;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    ctx.strokeStyle =
      i % 2 === 0 ? "rgba(255, 211, 110, 0.78)" : "rgba(255, 92, 198, 0.7)";
    ctx.lineWidth = i % 2 === 0 ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 76, Math.sin(a) * 76 - 12);
    ctx.lineTo(Math.cos(a) * 108, Math.sin(a) * 108 - 12);
    ctx.stroke();
  }

  const skullGrad = ctx.createRadialGradient(-12, -32, 8, 0, -4, 96);
  skullGrad.addColorStop(0.0, "rgba(255, 226, 134, 0.98)");
  skullGrad.addColorStop(0.36, "rgba(255, 92, 178, 0.96)");
  skullGrad.addColorStop(0.7, "rgba(130, 66, 255, 0.96)");
  skullGrad.addColorStop(1.0, "rgba(28, 218, 218, 0.94)");

  ctx.beginPath();
  ctx.moveTo(-42, 46);
  ctx.bezierCurveTo(-56, 38, -66, 22, -62, 6);
  ctx.bezierCurveTo(-76, -12, -74, -56, -48, -78);
  ctx.bezierCurveTo(-24, -96, 24, -96, 48, -78);
  ctx.bezierCurveTo(74, -56, 76, -12, 62, 6);
  ctx.bezierCurveTo(66, 22, 56, 38, 42, 46);
  ctx.lineTo(36, 76);
  ctx.quadraticCurveTo(0, 90, -36, 76);
  ctx.closePath();

  ctx.fillStyle = skullGrad;
  ctx.fill();
  ctx.lineWidth = 4.6;
  ctx.strokeStyle = "#090514";
  ctx.stroke();

  ctx.lineWidth = 2.0;
  ctx.strokeStyle = "#ffe594";
  ctx.stroke();

  drawSkullEyeSockets(ctx);

  ctx.fillStyle = "#3be8d0";
  ctx.strokeStyle = "#180d2c";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -76);
  ctx.quadraticCurveTo(14, -58, 0, -42);
  ctx.quadraticCurveTo(-14, -58, 0, -76);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, -58, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = "#ffe68c";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.bezierCurveTo(12, 12, 10, 26, 0, 22);
  ctx.bezierCurveTo(-10, 26, -12, 12, 0, -2);
  ctx.fillStyle = "#120826";
  ctx.fill();
  ctx.strokeStyle = "#ffd36e";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.strokeStyle = "#3be8d0";
  ctx.lineWidth = 2.4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(side * 42, 18, 9, 0.2, Math.PI * 1.55);
    ctx.stroke();
  }

  ctx.strokeStyle = "#180d2c";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-28, 52);
  ctx.quadraticCurveTo(0, 62, 28, 52);
  ctx.stroke();

  for (let t = -2; t <= 2; t++) {
    const tx = t * 11;
    ctx.beginPath();
    ctx.moveTo(tx, 43);
    ctx.lineTo(tx, 68);
    ctx.strokeStyle = "#180d2c";
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  ctx.restore();
}

function drawAccentStars(ctx: CanvasRenderingContext2D): void {
  for (const [sx, sy] of STAR_POINTS) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = "rgba(255, 224, 130, 0.9)";
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const r = k % 2 === 0 ? 9.5 : 3.2;
      if (k === 0) {
        ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      } else {
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Generates a 1024x512 transparent alpha-mapped CanvasTexture for the borosilicate bong beaker.
 */
export function createPsychedelicBongTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") {
    return null;
  }

  const width = 1024;
  const height = 512;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  ctx.clearRect(0, 0, width, height);
  drawOrnamentalBand(ctx, width, 44);
  drawOrnamentalBand(ctx, width, height - 44);

  drawCosmicSkull(ctx, 256, 262, 1.32);
  drawCosmicSkull(ctx, 768, 262, 1.32);

  drawCannabisLeaf(ctx, { cx: 112, cy: 272, scale: 1.18, rotationRad: -0.22 });
  drawCannabisLeaf(ctx, { cx: 400, cy: 272, scale: 1.18, rotationRad: 0.22 });
  drawCannabisLeaf(ctx, { cx: 624, cy: 272, scale: 1.18, rotationRad: -0.22 });
  drawCannabisLeaf(ctx, { cx: 912, cy: 272, scale: 1.18, rotationRad: 0.22 });
  drawAccentStars(ctx);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

