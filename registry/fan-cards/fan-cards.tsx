"use client"

// Rebuilt from Fan Cards by DesignBookmark (https://designbookmark.com/motion/fan-cards).
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"

export type FanCard = {
  /** Heavy line under the picture. */
  title: string
  /** Quiet line under the title. */
  note?: string
  /** Picture, as any CSS background: a gradient or `url(/me.webp) center/cover`. */
  art: string
}

export type FanCardsProps = {
  /** The hand, left to right. Three is the sweet spot; more share the same width. */
  cards: FanCard[]
  /** Controlled fan. Leave out to open on hover and keyboard focus. */
  open?: boolean
  /** Controlled lifted card, or null for none. Leave out to follow the pointer and the focus. */
  active?: number | null
  /** Controlled front card: the one on top of the closed stack. */
  front?: number
  /** Front card to start with. Defaults to the middle one. */
  defaultFront?: number
  /** Called when a card is picked. It hops, and stays on top when the fan closes. */
  onPick?: (index: number) => void
  /** Surface of the cards. Defaults to the theme's muted tone. */
  cardColor?: string
  /** Gap cut around each card. Match it to what is behind the fan; defaults to the page background. */
  gapColor?: string
  className?: string
}

// Springs from the reference.
const FAN = { type: "spring", stiffness: 220, damping: 18 } as const
const LIFT = { type: "spring", stiffness: 420, damping: 20 } as const
const SCALE = { type: "spring", stiffness: 420, damping: 22 } as const
const WIDTH = 380 // the open fan
const SPREAD = 78
const TONES = [3, 0, 6] // % of foreground mixed into the surface, so neighbours differ

/**
 * A few cards in a stack. Reach for it and they fan out from the bottom like a hand of
 * cards; the one under the pointer lifts and comes to the front.
 */
