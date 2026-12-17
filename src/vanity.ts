import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { sweep } from './kitchen'

export function buildVanity(wall: T.Texture, green: T.Texture, env: T.Texture) {
  const scene = new T.Scene(),
    tap = new T.Group(),
    cameraShift = new T.Vector2()
  scene.add(tap)
  green.colorSpace = env.colorSpace = T.SRGBColorSpace
  env.mapping = T.EquirectangularReflectionMapping
  scene.environment = env
  scene.environmentIntensity = 0.85
  scene.environmentRotation.y = -1.48
  const sun = new T.DirectionalLight(0xffefdc, 2.05)
  sun.position.set(7, 10, 5)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -8, near: 0.5, far: 28 })
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.normalBias = 0.012
  sun.shadow.bias = -0.00013
  scene.add(sun, new T.HemisphereLight(0xfff4e8, 0xa98467, 0.58))
  const edge = new T.DirectionalLight(0xffecd4, 1.12)
  edge.position.set(-5, 3, -2)
  scene.add(edge)
  function metal(color: number, roughness = 0.19, metalness = 0.96) {
    return new T.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 1.38 })
  }
  const brass = metal(0xffd268, 0.11),
    trim = metal(0xffd885, 0.1),
    ceramic = metal(0xfff9ed, 0.24, 0.055),
    side = metal(0xded6c9, 0.36, 0.04),
    dark = metal(0x271c14, 0.55, 0.19),
    oak = metal(0x603822, 0.52, 0.08),
    linen = metal(0xe6cfad, 0.96, 0.01)
  brass.envMapIntensity = 2.0
  const mica = new T.MeshPhysicalMaterial({
    map: green,
    roughness: 0.33,
    metalness: 0.11,
    clearcoat: 0.42,
    clearcoatRoughness: 0.25,
  })
  // Broad bands of light from the right-hand window across the cabinet fronts.
  for (const m of [brass, trim, mica, side, ceramic]) {
    m.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 cabinetPoint;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n cabinetPoint=(modelMatrix*vec4(position,1.)).xyz;',
        )
      shader.fragmentShader =
        'varying vec3 cabinetPoint;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
       float band=cabinetPoint.x-1.39*cabinetPoint.y+.18*cabinetPoint.z;
       float sunshine=.36*exp(-abs(band+3.)*1.2)+.53*exp(-abs(band+1.6)*1.9)+.18*exp(-abs(band+7.)*2.);
       outgoingLight*=vec3(.83,.85,.87)+sunshine*vec3(1.2,1.,.72);
       float glint=abs(cabinetPoint.x+1.34+3.*normalize(cameraPosition-cabinetPoint).x);
       outgoingLight+=vec3(1.,.64,.17)*metalness*metalness*(.75*exp(-glint*2.)+.36*exp(-abs(glint-3.1)*2.5));
       #include <opaque_fragment>
     `,
        )
    }
  }
  function add(
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = scene,
  ) {
    const mesh = new T.Mesh(g, m)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  function box(
    w: number,
    h: number,
    d: number,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = scene,
    r = 0.021,
  ) {
    return add(new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z, parent)
  }
  function round(
    r: number,
    h: number,
    m: T.Material,
    x: number,
    y: number,
    z: number,
    parent: T.Object3D = scene,
  ) {
    return add(new T.CylinderGeometry(r, r, h, 48), m, x, y, z, parent)
  }
  // Anchor the baseboard and mirror to the cabinet as the viewport changes.
  const backdrop = add(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: { wall: { value: wall }, shift: { value: cameraShift } },
      vertexShader: `varying vec2 coord;
    void main(){
      vec4 base=projectionMatrix*viewMatrix*vec4(0.,0.,-1.4,1.);
      vec2 offset=position.xy-base.xy/base.w;
      float scale=base.w/projectionMatrix[1][1]/11.68;
      coord=vec2(.708,.144)+offset*scale*vec2(projectionMatrix[1][1]/projectionMatrix[0][0]/1.7778,1.);
      gl_Position=vec4(position.xy,1.,1.);
    }`,
      fragmentShader: `varying vec2 coord;uniform sampler2D wall;uniform vec2 shift;
    void main(){
      vec2 q=coord+shift;
      if(q.x>.84)q.x=.84+.158*(1.-exp(-6.3*(q.x-.84)));
      // Extend the cropped mirror's circular frame on tall screens.
      float upper=q.y;
      if(upper>.98){
        vec2 radius=vec2((q.x-.717)*1.7778,upper-1.146);
        float dist=length(radius);
        float innerX=clamp(q.x,.597,.837);
        vec2 arc=vec2(.717,.877)+vec2(0.,.269-dist);
        vec3 reflected=texture2D(wall,vec2(innerX,.997)).rgb;
        vec3 frame=texture2D(wall,arc).rgb;
        vec2 plaster=vec2(q.x,.77-.45*mod(upper-.98,.5));
        vec3 surface=texture2D(wall,plaster).rgb;
        vec3 extension=mix(reflected,frame,smoothstep(.25,.263,dist));
        extension=mix(extension,surface,smoothstep(.28,.325,dist));
        vec3 orig=texture2D(wall,vec2(q.x,min(upper,.999))).rgb;
        vec3 c=mix(orig,extension,smoothstep(.98,1.007,upper));
        c*=.99-.67*smoothstep(.0,.39,coord.x-1.);
        c*=1.-.9*smoothstep(.0,.23,upper-1.);
        gl_FragColor=vec4(c,1.);
        return;
      }
      if(q.y<.03)q.y=.03+abs(q.y-.03);
      vec3 c=texture2D(wall,clamp(q,.001,.999)).rgb;
      c*=.99-.67*smoothstep(.0,.39,coord.x-1.);
      c*=1.-.87*smoothstep(.0,.12,-coord.y);
      c*=1.-.72*smoothstep(.0,.14,coord.y-1.);
      vec2 d=max(abs(q-vec2(.68,.42))-vec2(.145,.25),0.);
      c*=1.-.73*exp(-length(d)*20.);
      gl_FragColor=vec4(c,1.);
    }`,
    }),
    0,
    0,
    0,
  )
  backdrop.castShadow = backdrop.receiveShadow = backdrop.frustumCulled = false
  backdrop.renderOrder = -20
  function shadow(w: number, d: number, x: number, z: number, opacity: number) {
    const s = add(
      new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { strength: { value: opacity } },
        vertexShader: `varying vec2 v;void main(){v=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 v;uniform float strength;void main(){gl_FragColor=vec4(.042,.021,.01,strength*(1.-smoothstep(.18,.99,length(v))));}`,
      }),
      x,
      0.002,
      z,
    )
    s.castShadow = false
  }
  shadow(11, 7, -0.6, 0, 0.93)
  for (const x of [-2.84, 2.84])
    for (const z of [-1.46, 1.46]) {
      shadow(0.97, 0.69, x, z, 0.95)
      add(new T.CylinderGeometry(0.108, 0.049, 0.96, 4).rotateY(Math.PI / 4), brass, x, 0.5, z)
      round(0.062, 0.045, dark, x, 0.025, z)
      box(0.35, 0.15, 0.22, brass, x - Math.sign(x) * 0.085, 0.855, z)
      box(0.56, 0.07, 0.095, brass, x - Math.sign(x) * 0.22, 0.697, z).rotation.z = -Math.sign(x) * 0.51
    }
  box(6.08, 0.16, 3.41, dark, 0, 0.97, 0)
  box(6.1, 0.052, 3.46, brass, 0, 0.913, 0)
  for (const x of [-2.97, 2.97]) box(0.15, 5.19, 3.36, side, x, 3.61, -0.06)
  box(5.82, 5.13, 0.11, oak, 0, 3.61, -1.65)
  box(0.09, 3.9, 3.13, oak, -0.01, 2.94, -0.06)
  box(2.9, 0.1, 3.21, oak, 1.45, 2.88, -0.055)
  for (const [x, y, z] of [
    [1.45, 1.2, 0.55],
    [1.45, 1.51, 0.53],
    [1.45, 1.82, 0.58],
    [1.45, 3.09, 0.5],
    [1.45, 3.4, 0.57],
  ]) {
    box(2.19, 0.31, 1.65, linen, x, y, z, scene, 0.148)
    box(2.12, 0.025, 1.6, side, x, y - 0.056, z + 0.04)
  }
  // Use cabinet coordinates for the texture so veining continues across panel gaps.
  function panel(x: number, y: number, w: number, h: number, parent: T.Group, offset = 0) {
    const face = box(w, h, 0.155, mica, x - offset, y, 1.72, parent, 0.018)
    const { uv, position: p } = face.geometry.attributes
    for (let i = 0; i < p.count; i++)
      uv.setXY(i, (x + p.getX(i)) / 6.12 + 0.5, (y + p.getY(i) - 0.8) / 5.62)
  }
  panel(0, 5.57, 6.06, 1.265, tap)
  box(6.062, 0.265, 0.165, brass, 0, 4.788, 1.716, tap)
  box(6.062, 0.023, 0.17, trim, 0, 4.92, 1.716, tap)
  const drawers = [new T.Group(), new T.Group()]
  for (const [i, drawer] of drawers.entries()) {
    const y = 1.855 + i * 1.876
    tap.add(drawer)
    panel(-1.55, y, 2.96, 1.809, drawer)
    box(2.96, 0.101, 0.166, brass, -1.55, y + 0.869, 1.72, drawer)
    box(2.78, 0.1, 2.96, oak, -1.46, y - 0.7, 0.17, drawer)
    for (const x of [-2.81, -0.11]) box(0.088, 1.25, 2.95, oak, x, y - 0.08, 0.17, drawer)
    box(2.78, 1.26, 0.085, oak, -1.46, y - 0.08, -1.3, drawer)
    for (let j = 0; j < 3; j++)
      round(0.423, 2.43, linen, -2.36 + j * 0.9, y - 0.22, 0.17, drawer).rotation.x = Math.PI / 2
  }
  const door = new T.Group()
  door.position.set(3.03, 0, 1.8)
  const pivot = new T.Group()
  pivot.position.z = -1.8
  door.add(pivot)
  tap.add(door)
  panel(1.55, 2.79, 2.96, 3.687, pivot, 3.03)
  box(0.116, 3.69, 0.18, brass, -3.03, 2.79, 1.713, pivot)
  box(0.022, 3.69, 0.18, trim, -3.09, 2.79, 1.72, pivot)
  // Porcelain deck, rolled inside edge and inset wash basin.
  const deck = new T.Shape()
    .moveTo(-3.2, -1.94)
    .lineTo(3.2, -1.94)
    .lineTo(3.2, 1.94)
    .lineTo(-3.2, 1.94)
    .closePath()
  deck.holes.push(
    new T.Path()
      .moveTo(-2.32, -1.48)
      .lineTo(2.32, -1.48)
      .lineTo(2.32, 0.94)
      .lineTo(-2.32, 0.94)
      .closePath(),
  )
  add(
    new T.ExtrudeGeometry(deck, {
      depth: 0.256,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 4,
    }).rotateX(-Math.PI / 2),
    ceramic,
    0,
    6.24,
    0,
  )
  ceramic.side = T.DoubleSide
  add(
    sweep([
      [2.44, 1.33, 0.32, 6.523],
      [2.27, 1.16, 0.27, 6.523],
      [2.21, 1.1, 0.25, 6.5],
      [2.16, 1.05, 0.24, 6.44],
      [2.02, 0.91, 0.28, 5.87],
      [1.92, 0.81, 0.29, 5.76],
      [1.78, 0.67, 0.28, 5.72],
    ]),
    ceramic,
    0,
    0,
    0.27,
  )
  box(3.85, 0.09, 1.53, ceramic, 0, 5.68, 0.27)
  round(0.18, 0.027, trim, 0, 5.74, 0)
  for (const [r, y, h] of [
    [0.23, 6.55, 0.058],
    [0.167, 7.05, 1.0],
    [0.151, 7.57, 0.021],
    [0.17, 7.66, 0.148],
  ])
    round(r, h, brass, 0, y, -1.38)
  box(0.205, 0.094, 1.07, brass, 0, 7.35, -0.79, scene, 0.043)
  round(0.088, 0.078, trim, 0, 7.285, -0.32)
  box(0.132, 0.048, 0.76, trim, 0, 7.72, -1.03)
  const amber = metal(0x78330e, 0.18, 0.18)
  round(0.237, 0.92, amber, 2.28, 6.99, -1.3)
  round(0.239, 0.42, linen, 2.28, 6.983, -1.3)
  round(0.137, 0.148, brass, 2.28, 7.52, -1.3)
  round(0.057, 0.172, dark, 2.28, 7.664, -1.3)
  box(0.4, 0.048, 0.09, dark, 2.15, 7.755, -1.3)
  return {
    scene,
    tap,
    cameraShift,
    impact: null,
    update(t: number) {
      drawers[0].position.z = t * 0.78
      drawers[1].position.z = t * 1.43
      door.rotation.y = t * 1.39
    },
  }
}
