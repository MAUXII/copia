"use client"

// Rebuilt from Follow Avatar by DesignBookmark (https://designbookmark.com/motion/follow-avatar).
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react"
import { cn } from "@/lib/utils"

export type FollowAvatarProps = {
  /** Name on the card. */
  name: string
  /** Second line, such as the @handle. */
  handle?: string
  /** Picture of the person, as any CSS background: a gradient or `url(/me.webp) center/cover`. */
  avatar: string
  /** Your own picture (same format). It travels from the button to the follower stack. */
  viewer: string
  /** Pictures of the followers already in the stack, front first (same format). */
  faces: string[]
  /** Follower count without you. */
  followers: number
  /** Controlled state. Leave out to let the card keep it. */
  following?: boolean
  /** Starting state when uncontrolled. */
  defaultFollowing?: boolean
  /**
   * Called on every press. Return or resolve to `false` (or reject) to say the request
   * failed: the card goes back and your picture travels home. When `following` is
   * controlled, put the old value back yourself.
   */
  onFollowingChange?: (following: boolean) => void | boolean | Promise<void | boolean>
  /** Button text before following. */
  followLabel?: string
  /** Button text after following. */
  followingLabel?: string
  /** Word after the count. */
  countLabel?: string
  /** Fill of the Follow button. Defaults to the theme's foreground. */
  buttonColor?: string
  /** Text of the Follow button. Defaults to the theme's background. */
  buttonTextColor?: string
  className?: string
}

// Springs from the reference: "stiffness damping".
const TRIP = { type: "spring", stiffness: 170, damping: 20 } as const // button to stack
const POP = { type: "spring", stiffness: 520, damping: 16 } as const // your picture's scale
const SETTLE = { type: "spring", stiffness: 280, damping: 22 } as const // slide inside the button
const SOFT = { type: "spring", stiffness: 260, damping: 24 } as const // the stack stepping aside
const FADE = { type: "spring", stiffness: 420, damping: 32 } as const // new label
const LEAVE = { type: "spring", stiffness: 680, damping: 42 } as const // old label
const LEAVE_FADE = { type: "spring", stiffness: 680, damping: 52 } as const
const DIGIT = { type: "spring", stiffness: 300, damping: 24 } as const
const SIZE = 24
const STEP = 17
const ARC = 26
const LINE = 20
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

/**
 * A profile card. Follow, and your picture slides into the button, rises out of it in
 * an arc and lands at the front of the follower stack while the others step aside and
 * the count rolls up by one. Unfollow plays it backwards.
 */
