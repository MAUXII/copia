"use client"

// Rebuilt from the tape rack by Louis (https://x.com/louis_bcqt/status/2103456252298953188). Only the video was used.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

export type Tape = {
  title: string
  artist: string
  /** Paper of the label. */
  color: string
  /** Print on the label. */
  ink?: string
  /** What is printed on the label. */
  design?: "bold" | "script" | "checks" | "sun" | "stripes" | "photo"
  /** Picture for the "photo" design, about twice as wide as it is tall. */
  image?: string
  /** Second colour of the print. */
  accent?: string
}

export type TapeRackProps = {
  tapes: Tape[]
  /** The tape that stands up. Leave it out and dragging or the arrow keys change it. */
  index?: number
  defaultIndex?: number
  onIndexChange?: (index: number) => void
  /** The tape in the player, or null. Leave it out and pressing the raised tape loads it. */
  loaded?: number | null
  onLoadedChange?: (index: number | null) => void
  /** Called when it starts, pauses or is taken out, so you can play the real sound. */
  onPlay?: (index: number | null, playing: boolean) => void
  /** Written on the empty player. */
  emptyLabel?: string
  /** Space between two tapes. */
  gap?: number
  /** How far the chosen tape rises. */
  lift?: number
  shellColor?: string
  hubColor?: string
  /** Light on the player while it runs. */
  accentColor?: string
  className?: string
}

const [TW, TH, TT] = [10, 6.4, 1.15]
const YAW = 0.588 // the angles the reference is seen from
const PITCH = 0.4
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const wrap = (v: number, n: number) => ((v % n) + n) % n

