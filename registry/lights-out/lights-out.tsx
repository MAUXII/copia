"use client"

// Rebuilt from a 404 page that plays by Emil Kowalski (https://x.com/emilkowalski/status/2129604970014183800).

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

export type LightsOutProps = {
  /** What the monitor says. Three to six characters read best. */
  text?: string
  /** Whether the lamp is on. Leave out to let the room keep its own. */
  on?: boolean
  /** Whether the lamp starts on when uncontrolled. */
  defaultOn?: boolean
  /** Called when the lamp is switched. */
  onChange?: (on: boolean) => void
  /** Where the lamp hangs, in metres left (-) or right (+) of the desk. Leave out to let people drag it. */
  lampX?: number
  /** Called while the lamp is dragged. */
  onLampXChange?: (x: number) => void
  /** Colour of the lamp's light. */
  lampColor?: string
  /** Colour of the letters and of the light the screen throws. */
  screenColor?: string
  /** Colour of the desk, the monitor and the keyboard. */
  furnitureColor?: string
  /** Colour of the carpet. */
  floorColor?: string
  /** Typeface of the letters. */
  fontFamily?: string
  /** What a screen reader calls the switch. */
  label?: string
  /** Extra classes. Give it a size here: it fills its box. */
  className?: string
}

/** Lamp level, one value per 1/60 s, read off the clip: it strikes, dies, then catches. */
const STRIKE = [0.43, 0.44, 0.24, 0.05, 0.04, 0.04, 0.04, 0.04, 0.04, 0.04, 0.2, 0.42, 0.63, 0.57, 0.5, 0.48, 0.55, 0.62, 0.69, 0.76, 0.83, 0.9, 0.98, 1]
const QUENCH = [0.67, 0.42, 0.22, 0.09, 0.01, 0]
/** How far the lamp slides to each side, in metres. */
const TRACK = 1.5

/*
 * The room is a small 3D model in metres, seen from 1.5 m above the floor. Lamp and screen are lit
 * apart, each as the average of many renders with the light at another point of the panel. That is
 * what makes the shadows soft where they should be. The two pictures are added up at the end, so
 * switching, flickering and tinting the lamp only changes one number.
 */
const LAMP = { y: 2.585, z: -3.73, w: 1.17, d: 0.52 }
const SAMPLES = 110

type Part = { geometry: THREE.BufferGeometry; color: THREE.Color }

function roundedRect(w: number, h: number, r: number, path: THREE.Shape | THREE.Path = new THREE.Shape()) {
  const [x, y] = [w / 2, h / 2]
  path.moveTo(-x + r, -y)
  path.lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
  path.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false)
  path.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false)
  path.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false)
  return path
}

/** A slab with rounded corners and a soft edge, centred on the origin, its face toward +z. */
function slab(w: number, h: number, d: number, r: number, edge: number, hole?: [number, number, number]) {
  const shape = roundedRect(w - edge * 2, h - edge * 2, Math.max(0.001, r - edge)) as THREE.Shape
  if (hole) shape.holes.push(roundedRect(hole[0] + edge * 2, hole[1] + edge * 2, hole[2] + edge, new THREE.Path()) as THREE.Path)
  const g = new THREE.ExtrudeGeometry(shape, { depth: d - edge * 2, bevelEnabled: true, bevelThickness: edge, bevelSize: edge, bevelSegments: 3, curveSegments: 8 })
  return g.translate(0, 0, edge - d / 2)
}

function tube(points: [number, number, number][], r: number) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.2)
  return new THREE.TubeGeometry(curve, points.length * 10, r, 8)
}

/** All parts in one mesh, each keeping its colour. */
function weld(parts: Part[]) {
  const flat = parts.map((p) => ({ g: p.geometry.index ? p.geometry.toNonIndexed() : p.geometry, c: p.color }))
  const count = flat.reduce((n, p) => n + p.g.attributes.position.count, 0)
  const [position, normal, color] = [0, 1, 2].map(() => new Float32Array(count * 3))
  let at = 0
  for (const { g, c } of flat) {
    position.set(g.attributes.position.array, at * 3)
    normal.set(g.attributes.normal.array, at * 3)
    for (let i = 0; i < g.attributes.position.count; i++) c.toArray(color, (at + i) * 3)
    at += g.attributes.position.count
    g.dispose()
  }
  const all = new THREE.BufferGeometry()
  all.setAttribute("position", new THREE.BufferAttribute(position, 3))
  all.setAttribute("normal", new THREE.BufferAttribute(normal, 3))
  all.setAttribute("color", new THREE.BufferAttribute(color, 3))
  return all
}

