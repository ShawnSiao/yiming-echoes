import * as THREE from 'three';

// An original game instrument. The two intersecting arcs follow the profile
// study in Shawn's yiming-qian-nian (MIT). All decoration is generated here.
const TAU = Math.PI * 2;
const N = 1024;
const rows = [170, 342, 514];
const columns = [120, 245, 370];
const padX = 295,
  padY = 803;
const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));

// Coordinates are arc length on either half of the lens and distance down
// the body. Fade in the rising lip only below the third course of bosses.
function profile(u, t, inset = 0) {
  const a = 0.907 + 0.183 * t + 0.009 * Math.sin(Math.PI * t) - inset;
  const b = 0.548 + 0.132 * t - inset;
  const r = (a * a + b * b) / (2 * b);
  const angle = (2 * u - 1) * Math.asin(a / r);
  const x = r * Math.sin(angle);
  const arch = Math.max(0, 1 - (x / a) ** 2) ** 0.825;
  const y = -0.88 - t * 2.62 + 0.423 * arch * Math.max(0, (t - 0.57) / 0.43) ** 1.45;
  return new THREE.Vector3(x, y, b + r * (Math.cos(angle) - 1));
}

function surfaceNormal(u, t) {
  const right = profile(u + 0.0001, t).sub(profile(u - 0.0001, t));
  const up = profile(u, t - 0.0001).sub(profile(u, t + 0.0001));
  return right.cross(up).normalize();
}

