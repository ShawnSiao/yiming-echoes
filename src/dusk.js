import * as T from 'three';

// The same skyline changes with the score. Work in linear space, reserving
// the disc of the setting sun for moonlight as the rest of the sky goes blue.
export function makeDusk(scene, landscape) {
  const night = { value: 0 },
    [sky, ...banks] = landscape.children;
  sky.material.onBeforeCompile = (shader) => {
    shader.uniforms.night = night;
    shader.fragmentShader =
      'uniform float night;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 p=(vMapUv-.5)*vec2(24.,10.64);
        float disc=length(p-vec2(4.55,.10));
        float moon=1.-smoothstep(.785,.82,disc);
        float lum=dot(diffuseColor.rgb,vec3(.3,.58,.12));
        vec2 st=p*58.;
        vec2 id=floor(st);
        float rnd=fract(sin(dot(id,vec2(39.32,87.77)))*4338.23);
        float star=step(.986,rnd)*smoothstep(.08,.8,p.y)*(1.-smoothstep(.035,.21,length(fract(st)-.5)));
        vec3 blue=vec3(.016,.075,.174)*lum+vec3(.002,.006,.018)+star*.47;
        blue+=vec3(.12,.31,.4)*exp(-disc*1.62)+vec3(.65,.85,.86)*moon;
        diffuseColor.rgb=mix(diffuseColor.rgb,blue,night);
      `,
      );
  };
  const tint = new T.Color(0x53769b),
    day = new T.Color(0xffffff);
  const fabric = new T.CylinderGeometry(0.13, 0.093, 0.31, 8, 5);
  const colors = [];
  const pos = fabric.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i);
    const c = new T.Color(h > 0.15 || h < -0.15 ? 0xb63013 : h < 0 ? 0xffed94 : 0xff8124);
    colors.push(c.r, c.g, c.b);
  }
  fabric.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const count = 88;
  const lamps = new T.InstancedMesh(
    fabric,
    new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true }),
    count,
  );
  const glow = new T.InstancedMesh(
    new T.PlaneGeometry(1.55, 1.55),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { strength: { value: 0 } },
      vertexShader: `
      varying vec2 v;
      void main(){
        v=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 v;
      uniform float strength;
      void main(){
        gl_FragColor=vec4(1.,.39,.079,strength*pow(max(0.,1.-length(v)*2.),3.2));
      }`,
    }),
    count,
  );
  lamps.frustumCulled = glow.frustumCulled = false;
  lamps.renderOrder = 1;
  glow.renderOrder = 2;
  scene.add(lamps, glow);
  const lamp = new T.Object3D();
  let goal = 0,
    lifted = 0,
    celebration = 0;
  const random = (i) => T.MathUtils.euclideanModulo(Math.sin(i * 18.13 + 3.1) * 412.57, 1);
  const lights = Array.from({ length: count }, (_, i) => ({
    x: (random(i) - 0.5) * 20,
    z: -2 - random(i + 94) * 13,
    offset: random(i + 183),
    size: 0.3 + 0.7 * random(i + 272),
  }));
  return {
    chapter(n, won) {
      goal = [0, 0.12, 0.35, 0.67, 0.9, 1][n] || 0;
      celebration = won;
    },
    update(t, dt) {
      const approach = Math.min(1, dt * 2);
      night.value += (goal - night.value) * approach;
      lifted += (celebration - lifted) * approach;
      const amount = night.value;
      for (const layer of banks) if (layer.material.map) layer.material.color.lerpColors(day, tint, amount);
      scene.environmentIntensity = 0.65 - 0.21 * amount;
      const strength = Math.min(amount, 1) * 0.92;
      lamps.visible = glow.visible = strength > 0.02;
      if (!lamps.visible) return;
      lamps.material.opacity = strength;
      glow.material.uniforms.strength.value = strength;
      lamps.count = glow.count = Math.round(34 * amount + 54 * lifted);
      for (let i = 0; i < lamps.count; i++) {
        const { x, z, offset, size } = lights[i];
        const h = (offset + t * (0.018 + 0.012 * size)) % 1;
        const float = i % 3 === 0 ? 0.09 + 0.017 * Math.sin(t * 2 + i) : h * (2.4 + lifted * 5.8);
        lamp.position.set(x + 0.22 * Math.sin(i + t * 0.38), 1.03 + float, z);
        lamp.rotation.set(0.1 * Math.sin(i + t), t * 0.39 + i, 0.16 * Math.cos(t + i));
        lamp.scale.setScalar(size * (i % 3 === 0 ? 1 : Math.min(1, 12 * h, 12 * (1 - h))));
        lamp.updateMatrix();
        lamps.setMatrixAt(i, lamp.matrix);
        lamp.rotation.set(0, 0, 0);
        lamp.updateMatrix();
        glow.setMatrixAt(i, lamp.matrix);
      }
      lamps.instanceMatrix.needsUpdate = glow.instanceMatrix.needsUpdate = true;
    },
  };
}
