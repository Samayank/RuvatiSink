import { useEffect, useRef } from 'react'
import * as T from 'three'
import { buildKitchen } from './kitchen'
import { buildWater } from './water'
import { photo } from './catalogue'

import { buildVanity } from './vanity'
type Props = {
  kind: 'hero' | 'duo' | 'bath'
  ready: (v: boolean) => void
  flow: boolean
  toggle: () => void
}
type Controls = { flow: (on: boolean) => void }

function disposeTree(scene: T.Scene) {
  scene.traverse((node) => {
    if (node instanceof T.DirectionalLight) node.shadow.dispose()
    if (node instanceof T.Mesh || node instanceof T.Points) {
      node.geometry.dispose()
      const mats = Array.isArray(node.material) ? node.material : [node.material]
      mats.forEach((mat: T.Material) => mat.dispose())
    }
  })
}

export default function LiveSink({ kind, ready, flow, toggle }: Props) {
  const bath = kind === 'bath',
    duo = kind === 'duo'
  const canvas = useRef<HTMLCanvasElement>(null)
  const api = useRef<Controls | null>(null)
  const running = useRef(flow)
  const activate = useRef(toggle)
  useEffect(() => {
    activate.current = toggle
  }, [toggle])
  useEffect(() => {
    running.current = flow
    api.current?.flow(flow)
  }, [flow])
  useEffect(() => {
    const el = canvas.current!
    let cancelled = false
    const cleanups: (() => void)[] = []
    function cleanup() {
      cancelled = true
      api.current = null
      for (const release of cleanups.splice(0).reverse()) release()
    }
    async function mount() {
      await Promise.resolve()
      if (cancelled) return
      if (!el.getContext('webgl2', { alpha: false, antialias: true })) {
        el.tabIndex = -1
        el.setAttribute('aria-hidden', 'true')
        return
      }
      const loader = new T.TextureLoader()
      const [wall, stone, env] = await Promise.all(
        (bath ? ['travertine', 'verde', 'loft'] : [duo ? 'oak' : 'wall', 'stone']).map((name) =>
          loader.loadAsync(photo(name)),
        ),
      )
      if (cancelled) {
        wall.dispose()
        stone.dispose()
        env?.dispose()
        return
      }
      cleanups.push(() => {
        wall.dispose()
        stone.dispose()
        env?.dispose()
      })
      stone.wrapS = stone.wrapT = T.MirroredRepeatWrapping
      const renderer = new T.WebGLRenderer({
        canvas: el,
        alpha: false,
        antialias: true,
        powerPreference: 'low-power',
      })
      cleanups.push(() => {
        renderer.dispose()
        renderer.forceContextLoss()
      })
      let shaderFailed = false
      renderer.debug.onShaderError = (gl, _program, vs, fs) => {
        shaderFailed = true
        console.warn('Sink shader unavailable', gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs))
      }
      stone.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
      const base = bath
        ? null
        : new T.WebGLRenderTarget(1, 1, {
            depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
            samples: Math.min(4, renderer.capabilities.maxSamples),
          })
      if (base) cleanups.push(() => base.dispose())
      renderer.shadowMap.enabled = bath
      const room = bath ? buildVanity(wall, stone, env) : buildKitchen(wall, stone, duo)
      cleanups.push(() => disposeTree(room.scene))
      const water = base && room.impact ? buildWater(base, room.impact) : null
      if (water) cleanups.push(() => disposeTree(water.scene))
      const camera = new T.PerspectiveCamera(30, 1, 0.2, 85)
      const target = new T.Vector3(0, bath ? 3.52 : 0.84, 0)
      const ray = new T.Raycaster()
      const pointer = new T.Vector2()
      const startYaw = bath ? 0.24 : duo ? 0.105 : 0.2,
        startPitch = bath ? 0.19 : duo ? 0.74 : 0.685
      let yaw = startYaw,
        pitch = startPitch,
        compact = false,
        width = 0,
        height = 0
      let frame = 0,
        time = 0,
        previous = 0,
        dirty = true,
        inView = true,
        revealed = false,
        lastPaint = 0
      const u = water?.uniforms
      let goal = Number(running.current),
        lever = goal
      if (u) u.running.value = goal
      function view() {
        const distance = bath ? 28 : 46
        const c = Math.cos(pitch)
        camera.position
          .set(-Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c)
          .multiplyScalar(distance)
          .add(target)
        camera.lookAt(target)
        const aspect = width / height
        const span = bath
          ? compact
            ? Math.max(14.1, 9.9 / aspect)
            : Math.max(11.42, 13.1 / aspect)
          : duo
            ? compact
              ? Math.max(8.5, 10.25 / aspect)
              : Math.max(7.98, 16.25 / aspect)
            : compact
              ? Math.max(8.5, 7.34 / aspect)
              : Math.max(7.82, 10.95 / aspect)
        camera.fov = 2 * T.MathUtils.radToDeg(Math.atan(span / (2 * distance)))
        camera.aspect = aspect
        camera.updateProjectionMatrix()
        camera.projectionMatrix.elements[8] = compact
          ? 0.01
          : aspect < 1.2
            ? -0.23
            : bath
              ? -0.4
              : -0.328
        camera.projectionMatrix.elements[9] = compact
          ? 0.13
          : aspect < 1.22
            ? 0.19
            : bath
              ? 0.018
              : 0.005
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
        camera.updateMatrixWorld()
        room.cameraShift.set((yaw - startYaw) * 0.031, (pitch - startPitch) * 0.046)
        dirty = true
      }
      function queue() {
        if (!cancelled && inView && !document.hidden && !frame) frame = requestAnimationFrame(draw)
      }
      function draw(now: number) {
        frame = 0
        if (cancelled || !inView || document.hidden || !width || !height) return
        if (!dirty && now - lastPaint < 1000 / 46) {
          queue()
          return
        }
        lastPaint = now
        const delta = previous ? Math.min((now - previous) / 1000, 0.1) : 0
        previous = now
        time += delta
        if (u) u.seconds.value = time
        if (lever !== goal) {
          lever =
            bath && matchMedia('(prefers-reduced-motion: reduce)').matches
              ? goal
              : T.MathUtils.damp(lever, goal, bath ? 6 : 19, delta)
          if (Math.abs(lever - goal) < 0.01) lever = goal
          dirty = true
        }
        if (dirty) {
          room.update(lever)
          renderer.setRenderTarget(base)
          renderer.render(room.scene, camera)
          renderer.setRenderTarget(null)
          dirty = false
        }
        if (water) renderer.render(water.scene, camera)
        if (shaderFailed) {
          ready(false)
          cleanup()
          return
        }
        if (!revealed) {
          ready(true)
          revealed = true
        }
        if (lever !== goal || (u && (goal || time - u.switchTime.value < 1.05))) queue()
      }
      function resize() {
        width = el.clientWidth
        height = el.clientHeight
        if (!width || !height) return
        compact = width <= 720
        const ratio = Math.min(window.devicePixelRatio, 1.65, Math.sqrt(1850000 / (width * height)))
        const w = Math.round(width * ratio),
          h = Math.round(height * ratio)
        renderer.setSize(w, h, false)
        base?.setSize(w, h)
        u?.resolution.value.set(w, h)
        view()
        queue()
      }
      api.current = {
        flow(on) {
          if (Number(on) === goal) return
          goal = Number(on)
          if (u) {
            u.switchTime.value = time
            u.running.value = goal
          }
          queue()
        },
      }
      const ro = new ResizeObserver(resize)
      ro.observe(el)
      const io = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting
        previous = 0
        if (inView) queue()
      })
      io.observe(el)
      const visible = () => {
        previous = 0
        queue()
      }
      document.addEventListener('visibilitychange', visible)
      cleanups.push(() => {
        cancelAnimationFrame(frame)
        io.disconnect()
        ro.disconnect()
        document.removeEventListener('visibilitychange', visible)
      })
      const lost = (e: Event) => {
        e.preventDefault()
        ready(false)
        revealed = false
        inView = false
      }
      const restore = () => {
        inView = true
        resize()
      }
      el.addEventListener('webglcontextlost', lost)
      el.addEventListener('webglcontextrestored', restore)
      cleanups.push(() => {
        el.removeEventListener('webglcontextlost', lost)
        el.removeEventListener('webglcontextrestored', restore)
      })
      function onTap(e: MouseEvent) {
        const rect = el.getBoundingClientRect()
        pointer.set(
          (2 * (e.clientX - rect.left)) / rect.width - 1,
          1 - (2 * (e.clientY - rect.top)) / rect.height,
        )
        ray.setFromCamera(pointer, camera)
        return ray.intersectObject(room.tap, true).length > 0
      }
      let drag: { x: number; y: number; id: number; a: number; b: number; moved: boolean } | undefined
      function orbit(a: number, b: number) {
        yaw = T.MathUtils.clamp(a, -0.6, 0.63)
        pitch = bath ? T.MathUtils.clamp(b, 0.075, 0.39) : T.MathUtils.clamp(b, 0.5, 0.99)
        view()
        queue()
      }
      el.onpointerdown = (e) => {
        if (!revealed || e.button !== 0 || !e.isPrimary) return
        el.setPointerCapture(e.pointerId)
        drag = { x: e.clientX, y: e.clientY, id: e.pointerId, a: yaw, b: pitch, moved: false }
        el.style.cursor = 'grabbing'
      }
      el.onpointermove = (e) => {
        if (!drag) {
          if (e.pointerType === 'mouse') el.style.cursor = onTap(e) ? 'pointer' : 'grab'
          return
        }
        if (drag.id !== e.pointerId) return
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y
        if (!drag.moved && Math.hypot(dx, dy) < 5) return
        drag.moved = true
        orbit(drag.a + (dx * 2.25) / width, drag.b + (dy * 1.05) / height)
      }
      el.onpointerup = (e) => {
        if (e.pointerId === drag?.id) {
          if (!drag.moved && onTap(e)) activate.current()
          el.releasePointerCapture(e.pointerId)
          drag = undefined
          el.style.cursor = 'grab'
        }
      }
      el.onlostpointercapture = el.onpointercancel = () => {
        drag = undefined
        el.style.cursor = 'grab'
      }
      el.ondblclick = (e) => {
        if (!onTap(e)) orbit(startYaw, startPitch)
      }
      el.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          activate.current()
          return
        }
        if (e.key === 'Home') {
          e.preventDefault()
          orbit(startYaw, startPitch)
          return
        }
        const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
        const dy = Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown')
        if (dx || dy) {
          e.preventDefault()
          orbit(yaw + dx * 0.09, pitch + dy * 0.06)
        }
      }
      cleanups.push(() => {
        el.onpointerdown =
          el.onpointermove =
          el.onpointerup =
          el.onpointercancel =
          el.onlostpointercapture =
          el.ondblclick =
          el.onkeydown =
            null
      })
      resize()
    }
    mount().catch((e) => {
      if (!cancelled) {
        console.warn('Using the sink photograph', e)
        ready(false)
        cleanup()
      }
    })
    return cleanup
  }, [ready, bath, duo])
  return (
    <canvas
      ref={canvas}
      className="live-sink"
      role="group"
      tabIndex={0}
      aria-label={
        (bath
          ? 'Golden Vanity. Click the cabinet or press Enter to open or close storage. '
          : (duo ? 'Handmade 304 double bowl. ' : 'Matte Black Handmade 202 sink. ') +
            'Click the faucet or press Enter to toggle water. ') +
        'Drag or use arrow keys to rotate. Home resets the angle.'
      }
    />
  )
}