// Relief is engraved in texture space, in the same coordinates as the casts.
// Stroke a round-bottomed channel first, then raise its narrower central ridge.
function carving() {
  const field = new Uint8Array(N * N).fill(96);
  const paths = [];
  const line = (width, points, gold = 198) => paths.push({ width, points, gold });
  function circle(x, y, r, width, gold) {
    const points = [];
    for (let i = 0; i <= 36; ++i)
      points.push(x + r * Math.cos((TAU * i) / 36), y + r * Math.sin((TAU * i) / 36));
    line(width, points, gold);
  }
  function transform(pts, cx, cy, sx, sy = 1) {
    return pts.map((p, i) => (i % 2 ? cy + sy * p : cx + sx * p));
  }

  // Interlocking thunder scrolls run between the rows of bosses.
  for (const y of [84, 256, 428, 600]) {
    for (const s of [-1, 1]) {
      for (const dy of [-26, 26]) line(3, [512 + s * 60, y + dy, 512 + s * 473, y + dy], 237);
      for (let i = 0; i < 6; ++i) {
        const cx = 512 + s * (95 + i * 68);
        for (const turn of [-1, 1]) {
          line(
            5,
            transform([-34, 18, -34, -18, -5, -18, -5, 6, -23, 6, -23, -7, -16, -7], cx, y, s * turn, turn),
            210,
          );
        }
      }
    }
  }

  for (const s of [-1, 1]) {
    const x = (dx) => 512 + s * dx;
    for (const off of [17, 34, 49, 453, 473, 491]) {
      line(off === 49 ? 7 : 4, [x(off), 44, x(off), 638], off === 49 ? 224 : 168);
    }
    for (const row of rows) {
      for (const dx of columns) {
        const cx = x(dx);
        for (const flip of [-1, 1]) {
          line(
            3,
            transform([-60, -51, -30, -51, -60, -25, -60, -38, -48, -38], cx, row, s * flip, flip),
            162,
          );
          line(3, transform([60, -51, 30, -51, 60, -25, 60, -38, 48, -38], cx, row, s * flip, flip), 162);
        }
        circle(cx, row, 51, 3, 187);
        circle(cx, row, 44, 6, 224);
      }
    }

    // A narrow spine of nested lozenges. The shapes are decorative, no text.
    for (let j = 0; j < 5; ++j) {
      const cy = 113 + j * 114;
      line(6, transform([0, -57, 33, -21, 33, 22, 0, 57], 512, cy, s), 236);
      line(4, transform([0, -33, 18, 0, 0, 33], 512, cy, s), 201);
      line(3, transform([0, -12, 6, 0, 0, 12], 512, cy, s), 237);
    }

    // Paired stylized creatures on the sound bow. Coiling horns turn inward
    // over the eyes. Reserve three smooth, lightly burnished striking fields.
    const motif = (w, p, g) => line(w, transform(p, 512, 0, s), g);
    motif(
      9,
      [6, 662, 70, 695, 135, 660, 227, 660, 256, 686, 299, 664, 375, 664, 414, 699, 452, 699, 452, 656],
      218,
    );
    motif(
      4,
      [12, 675, 71, 711, 137, 675, 220, 675, 251, 702, 305, 677, 365, 677, 406, 712, 465, 712, 465, 657],
      178,
    );
    motif(
      10,
      [
        0, 729, 75, 774, 98, 727, 138, 692, 199, 692, 253, 736, 231, 775, 201, 799, 147, 799, 118, 774, 132,
        745, 184, 712, 205, 732, 182, 748,
      ],
      219,
    );
    motif(
      5,
      [0, 744, 78, 789, 110, 730, 143, 704, 175, 704, 120, 740, 102, 780, 141, 813, 205, 813, 235, 792],
      183,
    );
    circle(x(166), 763, 21, 6, 240);
    circle(x(166), 763, 9, 6, 209);
    motif(
      8,
      [
        75, 804, 105, 810, 135, 833, 202, 833, 236, 812, 236, 848, 212, 870, 146, 870, 119, 842, 93, 842,
        67, 866,
      ],
      215,
    );
    motif(4, [155, 849, 205, 849, 221, 835], 224);
    motif(
      8,
      [
        0, 885, 48, 861, 97, 887, 162, 918, 232, 918, 290, 879, 350, 879, 376, 852, 376, 786, 347, 740, 310,
        723, 273, 729,
      ],
      206,
    );
    motif(
      4,
      [
        2, 900, 48, 877, 104, 904, 158, 933, 239, 933, 297, 895, 358, 895, 391, 859, 391, 778, 357, 731,
        310, 708, 268, 716,
      ],
      232,
    );
    motif(
      9,
      [489, 658, 489, 934, 387, 934, 448, 868, 448, 783, 419, 753, 419, 861, 374, 913, 276, 937],
      216,
    );
    motif(4, [470, 731, 420, 731, 395, 719, 411, 741, 462, 767, 462, 881, 425, 918, 470, 918], 188);
    for (const dx of [0, padX]) {
      if (dx === 0 && s < 0) continue;
      circle(x(dx), padY, 54, 3, 221);
      circle(x(dx), padY, 47, 4, 161);
    }
  }
  for (const y of [32, 46, 640, 650, 950, 965, 978, 1004]) {
    line(y === 640 || y === 965 ? 7 : 3, [0, y, N - 1, y], 224);
  }

  // Rasterize short segments directly so the same deterministic map can be
  // generated in browsers, workers and Node without fonts or image files.
  function segment(x, y, bx, by, r, value) {
    const dx = bx - x,
      dy = by - y,
      inv = 1 / (dx * dx + dy * dy || 1);
    const x0 = Math.max(0, Math.floor(Math.min(x, bx) - r));
    const x1 = Math.min(N - 1, Math.ceil(Math.max(x, bx) + r));
    const y0 = Math.max(0, Math.floor(Math.min(y, by) - r));
    const y1 = Math.min(N - 1, Math.ceil(Math.max(y, by) + r));
    for (let j = y0; j <= y1; ++j)
      for (let i = x0; i <= x1; ++i) {
        const t = clamp(((i - x) * dx + (j - y) * dy) * inv);
        const d2 = (i - x - dx * t) ** 2 + (j - y - dy * t) ** 2;
        if (d2 >= r * r) continue;
        const k = j * N + i;
        field[k] += (value - field[k]) * clamp((r - Math.sqrt(d2)) * 0.68);
      }
  }
  for (const pass of [0, 1]) {
    for (const { width, points: p, gold } of paths) {
      for (let i = 2; i < p.length; i += 2)
        segment(p[i - 2], p[i - 1], p[i], p[i + 1], width * 0.5 + (pass ? 0.7 : 3.3), pass ? gold : 18);
    }
  }
  return field;
}

