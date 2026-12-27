// Artwork coordinates are projected onto z = 0, looking down -Z from (0, 3.1, 12).
// Positive y is down, as on paper. Each wash lives on a separate depth plane.
import * as THREE from 'three';

const sunX = 4.55,
  sunY = -0.1,
  radius = 0.82;
const clamp = (n) => Math.max(0, Math.min(1, n));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - t * 2);
const tau = Math.PI * 2;
const paperWidth = 24;

function brush(seed) {
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const values = Float32Array.from({ length: 65536 }, () => random() * 2 - 1);
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y);
    const u = smooth(x - i),
      v = smooth(y - j);
    const a = i & 255,
      b = (i + 1) & 255,
      l = (j & 255) << 8,
      m = ((j + 1) & 255) << 8;
    return mix(mix(values[l + a], values[l + b], u), mix(values[m + a], values[m + b], u), v);
  }
  return { random, noise };
}

function path(ctx, points, fill, width = 0) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  if (width) {
    ctx.lineWidth = width;
    ctx.strokeStyle = fill;
    ctx.stroke();
  } else {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

function wash(ctx, y0, y1, colors) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
}

function halo(ctx, x, y, w, h, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color + 'a0');
  g.addColorStop(0.38, color + '56');
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function sky(ctx, top, px) {
  const { noise, random } = brush(54567);
  const { width, height } = ctx.canvas;
  const sky = ctx.createImageData(width, height);
  const data = sky.data;
  const palette = [
    [-6, 5, 18, 30],
    [-4, 9, 30, 44],
    [-2.65, 16, 49, 65],
    [-1.94, 32, 73, 89],
    [-1.23, 70, 114, 124],
    [-0.64, 133, 160, 158],
    [-0.13, 217, 196, 160],
    [0.29, 255, 215, 162],
    [0.75, 218, 199, 165],
    [3, 84, 118, 129],
    [7, 31, 66, 85],
  ];
  const strip = new Float32Array(width * 4);
  // Turbulent streaks, with amber backlight along their lower fringes.
  for (let j = 0, k = 0; j < height; j++) {
    const y = top + j / px;
    const next = palette.findIndex((p) => p[0] > y);
    const a = palette[next - 1],
      b = palette[next];
    const t = (y - a[0]) / (b[0] - a[0]);
    const r0 = mix(a[1], b[1], t),
      g0 = mix(a[2], b[2], t),
      b0 = mix(a[3], b[3], t);
    const low = clamp(1.65 + y * 0.64) * clamp(1.15 - y);
    const veil = clamp(2.8 + y * 0.8) * clamp(1.3 - y);
    for (let i = 0; i < width; i++) {
      const x = (i - width * 0.5) / px,
        dx = x - sunX,
        dy = y - sunY;
      const d = dx * dx + dy * dy;
      const glow = low / (1 + dx * dx * 0.103 + dy * dy * 0.65);
      const grain = (random() - 0.5) * 4;
      let r = mix(r0, 255, glow),
        g = mix(g0, 188, glow),
        blue = mix(b0, 116, glow);
      if (veil) {
        const z = y + 0.018 * x + noise(x * 0.32, y * 0.8) * 0.31 + 0.055 * noise(0.8 * x, 2 * y);
        const n =
          0.54 * noise(x * 0.52, 3.2 * z) +
          0.26 * noise(1.42 * x, 9 * z) +
          0.13 * noise(x * 3.7, z * 16) +
          0.07 * noise(8 * x, z * 44) +
          0.053 * noise(26 * x, z * 102);
        const density = smooth(clamp(0.06 + 2.32 * n)) * veil;
        const q = (j % 4) * width + i;
        const fringe = clamp((strip[q] - density) * 2);
        strip[q] = density;
        const lit = clamp(low * 0.79 + glow * 0.65);
        const rim = density * (1 - density) * 0.65;
        const light = density * (0.27 + lit * 0.29) + rim * lit * 0.43;
        r += (mix(39, 255, lit) - r) * light;
        g += (mix(69, 185, lit) - g) * light;
        blue += (mix(94, 139, lit) - blue) * light;
        const rimLight = fringe * veil * (0.13 + 0.27 * lit);
        r += (mix(106, 255, lit) - r) * rimLight;
        g += (mix(137, 224, lit) - g) * rimLight;
        blue += (mix(150, 163, lit) - blue) * rimLight;
        const shade = clamp(-n - 0.18) * veil * 0.39;
        r -= shade * 130;
        g -= shade * 110;
        blue -= shade * 70;
      }
      const aureole = clamp(1.36 / (0.49 + d * 1.14));
      data[k++] = mix(r, 255, aureole) + grain;
      data[k++] = mix(g, 226, aureole) + grain;
      data[k++] = mix(blue, 149, aureole) + grain;
      data[k++] = 255;
    }
  }
  ctx.putImageData(sky, 0, 0);
  halo(ctx, sunX, sunY, 1.35, 1.35, '#fff2aa');
  ctx.fillStyle = wash(ctx, sunY - radius, sunY + radius, ['#ffffee', '#fffbd1', '#ffdf89']);
  ctx.beginPath();
  ctx.arc(sunX, sunY, radius, 0, tau);
  ctx.fill();
  // Fine gilded cirrus threads carried across the disc.
  for (let i = 0; i < 115; i++) {
    const x = random() * 23 - 11.5;
    const y = random() * 1.62 - 0.97;
    const w = 0.14 + random() ** 2 * 2;
    const h = 0.002 + random() ** 3 * 0.012;
    ctx.globalAlpha = 0.1 + random() * 0.25;
    path(
      ctx,
      [x - w, y + 0.02, x - w * 0.16, y - h, x + w * 0.28, y - h * 0.38, x + w, y - 0.01, x, y + h],
      x > 2 && y > -0.2 ? '#f5ac5e' : '#ffe3ac',
    );
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 250; i++) {
    const x = random() * 24 - 12,
      y = -random() * 3.8 - 1.56;
    const r = random() ** 5 * 0.011 + 0.003;
    ctx.fillStyle = i % 3 ? '#a6d6da5c' : '#ffe3a680';
    ctx.fillRect(x, y, r, r);
  }
}

