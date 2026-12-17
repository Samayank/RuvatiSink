import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import {
  DirectionalLight,
  ExtrudeGeometry,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  Scene,
  Shape,
  Vector2,
  WebGLRenderer,
} from 'three'
import regions from './regions.json'
import cities from './cities.json'

// Use the same projection for the illuminated points, accessible SVG hit targets and WebGL relief.
const angle = 0.47
const squash = Math.cos(angle)
const paths = regions.map((r) =>
  r.polygons.map((p) => 'M' + p.map(([x, y]) => x + ',' + -y).join('L') + 'Z').join(''),
)
const offsets: Record<string, [number, number]> = {
  Delhi: [12, 4],
  Rohtak: [-12, -3],
  Chandigarh: [0, -6],
}
function marker(city: (typeof cities)[number]) {
  const [dx, dy] = offsets[city.name] || [0, 0]
  return { left: (260 + city.x + dx) / 5.2 + '%', top: (260 - city.y * squash + dy) / 5.2 + '%' }
}
export default function Relief({
  selected,
  select,
}: {
  selected: string
  select: (city: string) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [rendered, setRendered] = useState(false)
  const [region, setRegion] = useState<number | null>(null)
  const reduce = useReducedMotion()
  const [hover, setHover] = useState('')
  const current = cities.find((c) => c.name === (hover || selected))
  useEffect(() => {
    const element = canvas.current!
    let renderer: WebGLRenderer
    if (!element.getContext('webgl2', { alpha: true, antialias: true })) return
    try {
      renderer = new WebGLRenderer({ canvas: element, antialias: true, alpha: true })
    } catch {
      return
    }
    const scene = new Scene()
    const camera = new OrthographicCamera(-260, 260, 260, -260, 0.1, 1600)
    camera.position.z = 700
    const bronze = new MeshStandardMaterial({ color: 0xb48752, metalness: 0.34, roughness: 0.64 })
    const stone = new MeshStandardMaterial({ color: 0x51483f, metalness: 0.18, roughness: 0.82 })
    const edge = new MeshStandardMaterial({ color: 0x614123, metalness: 0.2 })
    const meshes = regions.map((r) => {
      const shapes = r.polygons.map((poly) => new Shape(poly.map(([x, y]) => new Vector2(x, y))))
      const geometry = new ExtrudeGeometry(shapes, { depth: 14, bevelEnabled: false })
      geometry.translate(0, 0, -14)
      const mesh = new Mesh(geometry, [r.active ? bronze : stone, edge])
      mesh.rotation.x = angle
      scene.add(mesh)
      return mesh
    })
    const key = new DirectionalLight(0xffedd4, 2.4)
    key.position.set(-230, 310, 400)
    scene.add(key, new HemisphereLight(0xfff7ea, 0xb79a88, 1.8))
    const render = () => {
      const side = element.clientWidth
      if (!side) return
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.setSize(side, side, false)
      renderer.render(scene, camera)
      setRendered(true)
    }
    const observer = new ResizeObserver(render)
    const lost = () => setRendered(false)
    element.addEventListener('webglcontextlost', lost)
    element.addEventListener('webglcontextrestored', render)
    observer.observe(element)
    render()
    return () => {
      observer.disconnect()
      element.removeEventListener('webglcontextlost', lost)
      element.removeEventListener('webglcontextrestored', render)
      meshes.forEach((m) => m.geometry.dispose())
      ;[bronze, stone, edge].forEach((m) => m.dispose())
      renderer.dispose()
    }
  }, [])
  return (
    <div
      className="atlas"
      onPointerLeave={(e) => {
        e.currentTarget.style.transform = ''
        setRegion(null)
      }}
      onPointerMove={(e) => {
        if (reduce || e.pointerType !== 'mouse') return
        const { left, top, width, height } = e.currentTarget.getBoundingClientRect()
        e.currentTarget.style.transform =
          'perspective(900px) rotateX(' +
          (0.5 - (e.clientY - top) / height) * 5 +
          'deg) rotateY(' +
          ((e.clientX - left) / width - 0.5) * 7 +
          'deg)'
      }}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <svg viewBox="0 0 520 520" aria-hidden="true" className="borders">
        <g transform={'translate(260,260) scale(1,' + squash + ')'}>
          {regions.map((r, i) => (
            <path
              key={r.name}
              d={paths[i]}
              stroke="#e8c39499"
              strokeWidth=".85"
              fill={
                region === i ? '#ffdb9266' : rendered ? 'transparent' : r.active ? '#ac814d' : '#51483f'
              }
              onPointerEnter={() => setRegion(i)}
              onPointerLeave={() => setRegion(null)}
              onClick={() => setRegion(i)}
            />
          ))}
        </g>
        {cities
          .filter((c) => offsets[c.name])
          .map((c) => (
            <line
              key={c.name}
              x1={260 + c.x}
              y1={260 - c.y * squash}
              x2={260 + c.x + offsets[c.name][0]}
              y2={260 - c.y * squash + offsets[c.name][1]}
              stroke="#ffedc8"
              strokeWidth="1.25"
            />
          ))}
      </svg>
      {cities.map((c) => (
        <button
          key={c.name}
          className="beacon"
          style={marker(c)}
          aria-label={c.name + ', ' + c.points + ' service points'}
          aria-pressed={c.name === selected}
          onPointerEnter={(e) => {
            setRegion(null)
            if (e.pointerType === 'mouse') setHover(c.name)
          }}
          onPointerLeave={() => setHover('')}
          onFocus={() => {
            setRegion(null)
            select(c.name)
          }}
          onClick={() => {
            setRegion(null)
            select(c.name)
          }}
        />
      ))}
      {current && region === null && (
        <div className={'flag ' + (current.x < -120 ? 'flag-west' : '')} style={marker(current)}>
          {current.name}
          <span>{current.points} service points</span>
        </div>
      )}
      {region !== null && (
        <div className="territory">
          {regions[region].name}
          <span>{regions[region].active ? 'Serviced' : 'Coming soon'}</span>
        </div>
      )}
    </div>
  )
}
