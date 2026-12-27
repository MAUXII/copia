"use client"

// Rebuilt from the cloth posters of Jesper Landberg (https://tympanus.net/codrops/2026/11/17/cloth-posters-webgpu/).
// The cloth here is our own: a small grid per poster, worked out on the processor.

import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

export type ClothPoster = {
  name: string
  /** Any image URL. Posters are 7 wide by 10 tall. */
  image: string
}

export type ClothCarouselProps = {
  posters: ClothPoster[]
  index?: number
  defaultIndex?: number
  onIndexChange?: (index: number) => void
  /** Called when the front poster is pressed. */
  onSelect?: (index: number) => void
  /** Moves on by itself every so many ms. 0 waits for the reader. */
  interval?: number
  /** Slant of the line, in degrees. */
  tilt?: number
  /** How easily the cloth crumples. */
  softness?: number
  /** Shadow under the posters. */
  shadowColor?: string
  /** Rolls the names behind the posters. */
  showNames?: boolean
  className?: string
}

const W = 1
const H = 10 / 7
const NX = 17
const NY = 24
const COUNT = NX * NY
const SHOWN = 9 // posters alive at once
const BEHIND = 2 // how many of them are to the left of the front one
const STEP = 1.07 // distance between posters: a little more than one is wide, so they never lie on each other
const FOV = 30

const wrap = (v: number, n: number) => ((v % n) + n) % n
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))

/** Place of a poster on the line: the front one keeps a gap on its left. */
const place = (d: number) => d * STEP - clamp(-d) * 0.46

/** Pairs of points that keep their distance: neighbours, diagonals, and every second one against sharp bends. */
const LINKS = (() => {
  const links: number[] = []
  const add = (a: number, x: number, y: number, dx: number, dy: number, hold: number) => {
    if (x + dx < 0 || x + dx >= NX || y + dy >= NY) return
    links.push(a, a + dy * NX + dx, Math.hypot((dx * W) / (NX - 1), (dy * H) / (NY - 1)), hold)
  }
  for (let y = 0; y < NY; y++)
    for (let x = 0; x < NX; x++) {
      const a = y * NX + x
      add(a, x, y, 1, 0, 0.5)
      add(a, x, y, 0, 1, 0.5)
      add(a, x, y, 1, 1, 0.3)
      add(a, x, y, -1, 1, 0.3)
      add(a, x, y, 2, 0, 0.12)
      add(a, x, y, 0, 2, 0.12)
    }
  return Float32Array.from(links)
})()

type Sheet = {
  slot: number
  /** Place in the pile, from the front. */
  layer: { value: number }
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>
  at: Float32Array
  was: Float32Array
}