export function FollowAvatar({
  name,
  handle,
  avatar,
  viewer,
  faces,
  followers,
  following,
  defaultFollowing = false,
  onFollowingChange,
  followLabel = "Follow",
  followingLabel = "Following",
  countLabel = "followers",
  buttonColor,
  buttonTextColor,
  className,
}: FollowAvatarProps) {
  const reduce = useReducedMotion()
  const [own, setOwn] = useState(defaultFollowing)
  const on = following ?? own
  const [landed, setLanded] = useState(on)

  const card = useRef<HTMLDivElement>(null)
  const stack = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const played = useRef(on)
  const hasLanded = useRef(on)
  const request = useRef(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  const trip = useMotionValue(on ? 1 : 0) // 0 = in the button, 1 = front of the stack
  const grow = useMotionValue(0)
  const slide = useMotionValue(on ? 0 : -12)
  const land = useMotionValue(1) // extra scale when it lands
  const aside = useMotionValue(on ? 1 : 0) // slots the others have stepped
  const fan = useMotionValue(0) // the stack opens out once on mount
  // Both homes of your picture, in card coordinates.
  const homes = useRef({ bx: 0, by: 0, sx: 0, sy: 0 })
  const measured = useMotionValue(0)

  useLayoutEffect(() => {
    const el = card.current
    if (!el) return
    const measure = () => {
      const b = button.current
      const s = stack.current
      if (!b || !s) return
      homes.current = { bx: b.offsetLeft + 12, by: b.offsetTop + (b.offsetHeight - SIZE) / 2, sx: s.offsetLeft, sy: s.offsetTop }
      measured.set(measured.get() + 1)
    }
    measure()
    if (played.current) grow.jump(1)
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [grow, measured])

  useEffect(() => {
    const run = animate(fan, 1, reduce ? { duration: 0 } : SOFT)
    return () => run.stop()
  }, [fan, reduce])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => {
    if (played.current === on) return
    played.current = on
    timers.current.forEach(clearTimeout)
    timers.current = []
    const go = (mv: MotionValue<number>, to: number, spring: object) => animate(mv, to, reduce ? { duration: 0 } : spring)
    const after = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, reduce ? 0 : ms))
    if (on) {
      if (grow.get() < 0.05) {
        trip.jump(0)
        grow.jump(0)
        slide.jump(-12)
      }
      go(slide, 0, SETTLE) // into the button
      go(grow, 1, POP)
      after(340, () => go(trip, 1, TRIP)) // out toward the stack
      after(420, () => go(aside, 1, SOFT)) // the front slot opens
    } else {
      hasLanded.current = false
      setLanded(false)
      go(land, 1, POP)
      go(trip, 0, TRIP)
      go(aside, 0, SOFT)
      after(550, () => {
        go(grow, 0, POP)
        go(slide, -12, SETTLE)
      })
    }
  }, [on, reduce, trip, grow, slide, land, aside])

  useMotionValueEvent(trip, "change", (u) => {
    if (!played.current || hasLanded.current || u <= 0.97) return
    hasLanded.current = true
    setLanded(true)
    if (reduce) return
    land.jump(1.22)
    animate(land, 1, POP)
  })

  const press = async () => {
    const next = !on
    const id = ++request.current
    setOwn(next)
    let ok = true
    try {
      ok = (await onFollowingChange?.(next)) !== false
    } catch {
      ok = false
    }
    if (!ok && request.current === id) setOwn(!next)
  }

  const x = useTransform([trip, slide, measured], ([t, s]: number[]) => {
    const u = clamp(t, -0.05, 1.05)
    const { bx, sx } = homes.current
    return bx + (sx - bx) * u + s * (1 - clamp(u * 3))
  })
  const y = useTransform([trip, measured], ([t]: number[]) => {
    const u = clamp(t, -0.05, 1.05)
    const { by, sy } = homes.current
    return by + (sy - by) * u - Math.sin(Math.PI * clamp(u)) * ARC
  })
  const scale = useTransform([grow, land], ([g, l]: number[]) => Math.max(0, g) * l)
  const opacity = useTransform(grow, (g) => clamp(g * 2))
  const countX = useTransform(aside, (a) => (faces.length - 1 + a) * STEP + SIZE + 8)
  // Where your picture is relative to the stack, or null while it is too far to cut a gap.
  const front = () =>
    grow.get() > 0.3 && trip.get() > 0.6 ? { x: x.get() - homes.current.sx, y: y.get() - homes.current.sy } : null

  const total = followers + (landed ? 1 : 0)
  const label = on ? followingLabel : followLabel

  return (
    <div ref={card} className={cn("relative w-[300px] max-w-full rounded-[28px] bg-muted p-5 text-foreground", className)}>
      <div className="flex items-center gap-3.5">
        <span aria-hidden className="size-14 shrink-0 rounded-full" style={{ background: avatar }} />
        <span className="grid min-w-0 gap-0.5">
          <b className="truncate text-[17px] leading-tight font-semibold tracking-[-0.01em]">{name}</b>
          {handle && <span className="truncate text-[13px] text-muted-foreground">{handle}</span>}
        </span>
      </div>

      <div ref={stack} className="relative my-[18px] h-6">
        {faces.map((face, i) => (
          <Face key={i} i={i} face={face} fan={fan} aside={aside} trip={trip} grow={grow} front={front} />
        ))}
        <motion.span
          className="absolute top-0 left-0 flex h-6 items-center gap-[5px] text-[13px] text-muted-foreground"
          style={{ x: countX }}
        >
          <Count value={total} reduce={!!reduce} />
          <span aria-hidden>{countLabel}</span>
        </motion.span>
        <span className="sr-only" aria-live="polite">{`${total.toLocaleString("en-US")} ${countLabel}`}</span>
      </div>

      <button
        ref={button}
        type="button"
        aria-pressed={on}
        onClick={press}
        className={cn(
          "relative block h-11 w-full cursor-pointer rounded-full text-[15px] font-semibold tracking-[-0.01em]",
          "[transition:background-color_.3s,color_.3s,scale_.22s_cubic-bezier(.23,1,.32,1)] active:scale-[.97] active:[transition:background-color_.3s,color_.3s,scale_.12s_cubic-bezier(.23,1,.32,1)]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80 motion-reduce:active:scale-100",
          on ? "bg-foreground/[.09] text-foreground" : "bg-foreground text-background",
        )}
        style={on ? undefined : { backgroundColor: buttonColor, color: buttonTextColor }}
      >
        <span className="relative block h-5 overflow-hidden">
          <AnimatePresence initial={false}>
            <Label key={label} text={label} reduce={!!reduce} />
          </AnimatePresence>
        </span>
      </button>

      <motion.span
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 z-[2] size-6 rounded-full"
        style={{ x, y, scale, opacity, background: viewer }}
      />
    </div>
  )
}

