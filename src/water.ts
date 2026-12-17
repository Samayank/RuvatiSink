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
  uniform float seconds, switchTime, running, flight;
  uniform vec2 resolution;
  uniform sampler2D under;
  float flowing(float lag) {
    float d=seconds-switchTime-lag;
    return mix(1.-running,running,smoothstep(-.014,.014,d));
  }
`
export function buildWater(base: T.WebGLRenderTarget, impact: T.Vector3) {
  const scene = new T.Scene()
  const uniforms = {
    seconds: { value: 0 },
    switchTime: { value: -3 },
    running: { value: 1 },
    flight: { value: flight },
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

  const stream = new T.Mesh(
    new T.CylinderGeometry(0.064, 0.064, height, 32, 100, true),
    new T.ShaderMaterial({
      uniforms,
      vertexShader:
        shared +
        noise +
        `
        varying float t;
        varying vec3 pos, norm;
        void main(){
          float h=(1.-uv.y)*${height.toFixed(3)};
          float v=sqrt(100.+196.2*h);
          t=(v-10.)/98.1;
          float k=(seconds-t)*22.;
          vec3 xyz=position;
          // Area varies inversely with velocity for constant volumetric flow.
          xyz.xz*=sqrt(10./v)*(.98+.14*noise(vec2(k*3.,uv.x*4.)))*sqrt(flowing(t));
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
          if(flowing(t)<.06)discard;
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
        if(r>1.94 || abs(world.z)>1.84 || ${impact.x < 0 ? 'abs(world.x+2.30)>2.09' : 'abs(world.x)>2.8'})discard;
        float w=flowing(flight+r*.32);
        if(w<.005)discard;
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
        brightness=(.65+.35*sin(40.*t+angle))*flowing(flight+t*life);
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
  return { scene, uniforms }
}