export function FanCards({
  cards,
  open,
  active,
  front,
  defaultFront,
  onPick,
  cardColor,
  gapColor,
  className,
}: FanCardsProps) {
  const reduce = !!useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const [inside, setInside] = useState(false)
  const [hover, setHover] = useState<number | null>(null)
  const [focus, setFocus] = useState<number | null>(null)
  const [own, setOwn] = useState(defaultFront ?? Math.floor((cards.length - 1) / 2))
  const [clicks, setClicks] = useState(0)
  const opening = useRef(false) // the tap that opens the fan does not pick a card

  const top = front ?? own
  const isOpen = open ?? (inside || focus !== null)
  const hot = active !== undefined ? active : isOpen ? (hover ?? focus) : null

  const fan = useMotionValue(isOpen ? 1 : 0)
  useEffect(() => {
    const run = animate(fan, isOpen ? 1 : 0, reduce ? { duration: 0 } : FAN)
    return () => run.stop()
  }, [fan, isOpen, reduce])

  // Shrink the whole hand where the open fan does not fit.
  const fit = useMotionValue(1)
  useEffect(() => {
    const el = root.current
    if (!el) return
    const ro = new ResizeObserver(() => fit.set(Math.min(1, el.offsetWidth / WIDTH)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [fit])

  // Touch has no hover to end: a tap elsewhere closes the fan.
  useEffect(() => {
    if (!inside) return
    const away = (e: globalThis.PointerEvent) => {
      if (root.current?.contains(e.target as Node)) return
      setInside(false)
      setHover(null)
    }
    addEventListener("pointerdown", away)
    return () => removeEventListener("pointerdown", away)
  }, [inside])

  const leave = (e: PointerEvent) => {
    if (e.pointerType === "touch") return
    setInside(false)
    setHover(null)
  }

  const pick = (i: number) => {
    if (opening.current) {
      opening.current = false
      return
    }
    setOwn(i)
    setClicks((n) => n + 1)
    onPick?.(i)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") return setFocus(null)
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0
    if (!by) return
    e.preventDefault()
    const buttons = [...e.currentTarget.querySelectorAll("button")]
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const to = Math.max(0, Math.min(buttons.length - 1, at + by))
    buttons[to]?.focus()
    setFocus(to) // also when it was closed with Escape and the focus did not move
  }

  return (
    <div ref={root} className={cn("relative h-[236px] w-full text-foreground", className)}>
      <motion.div
        role="group"
        className="absolute top-1/2 left-1/2 -mt-[92px] -ml-[75px] h-[196px] w-[150px]"
        style={{ scale: fit }}
        onPointerEnter={(e) => e.pointerType !== "touch" && setInside(true)}
        onPointerLeave={leave}
        onPointerDown={(e) => {
          opening.current = e.pointerType === "touch" && !isOpen
          if (e.pointerType === "touch") setInside(true)
        }}
        onKeyDown={(e) => {
          opening.current = false
          onKeyDown(e)
        }}
      >
        {cards.map((card, i) => (
          <Card
            key={i}
            card={card}
            from={i - (cards.length - 1) / 2}
            share={cards.length > 3 ? 2 / (cards.length - 1) : 1}
            fan={fan}
            hot={hot === i}
            picked={top === i}
            hop={top === i ? clicks + 1 : 0}
            z={hot === i ? cards.length + 10 : cards.length - Math.abs(i - top)}
            surface={`color-mix(in srgb, ${cardColor ?? "var(--muted)"}, var(--foreground) ${TONES[i % 3]}%)`}
            gap={gapColor ?? "var(--background)"}
            reduce={reduce}
            onHover={() => setHover(i)}
            onFocus={(visible) => setFocus(visible ? i : null)}
            onBlur={() => setFocus(null)}
            onPick={() => pick(i)}
          />
        ))}
      </motion.div>
    </div>
  )
}

type CardProps = {
  card: FanCard
  from: number // places from the middle
  share: number // how much of the three-card spread one place gets
  fan: MotionValue<number>
  hot: boolean
  picked: boolean
  hop: number
  z: number
  surface: string
  gap: string
  reduce: boolean
  onHover: () => void
  onFocus: (visible: boolean) => void
  onBlur: () => void
  onPick: () => void
}

function Card({ card, from, share, fan, hot, picked, hop, z, surface, gap, reduce, onHover, onFocus, onBlur, onPick }: CardProps) {
  const lift = useMotionValue(hot ? -22 : 0)
  const scale = useMotionValue(hot ? 1.06 : 1)
  const seen = useRef(hop)

  useEffect(() => {
    animate(lift, hot ? -22 : 0, reduce ? { duration: 0 } : LIFT)
    animate(scale, hot ? 1.06 : 1, reduce ? { duration: 0 } : SCALE)
  }, [hot, lift, scale, reduce])

  // Picking a card kicks its lift spring upwards.
  useEffect(() => {
    if (seen.current === hop) return
    seen.current = hop
    if (hop && !reduce) animate(lift, hot ? -22 : 0, { ...LIFT, velocity: -260 })
  }, [hop, hot, lift, reduce])

  const d = from * share
  const x = useTransform(fan, (f) => from * 6 + f * (d * SPREAD - from * 6))
  const y = useTransform(fan, (f) => Math.abs(d) * f * 12)
  const rotate = useTransform(fan, (f) => d * (3 + f * 9))
  // The lift is straight up on the page, so undo the card's own turn.
  const liftX = useTransform([lift, rotate], ([l, r]: number[]) => l * Math.sin((r * Math.PI) / 180))
  const liftY = useTransform([lift, rotate], ([l, r]: number[]) => l * Math.cos((r * Math.PI) / 180))

  return (
    // The button stays put while its face lifts, so the pointer never falls off the bottom edge.
    <motion.button
      type="button"
      aria-pressed={picked}
      onPointerEnter={onHover}
      onFocus={(e) => onFocus(e.currentTarget.matches(":focus-visible"))}
      onBlur={onBlur}
      onClick={onPick}
      className="group absolute inset-0 origin-bottom cursor-pointer rounded-[22px] text-left outline-none"
      style={{ x, y, rotate, zIndex: z }}
    >
      <motion.span
        className="flex size-full origin-bottom flex-col rounded-[22px] p-2 [transition:scale_.22s_cubic-bezier(.23,1,.32,1)] group-focus-visible:outline-2 group-focus-visible:outline-offset-[3px] group-focus-visible:outline-foreground/80 group-active:[scale:.97] motion-reduce:group-active:[scale:1]"
        style={{ x: liftX, y: liftY, scale, background: surface, boxShadow: `0 0 0 3px ${gap}` }}
      >
        <span className="w-full flex-1 rounded-[14px]" style={{ background: card.art }} />
        <span className="block truncate px-1.5 pt-2.5 text-[15px] leading-tight font-semibold tracking-[-0.01em]">{card.title}</span>
        <span className="block truncate px-1.5 pt-0.5 pb-1 text-[12px] leading-[1.35] text-muted-foreground">{card.note}</span>
      </motion.span>
    </motion.button>
  )
}
