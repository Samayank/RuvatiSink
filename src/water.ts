import * as T from 'three'
import { floorLevel, outlet } from './kitchen'

// World units are decimetres. The same flight time drives the jet, droplets and ring fronts.
const gravity = 98.1
const speed = 10
const height = outlet - floorLevel
export const flight = (Math.sqrt(speed * speed + 2 * gravity * height) - speed) / gravity
const noise = `
  float random2(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float noise(vec2 p){
    vec2 f=fract(p),q=floor(p);
    f=f*f*(3.-2.*f);
    return mix(mix(random2(q),random2(q+vec2(1,0)),f.x),mix(random2(q+vec2(0,1)),random2(q+1.),f.x),f.y);
  }
`
const shared = `
  uniform float seconds,divider;
  uniform vec2 resolution;
  uniform sampler2D under;
`
export function buildWater(base: T.WebGLRenderTarget, impact: T.Vector3, duo: boolean) {
  const scene = new T.Scene()
  const uniforms = {
    seconds: { value: 0 },
    divider: { value: 0 },
    resolution: { value: new T.Vector2() },
    under: { value: base.texture },
    zMap: { value: base.depthTexture },
  }
  // A cached colour and depth pass preserves real sink occlusion while only the water moves.
  const copy = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthFunc: T.AlwaysDepth,
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 st;uniform sampler2D under,zMap;
      void main(){gl_FragColor=texture2D(under,st);gl_FragDepth=texture2D(zMap,st).x;}`,
    }),
  )
  copy.frustumCulled = false
  copy.renderOrder = -10
  scene.add(copy)

  const segments = 100
  const jet = new T.CylinderGeometry(0.064, 0.064, height, 32, segments, true)
  const offset = new T.BufferAttribute(new Float32Array(jet.attributes.position.count * 2), 2).setUsage(
    T.DynamicDrawUsage,
  )
  jet.setAttribute('trail', offset)
  const stream = new T.Mesh(
    jet,
    new T.ShaderMaterial({
      uniforms,
      vertexShader:
        shared +
        noise +
        `
        attribute vec2 trail; varying float t;
        varying vec3 pos, norm;
        void main(){
          float h=(1.-uv.y)*${height.toFixed(3)};
          float v=sqrt(100.+196.2*h);
          t=(v-10.)/98.1;
          float k=(seconds-t)*22.;
          vec3 xyz=position;
          // Area varies inversely with velocity for constant volumetric flow.
          xyz.xz*=sqrt(10./v)*(.98+.14*noise(vec2(k*3.,uv.x*4.)));
          xyz.xz+=trail;
          xyz.xz+=(vec2(noise(vec2(k,3.)),noise(vec2(k,4.)))-.5)*h*.004;
          pos=(modelMatrix*vec4(xyz,1.)).xyz;
          norm=normal;
          gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
        }`,
      fragmentShader:
        shared +
        noise +
        `
        varying float t;
        varying vec3 pos,norm;
        void main(){
          if(divider>.5 && pos.y<.019)discard;
          float k=(seconds-t)*32.;
          vec3 V=normalize(cameraPosition-pos);
          float u=dot(norm,normalize(vec3(V.z,0.,-V.x)));
          float a=noise(vec2(u*4.6,k*2.));
          float b=noise(vec2(u*8.+a*2.,k*5.));
          vec3 N=normalize(norm+vec3(a-.5,b-.5,a*b-.25)*(.075+t*.9));
          float rim=pow(1.-max(0.,dot(V,N)),2.);
          vec3 R=reflect(-V,N);
          vec2 coord=gl_FragCoord.xy/resolution;
          vec3 behind=texture2D(under,coord+vec2(-u*.027+.012*(a-.5),.028*(b-.5))).rgb;
          float shine=pow(abs(R.x),14.)*.52+pow(abs(R.z),34.)*.5+pow(abs(R.y),14.)*.8;
          float streak=pow(max(0.,1.-abs(u-.24+.28*(a-.5))*2.),9.);
          vec3 glass=behind*.63+vec3(1.,.88,.73)*(.10+rim*.66+shine+streak*.46+.56*b*b*b);
          gl_FragColor=vec4(glass,1.);
        }`,
    }),
  )
  stream.position.copy(impact)
  stream.position.y += height * 0.5
  scene.add(stream)

  // Distort the reflected highlights with overlapping, radially propagating capillary waves.
  const film = new T.Mesh(
    new T.PlaneGeometry(4.4, 4.4).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 local;varying vec3 world;
      void main(){local=position.xz;world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
      fragmentShader:
        shared +
        noise +
        `
      varying vec2 local; varying vec3 world;
      void main(){
        float r=length(local);
        if(r>1.94 || abs(world.z)>1.84 || ${duo ? '(divider>.5?abs(world.x)>.16:abs(world.x-sign(world.x-local.x)*2.3)>2.135)' : 'abs(world.x)>2.8'})discard;
        float w=1.;
        vec2 radial=local/max(.001,r);
        float drift=noise(local*6.+radial*3.-seconds*1.5);
        float jitter=noise(local*22.-radial*seconds*5.);
        float wave=r*38.-seconds*16.+drift*1.4;
        float atten=exp(-1.9*r);
        float slope=sin(wave)*.85+cos(wave*1.46+jitter)*.42+sin(wave*2.3+drift*4.)*.27;
        vec2 grad=radial*slope*.129*sqrt(atten)+(vec2(drift,jitter)-.5)*.23*atten;
        vec3 N=normalize(vec3(grad.x,1.,grad.y));
        vec3 R=reflect(normalize(world-cameraPosition),N);
        float glint=exp(-abs(R.y-.66)*33.)*.43+pow(max(0.,dot(R,normalize(vec3(.46,.68,-.6)))),45.)*.94;
        float sparkle=pow(max(0.,1.-abs(R.x-.37)*2.9),13.);
        vec3 col=texture2D(under,gl_FragCoord.xy/resolution+grad*.027).rgb;
        float ring=(glint*.63+sparkle*.48)*(.38+.79*jitter);
        float foam=(.35+drift+jitter)*exp(-r*8.)+smoothstep(.72,.95,jitter)*exp(-r*2.2)*1.3;
        float light=exp(-abs(local.x)*16.)*exp(-r*1.9)*(.62+.68*slope);
        col=col*(.86+.12*slope)+vec3(1.,.84,.63)*(ring+.021+.039*slope+foam+light);
        float edge=1.-smoothstep(.23,1.62,r+.18*drift);
        gl_FragColor=vec4(col,w*edge*smoothstep(0.,.25,1.84-abs(world.z)));
      }`,
    }),
  )
  film.position.copy(impact)
  film.position.y += 0.008
  film.renderOrder = 1
  scene.add(film)

  const count = 185
  const geometry = new T.BufferGeometry()
  const seeds = new Float32Array(count * 3)
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random()
  geometry.setAttribute('position', new T.BufferAttribute(seeds, 3))
  const spray = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader:
        shared +
        `
      varying float brightness;
      void main(){
        float h=.02+.51*pow(position.x,3.);
        float life=2.*sqrt(2.*h/98.1);
        float t=fract(seconds/life+position.y);
        float angle=position.z*6.283185;
        float distance=.035+life*t*(1.42+3.52*position.y);
        vec3 p=vec3(cos(angle)*distance,.019+4.*h*t*(1.-t),sin(angle)*distance);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp(resolution.y*(.00155+.003*position.y)*(1.-.36*t),1.,5.);
        brightness=.65+.35*sin(40.*t+angle);
      }`,
      fragmentShader: `varying float brightness;
      void main(){float radius=length(gl_PointCoord-.5);
      gl_FragColor=vec4(1.,.89,.72,brightness*(1.-smoothstep(.16,.5,radius)));}`,
    }),
  )
  spray.position.copy(impact)
  spray.frustumCulled = false
  spray.renderOrder = 2
  scene.add(spray)
  // Trace the parcels released during the last fall time. Their horizontal
  // momentum follows the spout while gravity accelerates them downwards.
  const history = [{ time: -1, x: impact.x, z: impact.z, vx: 0, vz: 0 }]
  const ages = Array.from(
    { length: segments + 1 },
    (_, i) => (Math.sqrt(speed * speed + (2 * gravity * height * i) / segments) - speed) / gravity,
  )
  let movingUntil = 0
  function advance(time: number) {
    uniforms.seconds.value = time
    if (!duo) return
    const last = history[history.length - 1]
    const dt = Math.max(0.001, time - last.time)
    const vx = (impact.x - last.x) / dt,
      vz = (impact.z - last.z) / dt
    if (vx || vz) movingUntil = time + flight + 0.04
    history.push({ time, x: impact.x, z: impact.z, vx, vz })
    while (history.length > 2 && history[1].time < time - flight) history.shift()
    if (movingUntil < 0) return
    if (time > movingUntil) movingUntil = -1
    stream.position.x = impact.x
    stream.position.z = impact.z
    let cursor = history.length - 1,
      divider = false
    const step = height / segments
    for (let i = 0; i <= segments; i++) {
      const age = ages[i],
        emitted = time - age
      while (cursor > 0 && history[cursor - 1].time > emitted) cursor--
      const a = history[Math.max(0, cursor - 1)],
        b = history[cursor]
      const lerp = (emitted - a.time) / Math.max(0.00001, b.time - a.time)
      const momentum = age * 0.54
      const x = T.MathUtils.lerp(a.x + a.vx * momentum, b.x + b.vx * momentum, lerp)
      const z = T.MathUtils.lerp(a.z + a.vz * momentum, b.z + b.vz * momentum, lerp)
      for (let j = 0; j <= 32; j++) offset.setXY(i * 33 + j, x - impact.x, z - impact.z)
      if (i === Math.round((outlet - 0.021) / step) && Math.abs(x) < 0.165) divider = true
      if ((divider && i === Math.round((outlet - 0.021) / step)) || (!divider && i === segments)) {
        film.position.set(x, (divider ? 0.021 : floorLevel) + 0.008, z)
        spray.position.copy(film.position)
      }
    }
    uniforms.divider.value = Number(divider)
    offset.needsUpdate = true
  }
  return { scene, uniforms, advance }
}
