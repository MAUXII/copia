"use client"

// Rebuilt from the badge case by aron (https://x.com/designbyaron/status/2115855159884698076). Only the video was used.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

export type MedalShape = "hexagon" | "diamond" | "marquise" | "emerald" | "shield" | "kite" | "bar" | "pentagon"
export type Medal = {
  id: string
  name: string
  /** What it was given for. For a medal that is still missing: how to get it. */
  detail: string
  /** When it was earned. Leave it out and its place in the foam stays empty. */
  earned?: string
  color: string
  shape: MedalShape
}

export type MedalCaseProps = {
  /** Up to twelve medals, in the order of their places. */
  medals: Medal[]
  /** Printed on the lid. */
  title: string
  /** Second line inside the lid. */
  subtitle?: string
  /** Whether the case is open. Leave it out and pressing the case opens it. */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The medal in your hand, by id. Leave it out and pressing a medal takes it. */
  selected?: string | null
  onSelect?: (id: string | null) => void
  /** Time between two medals falling in, in ms. */
  stagger?: number
  /** Aluminium of the lid and the edges. */
  metalColor?: string
  sideColor?: string
  foamColor?: string
  /** Setting around every stone. */
  rimColor?: string
  textColor?: string
  className?: string
}

const W = 10
const D = 6
const BASE = 0.95
const LID = 0.5
const EDGE = 0.55
const OPEN = (97 * Math.PI) / 180
const OUTLINES: Record<MedalShape, [number, number][]> = {
  hexagon: [[0, 0.86], [0.76, 0.43], [0.76, -0.43], [0, -0.86], [-0.76, -0.43], [-0.76, 0.43]],
  diamond: [[0, 0.9], [0.9, 0], [0, -0.9], [-0.9, 0]],
  marquise: [[0, 0.72], [0.92, 0.2], [0.92, -0.2], [0, -0.72], [-0.92, -0.2], [-0.92, 0.2]],
  emerald: [[0, 0.88], [0.54, 0.62], [0.54, -0.5], [0, -0.88], [-0.54, -0.62], [-0.54, 0.5]],
  shield: [[0, 0.8], [0.94, 0.64], [0.88, -0.62], [0.1, -0.88], [-0.96, -0.7], [-0.88, 0.62]],
  kite: [[0, 0.98], [0.6, 0], [0, -0.98], [-0.6, 0]],
  bar: [[-0.5, 0.76], [0.5, 0.76], [0.96, 0], [0.5, -0.76], [-0.5, -0.76], [-0.96, 0]],
  pentagon: [[-0.14, 0.88], [0.8, 0.16], [0.7, -0.5], [0, -0.82], [-0.82, -0.42], [-0.74, 0.3]],
}
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const smooth = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))

function rounded(w: number, h: number, r: number) {
  const s = new THREE.Shape()
  s.moveTo(-w / 2 + r, -h / 2)
  s.lineTo(w / 2 - r, -h / 2)
  s.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0, false)
  s.lineTo(w / 2, h / 2 - r)
  s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, false)
  s.lineTo(-w / 2 + r, h / 2)
  s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(-w / 2, -h / 2 + r)
  s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}
const outline = (shape: MedalShape, scale: number, x = 0, y = 0) => OUTLINES[shape].map(([a, b]) => new THREE.Vector2(a * scale + x, b * scale + y))

/** Lies flat with its top at `top`, whatever the shape. */
function slab(shape: THREE.Shape, tall: number, top: number, bevel = 0.03) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: tall - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 10 })
  return g.rotateX(-Math.PI / 2).translate(0, top - tall + bevel, 0)
}

