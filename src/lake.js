import * as THREE from 'three';

// The camera stays level. Its reflection shares its projection and yaw,
// so a vertical flip projects the reflected render back onto the lake.
export function makeLake(scene) {
  const mirror = new THREE.PerspectiveCamera();
  const surface = new THREE.WebGLRenderTarget(720, 420, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const waves = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -10, 0));
  const uniform = {
    reflected: { value: surface.texture },
    clock: { value: 0 },
    waves: { value: waves },
    dims: { value: new THREE.Vector2() },
  };
  const lake = new THREE.Mesh(
    new THREE.PlaneGeometry(230, 135),
    new THREE.ShaderMaterial({
      uniforms: uniform,
      vertexShader: `
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
      fragmentShader: `
      varying vec3 world;
      uniform vec2 dims;
      uniform sampler2D reflected;
      uniform float clock;
      uniform vec4 waves[6];
      float hash(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 a=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1,1)),f.x),f.y);
      }
      void main(){
        vec2 uv=gl_FragCoord.xy/dims;
        uv.y=1.-uv.y;
        vec2 p=world.xz;
        float depth=smoothstep(.50,1.,uv.y);
        float t=clock;
        float a=noise(p*vec2(1.3,3.4)+vec2(t*.36,t*.71));
        float b=noise(p*vec2(4.6,12.4)+vec2(t*-.57,a*1.5+t*.83));
        float c=noise(uv*vec2(141.,632.)+vec2(t*1.6,t*1.3)+vec2(a,b));
        float n=(a-.5)*.55+(b-.5)*.58+(c-.5)*.33;
        float glint=0.;
        vec2 flow=vec2(n*.008,(n+(c-.5)*.32)*(.018+depth*.118));
        for(int i=0; i<6; i++){
          vec4 w=waves[i];
          float age=t-w.z;
          if(age>=0. && age<2.5){
            vec2 delta=p-w.xy;
            float d=length(delta);
            float f=d-.14-age*1.56;
            float m=exp(-abs(f)*5.-age*1.44)*w.w;
            flow+=delta/(d+.04)*m*cos(f*28.)*.036;
            glint+=m*pow(max(0.,cos(f*27.+.22)),3.);
          }
        }
        vec2 q=uv+flow;
        vec3 col=texture2D(reflected,q).rgb;
        vec3 tint=vec3(.009,.061,.071);
        col=mix(col*vec3(.85,.93,.96),tint,.09+depth*.45);
        col+=vec3(.04,.073,.069)*max(0.,n);
        float sun=exp(-abs(uv.x-.83)*19.);
        float fleck=smoothstep(.21,.51,n+.18*(c-.5));
        col+=vec3(1.,.60,.24)*(glint*(.55+.45*b)+fleck*sun*1.3);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  lake.position.set(0, 0.81, -50);
  lake.rotation.x = -Math.PI / 2;
  scene.add(lake);
  let next = 0;
  return {
    ripple(x, z, strength = 1) {
      waves[next++ % waves.length].set(x, z, uniform.clock.value, strength);
    },
    resize(renderer) {
      const size = renderer.getDrawingBufferSize(uniform.dims.value);
      const scale = Math.min(0.6, 960 / Math.max(size.x, size.y));
      surface.setSize(Math.round(size.x * scale), Math.round(size.y * scale));
    },
    render(renderer, camera, time, refresh) {
      uniform.clock.value = time;
      if (!refresh) return;
      mirror.copy(camera);
      mirror.position.y = 2 * lake.position.y - camera.position.y;
      lake.visible = false;
      renderer.setRenderTarget(surface);
      renderer.render(scene, mirror);
      renderer.setRenderTarget(null);
      lake.visible = true;
    },
  };
}