/** Gives every poster its own slice of the depth range, so loose cloth never cuts through the poster next to it. */
function layered(material: THREE.MeshStandardMaterial, layer: { value: number }) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.layer = layer
    shader.vertexShader = `uniform float layer;\n${shader.vertexShader}`.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      gl_Position.z = (-1.0 + (layer + 0.5 + 0.5 * gl_Position.z / gl_Position.w) * ${(2 / (SHOWN + 1)).toFixed(4)}) * gl_Position.w;`,
    )
  }
  return material
}

type World = {
  go: (index: number) => void
  grab: () => void
  drag: (dx: number, dy: number) => void
  drop: () => number
  hover: (x: number, y: number) => void
  leave: () => void
  pick: (x: number, y: number) => number | null
  goal: () => number
  dispose: () => void
}

type Look = { images: string[]; tilt: number; softness: number; shadowColor: string }

function build(root: HTMLElement, canvas: HTMLCanvasElement, look: Look, start: number, onMove: (at: number, speed: number) => void): World {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
  const n = look.images.length
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  renderer.shadowMap.enabled = true
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 40)
  const line = new THREE.Group()
  line.rotation.order = "ZYX"
  line.rotation.set(0, 0.46, (look.tilt * Math.PI) / 180)
  scene.add(line)

  scene.add(new THREE.AmbientLight("#ffffff", 1.45))
  const sun = new THREE.DirectionalLight("#ffffff", 2.15)
  sun.position.set(-1.9, 2.7, 4.2)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 5
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.012
  Object.assign(sun.shadow.camera, { left: -4.2, right: 4.2, top: 3.4, bottom: -3.4, near: 0.5, far: 12 })
  scene.add(sun)

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), new THREE.ShadowMaterial({ color: look.shadowColor, opacity: 0.14 }))
  floor.position.set(1.5, 0, -0.3)
  floor.receiveShadow = true
  line.add(floor)

  const loader = new THREE.TextureLoader().setCrossOrigin("anonymous")
  const maps = look.images.map((url) => {
    const map = loader.load(url, () => wake())
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    return map
  })

  let at = start
  let goal = start
  let speed = 0
  let held = false
  let rush = 0 // 0 is flat, 1 is fully crumpled
  let time = 0
  const mouse = { on: false, x: 0, y: 0, ray: new THREE.Ray(), point: new THREE.Vector3(), px: 0, py: 0, vx: 0, vy: 0 }

  /** Where a point of a poster wants to be. Crumpled cloth pulls itself together and folds. */
  const want = (slot: number, k: number, out: Float32Array) => {
    const x = ((k % NX) / (NX - 1) - 0.5) * W
    const y = (0.5 - Math.floor(k / NX) / (NY - 1)) * H
    const d = slot - at
    const c = rush
    const s = slot * 2.4
    const fold = Math.sin(x * 5.2 + y * 3.1 + s + time * 2.6) * 0.6 + Math.sin(y * 6.3 - x * 3.4 + s * 1.7 - time * 3.3) * 0.5 + Math.sin((x - y) * 9.5 + s * 0.6 + time * 4.1) * 0.24
    const lag = -Math.sign(speed) * c * (y * y * 0.42 + Math.abs(x) * 0.1)
    out[0] = place(d) + x * (1 - 0.34 * c) + (fold * 0.09 - y * 0.12 * Math.sin(s + time)) * c - lag
    out[1] = y * (1 - 0.32 * c) + Math.sin(x * 6 + s + time * 2.2) * 0.12 * c
    out[2] = -d * 0.035 + fold * 0.2 * c
  }

  const spare = new Float32Array(3)
  const sheets: Sheet[] = Array.from({ length: SHOWN }, (_, i) => {
    const layer = { value: i }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H, NX - 1, NY - 1), layered(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.78 }), layer))
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    line.add(mesh)
    return { slot: Math.round(at) - BEHIND + i, layer, mesh, at: mesh.geometry.attributes.position.array as Float32Array, was: new Float32Array(COUNT * 3) }
  })
  const reset = (sheet: Sheet) => {
    sheet.mesh.material.map = maps[wrap(sheet.slot, n)]
    sheet.mesh.material.needsUpdate = true
    for (let k = 0; k < COUNT; k++) {
      want(sheet.slot, k, spare)
      sheet.at.set(spare, k * 3)
    }
    sheet.was.set(sheet.at)
  }
  sheets.forEach(reset)

  /** One tick of cloth. Returns how much it moved. */
  const tick = (sheet: Sheet) => {
    const { at: p, was } = sheet
    const pull = 0.2 - 0.12 * rush
    let moved = 0
    // The pointer in the plane of this poster.
    const deep = -(sheet.slot - at) * 0.035
    const { ray, point } = mouse
    const away = mouse.on && !calm ? (deep - ray.origin.z) / ray.direction.z : 0
    if (away) point.copy(ray.origin).addScaledVector(ray.direction, away)
    for (let k = 0; k < COUNT; k++) {
      const i = k * 3
      want(sheet.slot, k, spare)
      let push = 0
      if (away) {
        const far = (p[i] - point.x) ** 2 + (p[i + 1] - point.y) ** 2
        if (far < 0.2) push = Math.exp(-far / 0.035)
      }
      for (let a = 0; a < 3; a++) {
        const v = (p[i + a] - was[i + a]) * 0.83
        was[i + a] = p[i + a]
        // Depth comes back slower than the rest, so folds linger as the poster settles.
        let next = p[i + a] + v + (spare[a] - p[i + a]) * (a === 2 ? pull * 0.22 : pull)
        if (push) next += a === 2 ? -0.02 * push : (a ? mouse.vy : mouse.vx) * push * 0.35
        p[i + a] = next
        moved = Math.max(moved, Math.abs(next - was[i + a]))
      }
    }
    // Softer cloth keeps its lengths less strictly.
    const rounds = look.softness > 1.4 ? 2 : 3
    for (let round = 0; round < rounds; round++)
      for (let l = 0; l < LINKS.length; l += 4) {
        const a = LINKS[l] * 3
        const b = LINKS[l + 1] * 3
        const x = p[b] - p[a]
        const y = p[b + 1] - p[a + 1]
        const z = p[b + 2] - p[a + 2]
        const long = Math.sqrt(x * x + y * y + z * z) || 1e-6
        const fix = ((long - LINKS[l + 2]) / long) * LINKS[l + 3]
        p[a] += x * fix
        p[a + 1] += y * fix
        p[a + 2] += z * fix
        p[b] -= x * fix
        p[b + 1] -= y * fix
        p[b + 2] -= z * fix
      }
    return moved
  }

  let frame = 0
  let last = 0
  let owed = 0
  let seen = false
  let gone = false

  const draw = (now: number) => {
    frame = 0
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60)
    last = now
    owed = Math.min(owed + dt, 2.5 / 60)
    let moved = 1
    while (owed >= 1 / 60 - 1e-4) {
      owed -= 1 / 60
      time += 1 / 60
      const before = at
      if (calm) at = goal
      else if (!held) {
        speed += ((goal - at) * 62 - speed * 13.5) / 60
        at += speed / 60
      }
      if (calm) speed = 0
      const heat = calm ? 0 : clamp((Math.abs(speed) - 0.25) / 3.2) * Math.min(1.25, look.softness)
      rush += (heat - rush) * (heat > rush ? 0.2 : 0.075)
      if (held) speed *= 0.86
      moved = Math.abs(at - before)
      for (const sheet of sheets) {
        // A poster that leaves on one side comes back on the other as the next one.
        const first = Math.round(at) - BEHIND
        const slot = first + wrap(sheet.slot - first, SHOWN)
        sheet.layer.value = slot - first
        if (slot !== sheet.slot || calm) {
          sheet.slot = slot
          reset(sheet)
        } else moved = Math.max(moved, tick(sheet))
      }
      mouse.vx *= 0.7
      mouse.vy *= 0.7
    }
    for (const { mesh } of sheets) {
      mesh.geometry.attributes.position.needsUpdate = true
      mesh.geometry.computeVertexNormals()
    }
    renderer.render(scene, camera)
    onMove(at, calm ? 0 : speed)
    if (seen && !document.hidden && (held || moved > 0.00004 || Math.abs(goal - at) > 0.001)) wake()
    else last = 0
  }
  function wake() {
    if (!gone) frame ||= requestAnimationFrame(draw)
  }

  const fit = () => {
    const w = root.clientWidth
    const h = root.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // High enough for the front poster, wide enough for its neighbours.
    const view = Math.max(2.35, 2.75 / camera.aspect)
    camera.position.set(0.06, -0.06, view / 2 / Math.tan((FOV * Math.PI) / 360))
    camera.updateProjectionMatrix()
    wake()
  }
  const sizes = new ResizeObserver(fit)
  sizes.observe(root)
  const views = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting
    if (seen) wake()
  })
  views.observe(root)
  document.addEventListener("visibilitychange", wake)

  const caster = new THREE.Raycaster()
  const aim = (x: number, y: number) => {
    caster.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), camera)
    line.updateMatrixWorld()
    mouse.ray.copy(caster.ray).applyMatrix4(line.matrixWorld.clone().invert())
  }

  return {
    go(index) {
      // The nearest way round.
      const ahead = wrap(index - Math.round(goal), n)
      goal = Math.round(goal) + (ahead <= n / 2 ? ahead : ahead - n)
      wake()
    },
    grab() {
      held = true
      goal = at
    },
    drag(dx, dy) {
      const angle = (look.tilt * Math.PI) / 180
      const view = 2 * camera.position.z * Math.tan((FOV * Math.PI) / 360)
      const by = ((dx * Math.cos(angle) - dy * Math.sin(angle)) * view) / root.clientHeight / STEP
      at -= by
      speed = speed * 0.7 - by * 60 * 0.3
      goal = at
      wake()
    },
    drop() {
      held = false
      goal = Math.round(at + clamp(speed * 0.22, -3, 3))
      wake()
      return wrap(goal, n)
    },
    hover(x, y) {
      const { ray } = mouse
      aim(x, y)
      const t = -ray.origin.z / ray.direction.z
      const px = ray.origin.x + ray.direction.x * t
      const py = ray.origin.y + ray.direction.y * t
      if (mouse.on) {
        mouse.vx = clamp(px - mouse.px, -0.12, 0.12)
        mouse.vy = clamp(py - mouse.py, -0.12, 0.12)
      }
      Object.assign(mouse, { on: true, px, py })
      wake()
    },
    leave() {
      mouse.on = false
      wake()
    },
    pick(x, y) {
      aim(x, y)
      const hits = new THREE.Raycaster(caster.ray.origin, caster.ray.direction).intersectObjects(sheets.map((s) => s.mesh))
      const sheet = sheets.find((s) => s.mesh === hits[0]?.object)
      return sheet ? wrap(sheet.slot, n) : null
    },
    goal: () => wrap(Math.round(goal), n),
    dispose() {
      gone = true
      cancelAnimationFrame(frame)
      sizes.disconnect()
      views.disconnect()
      document.removeEventListener("visibilitychange", wake)
      sheets.forEach(({ mesh }) => {
        mesh.geometry.dispose()
        mesh.material.dispose()
      })
      maps.forEach((map) => map.dispose())
      floor.geometry.dispose()
      floor.material.dispose()
      sun.dispose()
      renderer.dispose()
    },
  }
}

/** An endless line of cloth posters: they crumple as they move and settle flat when they stop. */
export function ClothCarousel({ posters, index, defaultIndex = 0, onIndexChange, onSelect, interval = 0, tilt = 30, softness = 1, shadowColor = "#0b1220", showNames = true, className }: ClothCarouselProps) {
  const n = posters.length
  const [own, setOwn] = useState(defaultIndex)
  const current = wrap(index ?? own, n)
  const [paused, setPaused] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const names = useRef<HTMLDivElement>(null)
  const world = useRef<World | null>(null)
  const now = useRef(current)
  const hand = useRef({ down: false, moved: false, x: 0, y: 0 })
  const wheel = useRef(0)
  const images = JSON.stringify(posters.map((p) => p.image))

  useEffect(() => {
    const roll = (at: number, speed: number) => {
      const list = names.current?.children
      if (!list) return
      for (let i = 0; i < list.length; i++) {
        const d = wrap(i - at + list.length / 2, list.length) - list.length / 2
        const el = list[i] as HTMLElement
        el.style.transform = `translateY(${d * 92}%) skewX(${clamp(speed * -5, -22, 22)}deg)`
        el.style.opacity = String(0.13 + 0.87 * clamp(1 - Math.abs(d) * 1.8))
        el.style.visibility = Math.abs(d) < 3.2 ? "visible" : "hidden"
      }
    }
    const made = build(root.current!, canvas.current!, { images: JSON.parse(images), tilt, softness, shadowColor }, now.current, roll)
    world.current = made
    return () => made.dispose()
  }, [images, tilt, softness, shadowColor])

  useEffect(() => {
    now.current = current
    if (world.current && world.current.goal() !== current) world.current.go(current)
  }, [current])

  const show = useCallback((next: number) => {
    const to = wrap(next, n)
    if (index === undefined) setOwn(to)
    if (to !== now.current) onIndexChange?.(to)
    // Dropped back on the same poster, or held by the parent: go home.
    else world.current?.go(to)
  }, [index, n, onIndexChange])

  useEffect(() => {
    if (!interval || paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = setInterval(() => document.hidden || show(now.current + 1), Math.max(700, interval))
    return () => clearInterval(timer)
  }, [interval, paused, show])

  const spot = (e: PointerEvent): [number, number] => {
    const box = root.current!.getBoundingClientRect()
    return [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height]
  }

  const move = (e: PointerEvent) => {
    const h = hand.current
    if (e.pointerType === "mouse" || h.down) world.current?.hover(...spot(e))
    if (!h.down) return
    if (!h.moved) {
      if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < 5) return
      h.moved = true
      world.current?.grab()
    }
    world.current?.drag(e.clientX - h.x, e.clientY - h.y)
    h.x = e.clientX
    h.y = e.clientY
  }

  const up = (e: PointerEvent) => {
    const h = hand.current
    if (!h.down) return
    h.down = false
    if (e.pointerType !== "mouse") world.current?.leave()
    if (h.moved) return show(world.current?.drop() ?? current)
    if (e.type === "pointercancel") return
    const hit = world.current?.pick(...spot(e))
    if (hit === null || hit === undefined) return
    if (hit === current) onSelect?.(hit)
    else show(hit)
  }

  const keys = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      return onSelect?.(current)
    }
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!by) return
    e.preventDefault()
    setPaused(true)
    show(current + by)
  }

  return (
    <div
      ref={root}
      role="group"
      aria-roledescription="carousel"
      aria-label={`${posters[current].name}, ${current + 1} of ${n}`}
      tabIndex={0}
      onKeyDown={keys}
      onPointerDown={(e) => {
        if (e.button) return
        e.currentTarget.setPointerCapture(e.pointerId)
        hand.current = { down: true, moved: false, x: e.clientX, y: e.clientY }
        setPaused(true)
      }}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={() => world.current?.leave()}
      onWheel={(e) => {
        // Only sideways, so the page still scrolls.
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || e.timeStamp - wheel.current < 260) return
        wheel.current = e.timeStamp
        setPaused(true)
        show(now.current + Math.sign(e.deltaX))
      }}
      className={cn("relative size-full cursor-grab touch-pan-y overflow-hidden text-foreground outline-none select-none [container-type:size] active:cursor-grabbing focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring", className)}
    >
      {showNames && (
        <div ref={names} aria-hidden className="absolute inset-0 grid place-items-center text-[min(27cqh,20cqw)] leading-none font-medium tracking-[-0.05em]">
          {/* Short lists repeat, so there is always a name above and below. */}
          {Array.from({ length: Math.ceil(7 / n) }, () => posters).flat().map((poster, i) => (
            <span key={i} className="invisible whitespace-nowrap [grid-area:1/1] will-change-transform">
              {poster.name}
            </span>
          ))}
        </div>
      )}
      <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
      <span role="status" className="sr-only">
        {posters[current].name}
      </span>
    </div>
  )
}