/** Small repeatable noise, so the carpet is the same on every visit. */
function random(seed: number) {
  let s = seed
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}

function paint(size: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = size
  const c = canvas.getContext("2d")
  if (c) draw(c)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.anisotropy = 8
  return texture
}

/** Tufts and worn patches, in greys: the material brings the colour. */
const carpet = () =>
  paint(512, (c) => {
    const next = random(11)
    c.fillStyle = "#b4b4b4"
    c.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 90; i++) {
      const [x, y, r] = [next() * 512, next() * 512, 30 + next() * 90]
      for (const [ox, oy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) {
        const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r)
        const tone = i % 2 ? "255,255,255" : "0,0,0"
        g.addColorStop(0, `rgba(${tone},.09)`)
        g.addColorStop(1, `rgba(${tone},0)`)
        c.fillStyle = g
        c.fillRect(0, 0, 512, 512)
      }
    }
    for (let i = 0; i < 30000; i++) {
      c.fillStyle = next() > 0.5 ? "rgba(255,255,255,.2)" : "rgba(0,0,0,.24)"
      c.fillRect(next() * 512, next() * 512, 1 + next() * 2.4, 1 + next() * 1.4)
    }
  })

/** Ceiling tiles between thin rails. */
const tiles = () =>
  paint(256, (c) => {
    const next = random(5)
    c.fillStyle = "#c4c4c4"
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 1800; i++) {
      c.fillStyle = next() > 0.6 ? "rgba(255,255,255,.12)" : "rgba(0,0,0,.14)"
      c.fillRect(next() * 256, next() * 256, 1 + next() * 2, 1 + next() * 2)
    }
    c.fillStyle = "#1c1c1c"
    c.fillRect(0, 0, 256, 3)
    c.fillRect(0, 0, 2, 256)
  })

/** Ribbed acrylic with two tubes behind it. */
const opaline = () =>
  paint(256, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 256)
    for (const [at, v] of [[0, 150], [0.26, 255], [0.5, 178], [0.74, 255], [1, 150]]) g.addColorStop(at, `rgb(${v} ${v} ${v})`)
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
    c.fillStyle = "rgba(20,40,34,.13)"
    for (let i = 0; i < 256; i += 8) c.fillRect(i, 0, 3, 256)
    const ends = c.createLinearGradient(0, 0, 256, 0)
    for (const [at, a] of [[0, 0.5], [0.06, 0], [0.94, 0], [1, 0.5]]) ends.addColorStop(at, `rgba(30,60,50,${a})`)
    c.fillStyle = ends
    c.fillRect(0, 0, 256, 256)
  })

