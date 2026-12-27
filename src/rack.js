import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const bronze = 0x966438,
  gold = 0xe4ae5e,
  light = 0xffd88c;
const oxide = 0x365d53,
  recess = 0x362416,
  jade = 0x86c7a6,
  red = 0xb22b17;

// Keep the casting, lacquer and cords to one draw each. The small reliefs
// have independent bevel normals but share the finish of the larger piece.
function finish(group, name, metalness, roughness) {
  const positions = [],
    normals = [],
    colors = [],
    indices = [];
  const palette = new Map();
  function add(geometry, tint) {
    const { position: p, normal: n } = geometry.attributes;
    const offset = positions.length / 3;
    const index = geometry.index;
    for (let i = 0; i < (index?.count ?? p.count); i++) indices.push(offset + (index ? index.getX(i) : i));
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      positions.push(x, y, z);
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      const value = typeof tint === 'function' ? tint(x, y, z, n.getZ(i), i) : tint;
      if (!palette.has(value)) palette.set(value, new THREE.Color(value));
      const c = palette.get(value);
      colors.push(c.r, c.g, c.b);
    }
  }
  function build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(indices);
    for (const [key, data] of [
      ['position', positions],
      ['normal', normals],
      ['color', colors],
    ]) {
      geometry.setAttribute(key, new THREE.Float32BufferAttribute(data, 3));
    }
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const material = new THREE.MeshStandardMaterial({ name, vertexColors: true, metalness, roughness });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { add, build };
}

function rim(x, y, z, r, thickness, segments = 20) {
  return new THREE.TorusGeometry(r, thickness, 6, segments).translate(x, y, z);
}

function bead(x, y, z, radius, depth = radius) {
  // Bosses set into a flat face only need the front hemisphere.
  const solid = depth === radius;
  return new THREE.SphereGeometry(radius, solid ? 10 : 6, 7, 0, solid ? 2 * Math.PI : Math.PI)
    .scale(1, 1, depth / radius)
    .translate(x, y, z);
}

function stroke(points, radius, steps = 9) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(path, steps, radius, 6, false);
}

function rail(lacquer, metal, w, hooks) {
  const bar = (y, width, height, depth, bevel) =>
    new RoundedBoxGeometry(width, height, depth, 1, bevel).translate(0, y, 0);
  lacquer.add(bar(0.2, 2 * w, 0.274, 0.303, 0.027), (_, y) => (y > 0.2 ? 0x832f1e : 0x3f100e));
  for (const d of [-1, 1]) {
    lacquer.add(bar(0.2 + d * 0.111, 2 * w, 0.053, 0.324, 0.011), 0x28120e);
    metal.add(bar(0.2 + d * 0.117, 2 * w, 0.018, 0.335, 0.007), (_, y, z) =>
      Math.abs(z) > 0.16 && y > 0.2 + d * 0.117 ? light : bronze,
    );
    metal.add(new THREE.BoxGeometry(2 * w, 0.01, 0.313).translate(0, 0.2 + d * 0.073, 0), 0xb78241);
  }

  // Inlaid broken lozenges. The pitch adjusts slightly so a full repeat
  // always ends under each sleeve, including the short two-bell rails.
  const ends = [-w + 0.48, ...hooks, w - 0.48];
  const points = [];
  function ribbon(a, b, y, h, tilt = 0) {
    const left = [a, y, 0.153],
      right = [b, y + tilt, 0.153];
    const topL = [a, y + h, 0.153],
      topR = [b, y + h + tilt, 0.153];
    points.push(...left, ...right, ...topR, ...left, ...topR, ...topL);
  }
  for (let j = 1; j < ends.length; j++) {
    const width = ends[j] - ends[j - 1] - 0.22;
    const count = Math.max(1, Math.round(width / 0.375));
    const dx = width / count;
    for (let i = 0; i < count; i++) {
      const x = ends[j - 1] + 0.11 + (i + 0.5) * dx;
      for (const d of [-1, 1]) {
        ribbon(x - dx * 0.5, x - dx * 0.17, 0.195, 0.01, d * 0.047);
        ribbon(x - dx * 0.17, x + dx * 0.17, 0.195 + d * 0.047, 0.01);
        ribbon(x + dx * 0.17, x + dx * 0.5, 0.195 + d * 0.047, 0.01, -d * 0.047);
      }
      points.push(
        x - dx * 0.17,
        0.2,
        0.153,
        x,
        0.178,
        0.153,
        x + dx * 0.17,
        0.2,
        0.153,
        x + dx * 0.17,
        0.2,
        0.153,
        x,
        0.222,
        0.153,
        x - dx * 0.17,
        0.2,
        0.153,
      );
    }
  }
  const inlay = new THREE.BufferGeometry();
  inlay.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  inlay.computeVertexNormals();
  metal.add(inlay, 0xc08949);
}