/** The button text: the old one rolls out on top, the new one rolls in from below. */
function Label({ text, reduce }: { text: string; reduce: boolean }) {
  const opacity = useMotionValue(1)
  const filter = useTransform(opacity, (o) => (o > 0.98 ? "none" : `blur(${((1 - clamp(o)) * 2).toFixed(2)}px)`))
  return (
    <motion.span
      className="absolute inset-x-0 top-0 text-center leading-5 whitespace-nowrap"
      style={{ opacity, filter }}
      initial={reduce ? false : { y: LINE, opacity: 0 }}
      animate={{ y: 0, opacity: 1, transition: reduce ? { duration: 0 } : FADE }}
      exit={{ y: -LINE, opacity: 0, transition: reduce ? { duration: 0 } : { y: LEAVE, opacity: LEAVE_FADE } }}
    >
      {text}
    </motion.span>
  )
}

type FaceProps = {
  i: number
  face: string
  fan: MotionValue<number>
  aside: MotionValue<number>
  trip: MotionValue<number>
  grow: MotionValue<number>
  front: () => { x: number; y: number } | null
}

/** One picture of the stack, cut where the one in front overlaps it, so the ring gap moves with them. */
function Face({ i, face, fan, aside, trip, grow, front }: FaceProps) {
  const x = useTransform([fan, aside], ([f, a]: number[]) => (i * f + a) * STEP)
  const maskImage = useTransform([fan, aside, trip, grow], ([f, a]: number[]) => {
    const own = (i * f + a) * STEP
    const over = i === 0 ? front() : { x: own - f * STEP, y: 0 }
    if (!over) return "none"
    const cx = (over.x - own + SIZE / 2).toFixed(2)
    const cy = (over.y + SIZE / 2).toFixed(2)
    return `radial-gradient(circle 14px at ${cx}px ${cy}px, transparent 13.5px, #000 14px)`
  })
  return (
    <motion.span
      aria-hidden
      className="absolute top-0 left-0 size-6 rounded-full"
      style={{ x, maskImage, WebkitMaskImage: maskImage, background: face }}
    />
  )
}

const FADED = "linear-gradient(180deg, transparent 0, #000 18%, #000 82%, transparent 100%)"

/** The count on digit drums. Higher places wait 45 ms each, so a carry ripples left. */
function Count({ value, reduce }: { value: number; reduce: boolean }) {
  const chars = [...value.toLocaleString("en-US")]
  const places = chars.map((_, i) => chars.slice(i + 1).filter((c) => c !== ",").length)
  return (
    <span aria-hidden className="inline-flex font-semibold text-foreground tabular-nums">
      {chars.map((c, i) =>
        c === "," ? (
          <span key={`c${chars.length - i}`} className="inline-block w-[.3em] text-center leading-5">
            ,
          </span>
        ) : (
          <span
            key={places[i]}
            className="inline-block h-5 w-[.62em] overflow-hidden"
            style={{ maskImage: FADED, WebkitMaskImage: FADED }}
          >
            <motion.span
              className="block"
              initial={false}
              animate={{ y: -Number(c) * LINE }}
              transition={reduce ? { duration: 0 } : { ...DIGIT, delay: places[i] * 0.045 }}
            >
              {"0123456789".split("").map((d) => (
                <span key={d} className="block h-5 text-center leading-5">
                  {d}
                </span>
              ))}
            </motion.span>
          </span>
        ),
      )}
    </span>
  )
}
