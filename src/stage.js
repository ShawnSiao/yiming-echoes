import * as T from 'three';
import { makeBell } from './bell.js';
import { makeLandscape } from './landscape.js';
import { makeDusk } from './dusk.js';
import { makeLake } from './lake.js';
import { makeRack } from './rack.js';

export const pairs = [
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
];
const x = [-3.55, -1.04, 1.22, 3.25],
  scales = [1.065, 0.97, 0.897, 0.812];
const v = new T.Vector3();
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function light(scene, renderer) {
  const studio = new T.Scene();
  studio.background = new T.Color(0x334b51);
  for (const [px, py, pz, w, h, hue, power] of [
    [-5, 4, 5, 3, 8, 0xffe6ba, 4.5],
    [5, 1, 3, 1.4, 8, 0xffd18b, 6],
    [2, 6, 1, 9, 4, 0xe2f7ff, 3.2],
    [2, -4, 3, 6, 1.8, 0x62c5cf, 1.8],
    [6, 2, -4, 6, 6, 0xffb156, 8],
    [-5, -1, -3, 4, 6, 0x96efff, 3.5],
  ]) {
    const panel = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        color: new T.Color(hue).multiplyScalar(power),
      }),
    );
    panel.position.set(px, py, pz);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environmentIntensity = 0.65;
  scene.environment = pmrem.fromScene(studio, 0.03, 0.1, 28, { size: 128 }).texture;
  pmrem.dispose();
  for (const p of studio.children) {
    p.geometry.dispose();
    p.material.dispose();
  }
  scene.add(new T.HemisphereLight(0xffebc6, 0x67c7d2, 0.8));
  for (const [color, intensity, px, py, pz] of [
    [0xffebc7, 1.65, -6, 6, 3],
    [0xffbe6a, 4.2, 6, 3, -4],
    [0x94dffd, 0.6, 2, 2, 4],
  ]) {
    const sun = new T.DirectionalLight(color, intensity);
    sun.position.set(px, py, pz);
    scene.add(sun);
  }
}
function motes(scene) {
  const data = [],
    speed = [];
  for (let i = 0; i < 155; i++) {
    data.push((Math.random() - 0.5) * 16, 0.88 + Math.random() * 5, -4 + Math.random() * 6);
    speed.push(Math.random());
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(data, 3));
  geo.setAttribute('rate', new T.Float32BufferAttribute(speed, 1));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, boost: { value: 0 } },
    vertexShader: `
      attribute float rate;
      uniform float time,boost;
      varying float alpha;
      void main(){
        vec3 p=position;
        p.xy+=vec2(.37*sin(time*.32+rate*51.),sin(time*.42+rate*31.)*.26);
        p.y+=boost*(1.+rate);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=(1.+4.*rate+boost*3.);
        alpha=pow(.5+.5*sin(time*1.7+rate*81.),3.)*(.58+boost);
      }`,
    fragmentShader: `
      varying float alpha;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(1.,.74,.34,alpha*pow(max(1.-r,0.),1.5));
      }`,
  });
  const sparks = new T.Points(geo, material);
  scene.add(sparks);
  return (time, boost) => {
    material.uniforms.time.value = time;
    material.uniforms.boost.value = boost;
  };
}