// A miniature Huangshan pine, drawn in broken ink clusters.
function pine(ctx, random, x, y, h, ink, lean) {
  if (h < 0.106) {
    // Distant crowns occupy only a few texels.
    path(
      ctx,
      [
        x - 0.29 * h,
        y,
        x - 0.17 * h,
        y - 0.27 * h,
        x - 0.32 * h,
        y - 0.4 * h,
        x - 0.1 * h,
        y - 0.57 * h,
        x - 0.21 * h,
        y - 0.61 * h,
        x + lean * h,
        y - h,
        x + 0.19 * h,
        y - 0.62 * h,
        x + 0.14 * h,
        y - 0.59 * h,
        x + 0.27 * h,
        y - 0.44 * h,
        x + 0.11 * h,
        y - 0.3 * h,
        x + 0.24 * h,
        y,
      ],
      ink,
    );
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(h, h);
  const kink = random() * 0.24 - 0.12;
  path(
    ctx,
    [
      -0.043,
      0.04,
      -0.012,
      -0.24,
      lean * 0.58 + kink,
      -0.54,
      lean,
      -0.98,
      lean * 0.58 + kink + 0.035,
      -0.54,
      0.034,
      -0.24,
      0.051,
      0.04,
    ],
    ink,
  );
  for (let i = 0; i < 6; i++) {
    const v = 0.36 + i * 0.115;
    const u =
      v < 0.54
        ? ((lean * 0.58 + kink) * (v - 0.24)) / 0.3
        : mix(lean * 0.58 + kink, lean, (v - 0.54) / 0.44);
    const side = i % 2 ? 1 : -1;
    const dx = (1.13 - v) * (0.14 + random() * 0.37) * side;
    const w = 0.126 + (1 - v) * 0.13;
    const cy = -v + 0.032;
    const cx = u + dx;
    path(ctx, [u, -v, u + dx * 0.64, cy + 0.058, cx, cy - 0.018], ink, 0.022);
    const pts = [cx - w, cy];
    const tufts = h > 0.25 ? 18 : 8;
    for (let p = 1; p < tufts; p++) {
      const t = p / tufts;
      pts.push(cx + w * (2 * t - 1), cy + random() * 0.046 - 0.028);
    }
    pts.push(cx + w, cy);
    for (let p = tufts - 1; p > 0; p--) {
      const t = p / tufts;
      pts.push(cx + w * (2 * t - 1), cy - (0.035 + random() * 0.097) * Math.sqrt(4 * t * (1 - t)));
    }
    path(ctx, pts, ink);
  }
  ctx.restore();
}

function temple(ctx, x, y, scale, floors) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const dark = '#163644',
    wall = '#4a5151',
    gold = '#e0ac73';
  path(ctx, [-0.35, 0.01, -0.33, -0.038, 0.33, -0.038, 0.35, 0.01], dark);
  let w = 0.34,
    top = -0.035;
  for (let i = 0; i < floors; i++) {
    const h = i === 0 ? 0.17 : 0.102;
    const eave = top - h;
    const apex = eave - (i === floors - 1 ? 0.16 : 0.085);
    ctx.fillStyle = wall;
    ctx.fillRect(-w * 0.52, eave - 0.035, w * 1.04, h + 0.04);
    for (let j = -2; j <= 2; j++) {
      ctx.fillStyle = j === -2 ? '#8b8370' : '#ffe3a0';
      ctx.fillRect(w * j * 0.17 - 0.009, eave + 0.02, 0.018, h * 0.48);
      ctx.fillStyle = dark;
      ctx.fillRect(w * j * 0.22 - 0.009, eave, 0.018, h);
    }
    path(
      ctx,
      [-w * 0.7, top - 0.016, w * 0.7, top - 0.016, w * 0.67, top + 0.01, -w * 0.67, top + 0.01],
      dark,
    );
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.scale(s, 1);
      ctx.beginPath();
      ctx.moveTo(-0.006, apex);
      ctx.bezierCurveTo(w * 0.27, apex + 0.054, w * 0.81, eave - 0.03, w, eave - 0.094);
      ctx.quadraticCurveTo(w * 0.84, eave + 0.008, 0, eave + 0.011);
      ctx.closePath();
      ctx.fillStyle = dark;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, eave);
      ctx.quadraticCurveTo(w * 0.85, eave - 0.01, w, eave - 0.094);
      ctx.strokeStyle = s === 1 ? gold : '#6c7c77';
      ctx.lineWidth = 0.008;
      ctx.stroke();
      path(ctx, [w * 0.91, eave - 0.057, w * 0.91, eave + 0.012], dark, 0.007);
      ctx.fillStyle = gold;
      ctx.fillRect(w * 0.91 - 0.009, eave + 0.012, 0.018, 0.022);
      ctx.restore();
    }
    w *= 0.91;
    top = eave - 0.042;
  }
  path(ctx, [-0.025, top - 0.07, 0, top - 0.29, 0.025, top - 0.07], dark);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = dark;
    ctx.fillRect(-0.027 + i * 0.004, top - 0.14 - i * 0.027, 0.054 - i * 0.008, 0.014);
  }
  ctx.restore();
}