function bronzeMaps() {
  const relief = carving();
  const rgb = new Uint8Array(N * N * 4),
    normal = new Uint8Array(rgb.length);
  const alloy = new Uint8Array(rgb.length);
  const height = new Float32Array(N * N),
    noise = new Float32Array(N * N);
  let seed = 28671;
  function grain() {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296 - 0.5;
  }
  // Several sizes of pitted corrosion from broad blooms to tiny inclusions.
  for (const [step, weight] of [
    [128, 0.72],
    [47, 0.54],
    [17, 0.41],
    [6, 0.32],
    [2, 0.22],
  ]) {
    const size = Math.ceil(N / step) + 1;
    const grid = Float32Array.from({ length: size * size }, grain);
    const blend = Float32Array.from({ length: N }, (_, i) => smooth((i % step) / step));
    const cell = Uint16Array.from({ length: N }, (_, i) => Math.floor(i / step));
    const row = new Float32Array(size);
    for (let y = 0; y < N; ++y) {
      const v = blend[y],
        j = cell[y] * size;
      for (let i = 0; i < size; ++i) row[i] = grid[j + i] + (grid[j + i + size] - grid[j + i]) * v;
      for (let x = 0; x < N; ++x) {
        const i = cell[x];
        noise[y * N + x] += weight * (row[i] + (row[i + 1] - row[i]) * blend[x]);
      }
    }
  }

  // Soft occlusion at the roots of the bosses remains visible at game scale.
  const contact = new Uint8Array(N * N);
  for (const row of rows)
    for (const col of columns)
      for (const side of [-1, 1]) {
        const cx = N / 2 + col * side;
        for (let y = -60; y <= 60; ++y)
          for (let x = -60; x <= 60; ++x) {
            const radius = Math.sqrt(x * x + y * y);
            contact[(row + y) * N + cx + x] = 100 * smooth((61 - radius) / 23);
          }
      }

  for (let y = 0; y < N; ++y)
    for (let x = 0; x < N; ++x) {
      const i = y * N + x,
        k = i * 4;
      const h = relief[i] - 96,
        high = clamp(h / 128),
        cut = clamp(-h / 78);
      const edge = Math.max(clamp(1 - Math.min(x, N - 1 - x) / 18), clamp(1 - Math.min(y, N - 1 - y) / 23));
      const strike = clamp(
        1 - ((Math.abs(x - 512) - (Math.abs(x - 512) > 145 ? padX : 0)) ** 2 + (y - padY) ** 2) / 2401,
      );
      const fine = grain(),
        n = noise[i] + fine * 0.22;
      const wear = clamp(high + 0.81 * edge + 0.47 * strike);
      const oxide = smooth((n + 0.105 * cut - 0.335 * wear + 0.03) * 3.55);
      const lift = 1 + fine * 0.21 + noise[i] * 0.34;
      const shadow = (1 - 0.68 * cut) * (1 - contact[i] / 255);
      rgb[k] = 255 * clamp((((104 + 112 * wear) * (1 - oxide) + 40 * oxide) * shadow * lift) / 255);
      rgb[k + 1] = 255 * clamp((((80 + 99 * wear) * (1 - oxide) + 103 * oxide) * shadow * lift) / 255);
      rgb[k + 2] = 255 * clamp((((52 + 51 * wear) * (1 - oxide) + 91 * oxide) * shadow * lift) / 255);
      rgb[k + 3] = 255;
      alloy[k + 1] = 255 * clamp(0.475 - 0.168 * wear + 0.33 * oxide + 0.14 * cut + fine * 0.11);
      alloy[k + 2] = 255 * clamp(0.82 + 0.12 * wear - 0.65 * oxide - 0.17 * cut);
      alloy[k + 3] = 255;
      height[i] = h * 0.0105 + fine * (0.16 + 0.33 * oxide) + oxide * 0.32 + noise[i] * 0.24;
    }
  for (let y = 0; y < N; ++y)
    for (let x = 0; x < N; ++x) {
      const i = y * N + x,
        k = i * 4;
      const dx = x && x < N - 1 ? (height[i - 1] - height[i + 1]) * 0.5 : 0;
      const dy = y && y < N - 1 ? (height[i + N] - height[i - N]) * 0.5 : 0;
      const len = 127 / Math.sqrt(dx * dx + dy * dy + 1);
      normal[k] = 128 + dx * len;
      normal[k + 1] = 128 + dy * len;
      normal[k + 2] = 128 + len;
      normal[k + 3] = 255;
    }
  function data(pixels, colorSpace = THREE.NoColorSpace) {
    const map = new THREE.DataTexture(pixels, N, N);
    map.colorSpace = colorSpace;
    map.flipY = true;
    map.generateMipmaps = true;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.anisotropy = 4;
    map.needsUpdate = true;
    return map;
  }
  const finish = data(alloy);
  return {
    map: data(rgb, THREE.SRGBColorSpace),
    normalMap: data(normal),
    metalnessMap: finish,
    roughnessMap: finish,
  };
}