export function stage(canvas, onStrike, positionNote) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const camera = new T.PerspectiveCamera((2 * Math.atan(4.1 / 12) * 180) / Math.PI, 1, 0.12, 210);
  camera.position.set(0, 3.1, 12);
  const scene = new T.Scene();
  scene.background = new T.Color(0x112935);
  light(scene, renderer);
  const clouds = makeLandscape(scene),
    lake = makeLake(scene),
    embers = motes(scene);
  const landscape = scene.getObjectByName('江山暮色');
  const dusk = makeDusk(scene, landscape);
  const frame = makeRack(x, 5.33);
  const mobileRack = makeRack([-1.24, 1.24], 2.58);
  const small = [mobileRack, mobileRack.clone()];
  scene.add(frame, ...small);
  const tiers = new Map();
  let count = 4,
    fixed = false,
    columns = 4,
    marker = 0;
  function beamsFor(n, rows) {
    // Reuse meshes and materials on both tiers. Only the suspension points vary.
    if (!tiers.has(n)) {
      const points = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 2.27);
      const beam = makeRack(points, n * 1.135 + 0.81);
      tiers.set(n, { points, rows: [beam] });
      scene.add(beam);
    }
    const set = tiers.get(n);
    while (set.rows.length < rows) {
      const clone = set.rows[0].clone();
      scene.add(clone);
      set.rows.push(clone);
    }
    return set;
  }
  const bells = Array.from({ length: 9 }, (_, i) => {
    const pair = pairs[i];
    const object = makeBell(i);
    object.children.forEach((part) => (part.material = part.material.clone()));
    const targets = object.userData.targets.map((p) => new T.Vector3(...p));
    scene.add(object);
    return { object, targets, pair, hit: -10, force: 0, side: 0 };
  });
  let w,
    h,
    portrait,
    shift = 0,
    time = 0,
    burst = -10,
    last = 0,
    refresh = 0;
  const ray = new T.Raycaster(),
    pointer = new T.Vector2();
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const ratio = w / h;
    portrait = ratio < 0.94;
    const narrow = Math.min(1, ratio / 1.49);

    const deck = document.querySelector('#concert');
    const isConcert = !deck.hidden;
    const areaTop =
      portrait && h <= 650
        ? 72
        : (portrait || w <= 720) && h > 540
          ? 110
          : Math.min(102, Math.max(38, h * 0.108));
    const bottom = h - deck.offsetHeight - 12;
    const world = (pixels) => 3.1 + (0.5 - pixels / h) * 8.2;
    const lane = (bottom - areaTop) / (portrait ? 2 : 1);
    const scale = Math.min(
      portrait ? Math.min(0.6, ratio * 1.27) : narrow,
      isConcert ? Math.max(0.15, (lane * 8.2) / h / (portrait ? 4.48 : 4.66)) : 1.04,
    );
    const beamHeight = (i) => world(areaTop + lane * (i + 0.5)) + (portrait ? 1.41 : 1.53) * scale;
    camera.aspect = ratio;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(2350000 / (w * h))));
    renderer.setSize(w, h, false);
    lake.resize(renderer);
    // Keep the sun visible beyond the last bell in narrower compositions.
    const sky = landscape.children[0];
    landscape.getObjectByName('钟楼').position.x = -1.98;
    sky.position.x = (Math.min(4.55, ratio * 3.02) - 4.55) * 8;
    const expanded = count > 4;
    const top = isConcert ? areaTop : h * 0.202;
    const below = isConcert ? bottom : h * 0.774;
    columns = expanded
      ? w / (below - top) > 1.92
        ? count
        : count === 9
          ? 3
          : count / 2
      : portrait
        ? 2
        : 4;
    const rows = count / columns;
    const zone = (below - top) / rows;
    const unit = Math.min(w / (2.27 * columns + 3.18), zone / 4.55);
    const factor = (unit * 8.2) / h;
    // Give short three-tier stages extra space between the hanging points.
    const spread = Math.min(1.42, w / (unit * (2.27 * columns + 3.18)));
    marker = expanded ? Math.min(48, Math.max(22, unit * 0.66), unit * spread * 0.94 - 2) : 0;
    const notes = document.querySelector('#notes');
    notes.dataset.bells = count;
    notes.style.setProperty('--badge', marker + 'px');
    for (const tier of tiers.values()) for (const beam of tier.rows) beam.visible = false;
    const tier = expanded ? beamsFor(columns, rows) : null;
    if (expanded) {
      for (let r = 0; r < rows; r++) {
        const beam = tier.rows[r];
        beam.visible = true;
        beam.scale.set(factor * spread, factor, factor);
        beam.position.y = world(top + zone * (r + 0.5)) + factor * 1.49;
      }
    }
    frame.visible = !portrait && !expanded;
    frame.scale.setScalar(scale);
    frame.position.y = isConcert ? beamHeight(0) : 3.17 + scale * 1.87;
    small.forEach((beam, i) => {
      beam.visible = portrait && !expanded;
      beam.position.y = isConcert ? beamHeight(i) : i ? 3.05 : 5.66;
      beam.scale.setScalar(scale);
    });
    bells.forEach((bell, i) => {
      const { object } = bell;
      object.visible = i < count;
      if (!object.visible) return;
      bell.pair = fixed ? [2 * i, 2 * i + 1] : pairs[i];
      if (expanded) {
        const col = i % columns,
          row = Math.floor(i / columns);
        const taper = 1.015 - (0.21 * i) / (count - 1);
        object.scale.setScalar(factor * taper);
        object.position.set(tier.points[col] * factor * spread, tier.rows[row].position.y, 0);
        return;
      }
      const s = portrait ? (i % 2 ? 0.92 : 1) : scales[i];
      object.scale.setScalar(scale * s);
      object.position.set(
        portrait ? (i % 2 ? 1.24 : -1.24) * scale : x[i] * scale,
        portrait ? small[i >> 1].position.y : frame.position.y,
        0,
      );
    });
    refresh = 0;
  }
  function pick(event) {
    pointer.set((event.clientX / w) * 2 - 1, 1 - (event.clientY / h) * 2);
    ray.setFromCamera(pointer, camera);
    for (const b of bells) {
      if (!b.object.visible) continue;
      const contact = ray.intersectObject(b.object, true)[0];
      if (!contact) continue;
      const { x, y } = b.object.worldToLocal(contact.point);
      return b.pair[+(Math.abs(x) > 0.48 && y < -1.65)];
    }
    return -1;
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const note = pick(e);
    if (note >= 0) onStrike(note);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    shift = reduce ? 0 : (e.clientX / w - 0.5) * 0.56;
    canvas.style.cursor = pick(e) >= 0 ? 'pointer' : 'default';
  });
  canvas.addEventListener('pointerleave', () => (shift = 0));

  function animate(ms) {
    requestAnimationFrame(animate);
    if (ms - last < (reduce ? 32 : 14)) return;
    const dt = Math.min(0.085, (ms - last) / 1000);
    last = ms;
    time = ms / 1000;
    const gentle = reduce ? 0 : time;
    camera.position.x += (shift - camera.position.x) * Math.min(1, dt * 3);
    camera.lookAt(0, 3.1, 0);
    camera.updateMatrixWorld();
    clouds(gentle);
    dusk.update(gentle, reduce ? 1 : dt);
    embers(gentle, reduce ? 0 : Math.max(0, 1 - (time - burst) * 0.44));
    bells.forEach(({ object, targets, pair, hit, force, side }, i) => {
      if (!object.visible) return;
      const a = Math.max(0, time - hit);
      const swing = Math.sin(8.5 * a) * Math.exp(-a * 2.8) * force;
      object.rotation.x = reduce ? 0 : swing * 0.085;
      object.rotation.z = reduce
        ? 0
        : Math.sin(gentle * 0.8 + i * 4) * 0.006 - swing * (side ? 0.083 : 0.023);
      object.rotation.y = reduce ? 0 : Math.sin(gentle * 0.54 + i) * 0.026 + swing * side * 0.13;
      object.updateMatrixWorld();
      for (const part of object.children) {
        part.material.emissive.setHex(0xff8b27);
        part.material.emissiveIntensity = 0.64 * force * Math.exp(-5.5 * a);
      }
      // Project first. The bells taper, but the two finger targets keep a readable gap.
      v.copy(targets[0]).applyMatrix4(object.matrixWorld).project(camera);
      const face = (v.x + 1) * w * 0.5,
        y = (1 - v.y) * h * 0.5;
      v.copy(targets[1]).applyMatrix4(object.matrixWorld).project(camera);
      const rim = (v.x + 1) * w * 0.5;
      const span = marker ? Math.max(marker + 5, rim - face) : rim - face;
      const left = marker ? face + 0.16 * (rim - face) - span / 2 : face;
      positionNote(pair[0], left, y);
      positionNote(pair[1], left + span, (1 - v.y) * h * 0.5);
    });
    lake.render(renderer, camera, gentle, ms - refresh >= 50 || !refresh);
    if (ms - refresh >= 50 || !refresh) refresh = ms;
    renderer.render(scene, camera);
  }
  resize();
  window.addEventListener('resize', resize);
  animate(performance.now());
  return {
    wide: true,
    rack(size, locked = false) {
      if (count === size && fixed === !!locked) return;
      count = size;
      fixed = !!locked;
      resize();
    },
    pan(note) {
      const bell = Math.floor(note / 2) % columns;
      return ((bell + 0.5) / columns - 0.5) * 1.28;
    },
    chapter: dusk.chapter,
    reframe: resize,
    hit(note) {
      const b = bells.find((b) => b.object.visible && b.pair.includes(note));
      if (!b) return;
      b.hit = performance.now() / 1000;
      b.side = +(b.pair[1] === note);
      b.force = 1;
      if (!reduce) lake.ripple(b.object.position.x, 0.4, 1.3);
    },
    celebrate() {
      burst = performance.now() / 1000;
      if (!reduce) bells.forEach((b) => lake.ripple(b.object.position.x, 0.8, 1.6));
    },
  };
}