const ridges = [
  [
    [-14, -1.2],
    [-10, -2.2],
    [-8, -1.15],
    [-7.1, -1.9],
    [-6.3, -1.56],
    [-5.82, -0.83],
    [-5.14, -0.55],
    [-4.74, -0.72],
    [-4.2, -1.36],
    [-3.93, -1.13],
    [-3.7, -1.74],
    [-3.43, -1.42],
    [-3.12, -1.55],
    [-2.54, -0.78],
    [-2.1, -0.67],
    [-1.8, -0.89],
    [-1.45, -0.66],
    [-0.4, -0.79],
    [0.3, -0.33],
    [1.04, -0.44],
    [1.41, -0.71],
    [2.19, -0.58],
    [2.92, -0.085],
    [3.21, -0.16],
    [3.46, 0.07],
    [3.83, 0.18],
    [4.11, 0.28],
    [4.63, 0.34],
    [5.08, 0.21],
    [5.43, -0.055],
    [5.76, -0.54],
    [5.93, -0.46],
    [6.12, -0.89],
    [6.31, -0.75],
    [6.53, -1.37],
    [6.76, -1.45],
    [7.45, -1.26],
    [8.36, -1.83],
    [9, -1.62],
    [10, -1.98],
    [10.34, -1.7],
    [12, -1.1],
    [14, -2],
  ],
  [
    [-14, -0.9],
    [-10, -1.5],
    [-8, -0.68],
    [-7.27, -1.45],
    [-6.92, -1.58],
    [-6.66, -1.08],
    [-6.4, -1.02],
    [-6.19, -1.51],
    [-6.1, -1.74],
    [-5.98, -1.76],
    [-5.85, -1.08],
    [-5.68, -0.89],
    [-5.43, -0.43],
    [-4.8, -0.35],
    [-4.26, -0.64],
    [-3.95, -0.52],
    [-3.78, -0.8],
    [-3.5, -0.59],
    [-3.26, -0.67],
    [-2.52, -0.04],
    [-1.77, -0.55],
    [-1.31, -0.26],
    [-0.8, -0.33],
    [0, 0.07],
    [0.53, -0.15],
    [0.88, -0.12],
    [1.3, -0.26],
    [1.57, -0.17],
    [1.9, -0.42],
    [2.12, -0.34],
    [2.4, -0.34],
    [2.75, 0.04],
    [3.07, 0.07],
    [3.6, 0.34],
    [4.4, 0.55],
    [4.99, 0.47],
    [5.47, 0.19],
    [5.79, 0.17],
    [6.1, -0.21],
    [6.47, -0.16],
    [6.65, -0.75],
    [6.8, -0.87],
    [7.17, -0.5],
    [7.44, -0.99],
    [7.56, -1.48],
    [8, -1.69],
    [8.36, -0.68],
    [9.52, -0.86],
    [11, -0.36],
    [14, -1.73],
  ],
  [
    [-14, -0.34],
    [-11, -0.92],
    [-9, -0.43],
    [-7.45, -1.16],
    [-6.85, -0.72],
    [-6.62, -0.91],
    [-6.48, -0.87],
    [-6.31, -0.44],
    [-6.08, -0.38],
    [-5.94, -0.22],
    [-5.7, -0.19],
    [-5.53, -0.33],
    [-5.43, -0.43],
    [-5.12, -0.43],
    [-5.01, -0.28],
    [-4.74, -0.22],
    [-4.57, 0.05],
    [-4.21, 0.07],
    [-3.97, 0.26],
    [-3.42, 0.4],
    [-3.05, 0.24],
    [-2.54, 0.34],
    [-2.12, 0.35],
    [-1.32, 0.29],
    [-0.76, 0.49],
    [0.49, 0.54],
    [1.23, 0.37],
    [2.3, 0.33],
    [2.79, 0.52],
    [3.15, 0.57],
    [3.55, 0.7],
    [4.53, 0.99],
    [5.31, 0.67],
    [5.65, 0.42],
    [6.22, 0.22],
    [6.4, -0.08],
    [6.66, 0.05],
    [7.12, -0.51],
    [7.31, -0.75],
    [7.56, -0.33],
    [8.38, -0.15],
    [9, -0.77],
    [10.88, -0.72],
    [11.45, -0.49],
    [12, -0.53],
    [14, -0.23],
  ],
  [
    [-14, -0.24],
    [-11, 0.34],
    [-9, 0.08],
    [-8, -0.34],
    [-7.32, 0.08],
    [-6.82, -0.13],
    [-6.55, -0.08],
    [-6.33, 0.34],
    [-6.12, 0.4],
    [-5.73, 0.66],
    [-5.54, 0.94],
    [-5.09, 1.12],
    [-4.27, 1.35],
    [-3.96, 1.49],
    [0, 1.8],
    [5, 1.67],
    [5.54, 1.46],
    [5.75, 1.25],
    [6.19, 0.77],
    [6.44, 0.73],
    [6.77, 0.26],
    [6.93, 0.26],
    [7.49, -0.07],
    [8.04, -0.05],
    [9, 0.54],
    [10, 0.35],
    [11, -0.39],
    [12, -0.74],
    [14, 0.04],
  ],
];