// All fittings, the underside and the beveled edges share one vertex-colored
// mesh. Keep the UV shell separate so each bell needs only two draws.
function batch(isShell = false) {
  const vertices = [],
    attributes = [],
    triangles = [];
  const colors = new Map();
  function vertex(p, tint, v) {
    const index = vertices.length / 3;
    vertices.push(p.x, p.y, p.z);
    if (isShell) attributes.push(tint, v);
    else {
      if (!colors.has(tint)) colors.set(tint, new THREE.Color(tint));
      const c = colors.get(tint);
      const jitter = 1 + 0.052 * Math.sin(741 * p.x + 391 * p.y + 117 * p.z);
      attributes.push(c.r * jitter, c.g * jitter, c.b * jitter);
    }
    return index;
  }
  function span(a, b, n, closed = false, reverse = false) {
    if (reverse) [a, b] = [b, a];
    for (let i = 0; i < n; ++i) {
      const j = closed ? (i + 1) % n : i + 1;
      triangles.push(a + i, b + i, a + j, a + j, b + i, b + j);
    }
  }
  function fan(start, center, n, reverse = false, closed = true) {
    for (let i = 0; i < n; ++i) {
      const a = start + i,
        b = closed ? start + ((i + 1) % n) : a + 1;
      triangles.push(reverse ? b : a, reverse ? a : b, center);
    }
  }
  function geometry() {
    const mesh = new THREE.BufferGeometry();
    mesh.setIndex(triangles);
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    mesh.setAttribute(
      isShell ? 'uv' : 'color',
      new THREE.Float32BufferAttribute(attributes, isShell ? 2 : 3),
    );
    mesh.computeVertexNormals();
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    return mesh;
  }
  return { vertex, span, fan, geometry };
}

const black = 0x392619,
  dark = 0x593d24,
  bronze = 0x91653b,
  aged = 0x426659;
const brass = 0xbc8948,
  gold = 0xe9bb70,
  bright = 0xffdb92;
const V = THREE.Vector3;