/** Prints the front of a cassette: shell, label, window and screws. */
function printTape(tape: Tape, n: number, shell: string, family: string, photo?: HTMLImageElement) {
  const el = document.createElement("canvas")
  el.width = 960
  el.height = 614
  const c = el.getContext("2d")!
  const ink = tape.ink ?? "#17171a"
  const accent = tape.accent ?? ink
  c.fillStyle = shell
  c.fillRect(0, 0, 960, 614)
  const [x, y, w, h] = [58, 46, 844, 404]
  c.save()
  c.beginPath()
  c.roundRect(x, y, w, h, 22)
  c.clip()
  c.fillStyle = tape.color
  c.fillRect(x, y, w, h)
  const text = (s: string, px: number, py: number, size: number, font: string, align: CanvasTextAlign = "left", wide = 760) => {
    c.textAlign = align
    let at = size
    do c.font = font.replace("$", `${at}px`)
    while (c.measureText(s).width > wide && (at -= 2) > 12)
    c.fillText(s, px, py)
  }
  const design = tape.design ?? "bold"
  if (design === "photo" && photo) {
    const k = Math.max(w / photo.width, h / photo.height)
    c.drawImage(photo, x + (w - photo.width * k) / 2, y + (h - photo.height * k) / 2, photo.width * k, photo.height * k)
    const dim = c.createLinearGradient(0, y, 0, y + 150)
    dim.addColorStop(0, "rgb(0 0 0 / .5)")
    dim.addColorStop(1, "transparent")
    c.fillStyle = dim
    c.fillRect(x, y, w, 150)
  }
  c.fillStyle = accent
  if (design === "checks") {
    const tones = [accent, ink, "#ffffff"]
    for (let i = 0; i < 17; i++)
      for (let j = 0; j < 8; j++) {
        if (j > 1 && j < 6) continue
        c.fillStyle = tones[(i * 2 + j * 5 + ((i * j) % 3)) % 3]
        c.fillRect(x + i * 50, y + j * 51, 50, 51)
      }
  }
  if (design === "sun") {
    c.translate(x + w - 130, y + 92)
    for (let i = 0; i < 18; i++) {
      c.rotate(Math.PI / 9)
      c.fillRect(-5, 44, 10, 26)
    }
    c.beginPath()
    c.arc(0, 0, 34, 0, 7)
    c.fill()
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillRect(x, y + h - 74, w, 12)
    c.fillRect(x, y + h - 50, w, 24)
  }
  if (design === "stripes") {
    for (let i = 0; i < 7; i++) c.fillRect(x, y + h - 20 - i * i * 3.1 - i * 15, w, 14 - i * 1.5)
  }
  if (design === "bold") c.fillRect(x, y + h - 96, w, 96)
  c.fillStyle = ink
  const hand = design === "script" || design === "checks"
  if (design === "checks") {
    c.fillStyle = tape.color
    c.fillRect(x, y + 24, 610, 84)
    c.fillStyle = ink
  }
  const [face, size] = hand ? ["italic 700 $ Georgia, serif", 66] : design === "sun" ? ["700 $ Georgia, serif", 62] : design === "stripes" ? [`600 $ ${family}`, 62] : ["900 $ Impact, 'Arial Narrow', sans-serif", 92]
  if (design === "bold") c.letterSpacing = "2px"
  text(design === "bold" || design === "photo" ? tape.title.toUpperCase() : tape.title, x + 34, y + (design === "bold" ? 102 : 90), design === "photo" ? 74 : size, face, "left", design === "sun" ? 560 : 770)
  c.letterSpacing = "1px"
  if (design === "bold") c.fillStyle = tape.color
  if (design === "photo") c.fillStyle = "#ffffff"
  text(tape.artist, x + 36, y + h - 32, 32, `600 $ ${family}`, "left", 460)
  text(`${n % 2 ? "C90" : "C60"}  A`, x + w - 34, y + h - 32, 32, `700 $ ${family}`, "right")
  c.restore()
  // Window, with the two packs of tape behind it
  c.save()
  c.beginPath()
  c.roundRect(232, 178, 496, 132, 66)
  c.fillStyle = shell
  c.fill()
  c.lineWidth = 3
  c.strokeStyle = "rgb(255 255 255 / .16)"
  c.stroke()
  c.beginPath()
  c.roundRect(384, 192, 192, 104, 12)
  c.fillStyle = "#0c0b0b"
  c.fill()
  c.clip()
  c.fillStyle = "#3a2820"
  for (const [cx, r] of [[322, 128 - (n % 4) * 8], [638, 88 + (n % 4) * 8]]) {
    c.beginPath()
    c.arc(cx, 244, r, 0, 7)
    c.fill()
  }
  c.fillStyle = "rgb(255 255 255 / .09)"
  c.beginPath()
  c.moveTo(400, 192)
  c.lineTo(470, 192)
  c.lineTo(420, 296)
  c.lineTo(350, 296)
  c.fill()
  c.restore()
  // The raised foot, its holes, and the screws
  c.strokeStyle = "rgb(255 255 255 / .13)"
  c.lineWidth = 4
  c.beginPath()
  c.moveTo(196, 612)
  c.lineTo(226, 486)
  c.lineTo(734, 486)
  c.lineTo(764, 612)
  c.stroke()
  c.fillStyle = "#050505"
  for (const [cx, r] of [[306, 17], [392, 12], [568, 12], [654, 17]]) {
    c.beginPath()
    c.arc(cx, 560, r, 0, 7)
    c.fill()
  }
  for (const [cx, cy] of [[34, 34], [926, 34], [34, 580], [926, 580], [480, 520]]) {
    const g = c.createRadialGradient(cx - 4, cy - 5, 2, cx, cy, 15)
    g.addColorStop(0, "#f2f2f2")
    g.addColorStop(1, "#77797c")
    c.fillStyle = g
    c.beginPath()
    c.arc(cx, cy, 14, 0, 7)
    c.fill()
    c.fillStyle = "#3d3f42"
    c.fillRect(cx - 9, cy - 1.8, 18, 3.6)
    c.fillRect(cx - 1.8, cy - 9, 3.6, 18)
  }
  return el
}