/** A cut stone: a ring of facets round a flat table, each one its own plane so it takes its own light. */
function stone(shape: MedalShape) {
  const outer = outline(shape, 0.8)
  const n = outer.length
  const table = outer.map((p, i) => p.clone().lerp(outer[(i + 1) % n], 0.5).multiplyScalar(0.5))
  const at: number[] = []
  const tint: number[] = []
  // Real stones show light from below, so neighbours differ more than their angle alone explains
  const add = (...points: [THREE.Vector2, number][]) => {
    const [x, y] = [0, 1].map((k) => points.reduce((sum, [p]) => sum + p.getComponent(k), 0))
    const v = 1 + 0.2 * Math.sin(Math.atan2(y, x) * 3 + 0.9) + 0.16 * Math.cos(Math.atan2(y, x) - 0.5)
    points.forEach(([p, h]) => {
      at.push(p.x, p.y, h)
      tint.push(v, v, v)
    })
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    add([outer[i], 0], [table[i], 0.2], [outer[j], 0])
    add([outer[j], 0], [table[i], 0.2], [table[j], 0.2])
    add([table[i], 0.2], [new THREE.Vector2(), 0.26], [table[j], 0.2])
  }
  // The outlines run clockwise, so this order already faces up
  const g = new THREE.BufferGeometry()
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3))
  g.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3))
  g.computeVertexNormals()
  return g.rotateX(-Math.PI / 2)
}

