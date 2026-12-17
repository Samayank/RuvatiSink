import * as T from 'three'
import { photo } from './catalogue'

export type Part = [string, number[], number, number?, boolean?]
export type Orientation = { pitch: number; yaw: number }

// Trace the reflection across the rectangular cavity before sampling the room.
// The environment is projected onto a box, so even a flat panel has parallax.
const fragmentShader = `
varying vec3 point, surface;
uniform sampler2D room;
uniform vec3 eye;
uniform float detail;
vec3 lighting(vec3 p,vec3 r){
 vec3 t=(sign(r)*vec3(500.,360.,440.)-p)/(r+vec3(.00001));
 vec3 q=normalize(p+r*min(t.x,min(t.y,t.z)));
 vec2 coord=vec2(.37+atan(q.z,q.x)/6.2831853,.5+.179*asin(q.y));
 vec3 light=texture2D(room,coord).rgb;
 float l=dot(light,vec3(.299,.587,.114));
 light=mix(vec3(l),light,.26);
 float softbox=1.-smoothstep(.25,.31,abs(q.x-.31*q.y+.15));
 float strip=1.-smoothstep(.008,.013,abs(q.z-.05*q.y-.55));
 light=mix(light,vec3(1.,.99,.98),softbox*.28);
 light+=.5*strip;
 return light;
}
void main(){
 vec3 N=normalize(surface), V=normalize(eye-point);
 vec3 dir=reflect(-V,N);
 vec3 p=point;
 vec3 extent=vec3(166.5,66.,121.5);
 float bounce=1.;
 if(all(lessThanEqual(abs(p.xz),extent.xz+vec2(.8))) && p.y<65. && detail<.5){
   for(int i=0;i<5;i++){
     p=clamp(p,vec3(-166.4,-61.8,-121.4),extent-.1);
     vec3 bounds=vec3(dir.x>0.?extent.x:-extent.x,dir.y>0.?extent.y:-62.,dir.z>0.?extent.z:-extent.z);
     vec3 t=(bounds-p)/(dir+vec3(.00001));
     float hit=min(t.x,min(t.z,t.y));
     p+=dir*hit;
     if(hit==t.y&&dir.y>0.)break;
     if(hit==t.y){
       if(max(abs(p.x),abs(p.z-16.))<28.)bounce*=.34;
       dir.y=-dir.y;
     }else if(hit==t.x)dir.x=-dir.x;
     else dir.z=-dir.z;
     bounce*=.88;
   }
 }
 vec3 c=lighting(p,dir);
 float line=abs(point.x*.003+point.y*.0005+point.z*.002+V.x-.14);
 float glint=exp(-line*21.);
 c=vec3(.058,.07,.086)+c*vec3(.99,1.,1.045)*bounce+glint*.16;
 if(point.y<64.&& (abs(point.x)>169.||abs(point.z)>124.)){
   c*=.55+.39*smoothstep(-65.,22.,point.y);
   c*=1.-.68*exp(-abs(64.-point.y)*.1);
 }
 float edge=1.-smoothstep(.0,1.6,min(abs(abs(point.x)-166.5),abs(abs(point.z)-121.5)));
 if(abs(point.x)<168.&&abs(point.z)<123.&&point.y<64.&&detail<.5){
   float wallEdge=min(abs(abs(point.x)-166.5),abs(abs(point.z)-121.5));
   float seam=abs(N.y)>.7?wallEdge:min(abs(point.y+62.),max(abs(abs(point.x)-166.5),abs(abs(point.z)-121.5)));
   c*=1.-.59*exp(-seam/2.);
   c+=vec3(.55)*exp(-abs(seam-1.9)*1.9);
   if(N.y>.9)c+=vec3(.093,.094,.099);
   else c*=.84;
 } else c*=1.-.15*edge;
 c+=.24*pow(1.-abs(dot(V,N)),3.);
 if(detail>.5)c=mix(c,vec3(1.),.23);
 gl_FragColor=vec4(c,1.);
}`

export async function mirrorViewer(
  canvas: HTMLCanvasElement,
  parts: Part[],
  angle: Orientation,
  cancelled: () => boolean,
) {
  const room = await new T.TextureLoader().loadAsync(photo('loft'))
  if (cancelled()) {
    room.dispose()
    return
  }
  room.wrapS = T.RepeatWrapping
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-260, 260, 260, -260, 1, 4000)
  const eye = new T.Vector3()
  const meshes = parts.map(([, vertices, y, z = 0, tint = true], i) => {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.translate(0, y, z)
    g.computeVertexNormals()
    const m = tint
      ? new T.ShaderMaterial({
          vertexShader: `varying vec3 point,surface;void main(){
       point=position;surface=normal;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
          fragmentShader,
          uniforms: { room: { value: room }, eye: { value: eye }, detail: { value: Number(i >= 3) } },
        })
      : new T.MeshBasicMaterial({ color: 0x241d19 })
    const mesh = new T.Mesh(g, m)
    scene.add(mesh)
    return mesh
  })
  function rotate(x: number, y: number) {
    angle.yaw += x * 0.01
    angle.pitch = T.MathUtils.clamp(angle.pitch + y * 0.008, 0.08, 1.56)
    const { pitch, yaw } = angle
    camera.position
      .set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(1400)
    eye.copy(camera.position)
    camera.lookAt(0, 0, 0)
    renderer.render(scene, camera)
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    const unit = 278 / Math.min(w, h)
    Object.assign(camera, { left: -unit * w, right: unit * w, top: unit * h, bottom: -unit * h })
    camera.updateProjectionMatrix()
    rotate(0, 0)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  return {
    rotate,
    color: () => {},
    dispose() {
      observer.disconnect()
      meshes.forEach((m) => {
        m.geometry.dispose()
        m.material.dispose()
      })
      room.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