function sleeve(metal, x, hook) {
  const band = (offset, width, h, depth) =>
    new RoundedBoxGeometry(width, h, depth, 1, 0.012).translate(x + offset, 0.2, 0);
  metal.add(band(0, 0.203, 0.32, 0.355), (_, y) => (y > 0.2 ? 0x477063 : 0x203b34));
  for (const side of [-1, 1]) {
    metal.add(band(side * 0.098, 0.036, 0.347, 0.377), (_, y) => (y > 0.2 ? gold : bronze));
  }
  const diamond = (z, r) => new THREE.BoxGeometry(r, r, 0.021).rotateZ(Math.PI / 4).translate(x, 0.2, z);
  metal.add(diamond(0.183, 0.121), gold);
  metal.add(diamond(0.194, 0.089), recess);
  metal.add(bead(x, 0.2, 0.204, 0.043, 0.024), light);
  if (!hook) return;

  // The bell's cast eye lies in XY. Thread this shackle through it in YZ,
  // with the upper edge of its lower bow at y = -0.086.
  const shackle = new THREE.TorusGeometry(0.12, 0.037, 8, 28)
    .rotateY(Math.PI / 2)
    .scale(1, 1.18, 1)
    .translate(x, 0.012, 0);
  metal.add(shackle, (_, y, z, nz) => (Math.abs(nz) > 0.7 ? gold : bronze));
  metal.add(new RoundedBoxGeometry(0.135, 0.083, 0.336, 1, 0.018).translate(x, 0.044, 0), bronze);
  metal.add(bead(x, 0.038, 0.166, 0.033, 0.015), gold);
}

