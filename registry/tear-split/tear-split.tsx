"use client"

// Rebuilt from the preview of Tear to split by DesignBookmark (https://designbookmark.com/motion/tear-split). No source code was used.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type AnimationPlaybackControls, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"

export type TearSplitPerson = {
  /** Shown on this person's half. */
  name: string
  /** Picture, as any CSS background: a gradient or `url(/me.webp) center/cover`. */
  avatar: string
}

export type TearSplitProps = {
  /** The bill, in units of the currency (64.8 is 64.80). */
  total: number
  /** Who pays the top half and who pays the bottom half. */
  people: [TearSplitPerson, TearSplitPerson]
  /** Small line above the total. */
  title: string
  /** Line on the lower half, such as what it was for. */
  note?: string
  /** Right end of that line, such as the time. */
  time?: string
  /** The first person's part, from 0 to 1. The parts always add up to the total, to the cent. */
  share?: number
  /** ISO 4217 code. */
  currency?: string
  /** Locale for the amounts. */
  locale?: string
  /** Controlled state: `true` is torn in two. Leave out to let the receipt keep it. */
  split?: boolean
  /** Starting state when uncontrolled. */
  defaultSplit?: boolean
  /** Called when the last fibre gives, and when the halves are put back. */
  onSplitChange?: (split: boolean) => void
  /** Colour of the paper. */
  paperColor?: string
  /** Colour of the print. */
  inkColor?: string
  className?: string
}

const W = 248
const H = 220
const SEAM = 110
const NOTCH = 7
const RADIUS = 20
const PAD = 22
const AVATAR = 24

// Fitted by eye to the preview, starting from the shared springs of the author's free pieces.
const HAND = { type: "spring", stiffness: 900, damping: 46 } as const // paper follows the finger
const HEAL = { type: "spring", stiffness: 300, damping: 30 } as const // let go before it is through
const PART = { type: "spring", stiffness: 260, damping: 20 } as const // halves spring apart
const MEET = { type: "spring", stiffness: 420, damping: 36 } as const // and back together
const ROLL = { type: "spring", stiffness: 280, damping: 27 } as const // print changing
const TRIP = { type: "spring", stiffness: 190, damping: 21 } as const // pictures changing places

/** px of pull that tear the receipt through. */
const PULL = 76
/** The tear holds at each perforation, then gives. */
const HOLES = 13
/** Let go past this and it tears the rest of the way. */
const COMMIT = 0.62
/** How far the two edges curl away from each other, in px, at the far end. */
const CURL = 8

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

/** Holds for a moment at every hole, then slips to the next. */
function stickSlip(pull: number) {
  const scaled = clamp(pull) * HOLES
  const hole = Math.min(Math.floor(scaled), HOLES - 1)
  const f = scaled - hole
  return (hole + (f < 0.55 ? f * 0.5 : 0.275 + ((f - 0.55) / 0.45) * 0.725)) / HOLES
}

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return s - Math.floor(s)
}
/** The one ragged line both halves share, so they close without a gap. */
const rag = (x: number) => {
  const i = Math.floor(x / 2.6)
  const f = x / 2.6 - i
  const fine = hash(i) + (hash(i + 1) - hash(i)) * f
  const wide = Math.sin(x * 0.11 + 1) * 0.9 + Math.sin(x * 0.043) * 0.9
  return (fine - 0.5) * 4.2 + wide
}
const notch = (x: number) => {
  const d = Math.min(x, W - x)
  return d < NOTCH ? Math.sqrt(NOTCH * NOTCH - d * d) : 0
}
const STEPS = Array.from({ length: Math.ceil(W / 1.3) + 1 }, (_, i) => Math.min(W, i * 1.3))

