import * as T from 'three'

export const floorLevel = -1.52
export const outlet = 1.94
const vertexShader = `
  varying vec3 p, n;
  void main() {
    p=(modelMatrix*vec4(position,1.)).xyz;
    n=normalize(mat3(modelMatrix)*normal);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`
const common = `
  varying vec3 p,n;
  float beam(float x,float w){ return exp(-abs(x)/w); }
  float grain(vec2 q){ return fract(52.982*fract(dot(floor(q),vec2(.06711,.005839))))-.5; }
  // Warm rectangular softboxes and the low, dark line of the far wall.
  float room(vec3 r,float w){
    return .22 + .13*r.y + .34*beam(r.y-.76,w*5.) + .75*beam(r.x+.62,w*2.)
      + .94*beam(r.x-.4,w) + .92*beam(r.y+.18,w*.55)
      + .55*beam(r.z-.6,w*2.) + .83*beam(r.z+.68,w*.5);
  }
`
const brass =
  common +
  `
  void main(){
    vec3 N=normalize(n), V=normalize(cameraPosition-p);
    vec3 R=reflect(-V,N);
    float a=dot(R,normalize(vec3(.86,.30,.45)));
    float windowLight=dot(R,normalize(vec3(-.43,.6,.67)));
    float shine=.12+.18*smoothstep(-.1,.32,R.y)+.31*beam(R.x+.65,.32);
    shine+=.86*smoothstep(.57,.93,a)+.38*beam(a-.84,.09);
    shine+=1.6*pow(max(0.,windowLight),7.)+.94*beam(R.x+.8,.08);
    shine+=.72*beam(R.y-.89,.13)+.34*beam(R.y+.18,.07);
    float edge=pow(1.-max(0.,dot(N,V)),3.);
    vec3 c=vec3(.84,.59,.34)*shine+.1*vec3(.7,.4,.2);
    c+=vec3(.5,.53,.6)*max(0.,shine-1.)+.49*edge;
    c+=.054*grain(vec2((p.x+p.z)*12.,p.y*1200.));
    c*=.71+.29*smoothstep(0.,.20,p.y);
    gl_FragColor=vec4(c,1.);
  }
`
const steel =
  common +
  `
  uniform float tint; uniform bool duo;
  void main(){
    vec3 N=normalize(n), V=normalize(cameraPosition-p),R=reflect(-V,N);
    float rim=smoothstep(-.035,.012,p.y);
    vec2 d=duo?vec2(2.14,1.96)-abs(vec2(abs(p.x)-2.30,p.z)):vec2(2.94,1.96)-abs(p.xz);
    float nearest=min(d.x,d.y);
    float edge=smoothstep(.045,.3,nearest);
    float horizon=pow(1.-clamp(dot(N,V),0.,1.),2.);
    float windowX=p.x-.8*V.x+.33*p.z;
    float light=beam(windowX+.93,.32)+.45*beam(windowX-1.45,.75);
    float bend=pow(1.-abs(abs(N.y)*2.-1.),2.);
    float polish=room(R,.085);
    float base=.072+.088*polish+.074*horizon+.068*light;
    float wall=1.-abs(N.y);
    base+=.105*light*wall;
    base*=.76+.24*max(edge,wall);
    base+=rim*(.038+.158*polish+.14*beam(windowX-.86,.9));
    base+=.37*bend*(polish+.32)+.28*bend*light;
    float brushed=grain(vec2((p.x+p.z)*6.,(p.y+(p.z*.89+p.x*.13)*N.y)*850.));
    base+=brushed*.018+grain(gl_FragCoord.xy)*.013;
    float seam=min(abs(p.y+1.46),abs(nearest-.024));
    base+=.04*beam(seam,.026);
    vec3 c=vec3(.97,.952,.958)*base*.84;
    c+=vec3(.18,.098,.034)*(light+.6*rim)*(.37+base);
    c+=vec3(.42,.28,.14)*beam(p.x-.39,.13)*.27*max(0.,N.y);
    if(duo){
      vec3 r=normalize(R+p*.18);
      float strip=beam(r.x+.24,.24)+.8*beam(r.z+.56,.14)+.52*beam(r.x-.6,.09);
      float gleam=.263+.16*room(r,.085)+.212*strip+.18*horizon;
      gleam+=.13*beam(p.x+.35*p.z-2.0*V.x-1.75,.44)+.07*light+.15*rim+.12*beam(seam,.022)+.32*bend;
      gleam*=.67+.33*smoothstep(0.,.57,min(max(nearest,wall),max(abs(p.y+1.52),abs(N.y))));
      gleam+=.033*brushed+.019*grain(gl_FragCoord.xy);
      c=vec3(1.04,1.,.95)*gleam+vec3(.064,.03,.012)*light;
    }
    gl_FragColor=vec4(c*tint,1.);
  }
`
const marble =
  common +
  `
  uniform sampler2D stone;
  void main(){
    vec3 N=normalize(n),V=normalize(cameraPosition-p);
    vec2 q=vec2(p.x,p.z+p.y);
    vec3 c=texture2D(stone,q*.088+.5).rgb;
    float shine=beam(p.x-2.89+.36*p.z,.98);
    float ambient=.75+.95*smoothstep(-4.,3.5,p.x);
    c*=ambient;
    c+=vec3(.26,.177,.105)*shine*max(0.,N.y);
    float line=abs(p.x-.52*p.z-1.43);
    c+=vec3(.19,.109,.036)*beam(line,.17)*smoothstep(2.,2.9,p.z);
    c+=vec3(.28,.15,.06)*beam(p.x-2.45,.15)*smoothstep(2.,2.9,-p.z);
    c*=1.-.87*beam(length(p.xz-vec2(2.42,-2.5))-.22,.32);
    c*=.88+.12*dot(N,V);
    c+=.17*pow(max(0.,4.*N.y*(1.-N.y)),2.);
    gl_FragColor=vec4(c,1.);
  }
`

