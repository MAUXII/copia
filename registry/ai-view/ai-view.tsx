"use client"

import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react"
import { Bot, Check, Copy, UserRound } from "lucide-react"
import { Fragment, type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type Reader = "human" | "machine"

export type AiViewProps = {
  /** The page, in Markdown. Both views come from this one text. */
  markdown: string
  value?: Reader
  defaultValue?: Reader
  onValueChange?: (reader: Reader) => void
  labels?: { human: string; machine: string }
  /** Colour of the glow. */
  color?: string
  /** Colour of the ghost on the other side of the letters. */
  ghost?: string
  /** Seconds for the sweep. */
  duration?: number
  /** Reach of the broken text on each side of the sweep, in px. */
  noise?: number
  /** How far the text breaks, 0 to 2. */
  force?: number
  className?: string
}

type Block =
  | { kind: "title"; level: number; text: string }
  | { kind: "text"; text: string }
  | { kind: "list"; items: string[]; ordered: boolean }
  | { kind: "table"; head: string[]; rows: string[][] }
  | { kind: "code"; lang: string; text: string }

const cells = (row: string) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim())

/** Reads the common part of Markdown: titles, text, lists, tables and code. */
function read(markdown: string): { block: Block; raw: string }[] {
  const lines = markdown.replace(/\r/g, "").trim().split("\n")
  const out: { block: Block; raw: string }[] = []
  for (let i = 0; i < lines.length; ) {
    if (!lines[i].trim()) {
      i++
      continue
    }
    const start = i
    const take = (test: (l: string) => boolean) => {
      while (i < lines.length && test(lines[i])) i++
      return lines.slice(start, i)
    }
    let block: Block
    const title = /^(#{1,4})\s+(.*)$/.exec(lines[i])
    if (title) {
      i++
      block = { kind: "title", level: title[1].length, text: title[2] }
    } else if (lines[i].startsWith("```")) {
      i++
      while (i < lines.length && !lines[i].startsWith("```")) i++
      i++
      block = { kind: "code", lang: lines[start].slice(3), text: lines.slice(start + 1, i - 1).join("\n") }
    } else if (/^\s*([-*]|\d+\.)\s/.test(lines[i])) {
      const rows = take((l) => /^\s*([-*]|\d+\.)\s/.test(l))
      block = { kind: "list", ordered: /^\s*\d/.test(rows[0]), items: rows.map((r) => r.replace(/^\s*([-*]|\d+\.)\s+/, "")) }
    } else if (lines[i].trim().startsWith("|")) {
      const rows = take((l) => l.trim().startsWith("|"))
      block = { kind: "table", head: cells(rows[0]), rows: rows.slice(2).map(cells) }
    } else {
      const rows = take((l) => !!l.trim() && !/^(#{1,4}\s|```|\||\s*([-*]|\d+\.)\s)/.test(l))
      block = { kind: "text", text: rows.join(" ") }
    }
    out.push({ block, raw: lines.slice(start, Math.max(i, start + 1)).join("\n") })
    if (i === start) i++
  }
  return out
}

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g
/** Only addresses that are safe to open become links. */
const safe = (url: string) => /^(https?:|mailto:|\/|#)/i.test(url)

function inline(text: string): ReactNode {
  return text.split(INLINE).map((part, i) => {
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part)
    if (link) return safe(link[2]) ? <a key={i} href={link[2]} className="rounded-sm underline decoration-foreground/25 underline-offset-[3px] outline-none hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-ring">{link[1]}</a> : link[1]
    if (/^\*\*.+\*\*$/.test(part)) return <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong>
    if (/^`.+`$/.test(part)) return <code key={i} className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.88em]">{part.slice(1, -1)}</code>
    return <Fragment key={i}>{part}</Fragment>
  })
}

/** The signs of Markdown are quiet, the words are not. */
function source(raw: string): ReactNode {
  return raw.split(/(^#{1,4}\s|\*\*|`+\w*|\[|\]\([^)\s]+\)|\||^[-*]\s|^\d+\.\s|:?-{3,}:?)/gm).map((part, i) => (i % 2 ? <span key={i} className="text-muted-foreground">{part}</span> : part))
}

function Human({ block }: { block: Block }) {
  if (block.kind === "title") {
    const Tag = `h${Math.min(6, block.level + 1)}` as "h2"
    return <Tag className={cn("font-semibold tracking-[-0.03em] text-balance", block.level === 1 ? "text-[30px] leading-9" : block.level === 2 ? "pt-2 text-[19px] leading-7" : "text-[15px] leading-6")}>{inline(block.text)}</Tag>
  }
  if (block.kind === "text") return <p className="text-[15px] leading-6 text-pretty">{inline(block.text)}</p>
  if (block.kind === "code") return <pre className="overflow-x-auto rounded-xl bg-muted px-4 py-3 font-mono text-[13px] leading-5">{block.text}</pre>
  if (block.kind === "list") {
    const Tag = block.ordered ? "ol" : "ul"
    return <Tag className={cn("space-y-1 pl-5 text-[15px] leading-6 marker:text-muted-foreground", block.ordered ? "list-decimal" : "list-disc")}>{block.items.map((item, i) => <li key={i}>{inline(item)}</li>)}</Tag>
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full border-collapse text-left text-[14px] leading-5">
        <thead className="bg-muted text-muted-foreground"><tr>{block.head.map((c, i) => <th key={i} className="px-3.5 py-2 font-medium">{inline(c)}</th>)}</tr></thead>
        <tbody>{block.rows.map((row, i) => <tr key={i} className="border-t border-border">{row.map((c, j) => <td key={j} className={cn("px-3.5 py-2", j > 0 && "text-muted-foreground")}>{inline(c)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

const PAD = 28

const VERTEX = "attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }"
const FRAGMENT = `
precision highp float;
uniform sampler2D human, machine, under;
uniform vec2 size, bars;
uniform float ratio, front, band, time, light, force;
uniform vec3 tint, ghost;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
// Each line of text has its own front, and the front itself breaks into cells.
bool isMachine(vec2 p, float tick) {
  float line = (hash(vec2(floor(p.y / 21.0), 3.0)) - 0.5) * band * 0.75;
  float cell = (hash(vec2(floor(p.x / 16.0), floor(p.y / 5.0) + tick)) - 0.5) * band * 0.5;
  return p.x < front + line + cell;
}
vec4 ink(vec2 p, float tick) {
  vec2 uv = p / size;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0);
  return isMachine(p, tick) ? texture2D(machine, uv) : texture2D(human, uv);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x / ratio, size.y + ${PAD}.0 - gl_FragCoord.y / ratio);
  float d = (p.x - front) / band;
  if (abs(d) >= 1.0) discard;
  float e = 1.0 - smoothstep(0.08, 0.96, abs(d));
  float power = e * force;
  float tick = floor(time * 20.0);
  float slow = floor(time * 8.0);

  // Thin strips and thicker slabs of the page slide sideways.
  float strip = floor(p.y / 2.5);
  float slab = floor(p.y / 8.0 + hash(vec2(slow, 1.0)));
  float push = (hash(vec2(strip, tick)) - 0.5) * 22.0 * step(0.45, hash(vec2(strip, tick + 9.0)));
  push += (hash(vec2(slab, slow)) - 0.5) * 84.0 * step(0.5, hash(vec2(slab, slow + 5.0)));
  push *= power * e;
  vec2 q = vec2(p.x + push, p.y);

  // Some pieces lose their detail.
  float rough = step(hash(vec2(floor(p.x / 22.0) + tick * 3.0, floor(p.y / 5.0))), power * 0.72);
  q = mix(q, (floor(q / vec2(3.5, 1.6)) + 0.5) * vec2(3.5, 1.6), rough);

  vec4 word = ink(q, tick);
  float split = (1.5 + 7.0 * hash(vec2(strip, slow + 2.0))) * power;
  float right = ink(q + vec2(split, 0.0), tick).a;
  float left = ink(q - vec2(split, 0.0), tick).a;

  // The glow: ink dragged along the line and a little over it, in coarse cells.
  vec2 g = (floor(vec2(p.x + push * 0.5, p.y) / vec2(5.0, 2.5)) + 0.5) * vec2(5.0, 2.5);
  float haze = 0.0;
  float total = 0.0;
  for (int i = -8; i <= 8; i++) {
    float f = float(i);
    float w = exp(-f * f * 0.06);
    float lift = (hash(vec2(f, 8.0)) - 0.5) * 13.0;
    haze += w * ink(g + vec2(f * 6.5, lift), tick).a;
    haze += w * 0.8 * ink(g + vec2(f * 6.5 + 3.0, 0.0), tick).a;
    total += w * 1.8;
  }
  haze = haze / total;
  float grain = 0.55 + 0.9 * hash(floor(g) + tick);
  float scan = 0.68 + 0.32 * step(0.45, fract(p.y / 2.5));
  float glow = clamp(haze * 1.9 * grain * scan * e * force, 0.0, 1.0);
  float torn = hash(vec2(floor(p.x / 5.0) + tick, floor(p.y / 2.5)));
  // A bright bit here and there, only where there is ink.
  float spark = step(0.93, torn) * smoothstep(0.1, 0.3, haze) * power;
  // Faint cells also in the empty parts of the band.
  float patch = hash(vec2(floor(p.x / 38.0) + slow, floor(p.y / 17.0))) * hash(vec2(floor(p.x / 90.0), floor(p.y / 9.0) + slow));
  float dust = step(0.62, hash(vec2(floor(p.x / 3.0), floor(p.y / 2.0)) + slow)) * patch * patch * e * e * 0.42 * force;
  dust *= smoothstep(-${PAD}.0, 6.0, p.y) * smoothstep(size.y + ${PAD}.0, size.y - 6.0, p.y);

  // Two bars, nearly white, that run with the front.
  float bar = 0.0;
  float halo = 0.0;
  for (int i = 0; i < 2; i++) {
    float y = i == 0 ? bars.x : bars.y;
    float x = (p.x - front) / band + (i == 0 ? 0.28 : 0.02);
    float len = i == 0 ? 0.6 : 0.34;
    float body = step(0.0, x) * step(x, len);
    float tail = step(len, x) * step(x, len + 0.45) * step(0.42 + (x - len) * 1.2, hash(vec2(floor(p.x / 5.0), float(i) + slow)));
    float thick = i == 0 ? 5.0 : 2.5;
    float near = abs(p.y - y);
    // It is made of blocks, so its lower edge is not straight.
    float bite = hash(vec2(floor(p.x / 5.0), slow + float(i))) * 2.5 * step(len * 0.45, x);
    float soft = smoothstep(-0.3, 0.1, x) * smoothstep(len + 0.4, len - 0.1, x);
    bar += (body + tail) * step(near, thick * 0.5) * step(p.y - y, thick * 0.5 - bite) * smoothstep(0.0, 0.35, e) * mix(0.45, 1.0, smoothstep(0.0, 0.12, x));
    halo += soft * exp(-near * 0.2) * 0.3 * e * (0.6 + 0.6 * grain) * scan;
  }
  bar = clamp(bar * force, 0.0, 1.0);

  vec3 hot = mix(mix(tint, vec3(1.0), 0.82), tint * 0.82, light);
  vec4 o = texture2D(under, clamp(vec2(p.x + push * 0.4, p.y) / size, 0.0, 1.0));
  if (p.y < 0.0 || p.y > size.y || isMachine(p, tick)) o = vec4(0.0);

  // On a dark page light adds up. On a light page it covers.
  float cover = mix(0.22, 1.0, light);
  float open = 1.0 - word.a;
  float green = right * power * 0.95 * open;
  float other = left * power * 0.95 * open * step(0.35, hash(vec2(floor(p.x / 9.0) + slow, strip)));
  float haze2 = glow * mix(0.62, 0.55, light) + dust + halo;
  vec3 lit = tint * (haze2 + green) + ghost * other;
  float veil = clamp(haze2 + green + other, 0.0, 1.0);
  o = o * (1.0 - veil * cover) + vec4(min(lit, vec3(1.0)), veil * cover);

  // Broken letters keep their colour, or take the glow, or the ghost.
  float turned = clamp(power, 0.0, 1.0);
  vec3 dye = torn < 0.42 ? mix(word.rgb, tint * word.a, 0.25) : torn < 0.84 ? tint * word.a : mix(ghost, tint, 0.15) * word.a;
  vec3 letter = mix(word.rgb, dye, turned);
  o = o * (1.0 - word.a) + vec4(letter, word.a);
  o = o * (1.0 - spark * cover) + vec4(hot * spark, spark * cover);
  o = o * (1.0 - bar) + vec4(hot * bar, bar);
  gl_FragColor = o;
}`

type Picture = { ink: HTMLCanvasElement; under: HTMLCanvasElement }

/** Draws the words, lines and surfaces of a view on a canvas, each exactly where the browser put it. */
function picture(view: HTMLElement, page: HTMLElement, ratio: number): Picture {
  const box = page.getBoundingClientRect()
  const zoom = box.width / page.clientWidth || 1
  const make = () => {
    const c = document.createElement("canvas")
    c.width = Math.max(1, Math.round(page.clientWidth * ratio))
    c.height = Math.max(1, Math.round(page.clientHeight * ratio))
    c.getContext("2d")?.scale(ratio, ratio)
    return c
  }
  const out = { ink: make(), under: make() }
  const ink = out.ink.getContext("2d")
  const under = out.under.getContext("2d")
  if (!ink || !under) return out
  const place = (r: DOMRect) => ({ x: (r.left - box.left) / zoom, y: (r.top - box.top) / zoom, w: r.width / zoom, h: r.height / zoom })
  const range = document.createRange()
  const walk = (el: Element) => {
    const css = getComputedStyle(el)
    const at = place(el.getBoundingClientRect())
    const round = parseFloat(css.borderTopLeftRadius) || 0
    if (!/^(transparent|rgba\(0, 0, 0, 0\))$/.test(css.backgroundColor)) {
      under.fillStyle = css.backgroundColor
      under.beginPath()
      under.roundRect(at.x, at.y, at.w, at.h, round)
      under.fill()
    }
    const line = parseFloat(css.borderTopWidth)
    if (line) {
      under.strokeStyle = css.borderTopColor
      under.lineWidth = line
      under.beginPath()
      if (parseFloat(css.borderLeftWidth)) under.roundRect(at.x + line / 2, at.y + line / 2, at.w - line, at.h - line, round)
      else {
        under.moveTo(at.x, at.y + line / 2)
        under.lineTo(at.x + at.w, at.y + line / 2)
      }
      under.stroke()
    }
    const cut = css.overflowX !== "visible"
    if (cut)
      for (const c of [ink, under]) {
        c.save()
        c.beginPath()
        c.rect(at.x, at.y, at.w, at.h)
        c.clip()
      }
    const pen = () => {
      ink.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`
      ink.fillStyle = css.color
      if ("letterSpacing" in ink) ink.letterSpacing = css.letterSpacing === "normal" ? "0px" : css.letterSpacing
    }
    const base = (y: number, h: number, m: TextMetrics) => y + (h - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent
    if (el.tagName === "LI") {
      pen()
      const size = parseFloat(css.fontSize)
      const high = parseFloat(css.lineHeight) || size * 1.5
      const list = el.parentElement
      ink.globalAlpha = 0.6
      if (list?.tagName === "OL") {
        const sign = `${[...list.children].indexOf(el) + 1}.`
        const m = ink.measureText(sign)
        ink.fillText(sign, at.x - m.width - size * 0.3, base(at.y, high, m))
      } else {
        ink.beginPath()
        ink.arc(at.x - size * 0.75, at.y + high * 0.54, size * 0.17, 0, 6.3)
        ink.fill()
      }
      ink.globalAlpha = 1
    }
    for (const node of el.childNodes) {
      if (node instanceof Element) walk(node)
      else if (node instanceof Text) {
        pen()
        for (const word of node.data.matchAll(/\S+/g)) {
          range.setStart(node, word.index)
          range.setEnd(node, word.index + word[0].length)
          const parts = range.getClientRects().length > 1 ? [...word[0]].map((c, i) => [c, word.index + i] as const) : [[word[0], word.index] as const]
          for (const [text, from] of parts) {
            range.setStart(node, from)
            range.setEnd(node, from + text.length)
            const seat = place(range.getBoundingClientRect())
            const y = base(seat.y, seat.h, ink.measureText(text))
            ink.fillText(text, seat.x, y)
            if (css.textDecorationLine === "underline") ink.fillRect(seat.x, y + 3, seat.w, 1)
          }
        }
      }
    }
    if (cut) for (const c of [ink, under]) c.restore()
  }
  walk(view)
  return out
}

/** Any CSS colour as three numbers from 0 to 1. */
function numbers(color: string): [number, number, number] {
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
  if (!ctx) return [0, 1, 0]
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}

type Glass = { ready: () => boolean | null; gl: WebGLRenderingContext; spot: (name: string) => WebGLUniformLocation | null; textures: () => (WebGLTexture | null)[]; most: number }

function glass(board: HTMLCanvasElement): Glass | null {
  const gl = board.getContext("webgl", { antialias: false })
  const program = gl?.createProgram()
  if (!gl || !program) return null
  for (const [kind, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind)
    if (!shader) return null
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.bindAttribLocation(program, 0, "at")
  gl.linkProgram(program)
  // The first build can take half a second. Nothing asks for the result before it is there, so the page never waits.
  const parallel = gl.getExtension("KHR_parallel_shader_compile")
  let textures: (WebGLTexture | null)[] | null = null
  const ready = () => {
    if (textures) return true
    if (parallel && !gl.isContextLost() && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return false
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
    textures = prepare()
    // A first tiny drawing, so the real one does not start cold.
    gl.scissor(0, 0, 1, 1)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    return true
  }
  const prepare = () => {
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.enable(gl.SCISSOR_TEST)
    const made = ["human", "machine", "under"].map((name, i) => {
      const texture = gl.createTexture()
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      for (const [key, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, v)
      gl.uniform1i(gl.getUniformLocation(program, name), i)
      return texture
    })
    return made
  }
  const known = new Map<string, WebGLUniformLocation | null>()
  const spot = (name: string) => {
    if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name))
    return known.get(name) ?? null
  }
  return { ready, gl, spot, textures: () => textures ?? [], most: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number }
}

/** One page for people and for machines. A sweep breaks the letters, makes them glow, and leaves the Markdown of the same page behind. */
export function AiView({ markdown, value, defaultValue = "human", onValueChange, labels = { human: "Human", machine: "Machine" }, color = "#1fd655", ghost = "#a144f0", duration = 1.5, noise = 140, force = 1, className }: AiViewProps) {
  const id = useId()
  const calm = useReducedMotion()
  const [own, setOwn] = useState<Reader>(defaultValue)
  const reader = value ?? own
  const [copied, setCopied] = useState(false)
  const blocks = useMemo(() => read(markdown), [markdown])
  const page = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const machinery = useRef<Glass | null>(null)
  // Where the sweep stands, 0 to 1. Left of it is the machine's view.
  const at = useRef(reader === "machine" ? 1 : 0)
  const look = useRef({ color, ghost, duration, noise, force })
  useEffect(() => {
    look.current = { color, ghost, duration, noise, force }
  }, [color, ghost, duration, noise, force])

  useEffect(() => {
    const el = page.current
    const board = canvas.current
    if (!el || !board) return
    const goal = reader === "machine" ? 1 : 0
    // Between the two cuts neither view is there. The canvas draws that part.
    const cuts = (left: string, right: string) => {
      el.style.setProperty("--machine", left)
      el.style.setProperty("--human", right)
    }
    const rest = () => {
      at.current = goal
      board.style.visibility = "hidden"
      cuts(goal ? "200%" : "-200%", goal ? "200%" : "-200%")
    }
    const from = at.current
    if (calm || from === goal) {
      rest()
      return
    }
    machinery.current ??= glass(board)
    const g = machinery.current
    if (!g || g.gl.isContextLost()) {
      rest()
      return
    }
    const { gl, spot } = g
    let frame = 0
    const run = () => {
      const ready = g.ready()
      if (ready === false) {
        frame = requestAnimationFrame(run)
        return
      }
      if (ready === null) {
        rest()
        return
      }
      const w = el.clientWidth
      const h = el.clientHeight
      const ratio = Math.min(2, devicePixelRatio || 1, g.most / (h + PAD * 2), g.most / w)
      const views = [...el.querySelectorAll<HTMLElement>("[data-view]")]
      const gather = (name: string) => {
        const all = views.filter((v) => v.dataset.view === name).map((v) => picture(v, el, ratio))
        const first = all[0]
        for (const kind of ["ink", "under"] as const) {
          const ctx = first?.[kind].getContext("2d")
          ctx?.setTransform(1, 0, 0, 1, 0, 0)
          for (const more of all.slice(1)) ctx?.drawImage(more[kind], 0, 0)
        }
        return first
      }
      const human = gather("human")
      const machine = gather("machine")
      if (!human || !machine) {
        rest()
        return
      }
      board.width = Math.round(w * ratio)
      board.height = Math.round((h + PAD * 2) * ratio)
      gl.viewport(0, 0, board.width, board.height)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
      ;[human.ink, machine.ink, human.under].forEach((source, i) => {
        gl.activeTexture(gl.TEXTURE0 + i)
        gl.bindTexture(gl.TEXTURE_2D, g.textures()[i])
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
      })
      const text = numbers(getComputedStyle(el).color)
      gl.uniform1f(spot("light"), text[0] + text[1] + text[2] < 1.5 ? 1 : 0)
      gl.uniform2f(spot("size"), w, h)
      gl.uniform2f(spot("bars"), h * (0.86 + Math.random() * 0.12), h * (0.12 + Math.random() * 0.5))
      gl.uniform1f(spot("ratio"), ratio)
      gl.uniform3f(spot("tint"), ...numbers(look.current.color))
      gl.uniform3f(spot("ghost"), ...numbers(look.current.ghost))
      const start = performance.now()
      const paint = (now: number) => {
        const { duration, noise, force } = look.current
        const t = Math.min(1, Math.max(0, now - start) / (duration * 1000 * Math.max(0.35, Math.abs(goal - from))))
        if (t >= 1) {
          rest()
          return
        }
        // It starts at once and takes its time at the end.
        const k = t < 0.12 ? t * t * 9.5 : 1 - (1 - 0.1368) * ((1 - t) / 0.88) ** 2.3
        at.current = from + (goal - from) * k
        const band = Math.min(noise, w * 0.42)
        const front = -band + at.current * (w + band * 2)
        cuts(`${front - band}px`, `${front + band}px`)
        gl.scissor(0, 0, board.width, board.height)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.scissor(Math.max(0, Math.floor((front - band) * ratio)), 0, Math.ceil(band * 2 * ratio) + 2, board.height)
        gl.uniform1f(spot("front"), front)
        gl.uniform1f(spot("band"), band)
        gl.uniform1f(spot("force"), force)
        gl.uniform1f(spot("time"), ((now - start) / 1000) % 100)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        board.style.visibility = "visible"
        frame = requestAnimationFrame(paint)
      }
      frame = requestAnimationFrame(paint)
    }
    run()
    return () => cancelAnimationFrame(frame)
  }, [reader, calm])

  // The shader is built when the page is in sight and has nothing else to do.
  useEffect(() => {
    const board = canvas.current
    if (!board || calm) return
    let timer = 0
    const build = () => {
      machinery.current ??= glass(board)
      if (machinery.current?.ready() === false) timer = window.setTimeout(build, 60)
    }
    const sight = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      sight.disconnect()
      timer = window.setTimeout(build, 200)
    })
    sight.observe(board.parentElement ?? board)
    return () => {
      sight.disconnect()
      clearTimeout(timer)
    }
  }, [calm])

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])

  const choose = (next: Reader) => {
    setOwn(next)
    if (next !== reader) onValueChange?.(next)
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(markdown)
    } catch {
      return
    }
    setCopied(true)
  }

  return (
    <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 420, damping: 34 }}>
      <div className={cn("w-full text-foreground", className)}>
        <div className="mb-5 flex h-9 items-center justify-between gap-3">
          <div role="radiogroup" aria-label="Who reads this page" className="flex h-9 rounded-full bg-muted p-0.5 text-[13px] font-medium">
            {(["human", "machine"] as const).map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={reader === r}
                tabIndex={reader === r ? 0 : -1}
                onClick={() => choose(r)}
                onKeyDown={(e) => {
                  if (!/^Arrow/.test(e.key)) return
                  e.preventDefault()
                  choose(r === "human" ? "machine" : "human")
                  ;((e.currentTarget.nextElementSibling ?? e.currentTarget.previousElementSibling) as HTMLElement | null)?.focus()
                }}
                className={cn("relative flex items-center gap-1.5 rounded-full px-3 transition-colors outline-none focus-visible:outline-2 focus-visible:outline-ring", reader !== r && "text-muted-foreground hover:text-foreground")}
              >
                {reader === r && <motion.span layoutId={`${id}-on`} className="absolute inset-0 rounded-full bg-background shadow-[0_1px_2px_rgb(0_0_0/0.12)]" />}
                {r === "human" ? <UserRound className="relative size-3.5" /> : <Bot className="relative size-3.5" />}
                <span className="relative">{labels[r]}</span>
              </button>
            ))}
          </div>
          <AnimatePresence initial={false}>
            {reader === "machine" && (
              <motion.button key="copy" type="button" onClick={copy} initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(6px)" }} whileTap={{ scale: 0.97 }} className="flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium outline-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
                {copied ? <Check className="size-3.5" strokeWidth={3} style={{ color }} /> : <Copy className="size-3.5" />}
                {copied ? "Copied" : "Copy"}
              </motion.button>
            )}
          </AnimatePresence>
        </div>
        <div ref={page} className="relative space-y-4 overflow-x-clip" style={{ ["--machine" as string]: defaultValue === "machine" ? "200%" : "-200%", ["--human" as string]: defaultValue === "machine" ? "200%" : "-200%" }}>
          {blocks.map(({ block, raw }, i) => (
            // Both views of a block lie in one cell, so nothing moves when they change.
            <div key={i} className="grid grid-cols-[minmax(0,1fr)] items-start *:col-start-1 *:row-start-1">
              <div data-view="human" inert={reader !== "human"} style={{ clipPath: "inset(-8px -8px -8px var(--human))" }}><Human block={block} /></div>
              <pre data-view="machine" inert={reader !== "machine"} className="font-mono text-[13px] leading-5 whitespace-pre-wrap" style={{ clipPath: "inset(-8px calc(100% - var(--machine)) -8px -8px)" }}>{source(raw)}</pre>
            </div>
          ))}
          <canvas ref={canvas} aria-hidden className="pointer-events-none invisible absolute inset-x-0 w-full" style={{ top: -PAD, height: `calc(100% + ${PAD * 2}px)` }} />
        </div>
      </div>
    </MotionConfig>
  )
}
