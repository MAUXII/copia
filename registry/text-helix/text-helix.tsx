"use client"

// Rebuilt from the preview of Text helix by DesignBookmark (https://designbookmark.com/motion/text-helix). No source code was used.

import { type CSSProperties, type KeyboardEvent, type PointerEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type TextHelixProps = {
  /** The sentence. It wraps into lines by itself when it is unwound. */
  text: string
  /** True while it is wound up. Leave unset to let the piece keep its own state. */
  wound?: boolean
  /** Whether it starts wound up when uncontrolled. */
  defaultWound?: boolean
  /** Called when a press or a key asks for the other state. */
  onWoundChange?: (wound: boolean) => void
  /** Ties the winding to your own number, 0 (lines) to 1 (helix), such as scroll progress. Overrides `wound`. */
  progress?: number
  /** Radius of the helix, in em. */
  radius?: number
  /** Height of one full turn, in em. */
  pitch?: number
  /** Degrees per second it turns by itself. Negative turns it the other way. */
  speed?: number
  /** How far the letters at the back fade, 0 (not at all) to 1 (gone). */
  fade?: number
  /** Colour of the letters. Default: the theme's text colour. */
  textColor?: string
  /** Extra classes. Set the font size here: everything else follows it. */
  className?: string
}

// Each letter is its own spring. The wave runs from the last letter when winding, from the first when unwinding.
const STIFFNESS = 190
const DAMPING = 24
const WAVE = 0.86
// Letters far apart in the wave overlap by this much when `progress` is scrubbed.
const SCRUB = 0.34
// How long a flick keeps going: share of its extra speed lost per second.
const FRICTION = 1.9
const TAU = Math.PI * 2

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

type Letter = {
  el: HTMLElement
  /** Centre when lying in its line, measured from the middle of the block. */
  x: number
  y: number
  /** Distance along the sentence, to the letter's centre. */
  along: number
  /** 0 in its line, 1 on the helix. */
  at: number
  speed: number
  goal: number
  /** Moment it gets to know about a new goal. */
  wait: number
}

/** A sentence wound around a turning helix. Drag to spin it, press it and it unwinds into lines. */
export function TextHelix({ text, wound, defaultWound = true, onWoundChange, progress, radius = 2.6, pitch = 2.75, speed = 26, fade = 0.72, textColor, className }: TextHelixProps) {
  const [own, setOwn] = useState(defaultWound)
  const up = wound ?? own
  const words = text.trim().split(/\s+/)

  const hostRef = useRef<HTMLButtonElement>(null)
  const linesRef = useRef<HTMLSpanElement>(null)
  const letters = useRef<Letter[]>([])
  const scene = useRef({ em: 16, length: 1, yaw: 1.1, spin: 0, tilt: 0, lean: 0, raf: 0, last: 0, seen: true, started: false })
  const drag = useRef<{ id: number; x: number; y: number; at: number; moved: boolean; speed: number } | null>(null)
  const ignoreClick = useRef(false)
  const settings = useRef({ radius, pitch, speed, fade, progress, up })
  useLayoutEffect(() => {
    settings.current = { radius, pitch, speed, fade, progress, up }
  })

  const paint = useCallback(() => {
    const s = scene.current
    const { radius, pitch, fade } = settings.current
    const r = radius * s.em
    const rise = (pitch * s.em) / TAU
    const middle = s.length / 2
    let any = 0
    for (const l of letters.current) {
      any = Math.max(any, l.at)
      if (l.at < 0.0005) {
        if (l.el.style.transform) l.el.style.transform = l.el.style.opacity = ""
        continue
      }
      const angle = l.along / r + s.yaw
      const facing = Math.cos(angle)
      // The nearest way round, so no letter spins more than half a turn on its way.
      const turn = angle - TAU * Math.round(angle / TAU)
      const x = l.x + (r * Math.sin(angle) - l.x) * l.at
      const y = l.y + (((l.along - middle) / r) * rise - l.y) * l.at
      const z = r * facing * l.at
      l.el.style.transform = `translate3d(${(x - l.x).toFixed(2)}px,${(y - l.y).toFixed(2)}px,${z.toFixed(2)}px) rotateY(${(turn * l.at).toFixed(4)}rad)`
      const behind = clamp(0.5 - facing * 0.95)
      l.el.style.opacity = (1 - fade * behind * clamp(l.at)).toFixed(3)
    }
    if (linesRef.current) linesRef.current.style.transform = any < 0.0005 ? "" : `rotateX(${(s.lean * clamp(any)).toFixed(3)}deg)`
  }, [])

  const run = useCallback(() => {
    const s = scene.current
    if (s.raf || !s.seen) return
    s.last = 0
    const step = (time: number) => {
      s.raf = 0
      const dt = clamp((time - (s.last || time - 16)) / 1000, 0.001, 0.05)
      s.last = time
      const { progress, speed } = settings.current
      const list = letters.current
      const still = calm()
      let busy = false
      let shown = false
      for (let i = 0; i < list.length; i++) {
        const l = list[i]
        if (progress !== undefined) {
          const place = list.length > 1 ? 1 - i / (list.length - 1) : 0
          const t = clamp((clamp(progress) - place * (1 - SCRUB)) / SCRUB)
          l.at = t * t * (3 - 2 * t)
          l.speed = 0
          l.goal = l.at
        } else if (l.wait > time) busy = true
        else {
          for (let k = 0; k < 4; k++) {
            l.speed += ((l.goal - l.at) * STIFFNESS - l.speed * DAMPING) * (dt / 4)
            l.at += l.speed * (dt / 4)
          }
          if (Math.abs(l.goal - l.at) < 0.0004 && Math.abs(l.speed) < 0.004) {
            l.at = l.goal
            l.speed = 0
          } else busy = true
        }
        if (l.at > 0) shown = true
      }
      const held = drag.current?.moved
      const own = still ? 0 : (-speed * Math.PI) / 180
      if (!held) {
        // A flick decays into the helix's own slow turn.
        s.spin *= Math.exp(-FRICTION * dt)
        if (Math.abs(s.spin) < 0.002) s.spin = 0
        s.yaw += (own + s.spin) * dt
      }
      s.lean += (s.tilt - s.lean) * (1 - Math.exp(-9 * dt))
      if (Math.abs(s.tilt - s.lean) < 0.01) s.lean = s.tilt
      paint()
      if (busy || (shown && (held || own !== 0 || s.spin !== 0 || s.lean !== s.tilt))) s.raf = requestAnimationFrame(step)
    }
    s.raf = requestAnimationFrame(step)
  }, [paint])

  /** Sends the wave through the sentence. Letters keep their speed, so it can turn round half way. */
  const send = useCallback(
    (to: boolean, at: "wave" | "once") => {
      const list = letters.current
      const s = scene.current
      const now = performance.now()
      // From rest it always starts with the first words just about to come round to the front.
      if (to && list.every((l) => l.at < 0.001)) {
        s.yaw = 1.1
        s.spin = 0
      }
      list.forEach((l, i) => {
        l.goal = to ? 1 : 0
        const place = list.length > 1 ? i / (list.length - 1) : 0
        l.wait = at === "once" ? 0 : now + (to ? 1 - place : place) * WAVE * 1000
        if (at === "once") {
          l.at = l.goal
          l.speed = 0
        }
      })
      paint()
      run()
    },
    [paint, run],
  )

  // Finds every letter's place in the lines, and again whenever they wrap differently.
  useLayoutEffect(() => {
    const host = hostRef.current
    const lines = linesRef.current
    if (!host || !lines) return
    const s = scene.current
    const measure = () => {
      s.em = parseFloat(getComputedStyle(lines).fontSize) || 16
      const spans = lines.querySelectorAll<HTMLElement>("[data-letter]")
      let along = 0
      let word: Element | null = null
      const before = letters.current
      letters.current = Array.from(spans, (el, i) => {
        const box = el.parentElement as HTMLElement
        if (word && word !== box) along += 0.34 * s.em
        word = box
        const width = el.offsetWidth
        const old = before[i]
        const letter: Letter = {
          el,
          x: box.offsetLeft + el.offsetLeft + width / 2 - lines.offsetWidth / 2,
          y: box.offsetTop + el.offsetTop + el.offsetHeight / 2 - lines.offsetHeight / 2,
          along: along + width / 2,
          at: old?.at ?? (settings.current.up ? 1 : 0),
          speed: old?.speed ?? 0,
          goal: old?.goal ?? (settings.current.up ? 1 : 0),
          wait: old?.wait ?? 0,
        }
        along += width + 0.03 * s.em
        return letter
      })
      s.length = Math.max(1, along)
      paint()
      run()
    }
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(lines)
    const sight = new IntersectionObserver(([entry]) => {
      s.seen = entry.isIntersecting
      if (s.seen) run()
      else {
        cancelAnimationFrame(s.raf)
        s.raf = 0
      }
    })
    sight.observe(host)
    document.fonts?.ready.then(measure)
    return () => {
      resize.disconnect()
      sight.disconnect()
      cancelAnimationFrame(s.raf)
      s.raf = 0
    }
  }, [text, paint, run])

  useEffect(() => {
    const s = scene.current
    if (!s.started) {
      s.started = true
      return
    }
    send(up, calm() ? "once" : "wave")
  }, [up, send])

  useEffect(run, [run, progress, speed, radius, pitch, fade])

  const toggle = () => {
    if (progress !== undefined) return
    if (wound === undefined) setOwn(!up)
    onWoundChange?.(!up)
  }

  const start = (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button !== 0) return
    ignoreClick.current = false
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, moved: false, speed: 0 }
  }
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const s = scene.current
    const dx = e.clientX - d.x
    if (!d.moved) {
      if (Math.hypot(dx, e.clientY - d.y) < 5) return
      d.moved = true
      ignoreClick.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
      s.spin = 0
    }
    const by = dx / (settings.current.radius * s.em)
    const dt = Math.max(1, e.timeStamp - d.at) / 1000
    s.yaw += by
    s.tilt = clamp(s.tilt - (e.clientY - d.y) * 0.25, -24, 24)
    d.speed += (by / dt - d.speed) * 0.35
    Object.assign(d, { x: e.clientX, y: e.clientY, at: e.timeStamp })
    run()
  }
  const stop = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.moved) return
    const s = scene.current
    s.tilt = 0
    // Holding still before letting go means no flick.
    s.spin = calm() || e.timeStamp - d.at > 90 ? 0 : clamp(d.speed, -14, 14)
    run()
  }

  const keys = (e: KeyboardEvent) => {
    const way = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0
    if (!way) return
    e.preventDefault()
    const s = scene.current
    if (calm()) s.yaw += way * 0.6
    else s.spin = clamp(s.spin + way * 2.6, -10, 10)
    run()
  }

  return (
    <button
      ref={hostRef}
      type="button"
      aria-label={text}
      aria-pressed={up}
      className={cn(
        "relative block w-full cursor-grab touch-pan-y select-none rounded-3xl text-center text-[2rem] font-extrabold uppercase leading-[1.24] tracking-[0.01em] text-foreground active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring",
        className,
      )}
      style={{ color: textColor, perspective: "14em" } as CSSProperties}
      onClick={() => {
        if (!ignoreClick.current) toggle()
        ignoreClick.current = false
      }}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
      onKeyDown={keys}
    >
      <span ref={linesRef} aria-hidden className="relative block text-balance [transform-style:preserve-3d]">
        {words.map((word, w) => (
          <span key={`${w}-${word}`}>
            <span className="inline-block whitespace-nowrap [transform-style:preserve-3d]">
              {Array.from(word, (letter, i) => (
                <span key={i} data-letter className="inline-block">
                  {letter}
                </span>
              ))}
            </span>{" "}
          </span>
        ))}
      </span>
    </button>
  )
}