function printHub(color: string) {
  const el = document.createElement("canvas")
  el.width = el.height = 128
  const c = el.getContext("2d")!
  c.translate(64, 64)
  c.fillStyle = color
  c.beginPath()
  c.arc(0, 0, 60, 0, 7)
  c.arc(0, 0, 37, 0, 7, true)
  c.fill()
  for (let i = 0; i < 6; i++) {
    c.rotate(Math.PI / 3)
    c.fillRect(-6, 22, 12, 20)
  }
  c.strokeStyle = "rgb(0 0 0 / .28)"
  c.lineWidth = 3
  c.beginPath()
  c.arc(0, 0, 50, 0, 7)
  c.stroke()
  return el
}

type Aim = { index: number; loaded: number | null; playing: boolean; gap: number; lift: number }
type World = { aim: (a: Aim) => void; drag: (steps: number | null) => void; hit: (x: number, y: number) => number | null; dispose: () => void }

function build(canvas: HTMLCanvasElement, root: HTMLElement, stage: HTMLElement, bay: HTMLElement, tapes: Tape[], shellColor: string, hubColor: string, first: Aim, still: boolean): World {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400)
  const eye = new THREE.Vector3(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH))
  camera.position.copy(eye).multiplyScalar(150)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
  const above = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1)
  scene.add(new THREE.HemisphereLight("#ffffff", "#8b8f9c", 1.55))
  const key = new THREE.DirectionalLight("#ffffff", 2.4)
  key.position.set(-5, 12, 9)
  const edge = new THREE.DirectionalLight("#dfe6ff", 1.5)
  edge.position.set(9, 5, -3)
  scene.add(key, edge)
  const fog = new THREE.Fog("#000000", 1, 2)
  scene.fog = fog

  const trash: { dispose: () => void }[] = [renderer]
  const keep = <T extends { dispose: () => void }>(thing: T) => {
    trash.push(thing)
    return thing
  }
  // The row runs out in a soft edge before it reaches the player. A tape on its way there is much nearer: it stays.
  const soft = { value: new THREE.Vector2(-2, -1) }
  const fade = <T extends THREE.Material>(material: T) => {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.soft = soft
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec2 soft;")
        .replace("#include <dithering_fragment>", "float seen = max(smoothstep(soft.x, soft.y, gl_FragCoord.x), 1. - smoothstep(98., 122., vFogDepth));\ngl_FragColor.a *= seen;\n#ifdef OPAQUE\ngl_FragColor.rgb *= seen;\n#endif")
    }
    return keep(material)
  }
  const r = 0.34
  const s = new THREE.Shape()
  s.moveTo(-TW / 2 + r, -TH / 2)
  for (const [x, y, a] of [[1, -1, -0.5], [1, 1, 0], [-1, 1, 0.5], [-1, -1, 1]]) s.absarc(x * (TW / 2 - r), y * (TH / 2 - r), r, a * Math.PI, (a + 0.5) * Math.PI, false)
  const bevel = 0.07
  const box = keep(new THREE.ExtrudeGeometry(s, { depth: TT - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 6 })).translate(0, 0, -TT / 2 + bevel)
  const front = keep(new THREE.ShapeGeometry(s, 6))
  for (let i = 0; i < front.attributes.position.count; i++) front.attributes.uv.setXY(i, front.attributes.position.getX(i) / TW + 0.5, front.attributes.position.getY(i) / TH + 0.5)
  front.scale(0.986, 0.978, 1).translate(0, 0, TT / 2 + 0.004)
  const disc = keep(new THREE.PlaneGeometry(0.98, 0.98))
  const slit = keep(new THREE.BoxGeometry(1.15, 0.04, 0.5))
  const plastic = fade(new THREE.MeshStandardMaterial({ color: shellColor, roughness: 0.55 }))
  const brown = fade(new THREE.MeshStandardMaterial({ color: "#7a5540", roughness: 0.4 }))
  const hubMap = keep(new THREE.CanvasTexture(printHub(hubColor)))
  hubMap.colorSpace = THREE.SRGBColorSpace
  const hub = fade(new THREE.MeshStandardMaterial({ map: hubMap, transparent: true, roughness: 0.6 }))
  const family = getComputedStyle(root).fontFamily
  let gone = false
  const faces = tapes.map((tape, i) => {
    const map = keep(new THREE.CanvasTexture(printTape(tape, i, shellColor, family)))
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    if (tape.image) {
      const photo = new Image()
      photo.crossOrigin = "anonymous"
      photo.onload = () => {
        if (gone) return
        map.image = printTape(tape, i, shellColor, family, photo)
        map.needsUpdate = true
        wake()
      }
      photo.src = tape.image
    }
    return fade(new THREE.MeshStandardMaterial({ map, roughness: 0.62 }))
  })
  // The row never ends, so short lists are repeated
  const count = tapes.length * Math.max(1, Math.ceil(16 / tapes.length))
  const slots = Array.from({ length: count }, (_, j) => {
    const group = new THREE.Group()
    const shell = new THREE.Mesh(box, plastic)
    shell.userData.slot = j
    group.add(shell, new THREE.Mesh(front, faces[j % tapes.length]))
    const hubs = [-1.647, 1.647].map((x) => {
      const mesh = new THREE.Mesh(disc, hub)
      mesh.position.set(x, 0.66, TT / 2 + 0.02)
      group.add(mesh)
      return mesh
    })
    for (const x of [-3, 0, 3]) {
      const mesh = new THREE.Mesh(slit, brown)
      mesh.position.set(x, TH / 2, 0)
      group.add(mesh)
    }
    scene.add(group)
    return { group, shell, hubs, k: 0, vk: 0 }
  })

  let aim = first
  let at = first.index
  let speed = 0
  let goal = first.index
  let hand: { from: number; to: number } | null = null
  let slot: number | null = null // which of the repeated tapes is in the player
  let frame = 0
  let last = 0
  let unit = 10
  let paper = ""
  const dab = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
  if (first.loaded !== null) slot = first.loaded
  const size = { w: 0, h: 0, sx: 0, sy: 0 }
  const resize = () => {
    const [w, h] = [root.clientWidth, root.clientHeight]
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    renderer.setSize(w, h, false)
    // One world unit in pixels, and the middle of the rack's part of the screen
    unit = Math.min(stage.clientWidth * 0.0525, stage.clientHeight * 0.058)
    Object.assign(size, { w, h, sx: stage.offsetLeft + stage.clientWidth * 0.55, sy: stage.offsetTop + stage.clientHeight * 0.55 })
    const ratio = renderer.getPixelRatio()
    if (stage.offsetLeft > 40) soft.value.set(stage.offsetLeft - 4, stage.offsetLeft + stage.clientWidth * 0.16).multiplyScalar(ratio)
    else soft.value.set(-2, -1)
    Object.assign(camera, { left: -size.sx / unit, right: (w - size.sx) / unit, top: size.sy / unit, bottom: -(h - size.sy) / unit })
    camera.updateProjectionMatrix()
    const deep = (stage.clientWidth * 0.62) / unit / Math.sin(YAW)
    fog.near = 150 + deep * 0.18
    fog.far = 150 + deep * 1.02
    wake()
  }
  const rest = new THREE.Vector3()
  const dock = new THREE.Vector3()
  const upright = new THREE.Quaternion()
  const rel = (j: number) => wrap(j - at + count / 2, count) - count / 2
  const draw = (time: number) => {
    frame = 0
    const dt = clamp((time - (last || time - 16)) / 1000, 0.001, 0.034)
    last = time
    if (hand) {
      const before = at
      at += (hand.to - at) * (1 - Math.exp(-dt * 30))
      speed = speed * 0.7 + ((at - before) / dt) * 0.3
    } else if (still) [at, speed] = [goal, 0]
    else {
      speed += ((goal - at) * 95 - speed * 17) * dt
      at += speed * dt
    }
    let busy = !!hand || Math.abs(goal - at) > 0.0006 || Math.abs(speed) > 0.004
    const page = getComputedStyle(canvas).color
    if (page !== paper) {
      // Any CSS colour becomes plain numbers once it is painted
      paper = page
      dab.fillStyle = page
      dab.fillRect(0, 0, 1, 1)
      const [red, green, blue] = dab.getImageData(0, 0, 1, 1).data
      fog.color.setRGB(red / 255, green / 255, blue / 255, THREE.SRGBColorSpace)
    }
    const spot = { x: bay.offsetLeft, y: bay.offsetTop }
    for (let p = bay.offsetParent as HTMLElement | null; p && p !== root; p = p.offsetParent as HTMLElement | null) {
      spot.x += p.offsetLeft
      spot.y += p.offsetTop
    }
    const [bw, bh] = [bay.offsetWidth, bay.offsetHeight]
    const small = Math.min((bw * 0.94) / (TW * unit), (bh * 0.92) / (TH * unit))
    dock.copy(right).multiplyScalar((spot.x + bw / 2 - size.sx) / unit).addScaledVector(above, -(spot.y + bh / 2 - size.sy) / unit).addScaledVector(eye, 60)
    slots.forEach((t, j) => {
      const d = rel(j)
      const rise = (1 - clamp(Math.abs(d) * 1.15)) ** 2 * (3 - 2 * (1 - clamp(Math.abs(d) * 1.15)))
      // The ones in front step forward a little, so more of the raised label shows
      rest.set(0, rise * aim.lift, -(d + clamp(d, -1, 0) * 0.55 + clamp(d, 0, 1) * 0.12) * aim.gap)
      const want = slot === j && aim.loaded !== null ? 1 : 0
      if (still) t.k = want
      else for (let i = 0; i < 2; i++) {
        t.vk += ((want - t.k) * 62 - t.vk * 13.2) * (dt / 2)
        t.k += t.vk * (dt / 2)
      }
      if (Math.abs(want - t.k) > 0.0008 || Math.abs(t.vk) > 0.004) busy = true
      const k = clamp(t.k, 0, 1.06)
      const pull = Math.sin(clamp(k * 1.35) * Math.PI) * 3.4 // straight up out of the row first
      t.group.position.copy(rest).lerp(dock, k)
      t.group.position.addScaledVector(above, pull)
      upright.copy(camera.quaternion)
      t.group.quaternion.identity().slerp(upright, clamp(k * 1.15))
      t.group.scale.setScalar(1 + (small - 1) * k)
      t.group.visible = (Math.abs(d) < count / 2 - 0.6 && rest.z < 32) || k > 0.02
      const turn = still ? 0 : (aim.playing && slot === j ? 2.4 : 0) * dt
      t.hubs.forEach((h, i) => (h.rotation.z -= turn * (i ? 1.2 : 0.9)))
    })
    if (aim.playing && slot !== null && !still) busy = true
    renderer.render(scene, camera)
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
  watch.observe(stage)
  watch.observe(bay)
  canvas.addEventListener("transitionend", wake)
  const ray = new THREE.Raycaster()
  return {
    aim(next) {
      // The short way round
      const n = tapes.length
      const step = wrap(next.index - goal + n / 2, n) - n / 2
      if (Math.abs(step) > 0.001) goal = Math.round(goal + step)
      if (next.loaded !== aim.loaded && next.loaded !== null) {
        const near = slots.map((_, j) => j).filter((j) => j % n === next.loaded)
        slot = near.reduce((a, b) => (Math.abs(rel(b)) < Math.abs(rel(a)) ? b : a))
      }
      aim = next
      wake()
    },
    drag(steps) {
      if (steps === null) {
        hand = null
        goal = Math.round(at + clamp(speed * 0.16, -3, 3))
      } else {
        hand ??= { from: at, to: at }
        hand.to = hand.from + steps
      }
      wake()
      if (steps === null) queueMicrotask(() => root.dispatchEvent(new CustomEvent("tape-settle", { detail: wrap(goal, tapes.length) })))
    },
    hit(x, y) {
      ray.setFromCamera(new THREE.Vector2((x / size.w) * 2 - 1, 1 - (y / size.h) * 2), camera)
      const found = ray.intersectObjects(slots.filter((s, j) => s.group.visible && !(slot === j && aim.loaded !== null)).map((s) => s.shell))[0]
      return found ? (found.object.userData.slot as number) % tapes.length : null
    },
    dispose() {
      gone = true
      cancelAnimationFrame(frame)
      watch.disconnect()
      canvas.removeEventListener("transitionend", wake)
      trash.forEach((t) => t.dispose())
    },
  }
}

