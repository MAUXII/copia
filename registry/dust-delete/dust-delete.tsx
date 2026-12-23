"use client"

// Rebuilt from the preview of Dust delete by DesignBookmark (https://designbookmark.com/motion/dust-delete). No source code was used.
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react"
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, type AnimationPlaybackControls, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"

export type DustDeleteHandle = {
  /** Same as pressing Delete. */
  remove: () => void
  /** Same as pressing Undo. */
  undo: () => void
}

export type DustDeleteProps = {
  /** The message, or anything else: what is on screen is what turns to dust. */
  children: ReactNode
  /** Called once the time for Undo is over. Take the item out of your list here. */
  onDelete?: () => void
  /** Called on every press of Delete and Undo, with whether the item is going. */
  onDeletingChange?: (deleting: boolean) => void
  /** How long Undo stays, in ms. The clock waits while the pointer or keyboard focus is on it. */
  undoTime?: number
  /** Size of a grain in px. Smaller is finer. */
  grain?: number
  /** The side that crumbles first. The dust blows towards the other one. */
  from?: "left" | "right"
  /** Text of the button. */
  deleteLabel?: string
  /** Text next to Undo. */
  deletedLabel?: string
  /** Text of the Undo button. */
  undoLabel?: string
  /** Surface of the card and the pill. Defaults to the theme's muted colour. */
  cardColor?: string
  /** Fill of the Undo button. Defaults to the theme's foreground. */
  buttonColor?: string
  /** Text of the Undo button. Defaults to the theme's background. */
  buttonTextColor?: string
  /** Delete and undo from code. */
  ref?: Ref<DustDeleteHandle>
  /** Classes for the wrapper. */
  className?: string
  /** Classes for the card. */
  cardClassName?: string
}

/** Seconds the crumbling edge takes across the card, how ragged it is, and how long one grain flies. */
const SWEEP = 0.62
const RAGGED = 0.14
const FLIGHT = 1.2
const END = SWEEP + RAGGED + FLIGHT
/** Undo plays the same flight backwards, a little faster. */
const REWIND = 1.55
/** Room for the dust around the card: along the wind, and above and below. */
const PAD_X = 130
const PAD_Y = 70

const PILL = { type: "spring", stiffness: 420, damping: 34 } as const
const LABEL = { type: "spring", stiffness: 480, damping: 36, filter: { type: "tween", duration: 0.18 } } as const