function shell(body, trim) {
  const count = 42;
  for (const face of [1, -1]) {
    const point = (u, t, inset = 0, dy = 0) => {
      const p = profile(u, t, inset);
      p.x *= face;
      p.z *= face;
      p.y += dy;
      return p;
    };
    let prev;
    for (const t of [
      0, 0.025, 0.12, 0.23, 0.34, 0.45, 0.55, 0.61, 0.66, 0.72, 0.77, 0.82, 0.87, 0.91, 0.95, 0.98, 1,
    ]) {
      let first;
      for (let i = 0; i <= count; ++i) {
        const u = i / count;
        const index = body.vertex(point(u, t), u, 1 - t);
        if (!i) first = index;
      }
      if (prev !== undefined) body.span(prev, first, count);
      prev = first;
    }

    // Walk the whole section from the crown across the outer shoulder,
    // then from the outer lip inwards and up the dark hollow interior.
    function course(rings, cap) {
      let last;
      for (const [t, inset, dy, tint] of rings) {
        let first;
        for (let i = 0; i <= count; ++i) {
          const index = trim.vertex(point(i / count, t, inset, dy), tint);
          if (!i) first = index;
        }
        if (last !== undefined) trim.span(last, first, count);
        if (cap === 'top' && last === undefined) {
          const center = trim.vertex(new V(0, -0.861, 0), dark);
          trim.fan(first, center, count, false, false);
        }
        last = first;
      }
      if (cap === 'inside') {
        const center = trim.vertex(new V(0, -0.97, 0), 0x140f0a);
        trim.fan(last, center, count, true, false);
      }
    }
    course(
      [
        [0, 0.06, 0.019, bronze],
        [0, 0.012, 0.019, brass],
        [0, -0.014, 0.007, gold],
        [0.008, -0.016, 0, brass],
        [0.016, -0.008, 0, bronze],
        [0.023, 0.005, 0, dark],
      ],
      'top',
    );
    course(
      [
        [0.976, 0.006, 0, dark],
        [0.982, -0.008, 0, brass],
        [0.99, -0.012, 0, gold],
        [0.997, -0.006, 0, bright],
        [1, 0.007, 0, brass],
        [1, 0.052, 0, bronze],
        [0.994, 0.068, 0, dark],
        [0.98, 0.071, 0, black],
        [0.91, 0.073, 0, 0x251a14],
        [0.76, 0.074, 0, 0x1e150f],
        [0.55, 0.078, 0, 0x1c140d],
        [0.035, 0.078, 0, 0x140f0a],
      ],
      'inside',
    );
  }
}

// Turn concentric stepped profiles around any outward axis. The rims and
// recessed end of every stud have distinct normals and oxidation colors.
function turn(mesh, base, axis, steps, n) {
  const u = (Math.abs(axis.y) < 0.9 ? new V(0, 1, 0) : new V(0, 0, 1)).cross(axis).normalize();
  const v = axis.clone().cross(u);
  let last;
  for (const [distance, r, tint, flute = 0] of steps) {
    const center = base.clone().addScaledVector(axis, distance);
    if (!r) {
      mesh.fan(last, mesh.vertex(center, tint), n);
      break;
    }
    let first;
    for (let i = 0; i < n; ++i) {
      const a = (TAU * i) / n;
      const ridge = flute && i % 2;
      const radius = r + (ridge ? flute : 0);
      const index = mesh.vertex(
        center
          .clone()
          .addScaledVector(u, Math.cos(a) * radius)
          .addScaledVector(v, Math.sin(a) * radius),
        ridge ? brass : tint,
      );
      if (!i) first = index;
    }
    if (last !== undefined) mesh.span(first, last, n, true);
    last = first;
  }
}

function bosses(mesh) {
  const steps = [
    [-0.022, 0.101, black],
    [0.012, 0.099, aged],
    [0.029, 0.085, gold],
    [0.044, 0.076, dark],
    [0.142, 0.061, bronze],
    [0.164, 0.064, brass],
    [0.177, 0.056, gold],
    [0.178, 0.039, brass],
    [0.171, 0.03, dark],
    [0.174, 0, bronze],
  ];
  for (const face of [-1, 1])
    for (const side of [-1, 1]) {
      for (const row of rows)
        for (const col of columns) {
          const u = 0.5 + (col * side) / N,
            t = row / N;
          const center = profile(u, t),
            axis = surfaceNormal(u, t);
          center.z *= face;
          axis.z *= face;
          turn(mesh, center, axis, steps, 12);
        }
    }
}