/** The picture on the glass: letters cut into rows, on a tube that never goes fully black. */
function picture(text: string, fontFamily: string) {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 440
  const c = canvas.getContext("2d")
  if (c) {
    const glow = c.createRadialGradient(256, 220, 20, 256, 220, 330)
    glow.addColorStop(0, "#3c3c3c")
    glow.addColorStop(0.55, "#2e2e2e")
    glow.addColorStop(1, "#0c0c0c")
    c.fillStyle = glow
    c.fillRect(0, 0, 512, 440)
    let size = 285
    const font = () => (c.font = `italic 700 ${size}px ${fontFamily}`)
    font()
    size = Math.min(size, (size * 420) / Math.max(1, c.measureText(text).width))
    font()
    c.textAlign = "center"
    c.textBaseline = "alphabetic"
    const m = c.measureText(text)
    const y = 226 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
    c.fillStyle = "#fff"
    c.shadowColor = "rgba(255,255,255,.45)"
    c.shadowBlur = 20
    c.fillText(text, 250, y)
    c.shadowBlur = 0
    c.fillText(text, 250, y)
    c.fillStyle = "rgba(0,0,0,.42)"
    for (let i = 0; i < 440; i += 11) c.fillRect(0, i, 512, 4)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

function furnish(furniture: string) {
  const beige = new THREE.Color(furniture)
  const tone = (k: number) => beige.clone().multiplyScalar(k)
  const dark = new THREE.Color("#23302c")
  const parts: Part[] = []
  const add = (geometry: THREE.BufferGeometry, color: THREE.Color, x: number, y: number, z: number) => {
    parts.push({ geometry: geometry.translate(x, y, z), color })
  }
  const box = (w: number, h: number, d: number, color: THREE.Color, x: number, y: number, z: number) => add(new THREE.BoxGeometry(w, h, d), color, x, y, z)

  // Desk: a thick laminate top, a steel skirt, four legs and a pair of drawers on the right.
  add(slab(1.5, 0.76, 0.034, 0.045, 0.008).rotateX(-Math.PI / 2), tone(0.7), 0, 0.743, -3.66)
  box(1.4, 0.05, 0.66, tone(0.78), 0, 0.7, -3.66)
  for (const x of [-0.69, 0.69]) {
    for (const z of [-3.32, -4.0]) add(new THREE.CylinderGeometry(0.024, 0.016, 0.7, 4).rotateY(Math.PI / 4), tone(0.86), x, 0.35, z)
  }
  box(0.72, 0.46, 0.014, tone(0.62), -0.28, 0.5, -3.88)
  box(0.36, 0.52, 0.56, tone(0.6), 0.5, 0.42, -3.62)
  add(slab(0.345, 0.17, 0.02, 0.008, 0.005), tone(0.86), 0.5, 0.585, -3.335)
  add(slab(0.345, 0.305, 0.02, 0.008, 0.005), tone(0.86), 0.5, 0.335, -3.335)
  for (const y of [0.625, 0.45]) {
    box(0.15, 0.022, 0.006, tone(0.14), 0.5, y, -3.324)
    box(0.15, 0.006, 0.014, tone(1.05), 0.5, y - 0.013, -3.32)
  }

  // Monitor: a deep front with a rounded opening, a shell that narrows behind it, a foot.
  const lean = -0.05
  const tilt = (g: THREE.BufferGeometry) => g.rotateX(lean)
  add(tilt(slab(0.52, 0.46, 0.075, 0.055, 0.014, [0.405, 0.335, 0.05])), tone(1.12), 0, 1.018, -3.63)
  add(tilt(slab(0.43, 0.36, 0.03, 0.05, 0.002, [0.378, 0.308, 0.055])), tone(0.42), 0, 1.018, -3.655)
  const shell = slab(0.5, 0.43, 0.34, 0.06, 0.02)
  const p = shell.attributes.position
  for (let i = 0; i < p.count; i++) {
    const back = THREE.MathUtils.clamp((0.17 - p.getZ(i)) / 0.34, 0, 1)
    p.setXY(i, p.getX(i) * (1 - back * 0.34), p.getY(i) * (1 - back * 0.34) + back * 0.02)
  }
  shell.computeVertexNormals()
  add(tilt(shell), tone(0.9), 0, 1.015, -3.85)
  add(slab(0.36, 0.3, 0.036, 0.05, 0.01).rotateX(-Math.PI / 2), tone(0.7), 0, 0.779, -3.73)

  // Keyboard: a wedge, five rows of keys and a number pad.
  const typing = (g: THREE.BufferGeometry) => g.rotateX(0.1)
  add(typing(slab(0.74, 0.2, 0.03, 0.012, 0.006).rotateX(-Math.PI / 2)), tone(0.94), 0.01, 0.782, -3.43)
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 19; col++) {
      const x = -0.335 + col * 0.0365 + (col > 14 ? 0.022 : 0)
      const wide = row === 4 && col > 3 && col < 10
      if (wide && col > 4) continue
      const key = new THREE.BoxGeometry(wide ? 0.21 : 0.031, 0.016, 0.028)
      add(key, tone(row === 4 || col === 0 || col > 14 ? 0.72 : 0.98), 0.01 + x + (wide ? 0.09 : 0), 0.808 - row * 0.0034, -3.5 + row * 0.0345)
    }
  }
  add(tube([[0.2, 0.775, -3.62], [0.32, 0.79, -3.62], [0.45, 0.768, -3.56], [0.43, 0.768, -3.47], [0.36, 0.772, -3.45]], 0.006), tone(0.3), 0, 0, 0)

  // Chair, its back to us: a padded back, a seat, and tube below (the tube is another mesh).
  const back = slab(0.56, 0.41, 0.05, 0.075, 0.022)
  const b = back.attributes.position
  for (let i = 0; i < b.count; i++) b.setZ(i, b.getZ(i) + (b.getX(i) / 0.28) ** 2 * -0.05)
  back.computeVertexNormals()
  add(back.rotateX(0.1), dark, 0, 0.655, -2.86)
  const seat = slab(0.55, 0.46, 0.06, 0.09, 0.025).rotateX(-Math.PI / 2)
  add(seat, dark, 0, 0.44, -3.08)

  // The rest of the office, out where the light hardly reaches.
  const cloth = new THREE.Color("#1d2b29")
  const pale = tone(0.2)
  for (const side of [-1, 1]) {
    box(0.42, 2.7, 0.42, pale, side * 2.62, 1.3, -5.2)
    box(0.36, 2.7, 0.36, pale, side * 2.85, 1.3, -9.5)
    for (const [x, z, k] of [[2.42, -3.75, 1], [2.75, -6.4, 1], [2.7, -8.8, 0.9]]) {
      if (z < -5) box(0.05, 1.32 * k, 1.3, cloth, side * (x - 0.28), 0.66 * k, z - 0.4)
      else box(0.05, 1.32, 0.05, pale, side * (x - 0.28), 0.66, z - 1.05)
      box(1.4, 1.32 * k, 0.05, cloth, side * (x + 0.45), 0.66 * k, z - 1.05)
      box(1.35, 0.04, 0.72, pale, side * (x + 0.42), 0.74, z - 0.1)
      box(0.36, 0.7, 0.6, pale, side * (x - 0.03), 0.36, z - 0.1)
      for (const y of [0.62, 0.43, 0.18]) box(0.3, 0.006, 0.01, dark, side * (x - 0.03), y, z + 0.205)
      box(0.34, 0.09, 0.26, cloth, side * (x + 0.2), 0.81, z - 0.2)
    }
  }
  box(14, 2.7, 0.1, new THREE.Color("#0b1110"), 0, 1.3, -14)
  return weld(parts)
}