const VERTEX = `#version 300 es
precision highp float;
uniform vec2 uRes;     // canvas, px
uniform vec2 uCard;    // card, px
uniform vec2 uPad;     // where the card starts, px
uniform float uGrain;  // px
uniform float uRatio;
uniform float uTime;
uniform float uWind;   // -1 blows left, 1 blows right
flat out vec2 vHome;
flat out float vFly;
flat out float vShade;
flat out float vAlpha;

float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

void main() {
  int cols = int(ceil(uCard.x / uGrain));
  float id = float(gl_VertexID);
  vec2 cell = vec2(gl_VertexID % cols, gl_VertexID / cols);
  vHome = cell * uGrain;
  vec2 mid = vHome + uGrain * 0.5;
  float a = hash(id + 1.7);
  float b = hash(id * 1.31 + 9.2);
  float c = hash(id * 0.77 + 31.0);

  float along = mid.x / uCard.x;
  if (uWind < 0.0) along = 1.0 - along;
  // The edge that crumbles is wavy as well as ragged.
  float wave = sin(mid.y / uRatio * 0.09 + 1.0) * 0.03 + sin(mid.y / uRatio * 0.21) * 0.014;
  float s = max(0.0, uTime - (along + wave * step(0.02, along)) * ${SWEEP} - a * a * ${RAGGED});
  vec2 home = mid / uRatio;

  // First it loosens and lifts, then the wind takes it.
  float gust = 0.72 + 0.56 * b;
  vec2 go;
  go.x = uWind * (16.0 * s + 104.0 * s * s * gust + 26.0 * s * s * s);
  go.y = -30.0 * s * (0.35 + c) + 15.0 * s * s;
  // Eddies: neighbours turn together, more the longer they fly.
  float turn = min(s, 1.2);
  go += turn * turn * 24.0 * vec2(sin(home.y * 0.055 + s * 2.3 + home.x * 0.012), cos(home.x * 0.04 - s * 2.7 + home.y * 0.03));
  // And every grain has a mind of its own.
  float dir = b * 6.2832;
  go += vec2(cos(dir), sin(dir)) * (sqrt(c) * 34.0) * (1.0 - exp(-s * 1.5)) * smoothstep(0.0, 0.25, s);

  vFly = smoothstep(0.0, 0.16, s);
  float life = s / (${FLIGHT} * (0.72 + 0.28 * c));
  vAlpha = 1.0 - smoothstep(0.45, 1.0, life);
  vShade = vFly * (a < 0.16 ? 0.75 : 0.16 * b);
  vec2 at = (uPad + mid + go * uRatio) / uRes * 2.0 - 1.0;
  gl_Position = vec4(at.x, -at.y, 0.0, 1.0);
  gl_PointSize = uGrain * mix(1.0, 0.85 + 0.45 * c, vFly) * (1.0 - 0.35 * smoothstep(0.3, 1.0, life));
  if (vAlpha <= 0.0) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uPicture;
uniform vec3 uInk;
uniform float uGrain;
flat in vec2 vHome;
flat in float vFly;
flat in float vShade;
flat in float vAlpha;
out vec4 o;
void main() {
  // Each grain carries its own bit of the picture, so before it leaves nothing looks different.
  ivec2 px = ivec2(vHome + floor(gl_PointCoord * uGrain));
  ivec2 size = textureSize(uPicture, 0);
  if (px.x >= size.x || px.y >= size.y) discard;
  vec4 col = texelFetch(uPicture, px, 0);
  float d = length(gl_PointCoord - 0.5);
  float shape = mix(1.0, 1.0 - smoothstep(0.4, 0.52, d), vFly);
  // A few grains catch the light, so dust shows on a page of nearly the same colour.
  col.rgb = mix(col.rgb, uInk * col.a, vShade * 0.42);
  o = col * shape * vAlpha;
}`

/** Parses any CSS colour, oklch included, by painting it into one pixel. */
function toRgb(color: string) {
  const probe = document.createElement("canvas").getContext("2d")
  if (!probe) return [0.5, 0.5, 0.5]
  probe.fillStyle = color
  probe.fillRect(0, 0, 1, 1)
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}

/** Splits at commas that are not inside brackets. */
function parts(list: string) {
  const found = [""]
  let depth = 0
  for (const letter of list) {
    if (letter === "(") depth++
    if (letter === ")") depth--
    if (letter === "," && depth === 0) found.push("")
    else found[found.length - 1] += letter
  }
  return found.map((part) => part.trim())
}

/** A computed `linear-gradient(...)` as a canvas gradient. Other images come back as nothing. */
function gradientOf(ctx: CanvasRenderingContext2D, css: string, x: number, y: number, w: number, h: number) {
  const inside = /^linear-gradient\((.*)\)$/.exec(css)?.[1]
  if (!inside) return null
  const stops = parts(inside)
  const angle = /^(-?[\d.]+)deg$/.exec(stops[0])
  const named: Record<string, number> = { "to top": 0, "to right": 90, "to bottom": 180, "to left": 270 }
  const turn = angle ? Number(angle[1]) : named[stops[0]]
  if (turn !== undefined) stops.shift()
  const a = ((turn ?? 180) * Math.PI) / 180
  const half = (Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) / 2
  const cx = x + w / 2
  const cy = y + h / 2
  const gradient = ctx.createLinearGradient(cx - Math.sin(a) * half, cy + Math.cos(a) * half, cx + Math.sin(a) * half, cy - Math.cos(a) * half)
  try {
    stops.forEach((stop, i) => {
      const at = /\s(-?[\d.]+)%$/.exec(stop)
      gradient.addColorStop(at ? Math.min(1, Math.max(0, Number(at[1]) / 100)) : i / (stops.length - 1 || 1), stop.replace(/\s-?[\d.]+(%|px)$/, ""))
    })
  } catch {
    return null
  }
  return gradient
}

