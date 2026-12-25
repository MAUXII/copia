"use client"

// Rebuilt from the badge you sign by Caleb Wu (https://x.com/saradu/status/2063037780239008179). Only the video was used.
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type Ref } from "react"
import { AnimatePresence, motion, useAnimationFrame, useReducedMotion } from "motion/react"
import { RotateCcw } from "lucide-react"
import { cn } from "@/lib/utils"

export type SignedBadgeHandle = {
  /** Signs with SVG paths, drawn like a hand would. The field is 11 wide and 4 high. */
  sign: (paths: string[]) => void
  /** Holds the badge, as a pressed finger does. */
  hold: (on: boolean) => void
  /** Slides the sleeve off and wipes the signature. */
  reset: () => void
}

export type SignedBadgeProps = {
  name: string
  avatar?: string
  /** Under the name, such as a company and a role. */
  details?: string[]
  /** Word at the top of the card. */
  title?: string
  /** What stands left of the signature. */
  field?: { label: string; value: string }
  /** Small notes at the bottom of the card. */
  notes?: string[]
  /** What the back says. */
  backText?: string
  /** How long to hold still, in ms. */
  holdDuration?: number
  /** Hangs the finished badge on a strap. */
  lanyard?: boolean
  /** Called with the signature as SVG when the sleeve closes. */
  onSave?: (svg: string) => void
  /** Card. White on a light page and dark on a dark one when left out. */
  cardColor?: string
  /** The signature. Follows the words on the card when left out. */
  inkColor?: string
  sleeveColor?: string
  strapColor?: string
  /** The dot beside the portrait. */
  statusColor?: string
  ref?: Ref<SignedBadgeHandle>
  className?: string
}

type Point = [number, number]
type Phase = "sign" | "hold" | "saved"
const SAY: Record<Phase, string> = { sign: "Sign your badge", hold: "Press and hold it still", saved: "Saved. Give it a spin" }
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** Points as one smooth line, through the middle of every two. */
function smooth(points: Point[]) {
  const n = (v: number) => v.toFixed(2)
  if (points.length < 3) return points.length ? `M${points.map((p) => p.map(n).join(" ")).join("L")}${points.length === 1 ? "l.01 0" : ""}` : ""
  let d = `M${points[0].map(n).join(" ")}`
  for (let i = 1; i < points.length - 1; i++) d += `Q${points[i].map(n).join(" ")} ${n((points[i][0] + points[i + 1][0]) / 2)} ${n((points[i][1] + points[i + 1][1]) / 2)}`
  return `${d}L${points[points.length - 1].map(n).join(" ")}`
}
const long = (strokes: Point[][]) => strokes.reduce((sum, s) => sum + s.reduce((a, p, i) => a + (i ? Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0), 0), 0)

/** The reader's wish for less motion, known only after the first paint so server and browser agree. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/**
 * A badge you sign with the pointer. Hold it still and a clear sleeve slides down over it, then a strap
 * drops in and it hangs: throw it and it swings and turns over.
 */