/** Clip path of one half with the tear run to `tip`. `side` is -1 for the top, 1 for the bottom. */
function halfPath(side: 1 | -1, tip: number, curl: number, fibre: number) {
  const at = (x: number) => {
    const torn = clamp((tip - x) / 5)
    const away = tip > x ? Math.pow((tip - x) / W, 1.35) * curl : 0
    // Loose fibres stick out past the printed sheet, a little differently on each side.
    const loose = fibre ? fibre * (0.35 + hash(Math.floor(x / 1.9) + side * 91)) * torn : 0
    // Untorn, the lower half runs a hair under the upper one, so no line shows between them.
    const under = side === 1 ? (1 - torn) * 0.7 : 0
    return SEAM + rag(x) * torn + side * (away + notch(x) - loose) - under
  }
  const edge = STEPS.map((x) => `${x.toFixed(1)} ${at(x).toFixed(2)}`)
  if (side === -1) return `path("M0 ${RADIUS}A${RADIUS} ${RADIUS} 0 0 1 ${RADIUS} 0H${W - RADIUS}A${RADIUS} ${RADIUS} 0 0 1 ${W} ${RADIUS}L${edge.reverse().join("L")}Z")`
  // The foot of the receipt, cut by the printer's teeth.
  const teeth = Array.from({ length: 63 }, (_, i) => `${(W - (i * W) / 62).toFixed(1)} ${i % 2 ? H : H - 4}`)
  return `path("M${edge.join("L")}L${teeth.join("L")}Z")`
}

/** Bars from a short code: always the same for the same text. */
function bars(code: string) {
  const out: { x: number; w: number }[] = []
  let x = 0
  for (let i = 0; x < 204; i++) {
    const n = hash(i * 3.1 + (code.charCodeAt(i % Math.max(1, code.length)) || 7))
    const w = [1, 1.5, 2.5, 3.5][Math.floor(n * 4)]
    if (x + w > 204) break
    out.push({ x, w })
    x += w + (hash(i * 7.7 + 2) > 0.62 ? 2.6 : 1.4)
  }
  return out
}

type Scrap = { x: number; y: number; vx: number; vy: number; turn: number; spin: number; w: number; h: number; life: number }

/** One line of print that rolls to another. */
function Roll({ on, from, to, delay, height, reduce, className }: { on: boolean; from: ReactNode; to: ReactNode; delay: number; height: number; reduce: boolean; className?: string }) {
  const t = useMotionValue(on ? 1 : 0)
  useEffect(() => {
    if (reduce) {
      t.jump(on ? 1 : 0)
      return
    }
    const run = animate(t, on ? 1 : 0, { ...ROLL, delay })
    return () => run.stop()
  }, [on, delay, reduce, t])
  const shift = height * 0.9
  const y0 = useTransform(t, (v) => -v * shift)
  const y1 = useTransform(t, (v) => (1 - v) * shift)
  const o0 = useTransform(t, (v) => clamp(1 - v * 1.9))
  const o1 = useTransform(t, (v) => clamp(v * 1.9 - 0.9))
  const soft = (v: number) => (v > 0.01 ? `blur(${(clamp(v) * 4).toFixed(2)}px)` : "none")
  const b0 = useTransform(t, (v) => soft(v))
  const b1 = useTransform(t, (v) => soft(1 - v))
  // Out of the picture entirely once gone: an invisible blurred layer can leave edge lines.
  const v0 = useTransform(o0, (o) => (o < 0.01 ? "hidden" : "visible"))
  const v1 = useTransform(o1, (o) => (o < 0.01 ? "hidden" : "visible"))
  return (
    <div className={cn("absolute", className)} style={{ height, left: PAD, right: PAD }}>
      <motion.div className="absolute inset-0 flex items-center" style={{ y: y0, opacity: o0, filter: b0, visibility: v0 }}>
        {from}
      </motion.div>
      <motion.div className="absolute inset-0 flex items-center" style={{ y: y1, opacity: o1, filter: b1, visibility: v1 }}>
        {to}
      </motion.div>
    </div>
  )
}

const AMOUNT = "font-semibold text-[37px] leading-none tracking-[-0.045em] tabular-nums"
const SMALL = "font-medium text-[14px] leading-none tracking-[-0.01em]"