const QUAD = `out vec2 at; void main() { at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0, 1); }`

const MIX = `
in vec2 at; out vec4 color;
uniform sampler2D lamp, glass, tube;
uniform vec3 lampColor, screenColor;
uniform vec4 beam; // middle x, foot y, half width, height, all 0 to 1 of the picture
uniform float level, ratio;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec4 bright = texture(tube, at);
  vec3 room = mix(texture(lamp, at).rgb, bright.rgb, bright.a);
  // Glow around the screen. Many taps, or the coarse levels show their pixels.
  vec3 near = vec3(0);
  for (int i = 0; i < 24; i++) {
    float r = sqrt((float(i) + .5) / 24.), a = float(i) * 2.399963;
    vec2 o = r * vec2(cos(a), sin(a) * ratio);
    near += textureLod(glass, at + o * .02, 3.).rgb * .55 + textureLod(glass, at + o * .075, 4.5).rgb * .45;
  }
  near /= 24.;
  // The panel is too bright for any lens.
  float off = length(max(abs(at - vec2(beam.x, beam.y + .022)) - vec2(beam.z - .01, .012), 0.) * vec2(ratio, 1));
  float flare = exp(-off * 38.) * .16 + exp(-off * 9.) * .05;
  // Dusty air under it.
  float down = (beam.y - at.y) / beam.w;
  float side = abs(at.x - beam.x) / (beam.z * (1. + max(down, 0.) * .55));
  float dust = smoothstep(-.02, .05, down) * exp(-max(down, 0.) * 2.1) * exp(-pow(side, 4.) * .9);
  dust += smoothstep(-.02, .25, down) * exp(-max(down, 0.) * .75) * exp(-side * side * .8) * .14;
  vec3 tint = mix(vec3(dot(lampColor, vec3(.33))), lampColor, smoothstep(.3, 1., level));
  vec3 c = (room + vec3(.8, 1, .9) * flare + vec3(.052, .078, .066) * dust) * tint * level;
  c += (texture(glass, at).rgb + near * .34) * screenColor;
  c = c * (1. + c * .16) / (1. + c);
  c = pow(min(c, 1.), vec3(1. / 2.2));
  c = mix(c, c * c * (3. - 2. * c), .55);
  color = vec4(c + (hash(gl_FragCoord.xy) - .5) * .014, 1);
}`

