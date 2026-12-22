"use client"

// Rebuilt from Swipe Deck by DesignBookmark (https://designbookmark.com/motion/swipe-deck).
import { useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type Ref } from "react"
import { useAnimationFrame, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type SwipeDeckItem = {
  /** Unique in the deck. */
  id: string
  title: string
  /** Cover image. Decorative: the title names the card. */
  image: string
  /** Short figure across from the title, such as a price. */
  value?: string
  /** Line under the title. */
  meta?: string
  tags?: string[]
}

export type SwipeDirection = "left" | "right"

export type SwipeDeckHandle = {
  /** Throws the top card, for buttons next to the deck. */
  swipe: (direction: SwipeDirection) => void
  /** Brings the last thrown card back on top. */
  undo: () => void
}

export type SwipeDeckProps = {
  /** The cards, top one first. Four or more look best. A thrown card goes to the back. */
  items: SwipeDeckItem[]
  /** Called when a card is thrown. */
  onSwipe?: (item: SwipeDeckItem, direction: SwipeDirection) => void
  /** Called when a card is brought back, with the way it had gone. */
  onUndo?: (item: SwipeDeckItem, direction: SwipeDirection) => void
  /** Stamp on a card that goes right. */
  rightLabel?: string
  /** Stamp on a card that goes left. */
  leftLabel?: string
  /** Px of drag that count as a decision. A fast flick counts sooner. */
  threshold?: number
  /** Accessible name of the deck. */
  label?: string
  /** Card surface. Defaults to a grey for each theme. */
  cardColor?: string
  /** Title and value; the smaller text is a softer version of it. Defaults to the theme's foreground. */
  textColor?: string
  /** Right stamp and its text. */
  rightColor?: string
  rightTextColor?: string
  /** Left stamp and its text. Defaults to the theme's foreground on its background. */
  leftColor?: string
  leftTextColor?: string
  ref?: Ref<SwipeDeckHandle>
  className?: string
}

type Spring = { x: number; v: number; to: number; k: number; c: number }
type Preset = readonly [number, number]
const spring = (x: number, [k, c]: Preset): Spring => ({ x, v: 0, to: x, k, c })
const tune = (s: Spring, [k, c]: Preset) => {
  s.k = k
  s.c = c
}
const rest = (s: Spring) => {
  s.x = s.v = s.to = 0
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

// Springs from the reference: "stiffness damping".
const DRAG = [900, 50] as const
const RETURN = [280, 16] as const
const DEPTH = [260, 22] as const
const FLY = [70, 17] as const // damped enough to keep going instead of swinging back
const BACK = [260, 24] as const // an undone card gliding in
const FLIGHT = 0.42 // s until a thrown card goes to the back
const FLICK = 700 // px/s
const UNDO_FROM = 420 // px

type Card = {
  x: Spring
  y: Spring
  /** Place in the deck: 0 on top. */
  d: Spring
  /** Held by the top half it tilts one way, by the bottom half the other. */
  tilt: 1 | -1
  /** Seconds of flight left. */
  fly: number
}
const newCard = (depth: number): Card => ({ x: spring(0, DRAG), y: spring(0, DRAG), d: spring(depth, DEPTH), tilt: 1, fly: 0 })

const place = (x: number, y: number, depth: number, tilt: number): CSSProperties => {
  const d = Math.min(depth, 3)
  return {
    transform: `translate(${x}px, ${y + d * 16}px) rotate(${x * 0.065 * tilt}deg) scale(${1 - d * 0.055})`,
    opacity: clamp(3.6 - depth, 0, 1),
    // No shadow, so each card behind is a step darker. That is what separates them.
    filter: depth > 0.01 ? `brightness(calc(1 - ${d} * var(--step)))` : "",
  }
}

/**
 * A deck of cards to throw left or right. The top card tilts around the point you grab it by, the
 * ones behind rise as you drag, and a thrown card goes to the back. Arrow keys throw, Backspace undoes.
 */
export function SwipeDeck({
  items,
  onSwipe,
  onUndo,
  rightLabel = "Save",
  leftLabel = "Skip",
  threshold = 110,
  label = "Cards",
  cardColor,
  textColor,
  rightColor = "#34d17a",
  rightTextColor = "#000000",
  leftColor,
  leftTextColor,
  ref,
  className,
}: SwipeDeckProps) {
  const reduce = useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const els = useRef(new Map<string, HTMLElement>())
  const cards = useRef(new Map<string, Card>())
  const order = useRef<string[]>([])
  const history = useRef<{ id: string; dir: 1 | -1 }[]>([])
  const drag = useRef<{ id: string; pointer: number; zoom: number; x0: number; y0: number; lx: number; ly: number; lt: number; vx: number; vy: number } | null>(null)
  const [top, setTop] = useState(items[0]?.id)
  const [holding, setHolding] = useState(false)

  // New items join at the back, removed ones leave.
  const ids = items.map((i) => i.id).join("\n")
  useLayoutEffect(() => {
    const now = ids ? ids.split("\n") : []
    order.current = [...order.current.filter((id) => now.includes(id)), ...now.filter((id) => !order.current.includes(id))]
    for (const id of cards.current.keys()) if (!now.includes(id)) cards.current.delete(id)
    history.current = history.current.filter((h) => now.includes(h.id))
    if (drag.current && !now.includes(drag.current.id)) drag.current = null
    order.current.forEach((id, i) => {
      if (!cards.current.has(id)) cards.current.set(id, newCard(i))
    })
    setTop(order.current[0])
  }, [ids])

  /** How far the cards behind have risen for the top one, 0 to 1. */
  const rise = (c: Card) => clamp(Math.abs(c.x.x) / (threshold * 1.6), 0, 1)
  const find = (id: string) => items.find((i) => i.id === id)

  const fling = (dir: 1 | -1, vx = 0, vy = 0) => {
    const id = order.current[0]
    const c = cards.current.get(id)
    if (!c || c.fly > 0) return
    drag.current = null
    setHolding(false)
    // Keep the rise of the cards behind, or they would drop back a level as the top card leaves.
    const p = rise(c)
    cards.current.forEach((o) => {
      if (o !== c && o.fly <= 0) o.d.x = Math.max(0, o.d.x - p)
    })
    c.fly = FLIGHT
    tune(c.x, FLY)
    tune(c.y, FLY)
    c.x.v = dir * Math.max(Math.abs(vx), 1500)
    c.x.to = dir * Math.max(innerWidth / 2 + 360, Math.abs(c.x.x) + 420) // always ahead of it
    c.y.to = c.y.x + clamp(vy * 0.2, -120, 120)
    // The next card is on top right away.
    order.current = [...order.current.slice(1), id]
    history.current = [...history.current.slice(-49), { id, dir }]
    setTop(order.current[0])
    const item = find(id)
    if (item) onSwipe?.(item, dir > 0 ? "right" : "left")
  }

  const undo = () => {
    const last = history.current[history.current.length - 1]
    const c = last && cards.current.get(last.id)
    if (!c || drag.current) return
    history.current = history.current.slice(0, -1)
    const flying = c.fly > 0
    c.fly = 0
    if (!flying) {
      // Come in the way it left: from the side, rising out of the dark.
      rest(c.y)
      c.x.x = last.dir * UNDO_FROM
      c.x.v = 0
      c.d.x = 3.6
      c.d.v = 0
    }
    tune(c.x, BACK)
    tune(c.y, BACK)
    c.x.to = c.y.to = 0
    // The others start risen, as if this card had been dragged that far.
    const p = rise(c)
    cards.current.forEach((o) => {
      if (o !== c && o.fly <= 0) o.d.x += p
    })
    order.current = [last.id, ...order.current.filter((id) => id !== last.id)]
    setTop(last.id)
    const item = find(last.id)
    if (item) onUndo?.(item, last.dir > 0 ? "right" : "left")
  }

  useImperativeHandle(ref, () => ({ swipe: (d) => fling(d === "right" ? 1 : -1), undo }))

  useAnimationFrame((_, delta) => {
    const frame = Math.min(delta / 1000, 1 / 30)
    const dt = frame / 4
    const step = (s: Spring) => {
      if (reduce) {
        s.x = s.to
        s.v = 0
        return
      }
      s.v += (s.k * (s.to - s.x) - s.c * s.v) * dt
      s.x += s.v * dt
    }
    const list = order.current
    list.forEach((id, i) => {
      const c = cards.current.get(id)
      if (!c) return
      c.d.to = i
      if (c.fly > 0 && ((c.fly -= frame) <= 0 || reduce)) {
        c.fly = 0
        rest(c.x)
        rest(c.y)
        tune(c.x, DRAG)
        tune(c.y, DRAG)
        c.d.x = list.length + 0.5 // comes in from deeper than the last card
      }
      for (let k = 0; k < 4; k++) {
        step(c.x)
        step(c.y)
        step(c.d)
      }
    })
    const first = cards.current.get(list[0])
    const p = first && first.fly <= 0 ? rise(first) : 0
    list.forEach((id, i) => {
      const c = cards.current.get(id)
      const el = els.current.get(id)
      if (!c || !el) return
      const free = c === first || c.fly > 0
      Object.assign(el.style, place(c.x.x, c.y.x, Math.max(0, c.d.x - (free ? 0 : p)), c.tilt))
      el.style.zIndex = String(c.fly > 0 ? 50 : 40 - i)
      const [right, left] = el.querySelectorAll<HTMLElement>("[data-stamp]")
      right.style.opacity = String(free ? clamp(c.x.x / threshold, 0, 1) : 0)
      left.style.opacity = String(free ? clamp(-c.x.x / threshold, 0, 1) : 0)
    })
  })

  const down = (e: PointerEvent<HTMLElement>, id: string) => {
    const c = cards.current.get(id)
    const deck = root.current
    if (!c || !deck || drag.current || e.button !== 0 || id !== order.current[0] || c.fly > 0) return
    const zoom = deck.getBoundingClientRect().width / deck.offsetWidth || 1
    const r = e.currentTarget.getBoundingClientRect()
    // Caught on its way home, a card keeps the tilt it has.
    if (Math.abs(c.x.x) < 2) c.tilt = e.clientY < r.top + r.height / 2 ? 1 : -1
    tune(c.x, DRAG)
    tune(c.y, DRAG)
    c.x.to = c.x.x
    c.y.to = c.y.x
    drag.current = {
      id,
      pointer: e.pointerId,
      zoom,
      x0: e.clientX / zoom - c.x.x,
      y0: e.clientY / zoom - c.y.x / 0.6,
      lx: e.clientX,
      ly: e.clientY,
      lt: performance.now(),
      vx: 0,
      vy: 0,
    }
    if (e.nativeEvent.isTrusted) e.currentTarget.setPointerCapture(e.pointerId)
    setHolding(true)
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    const c = d && cards.current.get(d.id)
    if (!d || !c || e.pointerId !== d.pointer) return
    const now = performance.now()
    const dt = Math.max(1, now - d.lt) / 1000
    d.vx = d.vx * 0.5 + ((e.clientX - d.lx) / d.zoom / dt) * 0.5
    d.vy = d.vy * 0.5 + ((e.clientY - d.ly) / d.zoom / dt) * 0.5
    d.lx = e.clientX
    d.ly = e.clientY
    d.lt = now
    c.x.to = e.clientX / d.zoom - d.x0
    c.y.to = (e.clientY / d.zoom - d.y0) * 0.6
  }
  const up = (e: PointerEvent) => {
    const d = drag.current
    const c = d && cards.current.get(d.id)
    if (!d || !c || e.pointerId !== d.pointer) return
    drag.current = null
    setHolding(false)
    const x = c.x.to
    // Held still before letting go, it is not a flick.
    const still = performance.now() - d.lt > 100
    const vx = still ? 0 : d.vx
    const vy = still ? 0 : d.vy
    let dir = 0
    if (e.type !== "pointercancel") {
      if (Math.abs(x) > threshold) dir = Math.sign(x)
      else if (Math.abs(vx) > FLICK && Math.sign(vx) === Math.sign(x || vx)) dir = Math.sign(vx)
    }
    if (dir) return fling(dir as 1 | -1, vx, vy)
    tune(c.x, RETURN)
    tune(c.y, RETURN)
    c.x.to = c.y.to = 0
  }
  const keys = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === "ArrowLeft") fling(-1)
    else if (e.key === "ArrowRight") fling(1)
    else if (e.key === "Backspace") undo()
    else return
    e.preventDefault()
  }

  const stamp = "pointer-events-none absolute top-[22px] rounded-full px-3 py-1.5 text-[13px] leading-normal font-semibold tracking-[.06em] uppercase"
  const topItem = items.find((i) => i.id === top)

  return (
    <div
      ref={root}
      role="group"
      aria-roledescription="card deck"
      aria-label={`${label}. Right arrow: ${rightLabel}. Left arrow: ${leftLabel}. Backspace: undo.`}
      tabIndex={0}
      onKeyDown={keys}
      className={cn(
        "relative isolate [--step:.07] dark:[--step:.22] h-[296px] w-64 rounded-[28px] text-foreground select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current",
        className,
      )}
      style={{ color: textColor }}
    >
      {items.map((item, i) => (
        <article
          key={item.id}
          ref={(el) => {
            if (el) els.current.set(item.id, el)
            else els.current.delete(item.id)
          }}
          aria-hidden={item.id !== top || undefined}
          data-top={item.id === top || undefined}
          onPointerDown={(e) => down(e, item.id)}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          className={cn(
            "absolute inset-0 flex touch-none flex-col rounded-[28px] bg-muted p-3 will-change-transform",
            holding && item.id === top ? "cursor-grabbing" : "cursor-grab",
          )}
          style={{ backgroundColor: cardColor, zIndex: 40 - i, ...place(0, 0, i, 1) }}
        >
          <div className="min-h-0 flex-1 rounded-[18px] bg-cover bg-center" style={{ backgroundImage: `url(${JSON.stringify(item.image)})` }} />
          <div className="px-1.5 pt-3.5 pb-2">
            <div className="flex items-baseline justify-between gap-3 leading-tight font-semibold">
              <span className="truncate text-base tracking-[-0.01em]">{item.title}</span>
              {item.value && <span className="shrink-0 text-sm tabular-nums">{item.value}</span>}
            </div>
            {item.meta && <div className="mt-[3px] truncate text-xs leading-tight opacity-60">{item.meta}</div>}
            {item.tags && (
              <div className="mt-3 flex gap-1.5 text-xs leading-tight font-medium">
                {item.tags.map((tag) => (
                  <span key={tag} className="rounded-full bg-current/9 px-[9px] py-[5px] whitespace-nowrap">
                    <span className="opacity-70">{tag}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
          <span aria-hidden data-stamp className={cn(stamp, "left-[22px] -rotate-10")} style={{ background: rightColor, color: rightTextColor, opacity: 0 }}>
            {rightLabel}
          </span>
          <span
            aria-hidden
            data-stamp
            className={cn(stamp, "right-[22px] rotate-10 bg-foreground text-background")}
            style={{ backgroundColor: leftColor, color: leftTextColor, opacity: 0 }}
          >
            {leftLabel}
          </span>
        </article>
      ))}
      <span role="status" className="sr-only">
        {topItem ? [topItem.title, topItem.meta, topItem.value].filter(Boolean).join(", ") : ""}
      </span>
    </div>
  )
}