// Two outward-facing birds. The plume, brow and beak are part of the
// silhouette, so even the narrow rack reads without a painted decal.
function phoenix(metal, lacquer, w, side) {
  const x = (u) => side * (w + u);
  function casting(outline, depth, tint, bevel) {
    const shape = new THREE.Shape();
    for (const [i, p] of outline.entries()) {
      const args = p.map((v, j) => (j % 2 ? v : x(v)));
      if (!i) shape.moveTo(...args);
      else if (p.length === 2) shape.lineTo(...args);
      else if (p.length === 4) shape.quadraticCurveTo(...args);
      else shape.bezierCurveTo(...args);
    }
    shape.closePath();
    const body = new THREE.ExtrudeGeometry(shape, {
      depth: 2 * depth,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 6,
    }).translate(0, 0, -depth);
    metal.add(body, (_, y, z, nz) => {
      if (Math.abs(nz) > 0.99) return y < 0.18 ? 0x694329 : y > 0.46 ? 0xaf7e40 : tint;
      return Math.abs(nz) > 0.1 ? gold : y > 0.35 ? bronze : recess;
    });
  }

  casting(
    [
      [-0.13, 0.335],
      [-0.32, 0.46, -0.65, 0.298, -0.97, 0.524],
      [-0.82, 0.511, -0.715, 0.49],
      [-0.77, 0.55, -0.77, 0.582],
      [-0.52, 0.411, -0.316, 0.576, -0.13, 0.335],
    ],
    0.087,
    bronze,
    0.009,
  );
  casting(
    [
      [-0.39, 0.074],
      [-0.025, 0.074],
      [0.134, 0.084, 0.112, 0.33, 0.269, 0.351],
      [0.318, 0.347, 0.354, 0.294],
      [0.354, 0.36, 0.311, 0.401],
      [0.412, 0.39, 0.418, 0.276],
      [0.488, 0.409, 0.417, 0.471, 0.337, 0.491],
      [0.212, 0.628, 0.061, 0.474, -0.213, 0.669],
      [-0.126, 0.526, 0.018, 0.499],
      [-0.136, 0.457, -0.276, 0.58, -0.393, 0.619],
      [-0.291, 0.486, -0.173, 0.446, -0.083, 0.44],
      [-0.158, 0.344, -0.248, 0.334, -0.39, 0.334],
    ],
    0.169,
    0x896035,
    0.014,
  );

  const trace = (r, path, tint = gold, z = 0.184) =>
    metal.add(
      stroke(
        path.map(([u, y]) => [x(u), y, z]),
        r,
        path.length * 3,
      ),
      tint,
    );
  // Double channels around the neck, coiled at the root of the feather.
  const curl = [
    [0.237, 0.363],
    [0.136, 0.361],
    [0.036, 0.278],
    [0, 0.193],
    [-0.088, 0.139],
    [-0.175, 0.167],
    [-0.18, 0.241],
    [-0.129, 0.275],
    [-0.081, 0.246],
    [-0.086, 0.213],
    [-0.127, 0.209],
  ];
  trace(0.022, curl, recess, 0.176);
  trace(0.011, curl, gold, 0.196);
  metal.add(bead(x(-0.127), 0.209, 0.195, 0.021, 0.014), light);
  trace(0.011, [
    [0.111, 0.422],
    [0, 0.383],
    [-0.13, 0.317],
    [-0.24, 0.314],
    [-0.363, 0.317],
  ]);
  trace(0.012, [
    [-0.364, 0.102],
    [-0.242, 0.11],
    [-0.221, 0.223],
    [-0.272, 0.272],
    [-0.356, 0.269],
  ]);
  trace(
    0.014,
    [
      [0.36, 0.462],
      [0.26, 0.516],
      [0.075, 0.507],
      [-0.091, 0.559],
    ],
    light,
  );
  trace(
    0.009,
    [
      [0.314, 0.406],
      [0.364, 0.407],
      [0.408, 0.368],
    ],
    recess,
  );
  trace(
    0.009,
    [
      [-0.26, 0.402],
      [-0.436, 0.452],
      [-0.662, 0.453],
      [-0.78, 0.471],
    ],
    light,
    0.097,
  );
  metal.add(bead(x(0.216), 0.441, 0.183, 0.081, 0.019), recess);
  metal.add(rim(x(0.216), 0.441, 0.205, 0.057, 0.017), light);
  lacquer.add(bead(x(0.216), 0.441, 0.201, 0.041, 0.025), oxide);
  metal.add(bead(x(0.227), 0.444, 0.225, 0.018, 0.008), light);
}

