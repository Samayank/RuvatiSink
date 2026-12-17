import { useEffect, useRef, useState } from 'react'
import { Application, type SPEObject } from '@splinetool/runtime'
import { ExtrudeGeometry, Shape, MathUtils, Color } from 'three'
import { mirrorViewer, type Part } from './mirror'
import { photo } from './catalogue'

const colors: Record<string, string> = {
  black: '#535259',
  matte: '#aaa8a2',
  gold: '#bf975a',
  rose: '#d89276',
  mirror: '#d5d8da',
}

// Rounded rectangles in the plane of the worktop. The extrusion is rotated into Y.
function outline(w: number, h: number, r: number) {
  const x = w / 2,
    y = h / 2
  return new Shape()
    .moveTo(-x + r, -y)
    .lineTo(x - r, -y)
    .quadraticCurveTo(x, -y, x, -y + r)
    .lineTo(x, y - r)
    .quadraticCurveTo(x, y, x - r, y)
    .lineTo(-x + r, y)
    .quadraticCurveTo(-x, y, -x, y - r)
    .lineTo(-x, -y + r)
    .quadraticCurveTo(-x, -y, -x + r, -y)
}
function part(outer: Shape, depth: number, hole?: Shape) {
  if (hole) outer.holes.push(hole)
  const geometry = new ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.5,
    bevelThickness: 0.5,
    bevelSegments: 3,
    curveSegments: 6,
  })
  geometry.rotateX(-Math.PI / 2).center()
  const vertices = Array.from(geometry.getAttribute('position').array)
  geometry.dispose()
  return vertices
}

export default function Model({ finish }: { finish: string }) {
  const selected = useRef(finish)
  useEffect(() => {
    selected.current = finish
  }, [finish])
  const mirror = finish === 'mirror'
  const angle = useRef({ pitch: 0.92, yaw: 0.32 })
  const canvas = useRef<HTMLCanvasElement>(null)
  const controls = useRef<{ rotate: (x: number, y: number) => void; color: (f: string) => void }>({
    rotate: () => {},
    color: () => {},
  })
  const [status, setStatus] = useState('Loading 3D preview…')
  useEffect(() => {
    const el = canvas.current!
    let disposed = false
    let instance: { dispose(): void } | undefined
    let observer: ResizeObserver | undefined
    async function build() {
      // Let React complete its development mount cycle before claiming a WebGL context.
      await Promise.resolve()
      if (disposed) return
      const parts: Part[] = [
        ['Rim', part(outline(360, 270, 3), 2, outline(334, 244, 2)), 65],
        ['Walls', part(outline(340, 250, 3), 130, outline(334, 244, 2)), 0],
        ['Floor', part(outline(334, 244, 2), 3), -64],
        ['Drain', part(outline(57, 57, 6), 1), -61, 16, false],
        ['Strainer', part(outline(56, 56, 6), 1, outline(44, 44, 5)), -60, 16],
        ['Inner strainer', part(outline(34, 34, 4), 1, outline(26, 26, 3)), -60, 16],
        ['Plug', part(outline(17, 17, 2), 1), -60, 16],
      ]
      if (mirror) {
        const viewer = await mirrorViewer(el, parts, angle.current, () => disposed)
        if (!viewer) return
        if (disposed) {
          viewer.dispose()
          return
        }
        controls.current = viewer
        instance = viewer
        setStatus('')
        return
      }
      const app = (instance = new Application(el, { renderer: 'webgl', renderMode: 'manual' }))
      await app.load('/studio.splinecode', undefined, { cache: 'force-cache' })
      if (disposed) return
      const group = await app.createObject('Group', { name: 'Handmade 202' })
      const surfaces: SPEObject[] = []
      const metal = async (name: string, vertices: number[], y: number, z = 0, tint = true) => {
        if (disposed) return
        const mesh = await app.createObject('CustomMesh', {
          name,
          parent: group,
          vertices,
          position: [0, y, z],
          material: {
            color: tint ? colors[selected.current] : '#231f1a',
            roughness: 0.3,
            metalness: 0.35,
          },
        })
        if (tint) surfaces.push(mesh)
      }
      for (const item of parts) await metal(...item)
      if (disposed) return
      await app.createObject('DirectionalLight', {
        position: [-350, 460, 330],
        intensity: 0.86,
        color: '#fff6eb',
      })
      await app.createObject('DirectionalLight', {
        position: [400, 200, -240],
        intensity: 0.51,
        color: '#f8faff',
      })
      if (disposed) return
      function rotate(x: number, y: number) {
        const a = angle.current
        a.yaw += x * 0.01
        a.pitch = MathUtils.clamp(a.pitch + y * 0.008, 0.08, 1.56)
        group.rotation.x = a.pitch
        group.rotation.y = a.yaw
        app.requestRender()
      }
      function color(f: string) {
        const base = new Color(colors[f])
        surfaces.forEach((object, i) => {
          object.color =
            '#' + base.clone().multiplyScalar([1.09, 0.96, 0.93, 1.15, 1.12, 1.15][i]).getHexString()
        })
        app.requestRender()
      }
      function resize() {
        const { clientWidth: w, clientHeight: h } = el.parentElement!
        if (!w || !h) return
        app.setSize(w, h)
        app.setZoom(Math.min(w, h) / 445)
        app.requestRender()
      }
      controls.current = { rotate, color }
      observer = new ResizeObserver(resize)
      observer.observe(el.parentElement!)
      resize()
      color(selected.current)
      rotate(0, 0)
      setStatus('')
    }
    setStatus('Loading 3D preview…')
    build().catch((e) => {
      if (!disposed) {
        console.warn('3D preview unavailable', e)
        setStatus('3D is unavailable on this device.')
      }
    })
    return () => {
      controls.current = { rotate: () => {}, color: () => {} }
      disposed = true
      observer?.disconnect()
      instance?.dispose()
    }
  }, [mirror])
  useEffect(() => {
    if (!status) controls.current.color(finish)
  }, [finish, status])
  const error = status.startsWith('3D is')
  return (
    <div
      className="model"
      tabIndex={0}
      role="group"
      aria-label="Rotate the sink by dragging or using the arrow keys"
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          controls.current.rotate(e.movementX, e.movementY)
      }}
      onKeyDown={(e) => {
        const x = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
        const y = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown')
        if (x || y) {
          e.preventDefault()
          controls.current.rotate(x * 14, y * 14)
        }
      }}
    >
      <canvas key={String(mirror)} ref={canvas} style={{ display: error ? 'none' : 'block' }} />
      {error && <img src={photo(finish)} alt="Handmade 202" />}
      <div className="credit">
        <span>{status || 'Drag to rotate'}</span>
        {!mirror && (
          <a href="https://spline.design" target="_blank" rel="noreferrer">
            Made with Spline
          </a>
        )}
      </div>
    </div>
  )
}