/** A small photo studio for the metal to reflect: dark floor, pale walls, two soft boxes. */
function studio() {
  const el = document.createElement("canvas")
  el.width = 256
  el.height = 128
  const c = el.getContext("2d")!
  const sky = c.createLinearGradient(0, 0, 0, 128)
  sky.addColorStop(0, "#ffffff")
  sky.addColorStop(0.45, "#cfd4dc")
  sky.addColorStop(0.54, "#dfe5ee")
  sky.addColorStop(0.72, "#a9aeb8")
  sky.addColorStop(1, "#5d6068")
  c.fillStyle = sky
  c.fillRect(0, 0, 256, 128)
  c.filter = "blur(5px)"
  c.fillStyle = "#ffffff"
  c.fillRect(20, 18, 62, 30)
  c.fillRect(150, 8, 44, 34)
  c.fillStyle = "#30333a"
  c.fillRect(96, 30, 34, 40)
  c.fillRect(214, 34, 26, 40)
  const map = new THREE.CanvasTexture(el)
  map.mapping = THREE.EquirectangularReflectionMapping
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

type Look = { metalColor: string; sideColor: string; foamColor: string; rimColor: string; textColor: string }
type Wish = { open: boolean; held: string | null; hint: string | null; hover: string | null; stagger: number }
type World = { wish: (w: Wish) => void; spin: (dx: number, dy: number, end?: boolean) => void; dispose: () => void }

function build(canvas: HTMLCanvasElement, root: HTMLElement, medals: Medal[], title: string, subtitle: string, look: Look, spots: Map<string, HTMLElement>, first: Wish, still: boolean): World {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = studio()
  const env = pmrem.fromEquirectangular(room)
  scene.environment = env.texture
  scene.environmentIntensity = 0.62
  room.dispose()
  pmrem.dispose()
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 200)
  const sun = new THREE.DirectionalLight("#ffffff", 2.3)
  sun.position.set(-7, 15, 7)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 5
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.02
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 })
  scene.add(sun)

  const trash: { dispose: () => void }[] = [renderer, env]
  const keep = <T extends { dispose: () => void }>(thing: T) => {
    trash.push(thing)
    return thing
  }
  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, cast = true) => {
    const mesh = new THREE.Mesh(keep(geometry), material)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const metal = keep(new THREE.MeshStandardMaterial({ color: look.metalColor, metalness: 0.75, roughness: 0.36 }))
  const side = keep(new THREE.MeshStandardMaterial({ color: look.sideColor, metalness: 0.45, roughness: 0.42 }))
  const foam = keep(new THREE.MeshStandardMaterial({ color: look.foamColor, metalness: 0, roughness: 1, envMapIntensity: 0.55 }))
  const deep = keep(new THREE.MeshStandardMaterial({ color: new THREE.Color(look.foamColor).multiplyScalar(0.5), roughness: 1, envMapIntensity: 0.4 }))
  const rim = keep(new THREE.MeshStandardMaterial({ color: look.rimColor, metalness: 0.25, roughness: 0.32 }))
  const black = keep(new THREE.MeshStandardMaterial({ color: "#0b0c0d", roughness: 0.6 }))

  const ground = add(scene, new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), keep(new THREE.ShadowMaterial({ opacity: 0.2 })), false)
  ground.position.y = -0.01

  // The tray
  const [fw, fd] = [W - EDGE * 2, D - EDGE * 2]
  const ring = (grow = 0) => {
    const s = rounded(W + grow, D + grow, 0.32)
    s.holes.push(rounded(fw, fd, 0.14))
    return s
  }
  add(scene, slab(ring(), BASE - 0.06, BASE - 0.06, 0), side)
  add(scene, slab(ring(0.05), 0.1, BASE, 0.03), metal)
  const cols = medals.length <= 6 ? 3 : 4
  const rows = Math.max(1, Math.ceil(medals.length / cols))
  const fit = Math.min(1, fw / cols / 2.2, fd / rows / 2.35)
  const spotOf = (i: number) => [((i % cols) - (cols - 1) / 2) * (fw / cols), (Math.floor(i / cols) - (rows - 1) / 2) * (fd / rows)]
  const sheet = rounded(fw, fd, 0.14)
  medals.forEach((m, i) => sheet.holes.push(new THREE.Path(outline(m.shape, fit * 1.06, spotOf(i)[0], -spotOf(i)[1]))))
  add(scene, slab(sheet, 0.42, BASE - 0.1, 0), foam)
  add(scene, new THREE.PlaneGeometry(fw, fd).rotateX(-Math.PI / 2).translate(0, BASE - 0.5, 0), deep, false)

  // The lid turns on the back edge
  const lid = new THREE.Group()
  lid.position.set(0, BASE + 0.01, -D / 2)
  scene.add(lid)
  add(lid, slab(ring(), LID - 0.12, LID - 0.06, 0).translate(0, 0, D / 2), side)
  add(lid, slab(ring(0.05), 0.08, 0.07, 0.02).translate(0, 0, D / 2), metal)
  const plate = document.createElement("canvas")
  const plateMap = keep(new THREE.CanvasTexture(plate))
  const inner = document.createElement("canvas")
  const innerMap = keep(new THREE.CanvasTexture(inner))
  for (const map of [plateMap, innerMap]) {
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
  }
  add(lid, slab(rounded(W + 0.05, D + 0.05, 0.32), 0.1, LID + 0.02, 0.03).translate(0, 0, D / 2), metal)
  const flat = (w: number, d: number, r: number) => {
    const g = new THREE.ShapeGeometry(rounded(w, d, r), 10)
    const [p, uv] = [g.attributes.position, g.attributes.uv]
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / d + 0.5)
    return g
  }
  add(lid, flat(W - 0.1, D - 0.1, 0.28).rotateX(-Math.PI / 2).translate(0, LID + 0.026, D / 2), keep(new THREE.MeshStandardMaterial({ map: plateMap, metalness: 0.75, roughness: 0.36 })), false)
  add(lid, flat(fw + 0.02, fd + 0.02, 0.14).rotateX(Math.PI / 2).translate(0, 0.05, D / 2), keep(new THREE.MeshStandardMaterial({ map: innerMap, metalness: 0, roughness: 1, envMapIntensity: 0.55 })), false)

  // Two latches that flip down
  const latches = [-2.65, 2.65].map((x) => {
    add(scene, slab(rounded(0.86, 0.1, 0.02), 0.5, BASE - 0.02, 0).translate(x, 0, D / 2 + 0.01), black, false)
    add(lid, slab(rounded(0.62, 0.1, 0.02), 0.2, 0.3, 0).translate(x, 0, D + 0.01), black, false)
    const hinge = new THREE.Group()
    hinge.position.set(x, BASE - 0.36, D / 2 + 0.07)
    scene.add(hinge)
    add(hinge, slab(rounded(0.64, 0.12, 0.05), 0.72, 0.68, 0.025), metal)
    add(hinge, slab(rounded(0.26, 0.02, 0.008), 0.05, 0.5, 0).translate(0, 0, 0.062), black, false)
    return hinge
  })

  // The medals
  const twinkle = document.createElement("canvas")
  twinkle.width = twinkle.height = 64
  const tc = twinkle.getContext("2d")!
  tc.fillStyle = "#fff"
  tc.translate(32, 32)
  tc.beginPath()
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    tc[i ? "lineTo" : "moveTo"](Math.cos(a) * 31, Math.sin(a) * 31)
    tc.quadraticCurveTo(0, 0, Math.cos(a + Math.PI / 2) * 31, Math.sin(a + Math.PI / 2) * 31)
  }
  tc.fill()
  const twinkleMap = keep(new THREE.CanvasTexture(twinkle))
  const pieces = medals.map((m, i) => {
    const [x, z] = spotOf(i)
    const group = new THREE.Group()
    const frame = new THREE.Shape(outline(m.shape, 1))
    frame.holes.push(new THREE.Path(outline(m.shape, 0.79)))
    const gem = keep(new THREE.MeshPhysicalMaterial({ color: m.color, emissive: m.color, emissiveIntensity: 0.1, roughness: 0.2, metalness: 0, flatShading: true, vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.25 }))
    const star = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: twinkleMap, transparent: true, depthTest: false })))
    star.visible = false
    if (m.earned) {
      add(group, slab(frame, 0.3, 0.15, 0.05), rim)
      add(group, slab(new THREE.Shape(outline(m.shape, 0.97)), 0.08, -0.07, 0.02), rim)
      add(group, stone(m.shape).translate(0, -0.02, 0), gem).receiveShadow = false
      const peak = OUTLINES[m.shape].reduce((a, b) => (b[1] > a[1] ? b : a))
      star.position.set(peak[0] * 0.92, 0.2, -peak[1] * 0.92)
      group.add(star)
    }
    group.visible = false
    scene.add(group)
    const rest = new THREE.Vector3(x, BASE - 0.1, z)
    return { m, group, gem, star, rest, k: 0, vk: 0, near: 0, born: -1, landed: false, glint: -9 }
  })

  const font = getComputedStyle(root).fontFamily
  const words = (lines: { text: string; y: number; size: number; alpha: number; weight?: number }[], alpha: number, wide: number, set: boolean) => {
    const c = inner.getContext("2d")!
    inner.width = 1400
    inner.height = Math.round((1400 * fd) / fw)
    c.fillStyle = look.foamColor
    c.fillRect(0, 0, inner.width, inner.height)
    c.fillStyle = look.textColor
    c.textBaseline = "alphabetic"
    for (const l of lines) {
      c.globalAlpha = l.alpha * alpha
      let size = l.size
      do c.font = `${l.weight ?? 500} ${size}px ${font}`
      while (c.measureText(l.text).width > wide && --size > 20)
      c.letterSpacing = `${-size * 0.02}px`
      c.fillText(l.text, 84, l.y)
    }
    // The whole set in small: earned ones in colour, the others as an outline
    if (set)
      medals.forEach((m, i) => {
        c.beginPath()
        OUTLINES[m.shape].forEach(([a, b]) => c.lineTo(120 + i * 92 + a * 32, 652 - b * 32))
        c.closePath()
        c.globalAlpha = alpha * (m.earned ? 1 : 0.4)
        c.fillStyle = m.color
        c.strokeStyle = look.textColor
        c.lineWidth = 4
        if (m.earned) c.fill()
        else c.stroke()
      })
    innerMap.needsUpdate = true
  }
  const paintPlate = () => {
    const c = plate.getContext("2d")!
    plate.width = 1400
    plate.height = 840
    c.fillStyle = look.metalColor
    c.fillRect(0, 0, 1400, 840)
    // Brushed: thousands of faint strokes along the length
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = i % 2 ? "rgb(255 255 255 / .05)" : "rgb(0 0 0 / .045)"
      c.fillRect(Math.random() * 1400 - 200, Math.random() * 840, 200 + Math.random() * 500, 1)
    }
    c.fillStyle = "#15171a"
    for (const [x, y] of [[44, 44], [1356, 44], [44, 796], [1356, 796]]) {
      c.beginPath()
      c.arc(x, y, 15, 0, 7)
      c.fill()
    }
    c.fillStyle = look.sideColor
    let size = 190
    do c.font = `650 ${size}px ${font}`
    while (c.measureText(title).width > 1120 && (size -= 4) > 30)
    c.letterSpacing = `${-size * 0.045}px`
    c.fillText(title, 90, 730)
    medals.filter((m) => m.earned).slice(0, 3).forEach((m, i) => {
      const [x, y, s, turn] = [[720, 270, 105, -0.12], [975, 330, 92, 0.16], [1190, 215, 98, 0.05]][i]
      c.save()
      c.translate(x, y)
      c.rotate(turn)
      const path = (k: number) => {
        c.beginPath()
        OUTLINES[m.shape].forEach(([a, b], n) => c[n ? "lineTo" : "moveTo"](a * s * k, -b * s * k))
        c.closePath()
      }
      c.lineJoin = "round"
      c.lineWidth = 26
      c.strokeStyle = c.fillStyle = "#ffffff"
      path(1)
      c.stroke()
      c.fillStyle = m.color
      c.fill()
      c.fillStyle = "rgb(255 255 255 / .28)"
      c.beginPath()
      OUTLINES[m.shape].slice(0, 3).forEach(([a, b]) => c.lineTo(a * s, -b * s))
      c.lineTo(0, 0)
      c.fill()
      c.restore()
    })
    plateMap.needsUpdate = true
  }
  paintPlate()

  // Camera: as close as it can be while everything stays in the picture
  const up = (46 * Math.PI) / 180
  const eye = new THREE.Vector3(0, Math.sin(up), Math.cos(up))
  const top = BASE + D * Math.sin(OPEN)
  const back = -D / 2 + D * Math.cos(OPEN)
  const views = [
    { at: new THREE.Vector3(0, 0.4, 0.15), box: [[-5.3, 0, 3.4], [5.9, 0, 3.4], [-5.1, 1.5, -3], [5.5, 1.5, -3]], far: 30, air: 1.14 },
    { at: new THREE.Vector3(0, 2.3, -0.9), box: [[-5.3, -0.2, 3.5], [5.9, -0.2, 3.5], [-5.1, top + 0.3, back - 0.4], [5.3, top + 0.3, back - 0.4]], far: 30, air: 0.97 },
  ]
  const p = new THREE.Vector3()
  const resize = () => {
    const [w, h] = [root.clientWidth, root.clientHeight]
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    for (const v of views) {
      for (let i = 0; i < 14; i++) {
        camera.position.copy(v.at).addScaledVector(eye, v.far)
        camera.lookAt(v.at)
        camera.updateMatrixWorld()
        const worst = Math.max(...v.box.map(([x, y, z]) => (p.set(x, y, z).project(camera), Math.max(Math.abs(p.x), Math.abs(p.y)))))
        v.far = clamp(v.far * (worst / 0.94), 8, 160)
      }
      v.far *= v.air
    }
    wake()
  }

  let wish = first
  const s = { latch: 0, vLatch: 0, lid: 0, vLid: 0, dropped: 0, yaw: 0, pitch: 0, vy: 0, vp: 0, grabbed: false, text: "", fade: 1 }
  if (first.open) Object.assign(s, { latch: 1, lid: 1 })
  let lines: Parameters<typeof words>[0] = []
  let frame = 0
  let last = 0
  const spring = (at: number, v: number, to: number, k: number, d: number, dt: number) => {
    const speed = v + ((to - at) * k - v * d) * dt
    return [at + speed * dt, speed]
  }
  const held = new THREE.Vector3()
  const face = new THREE.Quaternion()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()

  const draw = (time: number) => {
    frame = 0
    const dt = clamp((time - (last || time - 16)) / 1000, 0.001, 0.034)
    last = time
    // Latches first, then the lid; the other way round to close
    const steps = still ? 0 : 4
    if (still) Object.assign(s, { latch: wish.open ? 1 : 0, lid: wish.open ? 1 : 0, vLid: 0, vLatch: 0 })
    for (let i = 0; i < steps; i++) {
      ;[s.latch, s.vLatch] = spring(s.latch, s.vLatch, wish.open || s.lid > 0.03 ? 1 : 0, 260, 24, dt / 4)
      ;[s.lid, s.vLid] = spring(s.lid, s.vLid, wish.open && s.latch > 0.8 ? 1 : 0, wish.open ? 36 : 46, wish.open ? 9.6 : 13, dt / 4)
      if (s.lid < 0) [s.lid, s.vLid] = [0, 0]
    }
    lid.rotation.x = -OPEN * s.lid
    latches.forEach((l, i) => (l.rotation.x = clamp(s.latch * 1.15 - i * 0.15) * 2.75))

    // Every opening lets the medals fall in again
    if (!wish.open && s.lid < 0.02) s.dropped = 0
    if (wish.open && s.lid > 0.82 && !s.dropped) {
      s.dropped = time
      let n = 0
      for (const m of pieces) Object.assign(m, { born: m.m.earned ? time + n++ * wish.stagger : -1, landed: false })
    }

    const k = smooth(s.lid)
    camera.position.copy(views[0].at).lerp(views[1].at, k)
    p.copy(camera.position)
    camera.position.addScaledVector(eye, views[0].far + (views[1].far - views[0].far) * k)
    camera.lookAt(p)
    camera.updateMatrixWorld()
    lid.updateMatrixWorld()
    lid.localToWorld(held.set(2.55, -1.3, D * 0.47))
    face.copy(camera.quaternion).multiply(q.setFromEuler(e.set(Math.PI / 2, 0, 0)))

    if (!s.grabbed) {
      // Let go: it keeps turning, slows down and comes round to its face
      const nearest = Math.round(s.yaw / (Math.PI * 2)) * Math.PI * 2
      const calm = Math.abs(s.vy) < 5
      s.vy += ((calm ? nearest - s.yaw : 0) * 26 - s.vy * (calm ? 5 : 1.6)) * dt
      s.vp += (-s.pitch * 30 - s.vp * 7) * dt
      s.yaw += s.vy * dt
      s.pitch += s.vp * dt
    }
    let busy = s.grabbed || Math.abs(s.vy) + Math.abs(s.vLid) + Math.abs(s.vLatch) > 0.004 || Math.abs((wish.open ? 1 : 0) - s.lid) > 0.002
    for (const m of pieces) {
      const age = m.born < 0 ? -1 : still ? 9 : (time - m.born) / 1000
      m.group.visible = !!m.m.earned && s.dropped > 0 && age >= 0
      const goal = wish.held === m.m.id && age > 0.8 ? 1 : 0
      if (still) m.k = goal
      else for (let i = 0; i < 2; i++) [m.k, m.vk] = spring(m.k, m.vk, goal, 88, 14.5, dt / 2)
      const lift = wish.hover === m.m.id && !goal && age > 1 ? 1 : 0
      m.near += (lift - m.near) * (1 - Math.exp(-dt * 14))
      if (m.born >= 0 && age < 1.8) busy = true
      if (Math.abs(goal - m.k) > 0.001 || Math.abs(lift - m.near) > 0.004) busy = true
      if (!m.group.visible) continue
      const u = clamp(age / 0.95)
      const left = (1 - u) ** 2.4
      m.group.position.copy(m.rest)
      m.group.position.y += left * 7.5 + m.near * 0.34 - 0.05 * Math.sin(clamp((age - 0.86) / 0.16) * Math.PI)
      m.group.position.z += m.near * 0.06
      m.group.quaternion.setFromEuler(e.set(left * Math.PI * 5 + m.near * 0.42, 0, left * 0.5))
      const hold = smooth(m.k)
      if (m.k > 0.001) {
        m.group.position.lerp(held, m.k)
        m.group.position.addScaledVector(eye, Math.sin(clamp(m.k) * Math.PI) * 1.1)
        q.copy(face).multiply(new THREE.Quaternion().setFromEuler(e.set(s.pitch * hold, 0, 0))).multiply(new THREE.Quaternion().setFromEuler(e.set(0, 0, -s.yaw * hold)))
        m.group.quaternion.slerp(q, clamp(m.k))
      }
      m.group.scale.setScalar(fit * (1 + clamp(m.k, 0, 1.1) * 1.05))
      if (!m.landed && age > 0.9) Object.assign(m, { landed: true, glint: time })
      const g = (time - m.glint) / 1000
      const flash = still ? 0 : Math.exp(-(((g - 0.12) / 0.16) ** 2))
      m.gem.emissiveIntensity = 0.1 + flash * 0.75
      m.star.visible = !still && g > 0.08 && g < 0.7
      m.star.scale.setScalar(Math.max(0.001, Math.sin(clamp((g - 0.08) / 0.62) * Math.PI) * 0.62))
      m.star.material.rotation = g * 1.4
      if (g < 0.8) busy = true
    }

    // What the lid says: the held medal, a missing one, or the whole set
    const about = medals.find((m) => m.id === (wish.held ?? wish.hint ?? wish.hover))
    const got = medals.filter((m) => m.earned).length
    const key = about ? about.id : "-"
    if (s.text !== key) {
      if (s.fade > 0 && s.text && !still) s.fade = Math.max(0, s.fade - dt * 9)
      else {
        s.text = key
        s.fade = still ? 1 : 0.001
        lines = about
          ? [{ text: about.name, y: 330, size: 128, alpha: 1, weight: 600 }, { text: about.detail, y: 440, size: 62, alpha: 0.72 }, { text: about.earned ?? "Not earned yet", y: 672, size: 58, alpha: 0.55 }]
          : [{ text: `${got} of ${medals.length}`, y: 370, size: 270, alpha: 1, weight: 600 }, { text: subtitle, y: 490, size: 76, alpha: 0.65 }]
      }
      words(lines, s.fade, about && wish.held ? 740 : 1230, !about)
      busy = true
    } else if (s.fade < 1) {
      s.fade = Math.min(1, s.fade + dt * 6)
      words(lines, s.fade, about && wish.held ? 740 : 1230, !about)
      busy = true
    }

    renderer.render(scene, camera)
    // The real buttons lie over what was drawn
    const [w, h] = [root.clientWidth, root.clientHeight]
    const spot = (id: string, at: THREE.Vector3, wide: number, tall: number) => {
      const el = spots.get(id)
      if (!el) return
      p.copy(at).project(camera)
      const px = (h / 2 / Math.tan((camera.fov * Math.PI) / 360) / camera.position.distanceTo(at)) * 1
      Object.assign(el.style, { width: `${wide * px}px`, height: `${tall * px}px`, transform: `translate(${((p.x + 1) / 2) * w - (wide * px) / 2}px, ${((1 - p.y) / 2) * h - (tall * px) / 2}px)` })
    }
    for (const m of pieces) spot(m.m.id, m.k > 0.5 ? m.group.position : m.rest, m.k > 0.5 ? 3.4 * fit : (fw / cols) * 0.94, m.k > 0.5 ? 3.4 * fit : (fd / rows) * 0.7)
    spot("case", new THREE.Vector3(0, 0.8, 0), W, D * 0.98)
    lid.localToWorld(held.set(0, 0, D / 2))
    spot("lid", held, W * 0.98, D * 0.96)
    if (busy) wake()
    else last = 0
  }
  function wake() {
    if (!frame) frame = requestAnimationFrame(draw)
  }
  resize()
  draw(performance.now())
  const watch = new ResizeObserver(resize)
  watch.observe(root)
  return {
    wish(next) {
      if (next.held !== wish.held) Object.assign(s, { yaw: next.held ? -0.9 : s.yaw, vy: 0, grabbed: false })
      wish = next
      wake()
    },
    spin(dx, dy, end) {
      s.grabbed = !end
      if (!end) {
        s.yaw += dx
        s.pitch = clamp(s.pitch + dy, -1.1, 1.1)
        s.vy = s.vy * 0.6 + (dx / 0.016) * 0.4
      }
      wake()
    },
    dispose() {
      cancelAnimationFrame(frame)
      watch.disconnect()
      trash.forEach((t) => t.dispose())
    },
  }
}