// Sweep a continuous rounded rectangle through the rolled lip, walls and bowl radius.
// Track dimensions as half-width, half-depth, corner radius and elevation.
type Ring = [number, number, number, number]
export function sweep(rows: Ring[]) {
  const points: number[] = [],
    indices: number[] = [],
    normals: number[] = []
  const slices = 12,
    count = (slices + 1) * 4
  rows.forEach(([x, z, r, y], row) => {
    const before = rows[Math.max(0, row - 1)],
      after = rows[Math.min(rows.length - 1, row + 1)]
    const profile = new T.Vector2(after[3] - before[3], before[0] - after[0]).normalize()
    for (let corner = 0; corner < 4; corner++) {
      const sx = corner === 0 || corner === 3 ? 1 : -1,
        sz = corner < 2 ? 1 : -1
      for (let j = 0; j <= slices; j++) {
        const a = ((corner + j / slices) * Math.PI) / 2
        normals.push(profile.x * Math.cos(a), profile.y, profile.x * Math.sin(a))
        const i = points.length / 3
        points.push((x - r) * sx + r * Math.cos(a), y, (z - r) * sz + r * Math.sin(a))
        if (row) {
          const next = row * count + ((i + 1) % count)
          indices.push(i - count, i, next - count, next - count, i, next)
        }
      }
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setIndex(indices)
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  return geo
}

export function buildKitchen(wall: T.Texture, stone: T.Texture, duo: boolean) {
  const impact = new T.Vector3(duo ? -1.79 : 0.39, floorLevel, -0.79)
  const scene = new T.Scene(),
    tap = new T.Group()
  scene.add(tap)
  const cameraShift = new T.Vector2()
  const backdrop = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: `varying vec2 coord;uniform sampler2D wall;uniform vec2 shift;
      void main(){gl_FragColor=texture2D(wall,.95*coord+.025+shift);}`,
    uniforms: { wall: { value: wall }, shift: { value: cameraShift } },
  })
  function add(
    geometry: T.BufferGeometry,
    material: T.Material,
    x = 0,
    y = 0,
    z = 0,
    parent: T.Object3D = scene,
  ) {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const background = add(new T.PlaneGeometry(2, 2), backdrop)
  background.renderOrder = -100
  background.frustumCulled = false
  const metal = (tint = 1) =>
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader: steel,
      uniforms: { tint: { value: tint }, duo: { value: duo } },
      side: T.DoubleSide,
    })
  const dark = metal(0.24),
    trim = metal(duo ? 1.16 : 1.52),
    basin = metal()
  const gold = new T.ShaderMaterial({
    vertexShader,
    fragmentShader: duo ? brass.replace('vec3(.84,.59,.34)', 'vec3(.79,.75,.7)') : brass,
  })
  const slab = new T.ShaderMaterial({
    vertexShader,
    fragmentShader: duo ? marble.replace('2.42,-2.5', '0.,-2.5').replace('p.x-2.45', 'p.x') : marble,
    uniforms: { stone: { value: stone } },
    side: T.DoubleSide,
  })
  const surface = new T.Shape()
  surface.moveTo(-19, -2.94).lineTo(19, -2.94).lineTo(19, 3.66).lineTo(-19, 3.66).closePath()
  const cutout = new T.Path()
  const edge = duo ? 4.52 : 3
  cutout.moveTo(-edge, -2.01).lineTo(edge, -2.01).lineTo(edge, 2.01).lineTo(-edge, 2.01).closePath()
  surface.holes.push(cutout)
  add(
    new T.ExtrudeGeometry(surface, {
      depth: 10,
      bevelSize: 0.017,
      bevelThickness: 0.017,
      bevelSegments: 3,
    }).rotateX(-Math.PI / 2),
    slab,
    0,
    -10.018,
    0,
  )
  // Equal offsets at each elevation keep all four planes vertical.
  const half = duo ? 2.14 : 2.94
  for (const centerX of duo ? [-2.3, 2.3] : [0]) {
    const rings: Ring[] = [
      [0.16, 0.16, 0.035, -0.014],
      [0.16, 0.16, 0.035, 0.01],
      [0.155, 0.155, 0.03, 0.017],
      [0.146, 0.146, 0.03, 0.021],
      [0.018, 0.018, 0.035, 0.021],
      [0.006, 0.006, 0.032, 0.016],
      [0, 0, 0.03, 0.002],
      [0, 0, 0.03, -0.024],
      [0, 0, 0.03, -1.49],
      [-0.004, -0.004, 0.027, -1.505],
      [-0.014, -0.014, 0.021, -1.516],
      [-0.03, -0.03, 0.016, -1.52],
      [-0.05, -0.05, 0.015, -1.52],
    ]
    add(sweep(rings.map(([x, z, r, y]) => [half + x, 1.96 + z, r, y])), basin, centerX)
    add(new T.PlaneGeometry(2 * half - 0.07, 3.85).rotateX(-Math.PI / 2), basin, centerX, impact.y)
    const dx = centerX,
      dz = 0
    function drain(profile: Ring[], material: T.Material) {
      add(sweep(profile.map(([w, d, r, y]) => [w, w * d, r, y])), material, dx, impact.y, dz)
    }
    drain(
      [
        [0.46, 1, 0.075, 0.001],
        [0.455, 1, 0.07, 0.015],
        [0.445, 1, 0.068, 0.023],
        [0.365, 1, 0.06, 0.023],
        [0.345, 1, 0.05, 0.013],
        [0.34, 1, 0.05, 0.001],
      ],
      trim,
    )
    add(new T.BoxGeometry(0.693, 0.012, 0.69), dark, dx, impact.y + 0.007, dz)
    for (const w of [0.28, 0.2, 0.118]) {
      drain(
        [
          [w, 1, 0.026, 0.014],
          [w, 1, 0.026, 0.028],
          [w - 0.027, 1, 0.018, 0.031],
          [w - 0.03, 1, 0.016, 0.015],
        ],
        trim,
      )
    }
    for (const sign of [-1, 1]) {
      const span = add(new T.BoxGeometry(0.82, 0.019, 0.026), trim, dx, impact.y + 0.024, dz)
      span.rotation.y = (sign * Math.PI) / 4
    }
  }
  // Tapered mixer body, cartridge, lever, bent tubular spout and aerator.
  function cylinder(r: number, h: number, x: number, y: number, z: number, material: T.Material = gold) {
    return add(new T.CylinderGeometry(r, r, h, 96), material, x, y, z, tap)
  }
  const x = duo ? 0 : 2.42,
    z = -2.5
  cylinder(0.23, 0.046, x, 0.022, z)
  cylinder(0.203, 0.045, x, 0.059, z)
  cylinder(0.176, 1.13, x, 0.64, z)
  cylinder(0.155, 0.019, x, 1.213, z, dark)
  cylinder(0.153, 0.075, x, 1.255, z)
  const neck = new T.Group()
  neck.position.set(x, 0, z)
  const fixed = tap.children.length
  const spout = new T.CurvePath<T.Vector3>()
  const start = new T.Vector3(x, 1.29, z),
    left = new T.Vector3(x, 2.19, z),
    right = new T.Vector3(impact.x, 2.19, impact.z)
  spout.add(new T.LineCurve3(start, left))
  const center = left.clone().lerp(right, 0.5)
  const radius = 0.94
  const up = new T.Vector3(0, radius * 0.55228475, 0)
  const top = center.clone().add(new T.Vector3(0, radius, 0))
  const tangent = right.clone().sub(center).multiplyScalar(0.55228475)
  spout.add(new T.CubicBezierCurve3(left, left.clone().add(up), top.clone().sub(tangent), top))
  spout.add(new T.CubicBezierCurve3(top, top.clone().add(tangent), right.clone().add(up), right))
  spout.add(new T.LineCurve3(right, new T.Vector3(impact.x, outlet + 0.035, impact.z)))
  add(new T.TubeGeometry(spout, 144, 0.112, 40, false), gold, 0, 0, 0, tap)
  cylinder(0.116, 0.212, impact.x, outlet + 0.11, impact.z)
  cylinder(0.113, 0.012, impact.x, outlet + 0.223, impact.z, dark)
  cylinder(0.092, 0.018, impact.x, outlet, impact.z, dark)
  // Swivel only the neck and aerator. The cartridge stays fixed to the counter.
  for (const part of tap.children.slice(fixed)) {
    part.position.sub(neck.position)
    neck.add(part)
  }
  tap.add(neck)
  const rest = impact.clone().sub(neck.position)
  const sweepAngle = duo ? 2 * Math.atan2(-rest.x, rest.z) : 0
  for (const [offset, r, w] of [
    [0.19, 0.15, 0.32],
    [0.354, 0.145, 0.012],
    [0.5, 0.166, 0.28],
    [0.643, 0.151, 0.01],
  ]) {
    cylinder(r, w, x + offset, 0.56, z, offset === 0.354 ? dark : gold).rotation.z = Math.PI / 2
  }
  const handle = new T.Group()
  handle.position.set(x + 0.535, 0.56, z)
  tap.add(handle)
  add(new T.CylinderGeometry(0.036, 0.036, 0.62, 36), gold, 0, 0.43, 0, handle)
  add(new T.SphereGeometry(0.036, 20, 12), gold, 0, 0.74, 0, handle)
  return {
    scene,
    tap,
    impact,
    cameraShift,
    update: (lever: number) => {
      handle.rotation.x = 0.48
      neck.rotation.y = sweepAngle * lever
      impact.copy(rest).applyQuaternion(neck.quaternion).add(neck.position)
    },
  }
}
