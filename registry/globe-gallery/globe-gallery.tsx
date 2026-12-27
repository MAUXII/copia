"use client"

// Rebuilt from the Globe Gallery of Osmo (https://www.osmo.supply/resource/globe-gallery).

import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

export type GlobeImage = { src: string; alt: string }

export type GlobeGalleryProps = {
  /** Photos. They repeat until the globe is full. */
  images: GlobeImage[]
  /** Bands from top to bottom. */
  rows?: number
  /** Space between tiles, as a share of a tile. */
  gap?: number
  /** Roundness of the tile corners, as a share of its height. */
  radius?: number
  /** Degrees a second it turns by itself. 0 is still. */
  speed?: number
  /** How much the far side fades into the page, from 0 to 1. */
  fade?: number
  /** Photo in front, by its index in `images`. Leave unset to let the globe keep its own. */
  selected?: number | null
  onSelect?: (index: number | null) => void
  className?: string
}

const TALL = (152 / 180) * Math.PI // the globe is open at the poles
const FOV = 28
const CELL = { w: 400, h: 336 }

const VERTEX = /* glsl */ `
  attribute vec3 center;
  attribute vec2 size;
  attribute float tile;
  attribute float layer;
  uniform float intro, lift, chosen, big;
  varying vec2 vUv;
  varying float vLayer, vChosen, vIn;
  float out4(float t) { return 1.0 - pow(1.0 - t, 4.0); }
  void main() {
    vUv = uv;
    vLayer = layer;
    vChosen = step(abs(tile - chosen), 0.5) * lift;
    // Tiles land from the outside, in an order that looks shuffled.
    float late = fract(sin(tile * 12.9898) * 43758.5453) * 0.45;
    float t = out4(clamp((intro - late) / 0.55, 0.0, 1.0));
    vIn = t;
    vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), center));
    vec3 north = cross(center, east);
    vec2 flat2 = (uv - 0.5) * size;
    vec3 bent = position;
    bent = mix(center * 1.9 + (bent - center) * 0.2, bent, t);
    // The chosen tile leaves the globe, straightens and grows.
    vec3 card = center * 1.42 + (east * flat2.x + north * flat2.y) * big;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(mix(bent, card, vChosen), 1.0);
  }
`

const FRAGMENT = /* glsl */ `
  precision highp sampler2DArray;
  uniform sampler2DArray photos;
  uniform vec3 page;
  uniform float corner, aspect, lift, fade;
  varying vec2 vUv;
  varying float vLayer, vChosen, vIn;
  void main() {
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
    vec2 q = abs(p) - vec2(aspect, 1.0) * 0.5 + corner;
    float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
    float inside = clamp(0.5 - d / max(fwidth(d), 1e-4), 0.0, 1.0) * smoothstep(0.0, 0.4, vIn);
    if (inside < 0.01) discard;
    vec3 color = texture(photos, vec3(vUv, vLayer)).rgb;
    #ifdef FAR
      float away = fade;
    #else
      float away = 0.0;
    #endif
    away = max(away, lift * (1.0 - step(0.001, vChosen)) * 0.62);
    gl_FragColor = vec4(mix(color, page, away), inside);
  }
`

type Tile = { lon: number; lat: number; image: number; row: number }

/** Bands of tiles that all have about the same shape: fewer of them near the poles. */
function layout(rows: number, count: number, gap: number) {
  const tall = TALL / rows
  const tiles: Tile[] = []
  const bands: { from: number; many: number; shift: number }[] = []
  for (let row = 0; row < rows; row++) {
    const lat = TALL / 2 - (row + 0.5) * tall
    const many = Math.max(3, Math.round((2 * Math.PI * Math.cos(lat)) / (tall * (CELL.w / CELL.h))))
    const shift = row % 2 ? 0.5 : 0
    bands.push({ from: tiles.length, many, shift })
    for (let i = 0; i < many; i++) tiles.push({ lon: ((i + shift) / many) * 2 * Math.PI, lat, row, image: (i + row * 5) % count })
  }
  const n = 8 // steps across a tile
  const at: number[] = []
  const uv: number[] = []
  const center: number[] = []
  const size: number[] = []
  const id: number[] = []
  const layer: number[] = []
  const index: number[] = []
  tiles.forEach((tile, k) => {
    const wide = ((2 * Math.PI) / bands[tile.row].many) * (1 - gap)
    const high = tall * (1 - gap)
    const base = at.length / 3
    const c = point(tile.lon, tile.lat)
    for (let y = 0; y <= n; y++)
      for (let x = 0; x <= n; x++) {
        at.push(...point(tile.lon + (x / n - 0.5) * wide, tile.lat + (y / n - 0.5) * high))
        uv.push(x / n, y / n)
        center.push(...c)
        size.push(high * (CELL.w / CELL.h), high)
        id.push(k)
        layer.push(tile.image)
        if (x < n && y < n) {
          const a = base + y * (n + 1) + x
          index.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1)
        }
      }
  })
  const geometry = new THREE.BufferGeometry()
  const set = (name: string, data: number[], items: number) => geometry.setAttribute(name, new THREE.Float32BufferAttribute(data, items))
  set("position", at, 3)
  set("uv", uv, 2)
  set("center", center, 3)
  set("size", size, 2)
  set("tile", id, 1)
  set("layer", layer, 1)
  geometry.setIndex(index)
  return { geometry, tiles, bands, tall }
}