const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`

/** Whether to skip travel. False until mounted, so server and browser draw the same thing first. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/**
 * A row of cassettes. Drag through them and each one rises in turn; press the raised one and it leaves the
 * row, turns to face you and drops into the player, where its reels run.
 */
export function TapeRack({
  tapes,
  index: indexProp,
  defaultIndex = 0,
  onIndexChange,
  loaded: loadedProp,
  onLoadedChange,
  onPlay,
  emptyLabel = "Choose a tape",
  gap = 4.1,
  lift = 3.9,
  shellColor = "#1b1b1f",
  hubColor = "#efece4",
  accentColor = "#ff5b2e",
  className,
}: TapeRackProps) {
  const reduce = useStill()
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const bay = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const world = useRef<World | null>(null)
  const [ownIndex, setOwnIndex] = useState(defaultIndex)
  const [ownLoaded, setOwnLoaded] = useState<number | null>(null)
  const [paused, setPaused] = useState(false)
  const [clock, setClock] = useState(0)
  const index = wrap(indexProp ?? ownIndex, tapes.length)
  const loaded = loadedProp !== undefined ? loadedProp : ownLoaded
  const playing = loaded !== null && !paused
  const aim = useRef<Aim>({ index, loaded, playing, gap, lift })
  useEffect(() => {
    aim.current = { index, loaded, playing, gap, lift }
    world.current?.aim(aim.current)
  }, [index, loaded, playing, gap, lift])
  const list = JSON.stringify(tapes)
  useEffect(() => {
    if (!canvas.current || !root.current || !stage.current || !bay.current) return
    const w = build(canvas.current, root.current, stage.current, bay.current, JSON.parse(list) as Tape[], shellColor, hubColor, aim.current, !!reduce)
    world.current = w
    return () => {
      w.dispose()
      world.current = null
    }
  }, [list, shellColor, hubColor, reduce])
  const [seen, setSeen] = useState(loaded)
  if (seen !== loaded) {
    setSeen(loaded)
    setClock(0)
    setPaused(false)
  }
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => setClock((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [playing, loaded])

  const go = (next: number) => {
    const to = wrap(next, tapes.length)
    setOwnIndex(to)
    if (to !== index) onIndexChange?.(to)
  }
  const load = (next: number | null) => {
    setOwnLoaded(next)
    if (next === loaded) return
    onLoadedChange?.(next)
    onPlay?.(next, next !== null)
    // The next tape steps up while this one leaves
    if (next !== null && next === index && tapes.length > 1) go(index + 1)
  }
  const goRef = useRef(go)
  useEffect(() => {
    goRef.current = go
  })
  useEffect(() => {
    const el = root.current
    const settle = (e: Event) => goRef.current((e as CustomEvent<number>).detail)
    el?.addEventListener("tape-settle", settle)
    return () => el?.removeEventListener("tape-settle", settle)
  }, [])

  const hand = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null)
  const inside = (e: PointerEvent) => {
    const b = root.current!.getBoundingClientRect()
    const k = root.current!.offsetWidth / b.width
    return [(e.clientX - b.left) * k, (e.clientY - b.top) * k, k] as const
  }
  const onMove = (e: PointerEvent) => {
    const h = hand.current
    if (h?.id !== e.pointerId) return
    const k = inside(e)[2]
    const [dx, dy] = [(e.clientX - h.x) * k, (e.clientY - h.y) * k]
    if (!h.moved && Math.hypot(dx, dy) < 6) return
    h.moved = true
    // Along the row on the screen: down and to the left brings the next ones
    const unit = Math.min(stage.current!.clientWidth * 0.0525, stage.current!.clientHeight * 0.058)
    const [ax, ay] = [-Math.sin(YAW), Math.cos(YAW) * Math.sin(PITCH)]
    world.current?.drag((dx * ax + dy * ay) / ((ax * ax + ay * ay) * gap * unit))
  }
  const onUp = (e: PointerEvent) => {
    const h = hand.current
    if (h?.id !== e.pointerId) return
    hand.current = null
    if (h.moved) return world.current?.drag(null)
    if (e.type !== "pointerup") return
    const [x, y] = inside(e)
    const hit = world.current?.hit(x, y)
    if (hit === null || hit === undefined) return
    if (hit === index) load(hit)
    else go(hit)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") return load(null)
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault()
      return load(index === loaded ? null : index)
    }
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    if (!by) return
    e.preventDefault()
    go(index + by)
  }
  const tape = tapes[index]
  const inBay = loaded === null ? null : tapes[loaded]
  const keyClass = "relative z-20 grid h-[2.7em] flex-1 cursor-pointer touch-manipulation place-items-center rounded-[.3em] bg-foreground text-background outline-offset-2 outline-ring transition-[opacity,translate,box-shadow] focus-visible:outline-2 active:translate-y-[.12em] disabled:cursor-default disabled:opacity-25"
  return (
    <div ref={root} className={cn("relative flex size-full min-h-[16em] flex-col-reverse text-[13px] leading-none select-none min-[480px]:flex-row", className)} style={{ "--lamp": accentColor } as CSSProperties}>
      <div className="flex shrink-0 flex-col justify-end max-[479px]:px-[1.6em] max-[479px]:pb-[1em] min-[480px]:w-[31%] min-[480px]:max-w-[25em] min-[480px]:p-[1.6em] min-[480px]:pr-0">
        <div className="relative rounded-[.9em] border border-foreground/45 max-[479px]:flex">
          <span aria-hidden className="absolute bottom-full left-[1.6em] h-[.75em] w-[3.6em] rounded-t-[.4em] bg-foreground max-[479px]:hidden" />
          <div aria-hidden className="flex items-center justify-between p-[1em] pb-0 max-[479px]:hidden">
            <motion.span
              className="size-[4.4em] rounded-full bg-[repeating-linear-gradient(currentColor_0_1px,transparent_1px_.22em)] opacity-70"
              animate={playing && !reduce ? { scale: [1, 1.045, 1, 1.03, 1] } : { scale: 1 }}
              transition={playing && !reduce ? { duration: 0.96, repeat: Infinity, ease: "easeOut" } : { duration: 0.2 }}
            />
            <span className="flex items-center gap-[.8em]">
              <span className={cn("size-[.5em] rounded-full transition-[background-color,box-shadow] duration-200", playing ? "bg-[var(--lamp)] shadow-[0_0_.7em_var(--lamp)]" : "bg-foreground/30")} />
              <span className="relative size-[3.3em] rounded-full bg-foreground transition-transform duration-700 ease-out" style={{ transform: `rotate(${loaded === null ? -50 : playing ? 40 : 0}deg)` }}>
                <span className="absolute top-[.35em] left-1/2 h-[.95em] w-[.22em] -translate-x-1/2 rounded-full bg-background" />
              </span>
            </span>
          </div>
          <div className="p-[1em] max-[479px]:w-[46%] max-[479px]:pr-0">
            <div ref={bay} className="relative grid aspect-[10/6.5] w-full place-items-center overflow-clip rounded-[.5em] border border-foreground/45 bg-[repeating-linear-gradient(115deg,color-mix(in_oklab,var(--foreground)_20%,transparent)_0_1px,transparent_1px_.5em)] [@media(max-height:400px)]:aspect-[10/5]">
              <span className={cn("bg-background px-[.6em] py-[.3em] text-[.86em] tracking-[.08em] uppercase transition-opacity duration-200", loaded !== null && "opacity-0")}>{emptyLabel}</span>
            </div>
          </div>
          <div className="flex items-center gap-[.35em] border-t border-foreground/45 p-[1em] max-[479px]:flex-1 max-[479px]:flex-wrap max-[479px]:content-center max-[479px]:border-t-0">
            <span className="flex min-w-0 flex-col gap-[.5em] max-[479px]:w-full max-[479px]:pb-[.8em] min-[480px]:order-last min-[480px]:flex-[1.5] min-[480px]:pl-[.8em]">
              <span className="font-mono text-[1.05em] tabular-nums">{time(clock)}</span>
              <span className="truncate text-[.86em] leading-tight text-muted-foreground">{inBay ? inBay.title : "Empty"}</span>
            </span>
            <button
              type="button"
              className={keyClass}
              disabled={loaded === null}
              aria-label={playing ? "Pause" : "Play"}
              onClick={() => {
                setPaused(playing)
                onPlay?.(loaded, !playing)
              }}
            >
              <svg viewBox="0 0 10 10" className="size-[.95em]" fill="currentColor">
                <path d={playing ? "M1.5 1H4V9H1.5ZM6 1H8.5V9H6Z" : "M2 .8L9 5L2 9.2Z"} />
              </svg>
            </button>
            <button type="button" className={keyClass} disabled={loaded === null} aria-label="Take the tape out" onClick={() => load(null)}>
              <svg viewBox="0 0 10 10" className="size-[.95em]" fill="currentColor">
                <path d="M5 1L9.2 6H.8ZM.8 7.4H9.2V9H.8Z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
      <div
        ref={stage}
        role="group"
        tabIndex={0}
        aria-label="Tapes. Arrow keys choose, Enter plays"
        className="relative min-h-0 flex-1 cursor-grab touch-none rounded-[1em] outline-offset-[-4px] outline-ring focus-visible:outline-2 active:cursor-grabbing"
        onPointerDown={(e) => {
          if (e.button || hand.current) return
          e.currentTarget.setPointerCapture(e.pointerId)
          hand.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
        }}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onLostPointerCapture={onUp}
        onKeyDown={onKeyDown}
      >
        <div className="pointer-events-none absolute top-[1.8em] left-[1.8em] z-20 flex flex-col gap-[.45em] text-[1.05em] tracking-[.03em] uppercase">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={index}
              className="flex flex-col gap-[.5em] whitespace-nowrap"
              initial={{ opacity: 0, x: reduce ? 0 : "0.7em" }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.08 } }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            >
              <span className="font-medium">{tape.title}</span>
              <span className="text-muted-foreground">{tape.artist}</span>
            </motion.span>
          </AnimatePresence>
        </div>
      </div>
      {/* Its text colour is the page colour: the fog reads it, and the tapes at the back fade into the page */}
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 z-10 size-full text-background [transition:color_1ms]" />
      <span role="status" className="sr-only">
        {tape.title}, {tape.artist}
        {inBay && `. In the player: ${inBay.title}`}
      </span>
    </div>
  )
}
