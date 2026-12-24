"use client"

// Rebuilt from the sliders that bolt by gsimone (https://x.com/ggsimm/status/2099497518627184949). Only the video was used.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type RefObject } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type AngrySlider = {
  id: string
  label: string
  min: number
  max: number
  /** Where it starts. A double press sends it back here. */
  value: number
  step?: number
  /** How the number is written: `(n) => n + "%"`. */
  format?: (value: number) => string
}

export type AngrySlidersProps = {
  /** The sliders, from top to bottom. */
  sliders: AngrySlider[]
  /** Called with every value a knob settles on. */
  onChange?: (id: string, value: number) => void
  /** How far a full pull shoots. 1 goes about the length of the track. */
  power?: number
  /** Time in the air. 1 is quick, 2 is a slow lob. */
  air?: number
  /** A shot that is too long comes back off the end. Off, it stops there. */
  walls?: boolean
  /** Dots along the arc. */
  dots?: number
  /** Bands, aim and the live number. Violet when left out, a little lighter on a dark page. */
  color?: string
  /** Knobs and the filled part. The text colour of the theme when left out. */
  knobColor?: string
  className?: string
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const LIMIT = 58

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

function Row({ slider, onChange, power, air, walls, dots, onThud, bump }: Required<Pick<AngrySlidersProps, "power" | "air" | "walls" | "dots">> & { slider: AngrySlider; onChange?: AngrySlidersProps["onChange"]; onThud: (force: number) => void; bump: (hit: (force: number) => void) => void }) {
  const { id, label, min, max, step = 1, format = String } = slider
  const reduce = useStill()
  const [value, setValue] = useState(slider.value)
  const [mode, setMode] = useState<"rest" | "aim" | "fly">("rest")
  const track = useRef<HTMLDivElement>(null)
  const grip = useRef<HTMLDivElement>(null)
  const knob = useRef<SVGGElement>(null)
  const art = useRef<Record<string, SVGElement | null>>({})
  const arc = useRef<(SVGCircleElement | null)[]>([])
  const tag = useRef<HTMLSpanElement>(null)
  const now = useRef(slider.value)
  // Lengths are in px. `u` turns the sizes below, made for 14px text, into px.
  const sim = useRef({ w: 0, u: 1, mode: "rest", x: 0, y: 0, vx: 0, vy: 0, home: 0, raw: 0, apex: 0, side: 1, aim: 0, t: 0, time: 0.5, squash: 0, sv: 0, fill: 0, dim: 0, whip: 0, tilt: 0, dust: 0, frame: 0, last: 0 })

  const spot = useCallback((v: number) => ((v - min) / (max - min)) * sim.current.w, [min, max])
  const read = useCallback((x: number) => clamp(Number((Math.round((min + (x / (sim.current.w || 1)) * (max - min)) / step) * step).toFixed(6)), min, max), [min, max, step])
  const bounce = useCallback((x: number) => clamp(walls ? (x < 0 ? -x : x > sim.current.w ? 2 * sim.current.w - x : x) : x, 0, sim.current.w), [walls])

  const paint = useCallback(() => {
    const s = sim.current
    const { u } = s
    const set = (name: string, all: Record<string, number | string>) => Object.entries(all).forEach(([k, v]) => art.current[name]?.setAttribute(k, String(v)))
    knob.current?.setAttribute("transform", `translate(${s.x} ${s.y}) scale(${1 + s.squash * 0.35} ${1 - s.squash * 0.35})`)
    if (grip.current) grip.current.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`
    set("fill", { x2: s.fill, opacity: 1 - s.dim * 0.65 })
    const aiming = s.mode === "aim"
    // Two bands from a small fork on the track to the sides of the knob
    const [dx, dy] = [s.x - s.home, s.y]
    const long = Math.hypot(dx, dy) || 1
    const [nx, ny] = [(-dy / long) * 5 * u, (dx / long) * 5 * u]
    const swap = nx < 0 ? 1 : -1
    const sling = clamp(s.aim * 5)
    const taut = aiming ? clamp(long / (10 * u)) * sling : 0
    for (const [name, k] of [["a", -1], ["b", 1]] as const) {
      set(name, { x1: s.home + k * 5 * u, y1: 0, x2: s.x - nx * k * swap, y2: s.y - ny * k * swap, opacity: taut })
      set(name + "0", { cx: s.home + k * 5 * u, opacity: taut * 0.7 })
    }
    // Let go, the loose band swings on for a moment
    set("whip", { x1: s.home, y1: 0, x2: s.home + Math.cos(s.tilt) * 30 * u * s.whip, y2: Math.sin(s.tilt) * 30 * u * s.whip, opacity: s.whip })
    const end = bounce(s.raw)
    arc.current.forEach((el, i) => {
      if (!el) return
      const t = (i + 1) / (dots + 1)
      el.setAttribute("cx", String(bounce(s.home + (s.raw - s.home) * t)))
      el.setAttribute("cy", String(-s.side * 4 * s.apex * t * (1 - t)))
      el.setAttribute("opacity", String(aiming ? s.aim * (0.75 - t * 0.5) : 0))
    })
    set("tick", { x1: end, x2: end, opacity: aiming ? sling : 0 })
    if (tag.current) {
      tag.current.style.transform = `translate(${end}px, ${-s.side * 11 * u}px) translate(-50%, -50%)`
      // Near the right end the number above says it already, and the two would lie on each other
      const room = s.side < 0 ? 1 : clamp((s.w - end) / (14 * u) - 2.8)
      tag.current.style.opacity = String(aiming ? sling * room : 0)
    }
    for (let i = 0; i < 6; i++) {
      const k = 1 - s.dust
      const side = i % 2 ? 1 : -1
      set("d" + i, { cx: s.x + side * (7 + k * (9 + i * 4)) * u, cy: -s.side * Math.sin(k * Math.PI) * (3 + (i % 3) * 3) * u, opacity: s.dust * 0.8 })
    }
  }, [bounce, dots])

  const run = useCallback(() => {
    const s = sim.current
    if (s.frame) return
    s.last = 0
    const frame = (at: number) => {
      const dt = Math.min(0.032, (at - (s.last || at - 16)) / 1000)
      s.last = at
      const goal = spot(now.current)
      if (s.mode === "fly") {
        s.t += dt / s.time
        // The band pulls it back to the track first, then it is in the air
        if (s.t < 0) {
          const k = 1 - (s.t / -0.18) ** 2
          s.x = mix(s.home + s.vx, s.home, k)
          s.y = mix(s.vy, 0, k)
        } else {
          const t = Math.min(1, s.t)
          s.x = bounce(s.home + (s.raw - s.home) * t)
          s.y = -s.side * 4 * s.apex * t * (1 - t)
          s.squash = -0.35 * (1 - t) * clamp(s.t * 8)
        }
        if (s.t >= 1) {
          s.mode = "rest"
          setMode("rest")
          Object.assign(s, { x: goal, y: 0, vx: 0, vy: -s.side * Math.min(260, 60 + s.apex * 3.4) * s.u ** 0.5, squash: 1, sv: 0, dust: 1 })
          onThud(s.apex / s.u)
          onChange?.(id, now.current)
        }
      } else if (s.mode === "rest") {
        s.vx += ((goal - s.x) * 420 - s.vx * 34) * dt
        s.x += s.vx * dt
        if (s.y * s.side > 0) {
          // The aim was called off: the bands bring it home
          s.y = Math.abs(s.y) < 0.3 ? 0 : s.y * Math.exp(-dt * 22)
          s.vy = 0
        } else if (s.y || s.vy) {
          // A knob that left the track falls back on it and hops
          s.vy += s.side * 2600 * s.u * dt
          s.y += s.vy * dt
          if (s.y * s.side >= 0) {
            s.y = 0
            s.squash = Math.min(1, Math.abs(s.vy) / 300)
            s.vy = Math.abs(s.vy) > 70 ? -s.vy * 0.42 : 0
          }
        }
        s.sv += (-s.squash * 520 - s.sv * 22) * dt
        s.squash += s.sv * dt
        s.fill += (goal - s.fill) * Math.min(1, dt * 11)
      }
      // Slid as usual, the filled part goes along. As a sling, it stays where the knob was.
      const sling = s.mode === "fly" ? 1 : s.mode === "aim" ? clamp(s.aim * 5) : 0
      if (s.mode === "aim") s.fill += (mix(s.x, s.home, sling) - s.fill) * Math.min(1, dt * 45)
      s.dim += (sling - s.dim) * Math.min(1, dt * 14)
      s.whip *= Math.exp(-dt * 11)
      s.dust = Math.max(0, s.dust - dt * 2.6)
      paint()
      const busy = s.mode !== "rest" || Math.abs(goal - s.x) > 0.1 || Math.abs(goal - s.fill) > 0.1 || s.y || s.vy || Math.abs(s.squash) > 0.01 || s.dust > 0 || s.dim > 0.01 || s.whip > 0.01
      s.frame = busy ? requestAnimationFrame(frame) : 0
    }
    s.frame = requestAnimationFrame(frame)
  }, [bounce, id, onChange, onThud, paint, spot])

  useLayoutEffect(() => {
    const el = track.current!
    const s = sim.current
    const fit = () => {
      s.w = el.offsetWidth
      s.u = parseFloat(getComputedStyle(el).fontSize) / 14
      if (s.mode === "rest") s.x = s.fill = s.home = spot(now.current)
      paint()
      el.style.visibility = "visible"
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => watch.disconnect()
  }, [paint, spot])
  useEffect(() => () => void (cancelAnimationFrame(sim.current.frame), (sim.current.frame = 0)), [run])
  useEffect(() => {
    bump((force) => {
      const s = sim.current
      if (s.mode !== "rest" || reduce) return
      s.vy = -s.side * force
      run()
    })
  }, [bump, run, reduce])

  const show = (v: number) => {
    now.current = v
    setValue(v)
  }
  const turn = (next: "rest" | "aim" | "fly") => {
    sim.current.mode = next
    setMode(next)
  }
  /** Goes to a value in one jump. */
  const leap = (v: number) => {
    const s = sim.current
    if (s.mode !== "rest" || v === now.current) return
    show(v)
    if (reduce) return onChange?.(id, v), run()
    const to = spot(v)
    Object.assign(s, { home: s.x, raw: to, side: 1, apex: Math.min(46 * s.u, 8 * s.u + Math.abs(to - s.x) * 0.28), t: 0, y: 0, vx: 0, vy: 0 })
    s.time = (0.26 + (s.apex / s.u) * 0.005) * air
    turn("fly")
    run()
  }
  const grab = (e: PointerEvent) => {
    const s = sim.current
    if (e.button || s.mode !== "rest") return
    const pid = e.pointerId
    const before = now.current
    const from = { x: e.clientX, y: e.clientY }
    const zoom = track.current!.getBoundingClientRect().width / s.w || 1
    Object.assign(s, { home: s.x, y: 0, vx: 0, vy: 0, raw: s.x, apex: 0, aim: 0 })
    turn("aim")
    run()
    const move = (p: globalThis.PointerEvent) => {
      if (p.pointerId !== pid) return
      const { u } = s
      const hx = (p.clientX - from.x) / zoom
      const hy = (p.clientY - from.y) / zoom
      const deep = clamp((Math.abs(hy) - 9 * u) / (24 * u))
      // Close to the track it is a normal slider. Pulled away it is a sling, and the band only gives so much.
      s.aim = reduce ? 0 : deep * deep * (3 - 2 * deep)
      const len = Math.hypot(hx, hy) || 1
      const give = (LIMIT * u * (1 - Math.exp(-len / (LIMIT * u * 1.15)))) / len
      const ox = mix(clamp(s.home + hx, 0, s.w) - s.home, hx * give, s.aim)
      const oy = hy * give
      s.x = s.home + ox
      s.y = reduce ? 0 : oy
      s.side = oy < 0 ? -1 : 1
      const reach = (power * s.w * -ox * Math.abs(oy)) / (1500 * u * u)
      s.raw = mix(s.x, clamp(s.home + reach, -s.w, 2 * s.w), s.aim)
      s.apex = (s.aim * oy * oy * 0.028) / u
      const v = read(bounce(s.raw))
      if (v !== now.current) {
        show(v)
        if (!s.aim) onChange?.(id, v)
      }
    }
    const end = (p: globalThis.PointerEvent | globalThis.KeyboardEvent) => {
      if ("key" in p ? p.key !== "Escape" : p.pointerId !== pid) return
      window.removeEventListener("pointermove", move)
      for (const name of ["pointerup", "pointercancel", "keydown"] as const) window.removeEventListener(name, end)
      if (p.type !== "pointerup") {
        show(before)
        s.vy = 0
        return turn("rest")
      }
      if (s.aim < 0.12) {
        if (now.current !== before) onChange?.(id, now.current)
        return turn("rest")
      }
      // The knob ends on the step, so the arc does too
      const down = bounce(s.raw)
      s.raw += (spot(now.current) - down) * (down === s.raw ? 1 : -1)
      Object.assign(s, { vx: s.x - s.home, vy: s.y, whip: 1, tilt: Math.atan2(-s.y, s.home - s.x), t: -0.18, time: (0.34 + (s.apex / s.u) * 0.004) * air })
      turn("fly")
    }
    window.addEventListener("pointermove", move)
    for (const name of ["pointerup", "pointercancel", "keydown"] as const) window.addEventListener(name, end)
  }
  const keys = (e: KeyboardEvent) => {
    const big = Math.max(step, (max - min) / 10)
    const by = { ArrowRight: step, ArrowUp: step, ArrowLeft: -step, ArrowDown: -step, PageUp: big, PageDown: -big }[e.key]
    if (by === undefined && e.key !== "Home" && e.key !== "End") return
    e.preventDefault()
    if (sim.current.mode !== "rest") return
    if (e.key === "Home" || e.key === "End") return leap(e.key === "Home" ? min : max)
    const v = clamp(Number((now.current + by!).toFixed(6)), min, max)
    if (v === now.current) return
    show(v)
    onChange?.(id, v)
    run()
  }

  const part = (name: string) => (el: SVGElement | null) => void (art.current[name] = el)
  const hot = mode !== "rest"
  const text = format(value)
  return (
    <div className={cn("relative", hot && "z-10")}>
      <div className="flex justify-between leading-none">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono text-[.93em] tabular-nums transition-colors duration-200" style={{ color: hot ? "var(--sling)" : undefined }}>
          {text}
        </span>
      </div>
      <div
        ref={track}
        className="invisible relative mt-[.55em] h-[1.6em] cursor-pointer"
        onPointerDown={(e) => {
          if (e.target !== e.currentTarget || e.button) return
          const r = e.currentTarget.getBoundingClientRect()
          leap(read(((e.clientX - r.left) / r.width) * sim.current.w))
        }}
      >
        <svg aria-hidden className="pointer-events-none absolute top-1/2 left-0 h-px w-full overflow-visible [stroke-linecap:round]">
          <line x1="0" y1="0" x2="100%" y2="0" className="stroke-foreground/15 [stroke-width:.11em]" />
          <line ref={part("fill")} x1="0" y1="0" y2="0" className="stroke-[var(--knob)] [stroke-width:.13em]" />
          {Array.from({ length: dots }, (_, i) => (
            <circle key={i} ref={(el) => void (arc.current[i] = el)} r=".075em" className="fill-foreground [r:.075em]" opacity="0" />
          ))}
          <line ref={part("tick")} y1="-.32em" y2=".32em" className="stroke-[var(--sling)] [stroke-width:.13em]" opacity="0" />
          <line ref={part("whip")} className="stroke-[var(--sling)] [stroke-width:.09em]" opacity="0" />
          {["a", "b"].map((k) => (
            <line key={k} ref={part(k)} className="stroke-[var(--sling)] [stroke-width:.11em]" opacity="0" />
          ))}
          {["a0", "b0"].map((k) => (
            <circle key={k} ref={part(k)} className="fill-[var(--sling)] [r:.13em]" opacity="0" />
          ))}
          {Array.from({ length: 6 }, (_, i) => (
            <circle key={i} ref={part("d" + i)} className="fill-[var(--sling)] [r:.08em]" opacity="0" />
          ))}
          <g ref={knob}>
            <circle className={cn("[r:.44em] transition-[fill,stroke-width] duration-300", mode === "aim" && "duration-100")} style={{ fill: mode === "aim" ? "var(--sling)" : "var(--knob)", stroke: "var(--sling)", strokeWidth: mode === "fly" ? ".14em" : 0 }} />
          </g>
        </svg>
        <span ref={tag} aria-hidden className="pointer-events-none absolute top-1/2 left-0 font-mono text-[.8em] leading-none whitespace-nowrap text-[var(--sling)] opacity-0">
          {text}
        </span>
        <div
          ref={grip}
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={text}
          onPointerDown={grab}
          onKeyDown={keys}
          onDoubleClick={() => leap(slider.value)}
          className="absolute top-1/2 left-0 size-[2.6em] cursor-grab touch-none rounded-full outline-none after:absolute after:inset-[.55em] after:rounded-full after:outline-offset-1 after:outline-ring focus-visible:after:outline-2 active:cursor-grabbing"
        />
      </div>
    </div>
  )
}

/**
 * A panel of sliders whose knobs are slings. Slide one as usual, or pull it off its track: two bands hold
 * it, a dotted arc shows where it will come down, and letting go shoots it there.
 */
export function AngrySliders({ sliders, onChange, power = 1, air = 1, walls = true, dots = 22, color, knobColor, className }: AngrySlidersProps) {
  const hits = useRef<Record<string, (force: number) => void>>({})
  return (
    <div className={cn("flex w-full flex-col gap-[1.35em] text-[14px] text-foreground select-none [--sling:#5b4be0] dark:[--sling:#7466ff]", className)} style={{ "--knob": knobColor ?? "var(--foreground)", ...(color && { "--sling": color }) } as CSSProperties}>
      {sliders.map((slider, i) => (
        <Spring key={slider.id} slider={slider} index={i} sliders={sliders} hits={hits} onChange={onChange} power={power} air={air} walls={walls} dots={dots} />
      ))}
    </div>
  )
}

/** Tells the neighbours when a knob comes down hard, so theirs jump a little. */
function Spring({ index, sliders, hits, ...props }: Omit<Parameters<typeof Row>[0], "onThud" | "bump"> & { index: number; sliders: AngrySlider[]; hits: RefObject<Record<string, (force: number) => void>> }) {
  const key = props.slider.id
  const bump = useCallback((hit: (force: number) => void) => void (hits.current[key] = hit), [hits, key])
  const onThud = useCallback((force: number) => sliders.forEach((s, i) => i !== index && hits.current[s.id]?.(Math.min(190, force * 5) / Math.abs(i - index))), [hits, index, sliders])
  return <Row {...props} bump={bump} onThud={onThud} />
}