const point = (lon: number, lat: number): [number, number, number] => [Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat)]
/** The short way round, between -PI and PI. */
const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

type World = {
  choose: (image: number | null) => void
  grab: () => void
  drag: (dx: number, dy: number) => void
  drop: (vx: number, vy: number) => void
  pick: (x: number, y: number) => number | null
  dispose: () => void
}

function build(root: HTMLElement, canvas: HTMLCanvasElement, look: Required<Pick<GlobeGalleryProps, "images" | "rows" | "gap" | "radius" | "speed" | "fade">>): World {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50)
  const globe = new THREE.Group()
  globe.rotation.order = "XYZ"
  scene.add(globe)

  const { images, gap, speed } = look
  const { geometry, tiles, bands, tall } = layout(Math.max(3, Math.round(look.rows)), images.length, gap)

  // One layer for each photo, cropped to the shape of a tile.
  const pixels = new Uint8Array(CELL.w * CELL.h * 4 * images.length)
  const photos = new THREE.DataArrayTexture(pixels, CELL.w, CELL.h, images.length)
  photos.format = THREE.RGBAFormat
  photos.generateMipmaps = true
  photos.minFilter = THREE.LinearMipmapLinearFilter
  photos.magFilter = THREE.LinearFilter
  photos.anisotropy = 8

  const uniforms = {
    photos: { value: photos },
    page: { value: new THREE.Color() },
    intro: { value: 0 },
    lift: { value: 0 },
    chosen: { value: -1 },
    big: { value: 1 },
    corner: { value: look.radius },
    aspect: { value: CELL.w / CELL.h },
    fade: { value: look.fade },
  }
  const pass = (side: THREE.Side) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side, transparent: true, defines: side === THREE.BackSide ? { FAR: 1 } : {} })
  // Far half first, so the edges of the near half blend over it.
  const sides = [pass(THREE.BackSide), pass(THREE.FrontSide)]
  sides.forEach((material, i) => {
    const mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.renderOrder = i
    globe.add(mesh)
  })

  let ready = false
  let gone = false
  const pen = document.createElement("canvas")
  pen.width = CELL.w
  pen.height = CELL.h
  const ink = pen.getContext("2d", { willReadFrequently: true })!
  Promise.all(
    images.map(async ({ src }, i) => {
      const img = new Image()
      img.crossOrigin = "anonymous"
      img.src = src
      await img.decode().catch(() => {})
      if (gone || !img.naturalWidth) return
      const k = Math.max(CELL.w / img.naturalWidth, CELL.h / img.naturalHeight)
      ink.setTransform(1, 0, 0, -1, 0, CELL.h) // textures start at the bottom
      ink.drawImage(img, (CELL.w - img.naturalWidth * k) / 2, (CELL.h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k)
      pixels.set(ink.getImageData(0, 0, CELL.w, CELL.h).data, i * CELL.w * CELL.h * 4)
    }),
  ).then(() => {
    if (gone) return
    photos.needsUpdate = true
    ready = true
    wake()
  })

  // The far side fades into the page, so it follows the theme.
  const paper = () => {
    const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
    probe.fillStyle = getComputedStyle(root.lastElementChild!).backgroundColor
    probe.fillRect(0, 0, 1, 1)
    const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
    uniforms.page.value.setRGB(r / 255, g / 255, b / 255, THREE.LinearSRGBColorSpace)
    wake()
  }

  let yaw = 0
  let pitch = 0.16
  let vy = (speed * Math.PI) / 180
  let vx = 0
  let held = false
  let aim: { yaw: number; pitch: number } | null = null
  let frame = 0
  let last = 0
  let seen = false

  const draw = (now: number) => {
    frame = 0
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60)
    last = now
    if (ready) uniforms.intro.value = calm ? 1 : Math.min(1, uniforms.intro.value + dt / 1.7)
    const idle = calm ? 0 : (speed * Math.PI) / 180
    if (aim) {
      const k = calm ? 1 : 1 - Math.exp(-dt * 6.5)
      yaw += near(aim.yaw - yaw) * k
      pitch += (aim.pitch - pitch) * k
      vx = vy = 0
    } else if (!held) {
      const k = 1 - Math.exp(-dt * 2.2)
      vy += (idle - vy) * k
      vx += (0 - vx) * k
      yaw += vy * dt
      pitch += vx * dt
      // It leans back towards its resting tilt.
      pitch += (0.16 - pitch) * (1 - Math.exp(-dt * 0.5))
    }
    pitch = Math.max(-1.25, Math.min(1.25, pitch))
    const lift = uniforms.lift
    lift.value += ((aim ? 1 : 0) - lift.value) * (calm ? 1 : 1 - Math.exp(-dt * (aim ? 6.5 : 10)))
    if (!aim && lift.value < 0.004) {
      lift.value = 0
      uniforms.chosen.value = -1
    }
    globe.rotation.set(pitch, yaw, 0)
    renderer.render(scene, camera)
    const still = calm || (aim && Math.abs(near(aim.yaw - yaw)) + Math.abs(aim.pitch - pitch) + 1 - lift.value < 0.002)
    if (seen && !document.hidden && !(still && uniforms.intro.value >= 1 && !held)) wake()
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
    // The whole globe fits in 90% of the shorter side.
    const half = (FOV / 2) * (Math.PI / 180)
    const reach = Math.atan(Math.tan(half) * Math.min(1, camera.aspect) * 0.9)
    camera.position.z = 1 / Math.sin(reach)
    camera.updateProjectionMatrix()
    // A chosen photo is 58% of the height, or 78% of the width.
    const view = 2 * Math.tan(half) * (camera.position.z - 1.42)
    uniforms.big.value = Math.min((view * 0.58) / (tall * (1 - gap)), (view * camera.aspect * 0.78) / (tall * (1 - gap) * uniforms.aspect.value))
    wake()
  }
  const sizes = new ResizeObserver(fit)
  sizes.observe(root)
  const views = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting
    if (seen) wake()
  })
  views.observe(root)
  const theme = new MutationObserver(paper)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] })
  document.addEventListener("visibilitychange", wake)
  paper()

  return {
    choose(image) {
      if (image === null) aim = null
      else {
        // The copy of this photo that needs the least turning.
        const already = uniforms.chosen.value >= 0 && aim ? tiles[uniforms.chosen.value] : null
        if (already?.image === image) return
        let best = -1
        let least = Infinity
        tiles.forEach((tile, i) => {
          if (tile.image !== image) return
          const far = Math.abs(near(-tile.lon - yaw)) + Math.abs(tile.lat - pitch) * 1.2
          if (far < least) {
            least = far
            best = i
          }
        })
        if (best < 0) return
        uniforms.chosen.value = best
        if (already) uniforms.lift.value = 0.25
        aim = { yaw: yaw + near(-tiles[best].lon - yaw), pitch: tiles[best].lat }
      }
      wake()
    },
    grab() {
      held = true
      vx = vy = 0
    },
    drag(dx, dy) {
      const k = 2.3 / Math.min(root.clientWidth, root.clientHeight)
      yaw += dx * k
      pitch += dy * k
      wake()
    },
    drop(x, y) {
      held = false
      const k = 2.3 / Math.min(root.clientWidth, root.clientHeight)
      vy = Math.max(-6, Math.min(6, x * k))
      vx = Math.max(-4, Math.min(4, y * k))
      wake()
    },
    pick(x, y) {
      const ray = new THREE.Raycaster()
      ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), camera)
      const hit = ray.ray.intersectSphere(new THREE.Sphere(new THREE.Vector3(), 1), new THREE.Vector3())
      if (!hit) return null
      globe.updateMatrixWorld()
      globe.worldToLocal(hit)
      const row = Math.floor((TALL / 2 - Math.asin(Math.max(-1, Math.min(1, hit.y)))) / tall)
      const band = bands[row]
      if (!band) return null
      const turn = Math.atan2(hit.x, hit.z) / (2 * Math.PI)
      const i = Math.round(turn * band.many - band.shift)
      return tiles[band.from + (((i % band.many) + band.many) % band.many)].image
    },
    dispose() {
      gone = true
      cancelAnimationFrame(frame)
      sizes.disconnect()
      views.disconnect()
      theme.disconnect()
      document.removeEventListener("visibilitychange", wake)
      geometry.dispose()
      photos.dispose()
      sides.forEach((material) => material.dispose())
      renderer.dispose()
    },
  }
}

