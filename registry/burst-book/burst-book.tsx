"use client"

// Rebuilt from Entrance Animation by Vladislav Ivanov (https://www.spottedinprod.com/vladislav-iv). Only the video was used.
import { useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from "react"
import { useReducedMotion } from "motion/react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

export type BurstBookImage = {
  src: string
  alt: string
}
export type BurstBookHandle = {
  /** Play the entrance again. */
  burst: () => void
  /** Take a page out, or put it back with null. */
  select: (index: number | null) => void
}

export type BurstBookProps = {
  /** The pictures, in order round the spine. They need CORS when they come from another site. */
  images: BurstBookImage[]
  /** How many pages the book has. Pictures come back when there are fewer of them. */
  pages?: number
  /** Turns by itself, in degrees a second. */
  spin?: number
  /** How far the pages bend, 0 to 2. */
  curl?: number
  /** How soon the pages at the back fade into the ground, 0 to 2. */
  haze?: number
  /** Width of a page against its height. */
  ratio?: number
  /** What the far pages fade into. The page background by default. */
  hazeColor?: string
  /** Called when a page is taken out, and with null when it goes back. */
  onSelect?: (index: number | null) => void
  ref?: Ref<BurstBookHandle>
  className?: string
}

const VERTEX = `uniform float curl,out_,wide;varying vec2 v;varying float far,lean;
void main(){
  v=uv;vec3 p=position;
  float t=uv.x;
  // Bound at the spine, a page leaves straight and then falls to one side.
  float bend=curl*(1.-out_);
  p.z+=bend*wide*(.34*t*t-.16*sin(t*3.1416));
  p.x-=abs(bend)*wide*.1*t*t;
  p.y+=bend*.035*t*t*(uv.y-.5);
  lean=bend*(.68*t-.5*cos(t*3.1416));
  vec4 m=modelViewMatrix*vec4(p,1.);
  far=-m.z;gl_Position=projectionMatrix*m;
}`
const FRAGMENT = `uniform sampler2D map;uniform float have,fit,near,span,haze,ghost,out_,dim;uniform vec3 ground;varying vec2 v;varying float far,lean;
void main(){
  vec2 q=v;if(!gl_FrontFacing)q.x=1.-q.x;
  q=(q-.5)*vec2(min(1.,fit),min(1.,1./fit))+.5;
  vec3 c=mix(vec3(.6),texture2D(map,q).rgb,have);
  float lit=1.-.2*clamp(lean*(gl_FrontFacing?1.:-1.)+.25,0.,1.);
  // It gets dark in the fold.
  lit*=1.-.42*exp(-v.x*13.)*(1.-out_);
  c*=mix(lit,1.,out_);
  float away=smoothstep(0.,1.,(far-near)/span);
  float g=mix(clamp(pow(away,.8)*1.05*haze,0.,.94),0.,out_);
  g=max(g,ghost*.9);
  g=max(g,dim*.78*(1.-out_));
  gl_FragColor=vec4(mix(c,ground,g),1.);
}`

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

function rgb(color: string) {
  const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r / 255, gr / 255, b / 255] as const
}
const smooth = (t: number) => {
  const k = Math.min(1, Math.max(0, t))
  return k * k * (3 - 2 * k)
}

/**
 * A book that is open all the way round. It bursts out of a dot as pale paper, takes its colours and keeps
 * turning. Throw it to spin it, and press a page to take the picture out.
 */