function pendant(mesh) {
  const up = new V(0, 1, 0);
  turn(
    mesh,
    new V(0, -0.88, 0),
    up,
    [
      [0, 0.338, dark],
      [0.029, 0.326, bronze],
      [0.044, 0.297, brass],
      [0.05, 0.28, gold],
      [0.067, 0.219, dark],
      [0.087, 0.207, brass],
      [0.101, 0.185, gold],
      [0.112, 0.173, black],
      [0.131, 0.168, aged],
      [0.146, 0.157, dark, 0.012],
      [0.314, 0.132, aged, 0.01],
      [0.335, 0.135, bronze],
      [0.351, 0.153, gold],
      [0.371, 0.17, brass],
      [0.385, 0.169, bronze],
      [0.4, 0.146, dark],
      [0.409, 0.154, gold],
      [0.44, 0.158, bronze],
      [0.453, 0.158, brass],
      [0.46, 0.142, dark],
      [0.486, 0.131, aged],
      [0.497, 0.145, brass],
      [0.517, 0.157, gold],
      [0.538, 0.126, bronze],
      [0.541, 0, dark],
    ],
    32,
  );

  // Forged ring and matched coiled supports. Sweep around the tangent with
  // a slightly ridged cross section to catch the light along the front edge.
  function sweep(path, radius, n, closed = false) {
    const m = path.length;
    let prev, start;
    for (let j = 0; j < m; ++j) {
      const a = path[closed ? (j + m - 1) % m : Math.max(0, j - 1)];
      const b = path[closed ? (j + 1) % m : Math.min(m - 1, j + 1)];
      const tangent = b.clone().sub(a).normalize();
      const side = new V(-tangent.y, tangent.x, 0);
      let first;
      for (let i = 0; i < n; ++i) {
        const angle = (TAU * i) / n;
        const r = radius * (i % 4 === 2 ? 1.07 : 1);
        const p = path[j].clone().addScaledVector(side, Math.cos(angle) * r);
        p.z += Math.sin(angle) * r;
        const index = mesh.vertex(p, [bronze, brass, gold, bronze, dark, bronze, gold, brass][i]);
        if (!i) first = index;
      }
      if (prev !== undefined) mesh.span(first, prev, n, true);
      else start = first;
      prev = first;
    }
    if (closed) mesh.span(start, prev, n, true);
    else mesh.fan(prev, mesh.vertex(path[m - 1], bronze), n);
  }
  const loop = Array.from(
    { length: 32 },
    (_, i) => new V(0.142 * Math.sin((TAU * i) / 32), -0.203 + 0.157 * Math.cos((TAU * i) / 32), 0),
  );
  sweep(loop, 0.046, 8, true);
  for (const s of [-1, 1]) {
    const curl = [
      [0.12, -0.49],
      [0.224, -0.535],
      [0.289, -0.7],
      [0.4, -0.805],
      [0.54, -0.828],
      [0.624, -0.76],
      [0.602, -0.686],
      [0.52, -0.659],
      [0.46, -0.7],
      [0.49, -0.76],
      [0.537, -0.739],
    ];
    const path = new THREE.CatmullRomCurve3(curl.map(([x, y]) => new V(s * x, y, 0))).getPoints(25);
    sweep(path, 0.043, 8);
    turn(
      mesh,
      new V(0.536 * s, -0.731, -0.027),
      new V(0, 0, 1),
      [
        [0, 0.061, bronze],
        [0.053, 0.056, brass],
        [0.075, 0.04, gold],
        [0.078, 0.025, dark],
        [0.082, 0, gold],
      ],
      12,
    );
  }
}

let shared;
function cast() {
  const body = batch(true),
    fittings = batch();
  shell(body, fittings);
  bosses(fittings);
  pendant(fittings);
  const surface = new THREE.MeshStandardMaterial({
    name: 'Engraved bronze',
    ...bronzeMaps(),
    metalness: 1,
    roughness: 1,
  });
  const metal = new THREE.MeshStandardMaterial({
    name: 'Burnished bronze',
    vertexColors: true,
    metalness: 0.79,
    roughness: 0.375,
  });
  return [
    [body.geometry(), surface],
    [fittings.geometry(), metal],
  ];
}

export function makeBell(index = 0) {
  shared ??= cast();
  const group = new THREE.Group();
  group.name = 'Bell ' + (index + 1);
  for (const [geometry, material] of shared) {
    const part = new THREE.Mesh(geometry, material);
    part.name = material.name;
    // Vary the patina between neighbours while preserving symmetric targets.
    if (index % 2) part.scale.x = -1;
    part.castShadow = part.receiveShadow = true;
    group.add(part);
  }
  group.userData.targets = [0, padX].map((x) => {
    const p = profile(0.5 + x / N, padY / N);
    p.z += 0.02;
    return p.toArray();
  });
  return group;
}