/**
 * Paints what is on screen inside `root` to a canvas: fills, linear gradients, round corners,
 * borders, pictures and every line of text where the browser put it.
 */
function photograph(root: HTMLElement, ratio: number, pictures = true) {
  const canvas = document.createElement("canvas")
  const box = root.getBoundingClientRect()
  // Rects are in screen px: undo any CSS scale around the card.
  const k = box.width / root.offsetWidth || 1
  canvas.width = Math.max(1, Math.round(root.offsetWidth * ratio))
  canvas.height = Math.max(1, Math.round(root.offsetHeight * ratio))
  const ctx = canvas.getContext("2d")
  if (!ctx) return canvas
  ctx.scale(ratio, ratio)

  const words = (node: Text, style: CSSStyleDeclaration) => {
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    if ("letterSpacing" in ctx) ctx.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing
    ctx.fillStyle = style.color
    ctx.textBaseline = "alphabetic"
    const range = document.createRange()
    for (const word of node.data.matchAll(/\S+/g)) {
      range.setStart(node, word.index)
      range.setEnd(node, word.index + word[0].length)
      const rect = range.getClientRects()[0]
      if (!rect) continue
      const text = style.textTransform === "uppercase" ? word[0].toUpperCase() : style.textTransform === "lowercase" ? word[0].toLowerCase() : word[0]
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = ctx.measureText(text)
      ctx.fillText(text, (rect.left - box.left) / k, (rect.top - box.top) / k + (rect.height / k - up - down) / 2 + up)
    }
  }

  const paint = (el: Element) => {
    const style = getComputedStyle(el)
    if (style.display === "none" || style.visibility === "hidden") return
    const rect = el.getBoundingClientRect()
    const [x, y, w, h] = [(rect.left - box.left) / k, (rect.top - box.top) / k, rect.width / k, rect.height / k]
    ctx.save()
    // The card itself is see-through while its dust flies.
    if (el !== root) ctx.globalAlpha *= Number(style.opacity)
    const radii = [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius].map((r) =>
      Math.min(Math.min(w, h) / 2, r.endsWith("%") ? (parseFloat(r) / 100) * w : parseFloat(r) || 0),
    )
    const outline = new Path2D()
    outline.roundRect(x, y, w, h, radii)
    ctx.fillStyle = style.backgroundColor
    ctx.fill(outline)
    // The first layer lies on top.
    for (const layer of parts(style.backgroundImage).reverse()) {
      const gradient = gradientOf(ctx, layer, x, y, w, h)
      if (!gradient) continue
      ctx.fillStyle = gradient
      ctx.fill(outline)
    }
    if (el === root || style.overflow !== "visible" || el instanceof HTMLImageElement) ctx.clip(outline)
    if (pictures && el instanceof HTMLImageElement && el.complete && el.naturalWidth) {
      const zoom = (style.objectFit === "contain" ? Math.min : Math.max)(w / el.naturalWidth, h / el.naturalHeight)
      const [iw, ih] = style.objectFit === "fill" ? [w, h] : [el.naturalWidth * zoom, el.naturalHeight * zoom]
      ctx.drawImage(el, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
    } else if (el instanceof HTMLCanvasElement && el.width) {
      ctx.drawImage(el, x, y, w, h)
    }
    const line = parseFloat(style.borderTopWidth)
    if (line > 0 && style.borderTopStyle !== "none") {
      const edge = new Path2D()
      edge.roundRect(x + line / 2, y + line / 2, w - line, h - line, radii.map((r) => Math.max(0, r - line / 2)))
      ctx.strokeStyle = style.borderTopColor
      ctx.lineWidth = line
      ctx.stroke(edge)
    }
    for (const child of el.childNodes) {
      if (child instanceof Text) words(child, style)
      else if (child instanceof Element) paint(child)
    }
    ctx.restore()
  }
  paint(root)
  return canvas
}

type Dust = { draw: (time: number) => void; destroy: () => void; lost: () => boolean }

/** Takes the picture and gets every grain ready. Gives nothing back where WebGL 2 is missing. */
function createDust(card: HTMLElement, holder: HTMLElement, grainSize: number, wind: number): Dust | null {
  const canvas = document.createElement("canvas")
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false, premultipliedAlpha: true })
  const program = gl?.createProgram()
  if (!(gl && program)) return null
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null

  const ratio = Math.min(window.devicePixelRatio || 1, 3)
  const width = card.offsetWidth
  const height = card.offsetHeight
  // Whole pixels, or the grains would not tile.
  const grain = Math.max(1, Math.round(grainSize * ratio))
  const pad = [Math.round(PAD_X * ratio), Math.round(PAD_Y * ratio)]
  // Never wider than the page to the right, or it would start to scroll sideways.
  const spare = Math.max(0, document.documentElement.clientWidth - card.getBoundingClientRect().right)
  canvas.width = Math.round(width * ratio) + pad[0] + Math.floor(Math.min(PAD_X, spare) * ratio)
  canvas.height = Math.round(height * ratio) + pad[1] * 2
  Object.assign(canvas.style, { position: "absolute", left: `${-pad[0] / ratio}px`, top: `${-pad[1] / ratio}px`, width: `${canvas.width / ratio}px`, height: `${canvas.height / ratio}px` })
  const size = [Math.round(width * ratio), Math.round(height * ratio)]
  const grains = Math.ceil(size[0] / grain) * Math.ceil(size[1] / grain)

  gl.useProgram(program)
  gl.viewport(0, 0, canvas.width, canvas.height)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  const at = (name: string) => gl.getUniformLocation(program, name)
  gl.uniform2f(at("uRes"), canvas.width, canvas.height)
  gl.uniform2f(at("uCard"), size[0], size[1])
  gl.uniform2f(at("uPad"), pad[0], pad[1])
  gl.uniform1f(at("uGrain"), grain)
  gl.uniform1f(at("uRatio"), ratio)
  gl.uniform1f(at("uWind"), wind)
  const clock = at("uTime")
  const ink = at("uInk")

  let look = ""
  const develop = () => {
    const style = getComputedStyle(card)
    const next = `${style.backgroundColor}|${style.color}`
    if (next === look) return
    look = next
    gl.uniform3fv(ink, toRgb(style.color))
    const send = (picture: HTMLCanvasElement) => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
    try {
      send(photograph(card, ratio))
    } catch {
      // A picture from another site without CORS may not be read. The rest still can.
      send(photograph(card, ratio, false))
    }
  }
  develop()
  holder.replaceChildren(canvas)

  return {
    draw: (time) => {
      // Switching the theme mid-flight changes the colour of the dust too.
      develop()
      gl.uniform1f(clock, time)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.POINTS, 0, grains)
    },
    lost: () => gl.isContextLost(),
    destroy: () => {
      gl.getExtension("WEBGL_lose_context")?.loseContext()
      canvas.remove()
    },
  }
}