/** Photos tiled over a globe: spin it, or press a photo and it turns to you and comes out. */
export function GlobeGallery({ images, rows = 7, gap = 0.12, radius = 0.1, speed = 6, fade = 0.78, selected, onSelect, className }: GlobeGalleryProps) {
  const [own, setOwn] = useState<number | null>(null)
  const current = selected === undefined ? own : selected
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const world = useRef<World | null>(null)
  const now = useRef(current)
  const hand = useRef({ down: false, moved: false, x: 0, y: 0, vx: 0, vy: 0, time: 0 })
  // A new array with the same photos must not build the globe again.
  const key = JSON.stringify(images)

  useEffect(() => {
    const made = build(root.current!, canvas.current!, { images: JSON.parse(key), rows, gap, radius, speed, fade })
    world.current = made
    made.choose(now.current)
    return () => made.dispose()
  }, [key, rows, gap, radius, speed, fade])

  useEffect(() => {
    now.current = current
    world.current?.choose(current)
  }, [current])

  const select = (next: number | null) => {
    if (selected === undefined) setOwn(next)
    if (next !== current) onSelect?.(next)
  }

  const down = (e: PointerEvent) => {
    if (e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    hand.current = { down: true, moved: false, x: e.clientX, y: e.clientY, vx: 0, vy: 0, time: e.timeStamp }
  }
  const move = (e: PointerEvent) => {
    const h = hand.current
    if (!h.down) return
    const dx = e.clientX - h.x
    const dy = e.clientY - h.y
    if (!h.moved) {
      if (Math.hypot(dx, dy) < 5) return
      h.moved = true
      select(null)
      world.current?.grab()
    }
    const dt = Math.max(0.004, (e.timeStamp - h.time) / 1000)
    h.vx = h.vx * 0.6 + (dx / dt) * 0.4
    h.vy = h.vy * 0.6 + (dy / dt) * 0.4
    Object.assign(h, { x: e.clientX, y: e.clientY, time: e.timeStamp })
    world.current?.drag(dx, dy)
  }
  const up = (e: PointerEvent) => {
    const h = hand.current
    if (!h.down) return
    h.down = false
    if (h.moved) {
      const stopped = e.timeStamp - h.time > 90
      return world.current?.drop(stopped ? 0 : h.vx, stopped ? 0 : h.vy)
    }
    if (current !== null || e.type === "pointercancel") return select(null)
    const box = e.currentTarget.getBoundingClientRect()
    select(world.current?.pick((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height) ?? null)
  }

  const keys = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (e.key === "Escape") return select(null)
    if (!by && e.key !== "Enter" && e.key !== " ") return
    e.preventDefault()
    if (by) select(current === null ? 0 : (current + by + images.length) % images.length)
    else select(current === null ? 0 : null)
  }

  return (
    <div
      ref={root}
      role="group"
      aria-roledescription="photo globe"
      aria-label={`${images.length} photos. Use the arrow keys to bring one to the front.`}
      tabIndex={0}
      onKeyDown={keys}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      className={cn("relative size-full cursor-grab touch-none overflow-hidden outline-none select-none active:cursor-grabbing focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring", className)}
    >
      <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
      <span role="status" className="sr-only">
        {current === null ? "" : images[current]?.alt}
      </span>
      {/* Read for the colour of the page. */}
      <span aria-hidden className="invisible absolute size-0 bg-background" />
    </div>
  )
}