function tassel(metal, lacquer, silk, x, length) {
  const z = 0.024;
  const turn = (profile, n = 16) =>
    new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r, y)),
      n,
    ).translate(x, 0, z);

  metal.add(
    turn([
      [0.017, -0.064],
      [0.046, -0.046],
      [0.042, 0.003],
      [0.081, 0.016],
      [0.081, 0.093],
    ]),
    (_, y) => (y > -0.01 ? bronze : gold),
  );
  lacquer.add(bead(x, -0.173, z, 0.048), red);
  for (const y of [-0.133, -0.213]) {
    metal.add(new THREE.CylinderGeometry(0.031, 0.031, 0.021, 12).translate(x, y, z), gold);
  }

  // A pierced jade disc with red thread passing behind it and re-emerging
  // through the hole. Keep the centre clear to show the sky through it.
  const cy = -0.432;
  lacquer.add(rim(0, 0, 0, 0.109, 0.049, 32).scale(1, 1, 0.65).translate(x, cy, z), (_, y, dz) =>
    y > cy || dz > z + 0.026 ? jade : 0x44826b,
  );
  metal.add(rim(x, cy, z, 0.153, 0.008, 32), gold);
  metal.add(rim(x, cy, z + 0.021, 0.071, 0.006, 24), gold);
  for (const d of [-1, 1]) {
    const cord = [
      [x + d * 0.01, -0.047, z],
      [x + d * 0.014, -0.242, z],
      [x + d * 0.017, -0.323, z + d * 0.039],
      [x + d * 0.011, -0.383, z],
    ];
    silk.add(stroke(cord, 0.012), red);
    silk.add(
      stroke(
        cord.slice(1).map(([a, b, c]) => [a, cy * 2 - b, c]),
        0.012,
      ),
      red,
    );
  }
  silk.add(bead(x, -0.646, z, 0.062), 0xa92310);
  metal.add(
    turn([
      [0.058, -0.823],
      [0.061, -0.804],
      [0.049, -0.797],
      [0.065, -0.753],
      [0.064, -0.722],
      [0.042, -0.703],
      [0.049, -0.689],
      [0.032, -0.675],
    ]),
    (_, y) => (y < -0.8 || y > -0.711 ? gold : bronze),
  );
  metal.add(
    rim(0, 0, 0, 0.064, 0.009)
      .rotateX(Math.PI / 2)
      .translate(x, -0.75, z),
    light,
  );

  // The flutes split towards the tips. Offset the lower ends just enough
  // for an uneven fringe without a transparent texture or sorted layers.
  const layers = [
    [0.089, 1],
    [0.091, 0.93],
    [0.062, 0.27],
    [0.05, 0.04],
    [0.047, 0],
  ];
  const bundle = turn(
    layers.map(([radius, t]) => [radius, -0.81 - t * length]),
    44,
  );
  const p = bundle.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const sector = Math.floor(i / layers.length) % 44;
    const t = layers[i % layers.length][1];
    const flute = sector % 2 ? 0.83 : 1;
    p.setXYZ(
      i,
      x + (p.getX(i) - x) * flute + 0.022 * t * t,
      p.getY(i) - (t === 1 ? 0.024 * Math.sin(sector * 13.51) : 0),
      z + (p.getZ(i) - z) * flute,
    );
  }
  bundle.computeVertexNormals();
  const shades = [0xf04d21, 0x921a0f, 0xc83015, 0x831405];
  silk.add(bundle, (_, y, dz, nz, i) => shades[Math.floor(i / layers.length) % 4]);
  for (const d of [-1, 1]) {
    silk.add(
      stroke(
        [
          [x + d * 0.042, -0.805, z],
          [x + d * 0.069, -0.81 - length * 0.47, z],
          [x + d * 0.082 + 0.011, -0.81 - length * 0.85, z + 0.041],
          [x + d * 0.113 + 0.026, -0.81 - length * (1 + d * 0.036), z + 0.035],
        ],
        0.006,
        9,
      ),
      0xdb3817,
    );
  }
}

export function makeRack(positions, halfWidth) {
  const group = new THREE.Group();
  group.name = 'Phoenix rack';
  const metal = finish(group, 'Gilt bronze', 0.78, 0.37);
  const lacquer = finish(group, 'Lacquer and jade', 0.08, 0.29);
  const silk = finish(group, 'Vermilion silk', 0, 0.75);
  rail(lacquer, metal, halfWidth, positions);
  for (const x of positions) sleeve(metal, x, true);
  for (const side of [-1, 1]) {
    sleeve(metal, side * (halfWidth - 0.48), false);
    phoenix(metal, lacquer, halfWidth, side);
    tassel(metal, lacquer, silk, side * (halfWidth - 0.096), positions.length > 2 ? 0.92 : 0.67);
  }
  for (const batch of [metal, lacquer, silk]) batch.build();
  return group;
}