/** Deleting blows the item away as dust, taken from its real pixels. Undo brings every grain back. */
export function DustDelete({
  children,
  onDelete,
  onDeletingChange,
  undoTime = 5000,
  grain = 1.5,
  from = "right",
  deleteLabel = "Delete",
  deletedLabel = "Message deleted",
  undoLabel = "Undo",
  cardColor,
  buttonColor,
  buttonTextColor,
  ref,
  className,
  cardClassName,
}: DustDeleteProps) {
  const reduce = useReducedMotion()
  const card = useRef<HTMLDivElement>(null)
  const holder = useRef<HTMLDivElement>(null)
  const removeButton = useRef<HTMLButtonElement>(null)
  const undoButton = useRef<HTMLButtonElement>(null)
  const [deleting, setDeleting] = useState(false)
  const [over, setOver] = useState(false)
  // Whether the card itself shows. It gives way to its dust on the first frame.
  const [away, setAway] = useState(false)
  // Without WebGL the card just fades.
  const [plain, setPlain] = useState(false)
  const going = useRef(false)
  const finished = useRef(false)
  const moveFocus = useRef(false)
  const flight = useRef({ time: 0, pace: 0, raf: 0, last: 0, dust: null as Dust | null })
  const left = useMotionValue(1)
  const clock = useRef<AnimationPlaybackControls | null>(null)
  const saved = useRef({ onDelete, onDeletingChange, grain, from })

  useLayoutEffect(() => {
    saved.current = { onDelete, onDeletingChange, grain, from }
  })

  const land = useCallback(() => {
    const f = flight.current
    cancelAnimationFrame(f.raf)
    f.raf = 0
    f.pace = 0
    f.dust?.destroy()
    f.dust = null
  }, [])

  /** Runs the flight forwards or backwards from wherever the grains are now. */
  const fly = useCallback(() => {
    const f = flight.current
    if (f.raf) return
    const el = card.current
    if (!f.dust && el && holder.current) f.dust = createDust(el, holder.current, saved.current.grain, saved.current.from === "right" ? -1 : 1)
    if (!f.dust) {
      setPlain(true)
      f.time = going.current ? END : 0
      setAway(going.current)
      return
    }
    f.dust.draw(f.time)
    setAway(true)
    f.last = 0
    const frame = (now: number) => {
      const dt = Math.min(0.034, Math.max(0, (now - (f.last || now - 16)) / 1000))
      f.last = now
      // The wind turns round, it does not flip.
      f.pace += ((going.current ? 1 : -REWIND) - f.pace) * (1 - Math.exp(-dt * 16))
      f.time = Math.min(END, Math.max(0, f.time + f.pace * dt))
      const home = !going.current && f.time <= 0
      if (home || (going.current && f.time >= END) || f.dust?.lost()) {
        f.time = going.current ? END : 0
        setAway(going.current)
        land()
        return
      }
      f.dust?.draw(f.time)
      f.raf = requestAnimationFrame(frame)
    }
    f.raf = requestAnimationFrame(frame)
  }, [land])

  const change = useCallback(
    (next: boolean) => {
      if (going.current === next || finished.current) return
      going.current = next
      setDeleting(next)
      saved.current.onDeletingChange?.(next)
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        land()
        flight.current.time = next ? END : 0
        setAway(next)
      } else fly()
    },
    [fly, land],
  )

  useImperativeHandle(ref, () => ({ remove: () => change(true), undo: () => change(false) }), [change])
  useEffect(() => land, [land])

  useEffect(() => {
    if (!deleting) return
    left.jump(1)
    const run = animate(left, 0, {
      duration: Math.max(0.1, undoTime / 1000),
      ease: "linear",
      onComplete: () => {
        finished.current = true
        setOver(true)
        saved.current.onDelete?.()
      },
    })
    clock.current = run
    return () => run.stop()
  }, [deleting, undoTime, left])

  // The button under the keyboard changes, so the focus moves along.
  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    ;(deleting ? undoButton : removeButton).current?.focus()
  }, [deleting])

  const press = (next: boolean) => {
    moveFocus.current = true
    change(next)
  }
  const waiting = useRef(new Set<string>())
  const wait = (why: string, on: boolean) => {
    if (on) waiting.current.add(why)
    else waiting.current.delete(why)
    if (waiting.current.size) clock.current?.pause()
    else clock.current?.play()
  }

  const fill = buttonColor ?? "var(--foreground)"
  const surface = { background: cardColor ?? "var(--muted)" }
  const swap = {
    initial: { opacity: 0, y: reduce ? 0 : 10, filter: "blur(3px)" },
    animate: { opacity: 1, y: 0, filter: "blur(0px)" },
    exit: { opacity: 0, y: reduce ? 0 : -10, filter: "blur(3px)", transition: { duration: 0.12 } },
    transition: LABEL,
  }

  return (
    <div className={cn("relative flex w-80 flex-col items-center gap-7", className)}>
      <div className="relative w-full">
        <div
          ref={card}
          inert={deleting}
          style={{ ...surface, opacity: away ? 0 : 1, transition: reduce || plain ? "opacity 200ms" : undefined }}
          className={cn("w-full overflow-hidden rounded-[28px] p-5 text-foreground", cardClassName)}
        >
          {children}
        </div>
        <div ref={holder} aria-hidden className="pointer-events-none absolute inset-0 z-10" />
      </div>

      <span role="status" className="sr-only">
        {deleting ? deletedLabel : ""}
      </span>
      <Pill hidden={over} surface={surface}>
        <AnimatePresence mode="popLayout" initial={false}>
          {deleting ? (
            <motion.div key="undo" {...swap} className="flex h-11 items-center gap-4 pr-2.5 pl-5 whitespace-nowrap">
              <span aria-hidden>{deletedLabel}</span>
              <button
                ref={undoButton}
                type="button"
                disabled={over}
                onClick={() => press(false)}
                onPointerEnter={(e) => e.pointerType === "mouse" && wait("pointer", true)}
                onPointerLeave={() => wait("pointer", false)}
                onFocus={(e) => e.currentTarget.matches(":focus-visible") && wait("focus", true)}
                onBlur={() => wait("focus", false)}
                className="relative h-8 cursor-pointer rounded-full px-4 font-medium transition-transform duration-150 active:scale-[.96] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                style={{ background: fill, color: buttonTextColor ?? "var(--background)" }}
              >
                {/* The time left: a thin ring that runs out round the button. */}
                <svg aria-hidden className="pointer-events-none absolute -inset-1 size-[calc(100%+8px)] overflow-visible" fill="none" strokeWidth={1.5} style={{ stroke: fill }}>
                  <Ring opacity={0.2} />
                  <Ring left={left} />
                </svg>
                {undoLabel}
              </button>
            </motion.div>
          ) : (
            <motion.div key="delete" {...swap}>
              <button
                ref={removeButton}
                type="button"
                onClick={() => press(true)}
                className="h-11 cursor-pointer rounded-full px-6 font-medium whitespace-nowrap transition-transform duration-150 active:scale-[.96] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                {deleteLabel}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </Pill>
    </div>
  )
}

/** An outline of the pill it is in, starting at the middle of the top. `left` is how much of it is drawn. */
function Ring({ left, opacity }: { left?: MotionValue<number>; opacity?: number }) {
  const path = useRef<SVGPathElement>(null)
  const [d, setD] = useState("")
  useLayoutEffect(() => {
    const svg = path.current?.ownerSVGElement
    if (!svg) return
    const measure = () => {
      const w = svg.clientWidth
      const h = svg.clientHeight
      const r = h / 2 - 0.75
      // Anticlockwise, so the end that runs out travels clockwise.
      setD(`M${w / 2} .75H${h / 2}a${r} ${r} 0 0 0 0 ${r * 2}H${w - h / 2}a${r} ${r} 0 0 0 0 ${-r * 2}Z`)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(svg)
    return () => observer.disconnect()
  }, [])
  return <motion.path ref={path} d={d} opacity={opacity} strokeLinecap="round" style={left ? { pathLength: left } : undefined} />
}

/** A pill that springs to the width of what is in it. */
function Pill({ children, hidden, surface }: { children: ReactNode; hidden: boolean; surface: CSSProperties }) {
  const inner = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState<number>()
  useLayoutEffect(() => {
    const el = inner.current
    if (!el) return
    const measure = () => setWidth(el.offsetWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return (
    <motion.div
      inert={hidden}
      initial={false}
      animate={{ width: width ?? "auto", opacity: hidden ? 0 : 1, scale: hidden ? 0.9 : 1 }}
      transition={PILL}
      className="flex h-11 justify-center overflow-hidden rounded-full text-sm text-foreground"
      style={surface}
    >
      <div ref={inner} className="relative h-11 w-max shrink-0">
        {children}
      </div>
    </motion.div>
  )
}