/**
 * A receipt that splits a bill. Pull it apart and it tears along the perforation from the
 * left; the pictures part ways and each half shows what that person owes. Tap a half, or
 * bring them back together, to join it again.
 */
export function TearSplit({
  total,
  people,
  title,
  note,
  time,
  share = 0.5,
  currency = "USD",
  locale = "en-US",
  split: controlled,
  defaultSplit = false,
  onSplitChange,
  paperColor = "#fbfaf7",
  inkColor = "#161616",
  className,
}: TearSplitProps) {
  const reduce = useReducedMotion() ?? false
  const [own, setOwn] = useState(defaultSplit)
  const split = controlled ?? own
  /** What is printed. It follows `split` at the moment the paper gives or closes. */
  const [printed, setPrinted] = useState(split)
  const [held, setHeld] = useState<"top" | "bottom" | null>(null)
  // Bumped with every request, so a parent that says no puts the paper back.
  const [asked, setAsked] = useState(0)
  const hint = useId()

  const money = new Intl.NumberFormat(locale, { style: "currency", currency })
  const digits = money.resolvedOptions().maximumFractionDigits ?? 2
  const unit = 10 ** digits
  const cents = Math.round(total * unit)
  // The odd cent goes to the first person.
  const mine = Math.round(cents * clamp(share) + 1e-6)
  const whole = money.format(cents / unit)
  const parts = [money.format(mine / unit), money.format((cents - mine) / unit)]

  /** 0 whole, 1 torn through. */
  const tear = useMotionValue(split ? 1 : 0)
  /** 0 touching, 1 lying apart. */
  const apart = useMotionValue(split ? 1 : 0)
  /** 0 together in the corner, 1 each on their own half. */
  const trip = useMotionValue(split ? 1 : 0)
  // Extra offset of the half in the hand.
  const topX = useMotionValue(0)
  const topY = useMotionValue(0)
  const lowX = useMotionValue(0)
  const lowY = useMotionValue(0)

  const root = useRef<HTMLDivElement>(null)
  const sheets = useRef<Record<string, HTMLDivElement | null>>({})
  const dashes = useRef<HTMLDivElement>(null)
  const flecks = useRef<HTMLCanvasElement>(null)
  const scraps = useRef<Scrap[]>([])
  const raf = useRef(0)
  const running = useRef<Partial<Record<"tear" | "apart" | "trip", AnimationPlaybackControls>>>({})
  const drag = useRef<{ id: number; side: "top" | "bottom"; x: number; y: number; from: number; tore: number | null; moved: boolean; whole: boolean } | null>(null)
  const paperRef = useRef(paperColor)
  useEffect(() => {
    paperRef.current = paperColor
  }, [paperColor])

  const go = useCallback((key: "tear" | "apart" | "trip", value: MotionValue<number>, to: number, how: Parameters<typeof animate>[2]) => {
    running.current[key]?.stop()
    const run = animate(value, to, how as object)
    running.current[key] = run
    return run
  }, [])

  /* ---- drawing the edges ---- */
  const draw = useCallback(() => {
    const tip = tear.get() * (W + 5)
    const curl = CURL * (1 - clamp(apart.get()) * 0.86)
    for (const [key, el] of Object.entries(sheets.current)) {
      if (!el) continue
      const [side, layer] = key.split("-")
      el.style.clipPath = halfPath(side === "top" ? -1 : 1, tip, curl, layer === "fibre" ? 1.5 : 0)
    }
    if (dashes.current) dashes.current.style.clipPath = `inset(0 0 0 ${clamp(tip + 3 - PAD / 2, 0, W)}px)`
  }, [tear, apart])
  useLayoutEffect(() => {
    draw()
    const stops = [tear.on("change", draw), apart.on("change", draw)]
    return () => stops.forEach((s) => s())
  }, [draw, tear, apart])

  /* ---- paper scraps that fall from the tip ---- */
  useEffect(() => {
    let last = tear.get()
    let before = 0
    const frame = (now: number) => {
      raf.current = 0
      const canvas = flecks.current
      const ctx = canvas?.getContext("2d")
      if (!canvas || !ctx) return
      const dt = before ? clamp((now - before) / 1000, 0, 0.034) : 0.016
      before = now
      const dpr = Math.min(3, (devicePixelRatio || 1) * 1.2)
      const w = Math.round(canvas.clientWidth * dpr)
      const h = Math.round(canvas.clientHeight * dpr)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight)
      ctx.fillStyle = paperRef.current
      ctx.shadowColor = "rgb(0 0 0 / .35)"
      ctx.shadowBlur = 1.5 * dpr
      ctx.shadowOffsetY = 0.6 * dpr
      for (const s of scraps.current) {
        s.life += dt
        s.vy += 420 * dt
        s.vx *= 1 - 1.6 * dt
        s.x += (s.vx + Math.sin(s.life * 14 + s.turn) * 14) * dt
        s.y += s.vy * dt
        s.turn += s.spin * dt
        ctx.save()
        ctx.globalAlpha = clamp((0.9 - s.life) * 3.5)
        ctx.translate(s.x, s.y)
        ctx.rotate(s.turn)
        // It flutters: the thin side shows now and then.
        ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(s.life * 9 + s.spin)))
        ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h)
        ctx.restore()
      }
      scraps.current = scraps.current.filter((s) => s.life < 0.9)
      if (scraps.current.length) raf.current = requestAnimationFrame(frame)
      else {
        before = 0
        ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight)
      }
    }
    const stop = tear.on("change", (v) => {
      if (reduce) return
      while (v - last > 0.045) {
        last += 0.045
        const n = hash(performance.now() + last * 99) > 0.45 ? 2 : 1
        for (let i = 0; i < n; i++)
          scraps.current.push({
            x: last * W - Math.random() * 14,
            y: SEAM + 2 + (Math.random() - 0.5) * 5,
            vx: -20 - Math.random() * 40,
            vy: -30 - Math.random() * 60,
            turn: Math.random() * 6,
            spin: (Math.random() - 0.5) * 18,
            w: 2 + Math.random() * 2.6,
            h: 1.2 + Math.random() * 1.2,
            life: 0,
          })
        if (!raf.current) raf.current = requestAnimationFrame(frame)
      }
      if (v < last) last = v
    })
    return () => {
      stop()
      cancelAnimationFrame(raf.current)
      raf.current = 0
      scraps.current = []
    }
  }, [tear, reduce])

  /* ---- the paper follows `split` ---- */
  const release = useCallback(() => {
    for (const v of [topX, topY, lowX, lowY]) animate(v, 0, PART)
  }, [topX, topY, lowX, lowY])

  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    let alive = true
    const timers: ReturnType<typeof setTimeout>[] = []
    const later = (ms: number, run: () => void) => timers.push(setTimeout(() => alive && run(), ms))
    const print = (on: boolean) => {
      setPrinted(on)
      if (reduce) {
        running.current.trip?.stop()
        trip.jump(on ? 1 : 0)
      } else go("trip", trip, on ? 1 : 0, { ...TRIP, delay: on ? 0.03 : 0.05 })
    }
    if (reduce) {
      Object.values(running.current).forEach((r) => r?.stop())
      tear.jump(split ? 1 : 0)
      apart.jump(split ? 1 : 0)
      later(0, () => print(split))
    } else if (split) {
      const open = () => {
        go("apart", apart, 1, PART)
        print(true)
      }
      if (tear.get() > 0.985) later(0, open)
      else {
        // No hand on it: it is pulled hole by hole.
        running.current.tear?.stop()
        const pull = animate(tear.get(), 1, {
          duration: 0.16 + 0.52 * (1 - tear.get()),
          ease: [0.45, 0.05, 0.6, 1],
          onUpdate: (v) => tear.set(stickSlip(v)),
          onComplete: () => {
            if (!alive) return
            tear.set(1)
            open()
          },
        })
        running.current.tear = pull
      }
    } else {
      // The far end meets first, and the seam closes back to the left.
      release()
      go("apart", apart, 0, MEET)
      later(70, () => go("tear", tear, 0, { duration: 0.5 * Math.max(0.35, tear.get()), ease: [0.3, 0.1, 0.25, 1] }))
      later(170, () => print(false))
    }
    return () => {
      alive = false
      timers.forEach(clearTimeout)
    }
  }, [split, asked, reduce, go, release, tear, apart, trip])

  useEffect(() => {
    const all = running.current
    return () => Object.values(all).forEach((r) => r?.stop())
  }, [])

  const request = (next: boolean) => {
    if (controlled === undefined) setOwn(next)
    if (next !== split) onSplitChange?.(next)
    setAsked((n) => n + 1)
  }

  /* ---- hands ---- */
  const down = (side: "top" | "bottom") => (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current || (e.pointerType === "mouse" && e.button !== 0)) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, side, x: e.clientX, y: e.clientY, from: tear.get(), tore: split ? 0 : null, moved: false, whole: !split }
    setHeld(side)
  }

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    // The receipt may be drawn scaled: work in its own px.
    const scale = (root.current?.getBoundingClientRect().width ?? W) / W || 1
    const dx = (e.clientX - d.x) / scale
    const dy = (e.clientY - d.y) / scale
    if (!d.moved && Math.hypot(dx, dy) < 5) return
    d.moved = true
    const away = d.side === "top" ? -dy : dy
    if (d.tore === null) {
      const pull = d.from + away / PULL
      if (pull >= 1) {
        // The last fibre gives: from here on the half is in the hand.
        d.tore = dy
        running.current.tear?.stop()
        tear.set(1)
        if (!reduce && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(12)
        request(true)
      } else if (reduce) tear.set(clamp(pull))
      else go("tear", tear, stickSlip(pull), HAND)
      return
    }
    const x = d.side === "top" ? topX : lowX
    const y = d.side === "top" ? topY : lowY
    // Free paper, but it stays within reach of its other half.
    const soft = (v: number, max: number) => max * Math.tanh(v / max)
    animate(x, soft(dx, 60), HAND)
    animate(y, soft(dy - d.tore, 60), HAND)
  }

  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    setHeld(null)
    if (e.type === "pointercancel" || e.type === "lostpointercapture") {
      release()
      if (d.tore === null) go("tear", tear, 0, HEAL)
      return
    }
    if (!d.moved) {
      request(!split)
      return
    }
    if (d.tore === null) {
      if (tear.get() > COMMIT) request(true)
      else if (reduce) tear.jump(0)
      else go("tear", tear, 0, HEAL)
      return
    }
    // Brought back to its other half: join them.
    const back = d.side === "top" ? topY.get() : -lowY.get()
    if (!d.whole && back > 13) request(false)
    else release()
  }

  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Enter" && e.key !== " ") return
    e.preventDefault()
    if (!e.repeat) request(!split)
  }

  /* ---- where everything lies ---- */
  const topPose = {
    x: useTransform([apart, topX], ([a, x]: number[]) => -2 * a + x),
    y: useTransform([apart, topY], ([a, y]: number[]) => -11 * a + y),
    rotate: useTransform([tear, apart, topX], ([t, a, x]: number[]) => 0.35 * t + 0.75 * a + x * 0.03),
  }
  const lowPose = {
    x: useTransform([apart, lowX], ([a, x]: number[]) => 4 * a + x),
    y: useTransform([apart, lowY], ([a, y]: number[]) => 11 * a + y),
    rotate: useTransform([tear, apart, lowX], ([t, a, x]: number[]) => -0.35 * t - 0.75 * a + x * 0.03),
  }
  const hinge = useTransform(tear, (t) => `${(t * W).toFixed(1)}px ${SEAM}px`)
  const curlShade = useTransform([tear, apart], ([t, a]: number[]) => clamp(t * 1.4) * (1 - clamp(a) * 0.45))

  // Your picture slides along the top line; theirs drops across the tear. Both ride on the
  // halves, so their spots turn with the paper.
  const corner = W - PAD - AVATAR
  const spot = (pose: typeof topPose, left: number, top: number) => {
    const turn = (pose.rotate.get() * Math.PI) / 180
    const px = left + AVATAR / 2 - tear.get() * W
    const py = top + AVATAR / 2 - SEAM
    return {
      x: tear.get() * W + px * Math.cos(turn) - py * Math.sin(turn) - AVATAR / 2 + pose.x.get(),
      y: SEAM + px * Math.sin(turn) + py * Math.cos(turn) - AVATAR / 2 + pose.y.get(),
    }
  }
  const all: MotionValue<number>[] = [trip, tear, topPose.x, topPose.y, topPose.rotate, lowPose.x, lowPose.y, lowPose.rotate]
  const between = (axis: "x" | "y", from: { x: number; y: number }, to: { x: number; y: number }) => from[axis] + (to[axis] - from[axis]) * trip.get()
  const mineX = useTransform(all, () => between("x", spot(topPose, corner - 17, 20), spot(topPose, PAD, 20)))
  const mineY = useTransform(all, () => between("y", spot(topPose, corner - 17, 20), spot(topPose, PAD, 20)) - Math.sin(Math.PI * clamp(trip.get())) * 5)
  const theirX = useTransform(all, () => between("x", spot(topPose, corner, 20), spot(lowPose, PAD, SEAM + 19)))
  const theirY = useTransform(all, () => between("y", spot(topPose, corner, 20), spot(lowPose, PAD, SEAM + 19)))
  const theirScale = useTransform(trip, (t) => 1 + Math.sin(Math.PI * clamp(t)) * 0.16)

  const sheet = (side: "top" | "bottom", children: ReactNode) => {
    const pose = side === "top" ? topPose : lowPose
    return (
      <motion.div
        className={cn("absolute inset-0 touch-none", side === "top" ? "z-10" : "z-0", "pointer-events-none")}
        style={{ ...pose, transformOrigin: hinge }}
      >
        {/* Torn fibres: the unprinted core of the paper, just past the sheet. */}
        <div
          ref={(el) => void (sheets.current[`${side}-fibre`] = el)}
          className="absolute inset-0"
          style={{ background: `color-mix(in srgb, ${paperColor} 88%, #6b6258)` }}
        />
        <div
          ref={(el) => void (sheets.current[`${side}-paper`] = el)}
          onPointerDown={down(side)}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onLostPointerCapture={up}
          className={cn("pointer-events-auto absolute inset-0 touch-none", held ? "cursor-grabbing" : split ? "cursor-pointer" : "cursor-grab")}
          style={{
            backgroundColor: paperColor,
            // Light falls from above: a quiet sheen, and a shade where the sheet meets the seam.
            backgroundImage: "linear-gradient(180deg, rgb(255 255 255 / .55), rgb(255 255 255 / 0) 34%, rgb(0 0 0 / .022) 100%)",
          }}
        >
          <motion.div
            className="absolute inset-x-0 h-7"
            style={{
              top: side === "top" ? SEAM - 28 : SEAM - 2,
              opacity: curlShade,
              background:
                side === "top"
                  ? "linear-gradient(0deg, rgb(0 0 0 / .13), rgb(0 0 0 / .03) 45%, transparent)"
                  : "linear-gradient(180deg, rgb(255 255 255 / .9), rgb(0 0 0 / .05) 45%, transparent)",
              maskImage: "linear-gradient(90deg, #000, #0006)",
            }}
          />
          {children}
        </div>
      </motion.div>
    )
  }

  const quiet = { color: `color-mix(in srgb, ${inkColor} 62%, ${paperColor})` }
  const label = split
    ? `${title}, ${whole}, split: ${people[0].name} pays ${parts[0]}, ${people[1].name} pays ${parts[1]}`
    : `${title}, ${whole}`

  return (
    <div
      ref={root}
      role="button"
      tabIndex={0}
      aria-pressed={split}
      aria-label={label}
      aria-describedby={hint}
      onKeyDown={key}
      className={cn(
        "relative select-none rounded-[20px] outline-offset-[22px] focus-visible:outline-2 focus-visible:outline-foreground/60",
        className,
      )}
      style={{ width: W, height: H, color: inkColor }}
    >
      <span id={hint} className="sr-only">
        {split ? "Press to join the halves" : "Press to split the bill"}
      </span>
      <div
        aria-hidden
        className="absolute inset-0 drop-shadow-[0_10px_16px_rgb(0_0_0/0.13)] dark:drop-shadow-[0_10px_18px_rgb(0_0_0/0.5)]"
      >
        <div className="absolute inset-0 drop-shadow-[0_0.5px_1px_rgb(0_0_0/0.22)]">
          {sheet(
            "bottom",
            <>
              <Roll
                on={printed}
                reduce={reduce}
                delay={printed ? 0.2 : 0.02}
                height={AVATAR}
                className="top-[129px]"
                from={
                  <span className={cn("flex w-full justify-between gap-3", SMALL)}>
                    <span className="truncate">{note}</span>
                    <span className="tabular-nums" style={quiet}>
                      {time}
                    </span>
                  </span>
                }
                to={<span className={cn("truncate", SMALL)} style={{ paddingLeft: AVATAR + 8 }}>{people[1].name}</span>}
              />
              <Roll
                on={printed}
                reduce={reduce}
                delay={0.1}
                height={40}
                className="top-[162px]"
                from={
                  <svg viewBox="0 0 204 34" className="h-[34px] w-full" preserveAspectRatio="none" fill="currentColor">
                    {bars(title + whole).map((b) => (
                      <rect key={b.x} x={b.x} width={b.w} height={34} />
                    ))}
                  </svg>
                }
                to={<span className={AMOUNT}>{parts[1]}</span>}
              />
            </>,
          )}
          {sheet(
            "top",
            <>
              <Roll
                on={printed}
                reduce={reduce}
                delay={printed ? 0.07 : 0}
                height={AVATAR}
                className="top-[20px]"
                from={<span className={cn("truncate pr-14", SMALL)}>{title}</span>}
                to={<span className={cn("truncate", SMALL)} style={{ paddingLeft: AVATAR + 8 }}>{people[0].name}</span>}
              />
              <Roll
                on={printed}
                reduce={reduce}
                delay={0.045}
                height={40}
                className="top-[53px]"
                from={<span className={AMOUNT}>{whole}</span>}
                to={<span className={AMOUNT}>{parts[0]}</span>}
              />
              <div ref={dashes} className="absolute inset-x-[11px] h-[1.5px]" style={{ top: SEAM - 1.5 }}>
                <div
                  className="size-full opacity-40"
                  style={{ background: `repeating-linear-gradient(90deg, ${inkColor} 0 4px, transparent 4px 8px)` }}
                />
              </div>
            </>,
          )}
        </div>
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-0 z-20">
        <motion.span
          className="absolute left-0 top-0 rounded-full"
          style={{ x: mineX, y: mineY, width: AVATAR, height: AVATAR, background: people[0].avatar }}
        />
        <motion.span
          className="absolute left-0 top-0 rounded-full"
          style={{ x: theirX, y: theirY, scale: theirScale, width: AVATAR, height: AVATAR, background: people[1].avatar, boxShadow: `0 0 0 2px ${paperColor}` }}
        />
        <canvas ref={flecks} className="absolute left-0 top-0" style={{ width: W, height: H + 60 }} />
      </div>
      <span role="status" className="sr-only">
        {printed ? `${people[0].name} pays ${parts[0]}, ${people[1].name} pays ${parts[1]}` : ""}
      </span>
    </div>
  )
}