const COPY = `in vec2 at; out vec4 color; uniform sampler2D one; uniform float part; void main() { color = vec4(texture(one, at).rgb, part); }`

type Room = {
  /** Slides the lamp and lights the room again. */
  move: (x: number) => void
  light: (on: boolean) => void
  letters: (text: string, fontFamily: string) => void
  colors: (lamp: string, screen: string, furniture: string, floor: string) => void
  dispose: () => void
}

function build(host: HTMLElement, reduced: boolean): Room {
  const gl = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: "high-performance" })
  gl.shadowMap.enabled = true
  gl.shadowMap.type = THREE.PCFShadowMap
  gl.autoClear = false
  gl.domElement.setAttribute("aria-hidden", "true")
  gl.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%"
  host.appendChild(gl.domElement)

  const target = (mips: boolean) =>
    new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      generateMipmaps: mips,
      minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
    })
  const one = target(false)
  const sums = [target(false), target(true)]
  // The lamp itself, drawn afresh every frame: in the average it would leave a trail when it slides.
  const fixture = target(false)
  fixture.samples = 4

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0)
  const camera = new THREE.PerspectiveCamera(48, 1, 0.3, 30)
  const paintwork = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52 })
  const chrome = new THREE.MeshStandardMaterial({ color: "#a9b0a8", roughness: 0.32, metalness: 0.55 })
  const pile = new THREE.MeshStandardMaterial({ map: carpet(), roughness: 1 })
  const board = new THREE.MeshStandardMaterial({ map: tiles(), roughness: 1, color: "#6f7f79" })
  const tubeGlass = new THREE.MeshStandardMaterial({ color: "#0c1c22", roughness: 0.22 })
  const shine = new THREE.MeshBasicMaterial({ map: opaline() })
  shine.color.setScalar(5)
  const frame = new THREE.MeshStandardMaterial({ color: "#2b3330", roughness: 0.7 })

  const shadows = (mesh: THREE.Mesh) => {
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  }
  let furniture = ""
  const things = shadows(new THREE.Mesh(new THREE.BufferGeometry(), paintwork))
  const legs: Part[] = []
  for (const s of [-1, 1]) {
    legs.push({ geometry: tube([[s * 0.3, 0.02, -2.72], [s * 0.27, 0.4, -2.8], [s * 0.262, 0.44, -2.88], [s * 0.26, 0.44, -3.2], [s * 0.27, 0.4, -3.28], [s * 0.29, 0.02, -3.34]], 0.012), color: new THREE.Color(1, 1, 1) })
    legs.push({ geometry: tube([[s * 0.268, 0.42, -2.9], [s * 0.285, 0.5, -2.86], [s * 0.283, 0.66, -2.87]], 0.01), color: new THREE.Color(1, 1, 1) })
  }
  legs.push({ geometry: tube([[-0.26, 0.4, -2.82], [0.26, 0.4, -2.82]], 0.009), color: new THREE.Color(1, 1, 1) })
  shadows(new THREE.Mesh(weld(legs), chrome))

  const floor = shadows(new THREE.Mesh(new THREE.PlaneGeometry(24, 24).rotateX(-Math.PI / 2), pile))
  floor.position.z = -6
  pile.map?.repeat.set(13, 13)
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(24, 24).rotateX(Math.PI / 2), board)
  ceiling.position.set(0.6, 2.62, -6.43)
  ceiling.receiveShadow = true
  board.map?.repeat.set(20, 40)
  scene.add(ceiling)

  const curved = new THREE.PlaneGeometry(0.41, 0.342, 24, 20)
  const v = curved.attributes.position
  for (let i = 0; i < v.count; i++) v.setZ(i, 0.022 * (1 - (v.getX(i) / 0.19) ** 2 * 0.6 - (v.getY(i) / 0.16) ** 2 * 0.5))
  curved.computeVertexNormals()
  const screen = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(curved, tubeGlass)
  screen.position.set(0, 1.018, -3.655)
  screen.rotation.x = -0.05
  scene.add(screen)
  const letters = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.5, 1.5) })

  // The lamp: an opal panel in a thin frame. The bright one shows only while it lights the room.
  const lamp = new THREE.Group()
  const panel = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.PlaneGeometry(LAMP.w, LAMP.d).rotateX(Math.PI / 2), shine)
  panel.position.y = -0.012
  const rim = new THREE.Mesh(slab(LAMP.w + 0.05, LAMP.d + 0.05, 0.02, 0.012, 0.004, [LAMP.w - 0.01, LAMP.d - 0.01, 0.004]).rotateX(Math.PI / 2), frame)
  lamp.add(panel, rim)
  lamp.position.set(0, LAMP.y + 0.02, LAMP.z)
  // A scene of its own. The rim only ever shows as a dark line against the panel.
  const alone = new THREE.Scene()
  alone.add(lamp, new THREE.HemisphereLight("#cfeadd", "#cfeadd", 0.5))

  const spot = (angle: number, power: number) => {
    const s = new THREE.SpotLight("#ffffff", power, 0, angle, 1, 2)
    s.castShadow = true
    s.shadow.mapSize.set(1024, 1024)
    s.shadow.camera.near = 0.05
    s.shadow.camera.far = 16
    s.shadow.bias = -0.0006
    s.shadow.normalBias = 0.012
    scene.add(s, s.target)
    return s
  }
  const falling = spot(1.08, 1)
  const bounced = spot(1.35, 1)
  const thrown = spot(1.3, 1)
  // A little of everything comes back off the walls.
  const air = new THREE.HemisphereLight("#9fb8ae", "#5f7f74", 0.02)
  scene.add(air)
  const front = new THREE.SpotLight("#ffdcb4", 3.4, 0, 0.5, 1, 2)
  front.position.set(0, 1.9, -1.3)
  front.target.position.set(0, 0.86, -3.6)
  // The panel also washes the ceiling around it.
  const wash = new THREE.PointLight("#cfeadd", 0.62, 4, 1.6)
  wash.position.set(0, 2.25, LAMP.z)
  scene.add(front, front.target, wash)

  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  quad.frustumCulled = false
  const copy = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: QUAD,
    fragmentShader: COPY,
    uniforms: { one: { value: one.texture }, part: { value: 1 } },
    transparent: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    depthTest: false,
    depthWrite: false,
  })
  const mixer = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: QUAD,
    fragmentShader: MIX,
    uniforms: {
      lamp: { value: sums[0].texture },
      glass: { value: sums[1].texture },
      tube: { value: fixture.texture },
      lampColor: { value: new THREE.Color() },
      screenColor: { value: new THREE.Color() },
      beam: { value: new THREE.Vector4() },
      level: { value: 0 },
      ratio: { value: 1.6 },
    },
    depthTest: false,
    depthWrite: false,
  })

  const taken = [0, 0]
  let [w, h, raf, k, dead] = [0, 0, 0, 0, false]
  let [from, to, x] = [0, 0, 0]
  let level = 0
  let curve: number[] | null = null
  let since = 0

  /** Lights the room once, from one point, and stirs it into the average. */
  const sample = (which: 0 | 1) => {
    // Evenly scattered points: the R2 sequence.
    k++
    const [u, q] = [(k * 0.754877666) % 1, (k * 0.569840291) % 1]
    const [ju, jv] = [(k * 0.618034) % 1, (k * 0.414214) % 1]
    const byLamp = which === 0
    falling.visible = bounced.visible = front.visible = wash.visible = byLamp
    thrown.visible = !byLamp
    screen.material = byLamp ? tubeGlass : letters
    if (byLamp) {
      wash.position.x = x
      falling.position.set(x + (u - 0.5) * LAMP.w, LAMP.y - 0.03, LAMP.z + (q - 0.5) * LAMP.d)
      falling.target.position.set(falling.position.x, 0, falling.position.z)
      falling.intensity = 33
      // Light that comes back up off the carpet.
      bounced.position.set(x * 0.6 + (q - 0.5) * 3, 0.05, LAMP.z + (u - 0.5) * 4)
      bounced.target.position.set(bounced.position.x, 3, bounced.position.z)
      bounced.intensity = 1.15
      bounced.color.set("#a9d6c2")
      air.intensity = 0.05
    } else {
      thrown.position.set((u - 0.5) * 0.42, 1.12 + (q - 0.5) * 0.3, -3.12 + (ju - 0.5) * 0.16)
      thrown.target.position.set(0, 0.86, -3.75)
      thrown.intensity = 0.13
      air.intensity = 0.0012
    }
    camera.setViewOffset(w, h, ju - 0.5, jv - 0.5, w, h)
    gl.setRenderTarget(one)
    gl.clear()
    gl.render(scene, camera)
    taken[which]++
    copy.uniforms.part.value = Math.max(1 / taken[which], moving > 0 && byLamp ? 0.09 : 0)
    quad.material = copy
    gl.setRenderTarget(sums[which])
    gl.render(quad, flat)
  }

  let moving = 0
  const tick = (now: number) => {
    raf = 0
    if (dead || !w) return
    if (curve) {
      const i = Math.max(0, ((now - since) / 1000) * 60)
      const a = Math.floor(i)
      level = a >= curve.length - 1 ? curve[curve.length - 1] : curve[a] + (curve[a + 1] - curve[a]) * (i - a)
      if (a >= curve.length - 1) curve = null
    }
    if (Math.abs(to - x) > 0.0005) {
      from = x
      x = reduced ? to : x + (to - x) * 0.22
      moving = 14
      taken[0] = Math.min(taken[0], 12)
    } else if (moving > 0 && --moving === 0) taken[0] = 10
    for (let i = 0; i < 2; i++) {
      if (taken[1] < SAMPLES / 2) sample(1)
      if (taken[0] < SAMPLES) sample(0)
    }
    lamp.position.x = x
    camera.clearViewOffset()
    gl.setRenderTarget(fixture)
    gl.setClearColor(0, 0)
    gl.clear()
    gl.render(alone, camera)
    gl.setClearColor(0, 1)
    const left = new THREE.Vector3(x - LAMP.w / 2, LAMP.y, LAMP.z + LAMP.d / 2).project(camera)
    const right = new THREE.Vector3(x + LAMP.w / 2, LAMP.y, LAMP.z - LAMP.d / 2).project(camera)
    const uniforms = mixer.uniforms
    uniforms.beam.value.set((left.x + right.x) / 4 + 0.5, right.y / 2 + 0.5, (right.x - left.x) / 4, 0.34)
    uniforms.level.value = level
    uniforms.ratio.value = w / h
    quad.material = mixer
    gl.setRenderTarget(null)
    gl.render(quad, flat)
    if (curve || moving || Math.abs(to - x) > 0.0005 || taken[0] < SAMPLES || taken[1] < SAMPLES / 2 || from !== x) {
      from = x
      wake()
    }
  }
  const wake = () => {
    if (!raf && !dead) raf = requestAnimationFrame(tick)
  }

  const resize = () => {
    const { clientWidth: cw, clientHeight: ch } = host
    if (!cw || !ch) return
    const dpr = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(1500000 / (cw * ch)))
    gl.setPixelRatio(dpr)
    gl.setSize(cw, ch, false)
    w = gl.domElement.width
    h = gl.domElement.height
    for (const t of [one, fixture, ...sums]) t.setSize(w, h)
    // Measured from the clip: eye at 1.5 m, horizon two fifths down. Narrow boxes step back.
    const aspect = w / h
    const half = Math.max(0.455, 0.6 / aspect)
    camera.aspect = aspect
    camera.fov = (Math.atan(half) * 360) / Math.PI
    camera.position.set(0, 1.5, 0.05)
    camera.updateProjectionMatrix()
    camera.rotation.x = -0.082
    camera.updateMatrixWorld()
    taken.fill(0)
    wake()
  }
  const watch = new ResizeObserver(resize)
  watch.observe(host)

  return {
    move(next) {
      to = next
      wake()
    },
    light(on) {
      if (reduced) level = on ? 1 : 0
      else {
        curve = on ? STRIKE : QUENCH.map((v) => v * Math.max(level, 0.2))
        since = performance.now()
      }
      wake()
    },
    letters(text, fontFamily) {
      letters.map?.dispose()
      letters.map = picture(text, fontFamily)
      letters.needsUpdate = true
      taken[1] = 0
      wake()
    },
    colors(lampColor, screenColor, furnitureColor, floorColor) {
      mixer.uniforms.lampColor.value.set(lampColor)
      mixer.uniforms.screenColor.value.set(screenColor)
      pile.color.set(floorColor)
      if (furniture !== furnitureColor) {
        furniture = furnitureColor
        things.geometry.dispose()
        things.geometry = furnish(furnitureColor)
      }
      taken.fill(0)
      wake()
    },
    dispose() {
      dead = true
      cancelAnimationFrame(raf)
      watch.disconnect()
      for (const s of [scene, alone]) s.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose())
      quad.geometry.dispose()
      for (const s of [falling, bounced, thrown]) s.dispose()
      for (const m of [paintwork, chrome, pile, board, tubeGlass, shine, frame, letters, copy, mixer]) m.dispose()
      for (const t of [pile.map, board.map, shine.map, letters.map, one, fixture, ...sums]) t?.dispose()
      gl.dispose()
      gl.domElement.remove()
    },
  }
}