export function SignedBadge({
  name,
  avatar,
  details = [],
  title = "Badge",
  field,
  notes = [],
  backText = "Found it? Hand it in at the desk.",
  holdDuration = 1300,
  lanyard = true,
  onSave,
  cardColor,
  inkColor,
  sleeveColor = "#ffffff",
  strapColor = "#f2b33d",
  statusColor = "#22b35e",
  ref,
  className,
}: SignedBadgeProps) {
  const reduce = useStill()
  const root = useRef<HTMLDivElement>(null)
  const rotor = useRef<HTMLDivElement>(null)
  const swing = useRef<HTMLDivElement>(null)
  const sleeves = useRef<(HTMLDivElement | null)[]>([])
  const bar = useRef<HTMLSpanElement>(null)
  const glare = useRef<HTMLDivElement>(null)
  const [phase, setPhase] = useState<Phase>("sign")
  const [strokes, setStrokes] = useState<Point[][]>([])
  const [typed, setTyped] = useState(false)
  const [drawing, setDrawing] = useState(false)
  const s = useRef({
    x: 0,
    y: 0,
    flat: false,
    rx: { v: 0, vel: 0 },
    ry: { v: 0, vel: 0 },
    /** The side it rests on: any whole number of half turns. */
    side: 0,
    hang: { v: 0, vel: 0 },
    drop: { v: 0, vel: 0 },
    cover: 0,
    hold: false,
    grab: null as null | { id: number; x: number; y: number; lastX: number; t: number; speed: number; em: number },
    phase: "sign" as Phase,
    play: 0,
  }).current
  const onSaveRef = useRef(onSave)
  useEffect(() => {
    onSaveRef.current = onSave
    s.phase = phase
  })

  const reset = useCallback(() => {
    cancelAnimationFrame(s.play)
    Object.assign(s, { hold: false, side: 0, phase: "sign" })
    setPhase("sign")
    setStrokes([])
    setTyped(false)
    setDrawing(false)
  }, [s])

  useImperativeHandle(ref, () => ({
    reset,
    hold: (on) => {
      s.hold = on
    },
    sign: (paths) => {
      cancelAnimationFrame(s.play)
      const lines = paths.map((d) => {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
        path.setAttribute("d", d)
        const length = path.getTotalLength()
        const n = Math.max(2, Math.round(length / 0.16))
        return Array.from({ length: n + 1 }, (_, i): Point => {
          const p = path.getPointAtLength((i / n) * length)
          return [p.x, p.y]
        })
      })
      if (reduce) return setStrokes(lines)
      const from = performance.now()
      setDrawing(true)
      const step = (now: number) => {
        // About 20 em of ink a second, with a short breath between two strokes.
        let left = ((now - from) / 1000) * 125
        const shown: Point[][] = []
        for (const line of lines) {
          if (left <= 0) break
          shown.push(line.slice(0, Math.ceil(left)))
          left -= line.length + 9
        }
        setStrokes(shown)
        if (left > 0) return setDrawing(false)
        s.play = requestAnimationFrame(step)
      }
      s.play = requestAnimationFrame(step)
    },
  }), [reduce, reset, s])
  useEffect(() => () => cancelAnimationFrame(s.play), [s])

  // A signature needs some ink, and a moment of rest after the last stroke.
  useEffect(() => {
    if (phase !== "sign" || drawing || (!typed && long(strokes) < 2.5)) return
    const timer = setTimeout(() => setPhase("hold"), typed ? 900 : 650)
    return () => clearTimeout(timer)
  }, [phase, drawing, strokes, typed])

  const save = useCallback(() => {
    setPhase("saved")
    s.phase = "saved"
    s.hold = false
    const paths = strokes.map((line) => `<path d="${smooth(line)}"/>`).join("")
    onSaveRef.current?.(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 11 4" fill="none" stroke="currentColor" stroke-width=".17" stroke-linecap="round" stroke-linejoin="round">${typed ? `<text x="0" y="3" font-family="cursive" font-size="2.4" fill="currentColor" stroke="none">${name.replace(/[&<>]/g, "")}</text>` : paths}</svg>`)
  }, [s, strokes, typed, name])

  // The strap takes the weight: the badge sinks, comes back, and swings.
  useEffect(() => {
    if (phase !== "saved" || !lanyard || reduce) return
    const timer = setTimeout(() => {
      s.drop.vel += 17
      s.hang.vel += 26
    }, 330)
    return () => clearTimeout(timer)
  }, [phase, lanyard, reduce, s])

  useAnimationFrame((_, delta) => {
    const [turn, hang] = [rotor.current, swing.current]
    if (!turn || !hang) return
    const dt = Math.min(delta, 34) / 1000
    const go = (p: { v: number; vel: number }, to: number, k: number, c: number) => {
      if (reduce) return void Object.assign(p, { v: to, vel: 0 })
      for (let i = 0; i < 3; i++) {
        p.vel += ((to - p.v) * k - p.vel * c) * (dt / 3)
        p.v += p.vel * (dt / 3)
      }
    }
    const lean = s.flat || s.hold ? 0 : 1
    if (!s.grab || s.phase !== "saved") {
      const tip = s.side % 2 ? -1 : 1
      go(s.ry, s.side * 180 + s.x * 9 * lean, s.phase === "saved" ? 62 : 120, s.phase === "saved" ? 9 : 16)
      go(s.rx, -s.y * 7 * lean * tip, 120, 16)
    }
    go(s.hang, 0, 24, 1.7)
    go(s.drop, 0, 190, 13)
    if (s.phase !== "saved") {
      const pushed = s.hold && s.phase === "hold"
      s.cover = clamp(s.cover + (pushed ? (dt * 1000) / holdDuration : -dt * 2.6), 0, 1)
      if (s.cover === 1) save()
    }
    const shown = s.cover >= 1 ? 1 : 1 - (1 - s.cover) ** 1.25
    turn.style.transform = `translateY(${s.drop.v}em) rotateX(${s.rx.v}deg) rotateY(${s.ry.v}deg)`
    hang.style.transform = `rotate(${s.hang.v}deg)`
    // The sleeve is 24.9 em high. Its last centimetre is the closed bottom.
    sleeves.current.forEach((el) => {
      if (!el) return
      el.style.clipPath = `inset(-1em -1em ${(1 - shown) * 103}% -1em)`
      el.style.opacity = String(Math.min(1, s.cover * 9))
    })
    turn.style.setProperty("--shrink", String(1 - 0.035 * Math.min(1, s.cover * 8)))
    if (bar.current) {
      bar.current.style.transform = `scaleX(${s.cover})`
      bar.current.parentElement!.style.opacity = s.phase === "hold" && s.cover > 0 ? "1" : "0"
    }
    if (glare.current) glare.current.style.backgroundPosition = `${50 - s.ry.v * 4 - s.hang.v * 3}% 50%`
  })

  const move = (e: PointerEvent<HTMLElement>) => {
    const box = root.current?.getBoundingClientRect()
    if (!box) return
    if (e.pointerType === "mouse" || s.grab) {
      s.x = clamp(((e.clientX - box.left) / box.width) * 2 - 1, -1, 1)
      s.y = clamp(((e.clientY - box.top) / box.height) * 2 - 1, -1, 1)
    }
    const g = s.grab
    if (!g || g.id !== e.pointerId) return
    const dx = e.clientX - g.lastX
    if (s.phase === "saved") {
      s.ry.v += (dx / g.em) * 17
      s.rx.v = clamp(-((e.clientY - g.y) / g.em) * 2, -28, 28)
      if (lanyard) s.hang.v = clamp(s.hang.v - (dx / g.em) * 0.55, -14, 14)
      const passed = Math.max(1, e.timeStamp - g.t)
      g.speed = g.speed * 0.6 + ((dx / g.em) * 17 * 1000 * 0.4) / passed
    } else if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > g.em * 1.6) {
      // Still means still: a hand that wanders off lets go.
      s.hold = false
    }
    g.lastX = e.clientX
    g.t = e.timeStamp
  }
  const release = (e: PointerEvent<HTMLElement>) => {
    const g = s.grab
    if (!g || g.id !== e.pointerId) return
    s.grab = null
    s.hold = false
    if (e.pointerType !== "mouse") s.x = s.y = 0
    if (s.phase !== "saved") return
    if (e.type === "pointerup" && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) {
      s.side++
      if (lanyard) s.hang.vel += 14
      return
    }
    const speed = e.timeStamp - g.t > 90 ? 0 : g.speed
    s.ry.vel = clamp(speed, -1500, 1500)
    s.side = Math.round((s.ry.v + clamp(speed * 0.16, -400, 400)) / 180)
    if (lanyard) s.hang.vel -= clamp(speed * 0.03, -34, 34)
  }

  const pen = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button || phase !== "sign") return
      e.stopPropagation()
      e.preventDefault()
      cancelAnimationFrame(s.play)
      e.currentTarget.setPointerCapture(e.pointerId)
      const em = parseFloat(getComputedStyle(e.currentTarget).fontSize)
      setTyped(false)
      setDrawing(true)
      setStrokes((all) => [...all, [[e.nativeEvent.offsetX / em, e.nativeEvent.offsetY / em]]])
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      s.flat = true
      if (!e.currentTarget.hasPointerCapture(e.pointerId) || phase !== "sign") return
      const em = parseFloat(getComputedStyle(e.currentTarget).fontSize)
      const p: Point = [clamp(e.nativeEvent.offsetX / em, 0.1, 10.9), clamp(e.nativeEvent.offsetY / em, 0.1, 3.9)]
      setStrokes((all) => {
        const line = all[all.length - 1]
        const last = line?.[line.length - 1]
        if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.08) return all
        return [...all.slice(0, -1), [...line, p]]
      })
    },
    onPointerUp: () => setDrawing(false),
    onPointerCancel: () => setDrawing(false),
    onPointerLeave: () => {
      s.flat = false
    },
  }

  const onKey = (e: KeyboardEvent, down: boolean) => {
    if (e.key !== "Enter" && e.key !== " ") return
    e.preventDefault()
    if (phase === "saved") {
      if (down && !e.repeat) {
        s.side++
        if (lanyard) s.hang.vel += 14
      }
    } else if (phase === "hold") s.hold = down
  }

  const signed = typed || strokes.length > 0
  const face = "absolute inset-0 rounded-[.8em] bg-(--badge) text-foreground [backface-visibility:hidden]"
  const film = "[background:linear-gradient(155deg,color-mix(in_oklab,var(--film)_40%,transparent),color-mix(in_oklab,var(--film)_22%,transparent)_45%,color-mix(in_oklab,var(--film)_28%,transparent))]"
  const small = "font-mono text-[.7em] tracking-[.04em] text-muted-foreground uppercase"
  const sleeve = (i: number) => (
    <div ref={(el) => void (sleeves.current[i] = el)} aria-hidden className="pointer-events-none absolute -inset-x-[1.9em] -top-[4.5em] -bottom-[1.9em] opacity-0">
      <svg viewBox="0 0 274 27" className="absolute inset-x-0 top-0 h-[2.7em] w-full" style={{ fill: "color-mix(in oklab, var(--film) 46%, transparent)" }}>
        <path fillRule="evenodd" d="M7 0H267a7 7 0 0 1 7 7V22a5 5 0 0 1-5 5H5a5 5 0 0 1-5-5V7a7 7 0 0 1 7-7ZM117 9a4.500 4.500 0 0 0 0 9H157a4.500 4.500 0 0 0 0-9Z" />
        <circle cx="250" cy="13.500" r="3.400" fillOpacity=".5" />
        <circle cx="24" cy="13.500" r="3.400" fillOpacity=".5" />
      </svg>
      <div className={cn("absolute inset-x-0 top-[2.8em] bottom-0 rounded-[.45em_.45em_.7em_.7em] opacity-90", film)} />
      <div className={cn("absolute inset-x-[.5em] top-[3.3em] bottom-[.5em] rounded-[.35em] opacity-55 shadow-[0_0_0_1px_color-mix(in_oklab,var(--film)_60%,transparent)]", film)} />
      {!i && <div ref={glare} className="absolute inset-x-0 top-[2.8em] bottom-0 rounded-[.45em_.45em_.7em_.7em] bg-[length:320%_100%] [background-image:linear-gradient(112deg,transparent_44%,color-mix(in_oklab,var(--film)_48%,transparent)_48%,transparent_52%,color-mix(in_oklab,var(--film)_34%,transparent)_54%,transparent_57%)]" />}
    </div>
  )

  return (
    <div
      ref={root}
      onPointerMove={move}
      onPointerLeave={() => {
        if (!s.grab) s.x = s.y = 0
      }}
      className={cn("relative flex w-[27.4em] flex-col items-center pt-[4.5em] [line-height:1] text-[14px] text-foreground select-none [--badge:#fff] dark:[--badge:#1b1c1f]", className)}
      style={{ "--film": sleeveColor, "--strap": strapColor, ...(cardColor && { "--badge": cardColor }) } as CSSProperties}
    >
      <div ref={swing} className="relative h-[18.5em] w-[23.6em] [perspective:62em] [transform-origin:50%_-26em]">
        {lanyard && (
          <motion.div aria-hidden initial={false} animate={{ y: phase === "saved" ? "0em" : "-74em" }} transition={reduce ? { duration: 0 } : phase === "saved" ? { type: "spring", stiffness: 170, damping: 22, delay: 0.1 } : { duration: 0.35 }} className="pointer-events-none absolute bottom-[calc(100%+4.5em)] left-1/2 h-[70em] w-[2.4em] -translate-x-1/2">
            <span className="absolute inset-0 bottom-[.7em] rounded-b-[.2em] bg-(--strap) [background-image:repeating-linear-gradient(90deg,rgb(255_255_255/.09)_0_1px,transparent_1px_.18em),linear-gradient(90deg,rgb(0_0_0/.22),transparent_22%_78%,rgb(0_0_0/.22))]" />
            <span className="absolute inset-x-[-.12em] bottom-[.3em] h-[.85em] rounded-[.18em] [background:linear-gradient(#f2f3f4,#9b9fa5_55%,#d4d7da)]" />
          </motion.div>
        )}
        <div
          ref={rotor}
          role="button"
          tabIndex={phase === "sign" ? -1 : 0}
          aria-label={phase === "saved" ? `Badge of ${name}. Turn it over` : `Badge of ${name}. Hold it still to close the sleeve`}
          onPointerDown={(e) => {
            if (e.button || s.grab) return
            e.currentTarget.setPointerCapture(e.pointerId)
            s.grab = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, t: e.timeStamp, speed: 0, em: parseFloat(getComputedStyle(e.currentTarget).fontSize) }
            if (phase === "hold") s.hold = true
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onKeyDown={(e) => e.target === e.currentTarget && onKey(e, true)}
          onKeyUp={(e) => e.target === e.currentTarget && onKey(e, false)}
          onBlur={() => {
            if (!s.grab) s.hold = false
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="absolute inset-0 cursor-grab touch-none rounded-[.8em] outline-offset-[2.4em] outline-ring [transform-style:preserve-3d] focus-visible:outline-2 active:cursor-grabbing"
        >
          <div className={cn(face, "[scale:var(--shrink)] shadow-[0_1.6em_2.4em_-1.4em_rgb(0_0_0/.55),0_.1em_.4em_rgb(0_0_0/.12)]")}>
            <div className="flex h-[2.9em] items-center justify-between rounded-t-[.8em] border-b border-border bg-foreground/[.035] pr-[.5em] pl-[1.2em]">
              <span className="text-[.86em] text-muted-foreground">{title}</span>
              <button
                type="button"
                aria-label="Sign again"
                disabled={!signed}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={reset}
                className="grid size-[2.2em] cursor-pointer place-items-center rounded-full text-muted-foreground outline-ring transition-[color,opacity] hover:text-foreground focus-visible:outline-2 disabled:pointer-events-none disabled:opacity-0"
              >
                <RotateCcw className="size-[1em]" strokeWidth={2.2} />
              </button>
            </div>
            <div className="flex h-[6.6em] items-center gap-[1em] px-[1.2em]">
              {avatar && (
                <span className="relative shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={avatar} alt="" draggable={false} className="size-[4em] rounded-full object-cover" />
                  <span className="absolute right-0 bottom-0 size-[1.05em] rounded-full border-[.2em] border-(--badge)" style={{ background: statusColor }} />
                </span>
              )}
              <span className="grid gap-[.55em]">
                <span className="text-[1.22em] font-semibold tracking-[-.015em]">{name}</span>
                <span className="flex items-center gap-[.5em] text-[.95em] text-muted-foreground">
                  {details.map((d, i) => (
                    <span key={d} className="flex items-center gap-[.5em]">
                      {i > 0 && <i className="size-[.28em] rounded-full bg-current opacity-50" />}
                      {d}
                    </span>
                  ))}
                </span>
              </span>
            </div>
            <div className="absolute top-[9.5em] right-[1.2em] left-[1.2em] flex justify-between border-t border-border pt-[1.1em]">
              <span className="grid content-start gap-[.85em]">
                {field && <span className={small}>{field.label}</span>}
                {field && <span>{field.value}</span>}
              </span>
              <span className="relative block h-[4em] w-[11em]">
                <span className={cn(small, "block transition-opacity duration-200", signed && "opacity-0")}>Signature</span>
                <span className="absolute inset-x-0 bottom-[.55em] border-t border-foreground/20" />
                <svg viewBox="0 0 11 4" aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none" stroke={inkColor ?? "currentColor"} strokeWidth=".17" strokeLinecap="round" strokeLinejoin="round">
                  {strokes.map((line, i) => (
                    <path key={i} d={smooth(line)} />
                  ))}
                </svg>
                {typed && (
                  <motion.span initial={{ clipPath: "inset(-20% 100% -20% 0)" }} animate={{ clipPath: "inset(-20% -5% -20% 0)" }} transition={{ duration: reduce ? 0 : 0.8 }} className="pointer-events-none absolute bottom-[.35em] left-0 font-hand text-[2.2em] leading-none whitespace-nowrap" style={{ color: inkColor }}>
                    {name}
                  </motion.span>
                )}
                {/* Wider than the line, so a big hand fits. With a keyboard, Enter signs with the name. */}
                <span
                  {...pen}
                  role="button"
                  tabIndex={phase === "sign" ? 0 : -1}
                  aria-label="Sign here. Enter signs with your name"
                  onKeyDown={(e) => {
                    if (phase !== "sign" || (e.key !== "Enter" && e.key !== " ")) return
                    e.preventDefault()
                    e.stopPropagation()
                    setStrokes([])
                    setTyped(true)
                    setTimeout(() => rotor.current?.focus({ preventScroll: true }), 950)
                  }}
                  className={cn("absolute inset-0 cursor-crosshair touch-none rounded-[.4em] outline-offset-4 outline-ring focus-visible:outline-2", phase !== "sign" && "pointer-events-none")}
                />
              </span>
            </div>
            <div className="absolute inset-x-[1.2em] bottom-[1.15em] flex gap-[.5em]">
              {notes.map((n) => (
                <span key={n} className="rounded-full border border-border px-[.8em] py-[.42em] text-[.78em] text-muted-foreground">
                  {n}
                </span>
              ))}
            </div>
          </div>
          <div className="pointer-events-none absolute inset-0 [backface-visibility:hidden] [transform:translateZ(.05em)]">{sleeve(0)}</div>

          <div aria-hidden className={cn(face, "flex flex-col items-center justify-center gap-[1.4em] overflow-hidden [transform:rotateY(180deg)_scale(.965)] [background-image:repeating-linear-gradient(135deg,color-mix(in_oklab,var(--foreground)_4%,transparent)_0_.5em,transparent_.5em_1.6em)]")}>
            <span className="flex h-[4.6em] items-stretch">
              {[...`${name}${name}`].map((ch, i) => (
                <i key={i} className="bg-foreground" style={{ width: `${0.09 + (ch.charCodeAt(0) % 4) * 0.08}em`, marginRight: `${0.1 + ((ch.charCodeAt(0) * (i + 3)) % 3) * 0.09}em` }} />
              ))}
            </span>
            <span className="text-[.95em] text-muted-foreground">{backText}</span>
          </div>
          <div className="pointer-events-none absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)_translateZ(.05em)]">{sleeve(1)}</div>
          {lanyard && (
            <motion.span aria-hidden initial={false} animate={{ opacity: phase === "saved" ? 1 : 0, y: phase === "saved" ? 0 : -20 }} transition={{ duration: 0.18, delay: phase === "saved" ? 0.3 : 0 }} className="pointer-events-none absolute -top-[5.1em] left-1/2 -ml-[.75em] h-[2.2em] w-[1.5em] rounded-[.6em] border-[.2em] border-[color:#b4b8bd] [transform:translateZ(.1em)] [clip-path:inset(0_0_.42em)]" />
          )}
        </div>
      </div>
      <div className="mt-[3.6em] grid justify-items-center gap-[.9em]">
        <span role="status" className="grid h-[1.2em] justify-items-center font-mono text-[1em] tracking-[.02em] [&>*]:[grid-area:1/1]">
          <AnimatePresence initial={false} mode="wait">
            <motion.span key={phase} initial={{ opacity: 0 }} animate={{ opacity: phase === "saved" || reduce ? 1 : [0.5, 1, 0.5] }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={phase === "saved" || reduce ? { duration: 0.3, delay: 0.1 } : { duration: 2, repeat: Infinity, delay: 0.1 }} className="whitespace-nowrap">
              {SAY[phase]}
            </motion.span>
          </AnimatePresence>
        </span>
        <span aria-hidden className="h-[2px] w-[20em] overflow-hidden rounded-full bg-foreground/15 opacity-0 transition-opacity duration-200">
          <span ref={bar} className="block size-full origin-left scale-x-0 bg-foreground/80" />
        </span>
      </div>
    </div>
  )
}