export function BurstBook({
  images,
  pages = 16,
  spin = 14,
  curl = 1,
  haze = 1,
  ratio = 0.82,
  hazeColor,
  onSelect,
  ref,
  className,
}: BurstBookProps) {
  const still = useStill()
  const [picked, setPicked] = useState<number | null>(null)
  const [drawn, setDrawn] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ id: number; x: number; from: number; time: number; moved: boolean } | null>(null)
  const s = useRef({ turn: 0, speed: 0, age: 0, out: null as number | null })
  const hit = useRef<(x: number, y: number) => number | null>(() => null)
  const wake = useRef<() => void>(() => {})
  const latest = useRef({ spin, curl, haze, hazeColor, still })
  useEffect(() => {
    latest.current = { spin, curl, haze, hazeColor, still }
    wake.current()
  })
  const count = Math.max(4, Math.round(pages))
  const list = images.map((i) => i.src).join("\n")

  useEffect(() => {
    const el = canvas.current!
    const box = root.current!
    let view: THREE.WebGLRenderer
    try {
      view = new THREE.WebGLRenderer({ canvas: el, alpha: true, antialias: true })
    } catch {
      return
    }
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50)
    const book = new THREE.Group()
    scene.add(book)
    const plane = new THREE.PlaneGeometry(ratio, 1, 22, 1).translate(ratio / 2, 0, 0)
    const shared = { curl: { value: 0 }, near: { value: 1 }, span: { value: 1 }, haze: { value: 1 }, ghost: { value: 1 }, dim: { value: 0 }, ground: { value: new THREE.Vector3() }, wide: { value: ratio } }
    const loader = new THREE.TextureLoader().setCrossOrigin("anonymous")
    const skins = list.split("\n").map((src) => {
      const skin = { map: { value: null as THREE.Texture | null }, have: { value: 0 }, fit: { value: 1 }, ready: false }
      loader.load(src, (t) => {
        if (gone) return t.dispose()
        t.colorSpace = THREE.NoColorSpace
        t.anisotropy = 8
        skin.map.value = t
        skin.fit.value = ratio / (t.image.width / t.image.height)
        skin.ready = true
        wake.current()
      })
      return skin
    })
    let gone = false
    const leaves = Array.from({ length: count }, (_, i) => {
      const skin = skins[i % skins.length]
      const out = { value: 0 }
      const mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, uniforms: { ...shared, map: skin.map, have: skin.have, fit: skin.fit, out_: out } }))
      mesh.frustumCulled = false
      book.add(mesh)
      return { mesh, out, angle: (i / count) * Math.PI * 2, speed: 0 }
    })
    let frame = 0
    let last = 0
    let visible = true
    const home = new THREE.Vector3()
    const front = new THREE.Vector3()
    const turned = new THREE.Quaternion()
    const facing = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const draw = (now: number) => {
      const o = latest.current
      const m = s.current
      const dt = Math.min(0.04, Math.max(0, now - last) / 1000)
      last = now
      m.age = o.still ? 9 : m.age + dt
      const grow = o.still ? 1 : 1 - (1 - smooth(m.age / 1.5)) ** 2.4
      if (!drag.current?.moved) {
        const slow = m.out !== null || o.still ? 0 : (o.spin * Math.PI) / 180
        m.speed += (slow - m.speed) * (1 - Math.exp(-dt * (m.out === null ? 1.5 : 5)))
        m.turn += m.speed * dt
      }
      const rush = (1 - smooth(m.age / 2.1)) * 5.2
      shared.curl.value = o.curl * (0.85 + Math.max(-0.9, Math.min(0.9, m.speed * 0.09)) + (1 - grow) * 0.8)
      shared.haze.value = o.haze
      shared.ghost.value = o.still ? 0 : 1 - smooth((m.age - 0.95) / 1)
      const [r, g, b] = rgb(o.hazeColor ?? getComputedStyle(el).color)
      shared.ground.value.set(r, g, b)
      book.scale.setScalar(Math.max(0.001, grow))
      book.position.y = (1 - smooth(m.age / 1.35)) * -0.75

      let busy = 0
      camera.updateMatrixWorld()
      // Straight in front of the camera, as big as the stage allows.
      camera.getWorldDirection(front).multiplyScalar(camera.position.length() * 0.64).add(camera.position)
      camera.getWorldQuaternion(facing)
      for (const [i, leaf] of leaves.entries()) {
        const goal = m.out === i ? 1 : 0
        if (o.still) leaf.out.value = goal
        else {
          leaf.speed += ((goal - leaf.out.value) * 95 - leaf.speed * 17) * dt
          leaf.out.value += leaf.speed * dt
        }
        if (Math.abs(goal - leaf.out.value) < 0.001 && Math.abs(leaf.speed) < 0.01) {
          leaf.out.value = goal
          leaf.speed = 0
        }
        const v = leaf.out.value
        busy = Math.max(busy, v)
        const a = leaf.angle + m.turn - rush
        // Left and right half keep a little apart, as in a real spine.
        home.set(Math.cos(a) * 0.05, 0, -Math.sin(a) * 0.05)
        turned.setFromAxisAngle(up, a)
        leaf.mesh.quaternion.slerpQuaternions(turned, facing, v)
        const w = v * 0.5 * ratio
        leaf.mesh.position.copy(home).lerp(front, v).addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(leaf.mesh.quaternion), -w)
        leaf.mesh.position.y += Math.sin(Math.min(1, Math.max(0, v)) * Math.PI) * 0.16
        leaf.mesh.renderOrder = v > 0.01 ? 1 : 0
      }
      shared.dim.value = busy
      for (const skin of skins) if (skin.ready && skin.have.value < 1) skin.have.value = o.still ? 1 : Math.min(1, skin.have.value + dt * 3)
      view.render(scene, camera)
      setDrawn(true)
      const calm = o.still && skins.every((k) => k.have.value >= 1 || !k.ready)
      frame = visible && !calm ? requestAnimationFrame(draw) : 0
    }
    wake.current = () => {
      if (frame || !visible) return
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }
    const fitTo = () => {
      const [w, h] = [Math.max(1, box.offsetWidth), Math.max(1, box.offsetHeight)]
      view.setPixelRatio(Math.min(2, devicePixelRatio || 1))
      view.setSize(w, h, false)
      camera.aspect = w / h
      const half = Math.tan((camera.fov * Math.PI) / 360)
      const away = Math.max(0.79 / half, (ratio * 1.12) / (half * camera.aspect)) + 0.35
      camera.position.set(0, away * 0.27, away * 0.963)
      camera.lookAt(0, -0.09, 0)
      camera.updateProjectionMatrix()
      shared.near.value = away - ratio * 0.62
      shared.span.value = ratio * 1.7
      cancelAnimationFrame(frame)
      frame = 0
      draw(performance.now())
    }
    const watch = new ResizeObserver(fitTo)
    watch.observe(box)
    const look = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) wake.current()
    })
    look.observe(box)
    const theme = new MutationObserver(() => wake.current())
    for (let p: Element | null = box; p; p = p.parentElement) theme.observe(p, { attributes: true, attributeFilter: ["class", "style"] })
    const ray = new THREE.Raycaster()
    hit.current = (x, y) => {
      ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), camera)
      const found = ray.intersectObjects(leaves.map((l) => l.mesh))[0]
      return found ? leaves.findIndex((l) => l.mesh === found.object) : null
    }
    return () => {
      gone = true
      cancelAnimationFrame(frame)
      watch.disconnect()
      look.disconnect()
      theme.disconnect()
      plane.dispose()
      for (const l of leaves) l.mesh.material.dispose()
      for (const k of skins) k.map.value?.dispose()
      view.dispose()
      wake.current = () => {}
      hit.current = () => null
    }
  }, [count, list, ratio])

  const take = (next: number | null) => {
    if (s.current.out === next) return
    s.current.out = next
    setPicked(next)
    onSelect?.(next === null ? null : next % images.length)
    wake.current()
  }
  useImperativeHandle(ref, () => ({
    burst: () => {
      take(null)
      s.current.age = 0
      wake.current()
    },
    select: (i) => take(i),
  }))

  const end = (e: PointerEvent) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    drag.current = null
    if (e.timeStamp - d.time > 90) s.current.speed = 0
    if (d.moved || e.type === "pointercancel") return
    if (s.current.out !== null) return take(null)
    const r = root.current!.getBoundingClientRect()
    take(hit.current((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height))
  }
  const step = (by: number) => {
    if (s.current.out !== null) return take((s.current.out + by + count) % count)
    if (still) s.current.turn += (by * Math.PI * 2) / count
    else s.current.speed = Math.max(-6, Math.min(6, s.current.speed + by * 2.2))
    wake.current()
  }

  return (
    <div
      ref={root}
      role="group"
      aria-roledescription="book"
      aria-label={`${images.length} pictures. Arrow keys turn, Enter takes one out.`}
      tabIndex={0}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") step(e.key === "ArrowLeft" ? -1 : 1)
        else if (e.key === "Enter" || e.key === " ") take(s.current.out === null ? (hit.current(0.68, 0.55) ?? 0) : null)
        else if (e.key === "Escape" && s.current.out !== null) take(null)
        else return
        e.preventDefault()
      }}
      onPointerDown={(e) => {
        if (e.button || drag.current) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { id: e.pointerId, x: e.clientX, from: e.clientX, time: e.timeStamp, moved: false }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (d?.id !== e.pointerId) return
        if (!d.moved && Math.abs(e.clientX - d.from) < 6) return
        if (!d.moved) take(null)
        d.moved = true
        const by = ((e.clientX - d.x) / root.current!.offsetHeight) * 2.6
        const dt = Math.max(4, e.timeStamp - d.time) / 1000
        s.current.turn += by
        s.current.speed = s.current.speed * 0.6 + (by / dt) * 0.4
        d.x = e.clientX
        d.time = e.timeStamp
        wake.current()
      }}
      onPointerUp={end}
      onPointerCancel={end}
      className={cn("relative cursor-grab touch-pan-y overflow-clip outline-ring select-none focus-visible:outline-2 focus-visible:-outline-offset-4 active:cursor-grabbing", className)}
    >
      {/* Its text colour is the ground, so the far pages can fade into it */}
      <canvas ref={canvas} aria-hidden className={cn("absolute inset-0 size-full text-background", !drawn && "opacity-0")} />
      <span role="status" className="sr-only">
        {picked === null ? "" : images[picked % images.length].alt}
      </span>
    </div>
  )
}