/**
 * A metal case for achievements. It unlatches, opens and the medals tumble into their cut-outs; take one
 * out to turn it in the light while the lid tells what it was for. Missing ones leave their place empty.
 */
export function MedalCase({
  medals,
  title,
  subtitle = "medals earned",
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  selected: selectedProp,
  onSelect,
  stagger = 210,
  metalColor = "#c3c6ca",
  sideColor = "#474b52",
  foamColor = "#46444c",
  rimColor = "#f1f0ea",
  textColor = "#ffffff",
  className,
}: MedalCaseProps) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const spots = useRef(new Map<string, HTMLElement>())
  const world = useRef<World | null>(null)
  const [ownOpen, setOwnOpen] = useState(defaultOpen)
  const [ownHeld, setOwnHeld] = useState<string | null>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const open = openProp ?? ownOpen
  const held = open ? (selectedProp !== undefined ? selectedProp : ownHeld) : null
  const set = JSON.stringify(medals)
  const wish = useRef<Wish>({ open, held, hint, hover, stagger })
  useEffect(() => {
    wish.current = { open, held, hint: open ? hint : null, hover: open ? hover : null, stagger }
    world.current?.wish(wish.current)
  }, [open, held, hint, hover, stagger])
  useEffect(() => {
    if (!canvas.current || !root.current) return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const w = build(canvas.current, root.current, JSON.parse(set) as Medal[], title, subtitle, { metalColor, sideColor, foamColor, rimColor, textColor }, spots.current, wish.current, still)
    world.current = w
    return () => {
      w.dispose()
      world.current = null
    }
  }, [set, title, subtitle, metalColor, sideColor, foamColor, rimColor, textColor])

  const hold = (id: string | null) => {
    setHint(null)
    setOwnHeld(id)
    if (id !== held) onSelect?.(id)
  }
  const toggle = (next: boolean) => {
    hold(null)
    setHover(null)
    setOwnOpen(next)
    onOpenChange?.(next)
  }
  const drag = useRef<{ id: number; x: number; y: number; moved: number } | null>(null)
  const turned = useRef(false)
  const onDown = (e: PointerEvent, m: Medal) => {
    turned.current = false
    if (m.id !== held || e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }
  }
  const onMove = (e: PointerEvent) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y]
    d.moved += Math.hypot(dx, dy)
    Object.assign(d, { x: e.clientX, y: e.clientY })
    if (d.moved < 4) return
    turned.current = true
    world.current?.spin(dx * 0.014, dy * 0.01)
  }
  const onUp = (e: PointerEvent) => {
    if (drag.current?.id !== e.pointerId) return
    drag.current = null
    world.current?.spin(0, 0, true)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") return held || hint ? hold(null) : open && toggle(false)
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!by || !held) return
    const have = medals.filter((m) => m.earned)
    hold(have[(have.findIndex((m) => m.id === held) + by + have.length) % have.length].id)
  }
  const spot = (id: string) => (el: HTMLElement | null) => {
    if (el) spots.current.set(id, el)
    else spots.current.delete(id)
  }
  const about = medals.find((m) => m.id === (held ?? hint))
  const area = "absolute top-0 left-0 cursor-pointer rounded-[1em] outline-offset-2 outline-ring focus-visible:outline-2"
  return (
    <div ref={root} role="group" aria-label={title} className={cn("relative size-full min-h-[14em] text-[14px] select-none", className)} onKeyDown={onKeyDown}>
      <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
      {open ? (
        <>
          <button ref={spot("lid")} type="button" aria-label={held ? "Put the medal back" : "Close the case"} onClick={() => (held || hint ? hold(null) : toggle(false))} className={area} />
          {[...medals].sort((a, b) => Number(a.id === held) - Number(b.id === held)).map((m) => (
            <button
              key={m.id}
              ref={spot(m.id)}
              type="button"
              aria-pressed={m.id === held}
              aria-label={`${m.name}. ${m.earned ? `${m.detail}, ${m.earned}` : `Not earned yet. ${m.detail}`}`}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHover(m.id)}
              onPointerLeave={() => setHover((h) => (h === m.id ? null : h))}
              onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHover(m.id)}
              onBlur={() => setHover((h) => (h === m.id ? null : h))}
              onPointerDown={(e) => onDown(e, m)}
              onPointerMove={onMove}
              onLostPointerCapture={onUp}
              onClick={() => {
                if (turned.current) return
                if (m.earned) return hold(m.id === held ? null : m.id)
                hold(null)
                setHint(m.id === hint ? null : m.id)
              }}
              className={cn(area, m.id === held && "z-10 cursor-grab touch-none rounded-full active:cursor-grabbing")}
            />
          ))}
        </>
      ) : (
        <button ref={spot("case")} type="button" aria-label="Open the case" onClick={() => toggle(true)} className={area} />
      )}
      <span role="status" className="sr-only">
        {about && `${about.name}. ${about.detail}. ${about.earned ?? "Not earned yet"}`}
      </span>
    </div>
  )
}
