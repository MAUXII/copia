"use client"

// Rebuilt from the effort slider by Manu Arora (https://x.com/mannupaaji/status/2122303638857228706). Only the video was used.
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type EffortSliderProps = {
  /** From 0 to 1. A little past either end pulls the track. */
  value?: number
  defaultValue?: number
  onChange?: (value: number, level: number) => void
  /** Names of the levels, from least to most. The last one runs hot. */
  levels?: string[]
  /** "drag" shows the face while you hold, point at or focus the slider. */
  showFace?: "drag" | "always"
  /** Your own pictures, one per level, in place of the drawn face. */
  faces?: ReactNode[]
  ticks?: number
  /** How hard the track shakes at the last level, 0 to 2. */
  shake?: number
  /** The hot track runs from this colour… */
  color?: string
  /** …to this one. */
  hotColor?: string
  /** The face at rest, and at full effort. */
  faceColor?: string
  hotFaceColor?: string
  /** Eyes, brows and mouth. */
  inkColor?: string
  label?: string
  className?: string
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** Reads a value on a curve given as [at, value] points. */
const curve = (t: number, points: [number, number][]) => {
  const i = Math.max(1, points.findIndex(([at]) => at >= t))
  const [a, b] = [points[i - 1] ?? points[0], points[i]]
  return mix(a[1], b[1], clamp((t - a[0]) / (b[0] - a[0])))
}

/** Everything that moves on its own, as springs. */
type Spring = { x: number; v: number }
const follow = (s: Spring, to: number, stiffness: number, damping: number, dt: number) => {
  s.v += ((to - s.x) * stiffness - s.v * damping) * dt
  s.x += s.v * dt
}

/**
 * How hard should it think? Drag, and a face pops out of the track, leans into the move and tires as
 * the effort grows. At the last level the track floods with colour and starts to shake.
 */
export function EffortSlider({
  value: valueProp,
  defaultValue = 0.35,
  onChange,
  levels = ["Low", "Medium", "High", "Extra high"],
  showFace = "drag",
  faces,
  ticks = 9,
  shake = 1,
  color = "#1b45f5",
  hotColor = "#12c0ff",
  faceColor = "#ffd45e",
  hotFaceColor = "#ff6b57",
  inkColor = "#3a2416",
  label = "Effort",
  className,
}: EffortSliderProps) {
  const id = useId().replace(/[^\w-]/g, "")
  const reduce = useReducedMotion()
  const [own, setOwn] = useState(defaultValue)
  const [held, setHeld] = useState(false)
  const [near, setNear] = useState(false)
  const [focus, setFocus] = useState(false)
  const [width, setWidth] = useState(0)
  // While held, the raw drag counts, so the track can be pulled past its ends.
  const pulled = held ? own : (valueProp ?? own)
  const value = clamp(pulled)
  const level = Math.min(levels.length - 1, Math.floor(value * levels.length))
  const top = level === levels.length - 1
  const seen = showFace === "always" || held || near || focus
  const root = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)

  useLayoutEffect(() => {
    const el = root.current!
    const read = () => setWidth(el.clientWidth)
    read()
    const watch = new ResizeObserver(read)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  // One size drives all the others.
  const s = clamp(width / 440, 0.62, 1.7)
  const H = 46 * s
  const side = 46 * s
  const headroom = 84 * s
  const total = headroom + H + 10 * s
  const from = side + 11 * s
  const length = Math.max(1, width - 2 * from)

  const goal = useRef({ pulled, seen, top, shake })
  const kick = useRef<() => void>(() => {})
  useEffect(() => {
    goal.current = { pulled, seen, top, shake }
    kick.current()
  })

  useEffect(() => {
    const el = svg.current
    if (!el || !width) return
    const get = <T extends SVGElement>(name: string) => el.querySelector<T>(`[data-part="${name}"]`)!
    const set = (node: Element, values: Record<string, string | number>) => {
      for (const k in values) node.setAttribute(k, typeof values[k] === "number" ? String(Math.round((values[k] as number) * 100) / 100) : (values[k] as string))
    }
    const parts = Object.fromEntries(["base", "clip", "fill", "hot", "drop", "dropHot", "thumb", "head", "skin", "skinHot", "tilt", "eyeL", "eyeR", "lidL", "lidR", "browL", "browR", "mouth", "sweat", "nap", "steam", "noise", "warp", "warpTicks", "ticks"].map((n) => [n, get(n)])) as Record<string, SVGElement>
    const start = clamp(goal.current.pulled)
    const thumb = { x: start, v: 0 }
    const pull = { x: 0, v: 0 }
    const head = { x: start * length, v: 0 }
    const lift = { x: goal.current.seen ? 1 : 0, v: 0 }
    const heat = { x: goal.current.top ? 1 : 0, v: 0 }
    const mood = { x: start, v: 0 }
    let frame = 0
    let last = 0
    let clock = 0.4

    const step = (now: number) => {
      const g = goal.current
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016)
      last = now
      clock += dt
      const at = clamp(g.pulled)
      // Past the end it gives less and less.
      const over = (g.pulled - at) * length
      const wantPull = Math.sign(over) * 26 * s * (1 - Math.exp(-Math.abs(over) / (80 * s)))
      for (let i = 0; i < 2; i++) {
        const d = dt / 2
        if (reduce) {
          ;[thumb.x, pull.x, head.x, lift.x, heat.x, mood.x] = [at, 0, at * length, g.seen ? 1 : 0, g.top ? 1 : 0, at]
        } else {
          follow(thumb, at, 900, 52, d)
          follow(pull, wantPull, 420, 24, d)
          follow(head, thumb.x * length + pull.x, 210, 19, d)
          follow(lift, g.seen ? 1 : 0, 300, 20, d)
          follow(heat, g.top ? 1 : 0, 90, 19, d)
          follow(mood, at, 160, 24, d)
        }
      }
      const hot = clamp(heat.x)
      const p = pull.x
      const thin = Math.abs(p) * 0.13
      const x0 = side + Math.min(0, p)
      const x1 = width - side + Math.max(0, p)
      const yTop = headroom + thin / 2
      const h = H - thin
      const tx = from + thumb.x * length + p
      const box = { x: x0, y: yTop, width: x1 - x0, height: h, rx: h * 0.46 }
      set(parts.base, box)
      set(parts.clip, box)
      set(parts.fill, { x: x0, y: yTop, width: Math.max(0, tx - x0), height: h })
      set(parts.hot, { x: x0, y: yTop, width: Math.max(0, mix(tx, x1, hot) - x0), height: h, opacity: hot })
      set(parts.thumb, { transform: `translate(${tx.toFixed(2)} ${(yTop + h / 2).toFixed(2)})` })
      set(parts.ticks, { transform: `translate(${(p / 2).toFixed(2)} 0)`, opacity: mix(0.32, 0.5, hot) })

      // The drop leaves the track with the face in it
      const up = lift.x
      const speed = clamp(head.v / (900 * s), -1, 1)
      const r = Math.max(0, mix(8, 25 + 3 * Math.min(1, Math.abs(p) / (20 * s)), clamp(up, 0, 1.15)) * s)
      const hx = from + head.x
      const hy = headroom + H / 2 - up * (H / 2 + 33 * s + Math.abs(p) * 0.35)
      for (const name of ["drop", "dropHot"]) set(parts[name], { cx: hx, cy: hy, r: r * (0.97 - 0.2 * hot) })
      set(parts.dropHot, { opacity: hot })
      const lean = speed * 30
      set(parts.head, { transform: `translate(${hx.toFixed(2)} ${hy.toFixed(2)}) scale(${((r / 25) * (1 - Math.abs(speed) * 0.1)).toFixed(3)} ${((r / 25) * (1 + Math.abs(speed) * 0.06)).toFixed(3)})`, opacity: clamp(up * 2.4 - 0.5) })
      set(parts.tilt, { transform: `rotate(${lean.toFixed(1)})` })

      if (!faces) {
        const m = clamp(mood.x)
        const shiver = hot * Math.sin(clock * 47) * 0.45 * (reduce ? 0 : 1)
        const blink = !reduce && m > 0.14 && clock % 3.1 < 0.11 ? 0.08 : 1
        const eye = curve(m, [[0, 0.04], [0.12, 0.1], [0.3, 0.95], [0.6, 1], [0.8, 0.78], [1, 1.35]]) * blink
        const look = speed * 2.4
        for (const [name, dx] of [["eyeL", -6.4], ["eyeR", 6.4]] as const) set(parts[name], { cx: dx + look + shiver, cy: -2.2, rx: curve(m, [[0, 2], [0.7, 2.1], [1, 2.6]]), ry: 2.9 * eye, opacity: clamp(eye * 6 - 0.6) })
        for (const [name, dx] of [["lidL", -6.4], ["lidR", 6.4]] as const) set(parts[name], { d: `M${dx - 3} -2q3 2.6 6 0`, opacity: clamp(1.4 - eye * 6) })
        const frown = curve(m, [[0, 0], [0.5, 0], [0.75, 1], [1, -0.9]])
        const browY = curve(m, [[0, -7], [0.6, -8], [1, -9.6]])
        for (const [name, k] of [["browL", -1], ["browR", 1]] as const) set(parts[name], { d: `M${k * 10 + look} ${browY - frown * 1.7}L${k * 3.6 + look} ${browY + frown * 1.7}`, opacity: clamp((m - 0.45) * 5) })
        const wide = curve(m, [[0, 1.7], [0.3, 5.4], [0.65, 4.2], [0.85, 4.6], [1, 6.2]])
        const smile = curve(m, [[0, 0.8], [0.3, 3.4], [0.62, 0.3], [0.8, -1.2], [1, -2.2]])
        const gape = curve(m, [[0, 2.2], [0.16, 0.7], [0.3, 0.7], [0.75, 0.9], [0.9, 3], [1, 6.4]]) + shiver
        const my = curve(m, [[0, 7.4], [0.3, 6.2], [1, 6.6]])
        set(parts.mouth, { d: `M${-wide} ${my}Q0 ${my + smile} ${wide} ${my}Q0 ${my + smile + gape} ${-wide} ${my}Z` })
        set(parts.skinHot, { opacity: clamp((m - 0.35) * 1.55) })
        const drip = (clock * 0.7) % 1
        set(parts.sweat, { transform: `translate(${14.5 + shiver} ${-8 + drip * 9})`, opacity: clamp((m - 0.62) * 7) * (reduce ? 1 : Math.sin(drip * Math.PI)) })
        const sleepy = clamp((0.16 - m) * 9)
        Array.from(parts.nap.children).forEach((z, i) => {
          const t = reduce ? 0.5 : (clock * 0.42 + i / 2) % 1
          set(z, { transform: `translate(${17 + t * 11 + Math.sin(t * 7) * 2} ${-14 - t * 17}) scale(${0.5 + t * 0.6})`, opacity: sleepy * Math.sin(t * Math.PI) })
        })
        Array.from(parts.steam.children).forEach((c, i) => {
          const t = reduce ? 0.4 : (clock * 1.1 + i * 0.37) % 1
          const k = i % 2 ? 1 : -1
          set(c, { cx: k * (22 + t * 15), cy: -13 - t * 13, r: 2 + t * 4.4, opacity: hot * hot * (1 - t) * 0.75 })
        })
      }

      // The shake: the same noise bends the track and the ticks
      const bend = reduce ? 0 : hot * g.shake
      set(parts.warp, { scale: bend * 7 * s })
      set(parts.warpTicks, { scale: bend * 7 * s })
      if (bend > 0.01) set(parts.noise, { seed: Math.floor(clock * 14) })

      const rest = [[thumb, 0.001], [pull, 0.05], [head, 0.05], [lift, 0.002], [heat, 0.002], [mood, 0.001]] as [Spring, number][]
      const calm = reduce || rest.every(([q, e]) => Math.abs(q.v) < e * 12) && Math.abs(thumb.x - at) < 0.001 && Math.abs(pull.x - wantPull) < 0.1
      // Out of sight, or awake with nothing to act out: no more frames.
      const acting = !reduce && (hot > 0.01 || (g.seen && !faces))
      frame = calm && !acting ? 0 : requestAnimationFrame(step)
    }
    kick.current = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(step)
    }
    kick.current()
    return () => {
      cancelAnimationFrame(frame)
      kick.current = () => {}
    }
  }, [width, length, from, side, headroom, H, s, reduce, faces])

  const change = (next: number) => {
    setOwn(next)
    const v = clamp(next)
    onChange?.(v, Math.min(levels.length - 1, Math.floor(v * levels.length)))
  }
  const at = (e: PointerEvent) => (e.clientX - e.currentTarget.getBoundingClientRect().left - from) / length
  const release = () => {
    setHeld(false)
    if (own !== clamp(own)) setOwn(clamp(own))
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const by = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05, PageUp: 1 / levels.length, PageDown: -1 / levels.length, Home: -1, End: 1 }[e.key]
    if (!by) return
    e.preventDefault()
    change(clamp(value + by))
  }
  const ink = "fill-none stroke-[var(--ink)] [stroke-linecap:round]"

  return (
    <div className={cn("w-full select-none [--fill:color-mix(in_oklab,var(--foreground)_20%,var(--background))] [--track:color-mix(in_oklab,var(--foreground)_7%,var(--background))]", className)}>
      <div
        ref={root}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        aria-valuetext={levels[level]}
        onKeyDown={onKeyDown}
        onFocus={(e) => setFocus(e.currentTarget.matches(":focus-visible"))}
        onBlur={() => setFocus(false)}
        onPointerEnter={(e) => e.pointerType === "mouse" && setNear(true)}
        onPointerLeave={() => setNear(false)}
        onPointerDown={(e) => {
          if (e.button) return
          e.currentTarget.setPointerCapture(e.pointerId)
          setHeld(true)
          change(clamp(at(e)))
        }}
        onPointerMove={(e) => held && change(at(e))}
        onPointerUp={release}
        onPointerCancel={release}
        className={cn("group relative touch-none outline-none", held ? "cursor-grabbing" : "cursor-grab")}
        style={{ height: total || undefined, "--ink": inkColor } as CSSProperties}
      >
        <svg ref={svg} width={width} height={total} aria-hidden className="absolute inset-0 overflow-visible">
          <defs>
            <linearGradient id={`${id}-hot`}>
              <stop stopColor={color} />
              <stop offset="1" stopColor={hotColor} />
            </linearGradient>
            <clipPath id={`${id}-clip`}>
              <rect data-part="clip" />
            </clipPath>
            {/* Blur and a steep alpha join the drop to the track; the crisp shapes go back on top */}
            <filter id={`${id}-goo`} x="-10%" y="-60%" width="120%" height="220%" colorInterpolationFilters="sRGB">
              <feGaussianBlur stdDeviation={7.5 * s} />
              <feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -9" result="goo" />
              <feComposite in="SourceGraphic" in2="goo" operator="over" result="shape" />
              <feTurbulence data-part="noise" type="turbulence" baseFrequency={0.021 / s} numOctaves="2" result="noise" />
              <feDisplacementMap data-part="warp" in="shape" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G" />
            </filter>
            <filter id={`${id}-warp`} x="-5%" y="-60%" width="110%" height="220%">
              <feTurbulence type="turbulence" baseFrequency={0.05 / s} numOctaves="1" seed="4" result="noise" />
              <feDisplacementMap data-part="warpTicks" in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
          <g className="[filter:drop-shadow(0_1px_1.5px_rgb(0_0_0/.22))]">
            <g filter={`url(#${id}-goo)`}>
              <rect data-part="base" className="fill-[var(--track)]" />
              <g clipPath={`url(#${id}-clip)`}>
                <rect data-part="fill" className="fill-[var(--fill)]" />
                <rect data-part="hot" fill={`url(#${id}-hot)`} />
              </g>
              <circle data-part="drop" className="fill-[var(--fill)]" />
              <circle data-part="dropHot" fill={hotColor} />
            </g>
          </g>
          <g data-part="ticks" filter={`url(#${id}-warp)`} className="stroke-foreground" strokeWidth={Math.max(1, 1.2 * s)}>
            {Array.from({ length: ticks }, (_, i) => {
              const x = from + (length * (i + 0.5)) / ticks
              return <path key={i} d={`M${x} ${headroom + H * 0.33}v${H * 0.34}`} />
            })}
          </g>
          <g data-part="thumb" className="[filter:drop-shadow(0_1px_2px_rgb(0_0_0/.4))]">
            <rect x={-9 * s} y={-15 * s} width={18 * s} height={30 * s} rx={6.5 * s} className="fill-white group-focus-visible:stroke-ring" strokeWidth={3} />
          </g>
          <g data-part="head" className="[filter:drop-shadow(0_2px_3px_rgb(0_0_0/.22))]">
            <circle r="25" className="fill-white" />
            <g data-part="tilt">
              {faces ? (
                <foreignObject x="-22" y="-22" width="44" height="44">
                  <div className="relative size-full overflow-hidden rounded-full [&_img]:size-full [&_img]:object-cover">
                    <AnimatePresence initial={false}>
                      <motion.div key={level} initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(6px)" }} transition={{ duration: 0.2 }} className="absolute inset-0">
                        {faces[level]}
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </foreignObject>
              ) : (
                <circle r="22" fill={faceColor} />
              )}
              <g className={faces && "hidden"}>
                <circle data-part="skin" r="0" />
                <circle data-part="skinHot" r="22" fill={hotFaceColor} />
                <ellipse cx="-7" cy="-13" rx="7" ry="4" className="fill-white opacity-25" transform="rotate(-24 -7 -13)" />
                <ellipse data-part="eyeL" className="fill-[var(--ink)]" />
                <ellipse data-part="eyeR" className="fill-[var(--ink)]" />
                <path data-part="lidL" className={ink} strokeWidth="1.7" />
                <path data-part="lidR" className={ink} strokeWidth="1.7" />
                <path data-part="browL" className={ink} strokeWidth="1.9" />
                <path data-part="browR" className={ink} strokeWidth="1.9" />
                <path data-part="mouth" className="fill-[var(--ink)] stroke-[var(--ink)] [stroke-linejoin:round]" strokeWidth="1.5" />
                <path data-part="sweat" d="M0 -4C2 -1 2.800 .4 2.800 2A2.800 2.800 0 0 1 -2.800 2C-2.800 .4 -2 -1 0 -4Z" className="fill-sky-300 stroke-white" strokeWidth=".6" />
              </g>
            </g>
            <g data-part="nap" className="fill-none stroke-muted-foreground" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M-3 -3H3L-3 3H3" />
              <path d="M-3 -3H3L-3 3H3" />
            </g>
            <g data-part="steam" className="fill-muted-foreground">
              {Array.from({ length: 6 }, (_, i) => (
                <circle key={i} />
              ))}
            </g>
          </g>
        </svg>
      </div>
      <div aria-hidden className="relative grid justify-center overflow-hidden font-medium text-muted-foreground" style={{ height: 30 * s, fontSize: 15 * s }}>
        <AnimatePresence initial={false}>
          <motion.span
            key={levels[level]}
            className="self-center [grid-area:1/1] text-center"
            initial={{ opacity: 0, y: reduce ? 0 : "70%", filter: "blur(4px)" }}
            animate={{ opacity: 1, y: "0%", filter: "blur(0px)" }}
            exit={{ opacity: 0, y: reduce ? 0 : "-70%", filter: "blur(4px)" }}
            transition={{ duration: 0.22, ease: "easeOut" }}
          >
            {levels[level]}
          </motion.span>
        </AnimatePresence>
      </div>
    </div>
  )
}