/** An office at night with one monitor on. Press to switch the lamp, drag to slide it along the ceiling. */
export function LightsOut({
  text = "404",
  on,
  defaultOn = false,
  onChange,
  lampX,
  onLampXChange,
  lampColor = "#e6fbec",
  screenColor = "#4fb4ea",
  furnitureColor = "#c3b99c",
  floorColor = "#3f6f62",
  fontFamily = 'Rockwell, "Roboto Slab", "Times New Roman", serif',
  label = "Lamp",
  className,
}: LightsOutProps) {
  const host = useRef<HTMLDivElement>(null)
  const room = useRef<Room | null>(null)
  const drag = useRef<{ id: number; start: number; x: number; moved: boolean } | null>(null)
  const [ownOn, setOwnOn] = useState(defaultOn)
  const [ownX, setOwnX] = useState(0)
  const [flat, setFlat] = useState(false)
  const lit = on ?? ownOn
  const x = Math.min(TRACK, Math.max(-TRACK, lampX ?? ownX))

  useEffect(() => {
    if (!host.current) return
    try {
      room.current = build(host.current, matchMedia("(prefers-reduced-motion: reduce)").matches)
    } catch {
      // No WebGL: the words still glow in the dark.
      queueMicrotask(() => setFlat(true))
    }
    return () => {
      room.current?.dispose()
      room.current = null
    }
  }, [])
  useEffect(() => room.current?.colors(lampColor, screenColor, furnitureColor, floorColor), [lampColor, screenColor, furnitureColor, floorColor])
  useEffect(() => {
    room.current?.letters(text, fontFamily)
  }, [text, fontFamily])
  useEffect(() => room.current?.move(x), [x])
  useEffect(() => room.current?.light(lit), [lit])

  const toggle = () => {
    setOwnOn(!lit)
    onChange?.(!lit)
  }
  const slide = (next: number) => {
    const to = Math.min(TRACK, Math.max(-TRACK, next))
    setOwnX(to)
    onLampXChange?.(to)
  }
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return
    drag.current = { id: e.pointerId, start: e.clientX, x, moved: false }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const by = e.clientX - d.start
    if (!d.moved && Math.abs(by) < 5) return
    if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId)
    d.moved = true
    // One metre at the lamp is 0.29 of the height of the picture, less in a narrow box, which steps back.
    const { width, height } = e.currentTarget.getBoundingClientRect()
    slide(d.x + by / (height * 0.29 * Math.min(1, (0.76 * width) / height)))
  }
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    drag.current = null
    if (d?.id === e.pointerId && !d.moved) toggle()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if ((e.key === " " || e.key === "Enter") && !e.repeat) toggle()
    else if (e.key === "ArrowLeft") slide(x - 0.25)
    else if (e.key === "ArrowRight") slide(x + 0.25)
    else return
    e.preventDefault()
  }

  return (
    <div
      ref={host}
      role="switch"
      tabIndex={0}
      aria-checked={lit}
      aria-label={label}
      className={cn(
        "relative isolate h-full w-full cursor-pointer touch-pan-y overflow-hidden bg-black select-none focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-foreground",
        className,
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={onKeyDown}
    >
      <span className={flat ? "absolute inset-0 grid place-items-center text-6xl font-bold italic" : "sr-only"} style={flat ? { color: screenColor, fontFamily } : undefined}>
        {text}
      </span>
    </div>
  )
}