function ridge(ctx, n, shore) {
  const { random, noise } = brush(18921 + n * 971);
  const knots = ridges[n];
  // Keep a notch of open water under the sun and a level outcrop for the temple.
  function level(x) {
    let j = 1;
    while (j < knots.length - 1 && knots[j][0] < x) j++;
    const [a, b] = knots[j - 1],
      [c, d] = knots[j];
    const t = clamp((x - a) / (c - a));
    const h = mix(b, d, mix(t, smooth(t), 0.32));
    const rough =
      (0.25 + 0.75 * clamp(Math.abs(x - sunX))) *
      (n === 2 ? clamp((Math.abs(x + 5.28) - 0.108) * 8) : 1) *
      (n === 3 ? 1 - 0.89 * clamp((h - 0.94) * 2.55) : 1);
    return (
      h +
      rough *
        (noise(x * 5.4, 7) * 0.077 +
          noise(x * 13.2, 5) * 0.045 +
          noise(x * 39, 6) * 0.023 +
          noise(x * 114, 9) * 0.012 +
          noise(x * 223, 3) * 0.007)
    );
  }
  const palette = [
    ['#42697c', '#648596', '#a3b3ad', '#ced0bc'],
    ['#284e63', '#3d667a', '#75929d', '#b4bdaf'],
    ['#173948', '#244c5c', '#416977', '#7b999a'],
    ['#102d39', '#163c46', '#193d48', '#234c57'],
  ][n];
  const { width, height } = ctx.canvas;
  const px = width / paperWidth;
  const top = shore - height / px;
  const tint = palette.map((c) => [1, 3, 5].map((j) => parseInt(c.slice(j, j + 2), 16)));
  const pixels = ctx.createImageData(width, height);
  const data = pixels.data;
  const ridgeLine = new Float32Array(width + 2 * px);
  for (let i = 0; i < ridgeLine.length; i++) ridgeLine[i] = level(i / px - paperWidth * 0.5 - 1);
  // Fractures follow a slanted field. Long folds face the sun, with a few
  // splintered dry-brush marks on their lit edges.
  const strength = [16, 24, 30, 24][n];
  const edge = Math.round(0.11 * px);
  const gradientTop = [-2.42, -1.78, -0.93, -0.33][n];
  for (let j = 0; j < height; j++) {
    const y = top + j / px;
    const t = clamp((y - gradientTop) / (shore - gradientTop)) * 2.999;
    const l = Math.floor(t);
    const r = mix(tint[l][0], tint[l + 1][0], t - l);
    const g = mix(tint[l][1], tint[l + 1][1], t - l);
    const b = mix(tint[l][2], tint[l + 1][2], t - l);
    let prev = 0;
    for (let i = 0; i < width; i++) {
      const altitude = ridgeLine[i + px];
      if (y < altitude - 0.01) continue;
      const x = i / px - paperWidth * 0.5;
      const side = x < sunX ? 1 : -1;
      const d = y - altitude;
      const wobble = noise(x * 1.65, y * 1.32);
      const u =
        x +
        y * (0.15 * side + 0.11 * wobble) +
        wobble * 0.078 +
        noise(6 * x, 5 * y) * 0.029 +
        noise(18 * x, 14 * y) * 0.012;
      const v = y + noise(4 * x, 2 * y) * 0.125;
      const h =
        Math.abs(noise(u * 3.6, v * 1.41)) +
        0.46 * noise(u * 9.55, v * 3.72) +
        0.24 * noise(u * 24, v * 11.5) +
        0.088 * noise(u * 55, v * 27);
      const offset = i + px + Math.round(clamp(d) * px * 0.27 * side);
      const pitch = (ridgeLine[offset + edge] - ridgeLine[offset - edge]) * side;
      const fleck = clamp((prev - h) * side * 6 + 0.31);
      prev = h;
      const light = pitch * 1.94 + (fleck - 0.3) * 0.82 + h * 0.25 + wobble * 0.28 - 0.24;
      const weight = (0.17 + 0.83 * clamp((shore - y) * 1.35)) * (1 - clamp(d) * 0.37);
      const tone = (random() - 0.5) * 6 + strength * weight * Math.max(-0.72, Math.min(1.2, light));
      const k = (j * width + i) * 4;
      data[k] = r + tone * 1.22;
      data[k + 1] = g + tone;
      data[k + 2] = b + tone * 0.67;
      data[k + 3] = clamp((y - altitude) * px + 1) * 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  if (n < 3) {
    // Diffused sunlight over the peaks behind the screen of pines.
    ctx.globalAlpha = [1, 0.79, 0.5][n];
    halo(ctx, sunX, 0.36, [5.4, 4.63, 3.3][n], 2.3, '#ffce93');
    halo(ctx, sunX, -0.03, 2.35, 1.39, '#ffc681');
    ctx.globalAlpha = [0.7, 0.52, 0.3][n];
    ctx.fillStyle = wash(ctx, -0.25, shore, ['#b7c8bf00', '#b7c8bf65', '#d5d5baff']);
    ctx.fillRect(-paperWidth * 0.5, -0.25, paperWidth, shore + 0.26);
  }
  ctx.restore();

  if (n === 0) return;
  const ink = ['', '#416376', '#1c4251', '#102f3b'][n];
  const max = [0, 0.072, 0.17, 0.32][n];
  for (let x = -paperWidth * 0.5; x < paperWidth * 0.5; x += max * (0.18 + random() * 0.39)) {
    const y = level(x);
    if (y > shore - 0.065 || (n === 2 && Math.abs(x + 5.28) < 0.21)) continue;
    const h = max * (0.19 + random() ** 2) * (0.72 + noise(x * 4, 1) * 0.52);
    ctx.globalAlpha = 0.56 + random() * 0.44;
    pine(ctx, random, x, y + 0.024, h, ink, random() * 0.6 - 0.3);
  }
  ctx.globalAlpha = 1;
  if (n === 2) {
    temple(ctx, -5.28, -0.424, 0.89, 6);
    temple(ctx, -5.69, level(-5.69), 0.49, 1);
    temple(ctx, -4.88, level(-4.88), 0.53, 1);
    for (const x of [-5.87, -5.56, -5.07, -4.64]) {
      pine(ctx, random, x, level(x) + 0.03, 0.23 + random() * 0.21, ink, -0.38);
    }
    // A line of distant windows leads down the ridge from the bell tower.
    for (let i = 0; i < 34; i++) {
      const x = random() * 2.52 - 6.54;
      const y = level(x) + random() * 0.068 + 0.061;
      if (random() < 0.089) halo(ctx, x, y, 0.08, 0.064, '#f7ac57');
      ctx.fillStyle = '#ffcd7b';
      ctx.fillRect(x, y, 0.015, 0.011);
    }
  } else if (n === 3) {
    temple(ctx, 6.32, level(6.32), 1.02, 1);
    for (const [x, h, lean] of [
      [6.78, 0.75, -0.66],
      [6.13, 0.4, -0.6],
      [-6.59, 0.73, 0.58],
      [-5.92, 0.43, 0.32],
    ]) {
      pine(ctx, random, x, level(x) + 0.052, h, ink, lean);
    }
    for (let x = -paperWidth * 0.5; x < paperWidth * 0.5; x += 0.028) {
      const y = level(x) + random() * 0.23;
      if (y > shore - 0.15 || random() < 0.5) continue;
      pine(ctx, random, x, y, random() * 0.32, '#0d2935', random() * 0.8 - 0.4);
    }
  }
}

function mist(ctx, top, px, seed) {
  const { noise, random } = brush(seed);
  const { width, height } = ctx.canvas;
  const band = ctx.createImageData(width, height);
  const data = band.data;
  for (let i = 0; i < width; i++) {
    const x = (i - width * 0.5) / px;
    const warm = clamp(1 - Math.abs(x - sunX) * 0.25);
    const middle = 0.12 * noise(x * 1.13, 3) + 0.05 * noise(x * 3.7, 5);
    const thickness = 0.2 + 0.13 * noise(x * 0.74, 6);
    for (let j = 0; j < height; j++) {
      const y = top + j / px;
      const v = y + middle + noise(x * 2.6, y * 6) * 0.031;
      const alpha = clamp(1 - Math.abs(v) / (thickness * 1.74));
      if (alpha === 0) continue;
      const n =
        0.45 * noise(x * 1.41, v * 9) + 0.28 * noise(x * 3.8, v * 18) + 0.16 * noise(x * 7.4, v * 33);
      const k = (j * width + i) * 4;
      data[k] = 182 + warm * 73;
      data[k + 1] = 211 + warm * 11;
      data[k + 2] = 209 - warm * 36;
      data[k + 3] = Math.round(clamp(0.6 + n + random() * 0.042) * alpha * 188);
    }
  }
  ctx.putImageData(band, 0, 0);
}

function geese(group) {
  const birds = [
    [0, 0, 1],
    [0.185, -0.046, 0.83],
    [0.403, -0.11, 0.81],
    [0.531, -0.119, 0.65],
    [0.758, -0.213, 0.72],
    [0.221, 0.091, 0.95],
    [0.417, 0.133, 0.74],
    [0.699, 0.235, 0.72],
    [0.987, 0.302, 0.66],
  ];
  const positions = new THREE.BufferAttribute(new Float32Array(birds.length * 18 * 3), 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', positions);
  const material = new THREE.MeshBasicMaterial({
    color: 0x203845,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
    transparent: true,
    opacity: 0.84,
    forceSinglePass: true,
    depthWrite: false,
  });
  const flock = new THREE.Mesh(geometry, material);
  flock.name = '归雁';
  flock.renderOrder = -76;
  flock.frustumCulled = false;
  const scale = (12 + 51) / 12;
  flock.scale.set(scale, scale, scale);
  group.add(flock);
  return (seconds) => {
    flock.position.set(
      scale * (14 - ((9.94 + seconds * 0.127) % 29)),
      3.1 + scale * (1.12 + 0.28 * Math.sin(seconds * 0.137)),
      -51,
    );
    let k = 0;
    birds.forEach(([x, y, s], j) => {
      const wing = Math.sin(seconds * (4.82 + j * 0.087) + j * 1.47);
      const z = y + 0.018 * Math.sin(seconds * 2.36 + j);
      const emit = (u, v) => positions.setXYZ(k++, x + u * s, z + v * s, 0);
      emit(-0.052, 0.004);
      emit(0.045, 0.01);
      emit(0.037, -0.01);
      emit(-0.022, 0.003);
      emit(0.036, -0.006);
      emit(0.013, -0.018);
      for (const d of [-1, 1]) {
        const mid = 0.021 + wing * 0.039;
        emit(0, -0.01);
        emit(d * 0.046, mid);
        emit(d * 0.04, mid - 0.018);
        emit(d * 0.04, mid - 0.018);
        emit(d * 0.046, mid);
        emit(d * 0.097, wing * 0.054 - 0.013);
      }
    });
    positions.needsUpdate = true;
  };
}

export function makeLandscape(scene) {
  const group = new THREE.Group();
  group.name = '江山暮色';
  scene.add(group);
  // Stretch the two outer panels to cover ultra-wide displays and the retreating camera.
  function paper(name, depth, order, top, bottom, px, paint, opacity = 1) {
    const canvas = document.createElement('canvas');
    canvas.width = paperWidth * px;
    canvas.height = Math.round((bottom - top) * px);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(px, 0, 0, px, canvas.width * 0.5, -top * px);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    paint(ctx, top, px);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: order !== -100,
      depthWrite: order === -100,
      opacity,
      fog: false,
      toneMapped: false,
    });
    const scale = (12 + depth) / 12;
    const geometry = new THREE.PlaneGeometry(paperWidth, bottom - top, 6, 1);
    const verts = geometry.getAttribute('position');
    for (let i = 0; i < verts.count; i++) {
      const x = verts.getX(i);
      if (Math.abs(x) === paperWidth * 0.5) verts.setX(i, x * 1.85);
    }
    const layer = new THREE.Mesh(geometry, material);
    layer.name = name;
    layer.position.set(0, 3.1 - (top + bottom) * scale * 0.5, -depth);
    layer.scale.setScalar(scale);
    layer.renderOrder = order;
    group.add(layer);
    return layer;
  }
  paper('金乌', 84, -100, -5.32, 5.32, 92, sky);
  const depth = [59, 44, 30, 16],
    heights = [-2.6, -2.24, -1.94, -1.76];
  depth.forEach((z, i) => {
    const shore = (3.1 * 12) / (12 + z) + 0.012;
    paper(
      ['远岫', '层峦', '钟楼', '松岸'][i],
      z,
      -80 + i * 10,
      heights[i],
      shore,
      [84, 100, 132, 144][i],
      (ctx) => ridge(ctx, i, shore),
    );
  });
  const high = paper('云带', 47, -75, -0.79, 0.79, 72, (c, t, p) => mist(c, t, p, 575), 0.63);
  const low = paper('烟汀', 33, -65, -0.79, 0.79, 78, (c, t, p) => mist(c, t, p, 845), 0.98);
  const bank = paper('平沙', 23, -55, -0.79, 0.79, 74, (c, t, p) => mist(c, t, p, 365), 0.77);
  high.position.y += 0.34;
  low.position.y -= 1.08;
  bank.position.y -= 1.97;
  const updateBirds = geese(group);
  const animate = (seconds) => {
    high.position.x = Math.sin(seconds * 0.041) * 3.25;
    low.position.x = Math.sin(seconds * 0.066 + 0.34) * 1.65;
    bank.position.x = Math.sin(seconds * 0.058) * 1.02;
    updateBirds(seconds);
  };
  animate(0);
  return animate;
}
