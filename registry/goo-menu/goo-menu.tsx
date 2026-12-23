"use client"

// Rebuilt from Goo Menu by DesignBookmark (https://designbookmark.com/motion/goo-menu).
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react"
import { useAnimationFrame, useReducedMotion } from "motion/react"
import { Plus } from "lucide-react"
import { cn } from "@/lib/utils"

export type GooMenuAction = {
  /** Name of the action, shown over the bubble on hover. */
  label: string
  /** Icon, drawn at 20px. */
  icon: ReactNode
  /** What the button says afterwards. Defaults to the label. */
  message?: string
  onSelect?: () => void
}

export type GooMenuProps = {
  /** Three to five work best. */
  actions: GooMenuAction[]
  /** Side the bubbles pour out to. */
  direction?: "up" | "down" | "left" | "right"
  /** Distance from the button to the bubbles, in px. */
  radius?: number
  /** How long the message stays, in ms. */
  messageDuration?: number
  /** Controlled state. Leave out to let the menu keep it. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Accessible name of the button. */
  label?: string
  /** Colour of the goo. Defaults to a grey for each theme. */
  color?: string
  /** Icons and message. Defaults to the theme's foreground. */
  iconColor?: string
  className?: string
}

type Spring = { x: number; v: number; to: number; k: number; c: number }
type Point = { x: number; y: number }
const spring = (x: number, k = 400, c = 30): Spring => ({ x, v: 0, to: x, k, c })
const tune = (s: Spring, [k, c]: readonly [number, number]) => {
  s.k = k
  s.c = c
}

// Springs from the reference: "stiffness damping".
const OUT = [230, 15] as const // bubbles pouring out
const IN = [520, 34] as const // and coming back
const DRAG = [900, 50] as const
const RELEASE = [300, 12] as const // wobble home after a drag
const GROW = [300, 14] as const // bubble size on open
const SHRINK = [420, 30] as const
const HOVER = [500, 18] as const
const PILL = [260, 17] as const // + into the message
const UNPILL = [320, 22] as const
const STAGGER = 45
const MAIN = 64
const BUBBLE = 48

type Bubble = {
  x: Spring
  y: Spring
  s: Spring
  /** Next flight and the seconds left before it starts. */
  next: { wait: number; to: Point; spring: readonly [number, number] } | null
  drag: { id: number; x: number; y: number; live: boolean } | null
}
const bubble = (): Bubble => ({ x: spring(0), y: spring(0), s: spring(0.5, 420, 22), next: null, drag: null })

/** Rubber band: a pull of r px moves the bubble less and less, up to 70px. */
const band = (r: number, d = 70) => d * (1 - 1 / ((r * 0.55) / d + 1))

/** Angles over the button. Four use the reference's own; any other number is spread evenly. */
const angles = (n: number) =>
  n === 4 ? [-160, -117, -63, -20] : n === 1 ? [-90] : Array.from({ length: n }, (_, i) => -160 + (140 / (n - 1)) * i)

const spots = (n: number, radius: number, direction: NonNullable<GooMenuProps["direction"]>): Point[] =>
  angles(n).map((deg) => {
    const x = Math.cos((deg * Math.PI) / 180) * radius
    const y = Math.sin((deg * Math.PI) / 180) * radius
    if (direction === "down") return { x, y: -y }
    if (direction === "right") return { x: -y, y: x }
    if (direction === "left") return { x: y, y: x }
    return { x, y }
  })

/**
 * A + button that pours out liquid bubbles. They peel off like drops, stretch as they
 * fly and wobble when you pull one. Pick one and everything runs back in while the +
 * spreads into a message.
 */
export function GooMenu({
  actions,
  direction = "up",
  radius = 112,
  messageDuration = 2600,
  open: openProp,
  onOpenChange,
  label = "Actions",
  color,
  iconColor,
  className,
}: GooMenuProps) {
  const reduce = useReducedMotion()
  const goo = `goo${useId().replace(/\W/g, "")}`
  const [own, setOwn] = useState(false)
  const open = openProp ?? own
  const [hovered, setHovered] = useState<number | null>(null)
  const [message, setMessage] = useState<{ icon: ReactNode; text: string } | null>(null) // stays while it fades out
  const [showing, setShowing] = useState(false)

  const root = useRef<HTMLDivElement>(null)
  const mainBlob = useRef<HTMLDivElement>(null)
  const mainButton = useRef<HTMLButtonElement>(null)
  const plus = useRef<HTMLSpanElement>(null)
  const messageRef = useRef<HTMLSpanElement>(null)
  const blobs = useRef<(HTMLDivElement | null)[]>([])
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const bubbles = useRef<Bubble[]>([])
  const main = useRef({ s: spring(1, 520, 16), w: spring(MAIN, 300, 20), turn: spring(0, 320, 20) })
  const clock = useRef(0)
  const played = useRef(false)
  const dragged = useRef(false)
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>())
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null)

  const count = actions.length
  const setOpen = (v: boolean) => {
    if (v === open) return
    setOwn(v)
    onOpenChange?.(v)
  }
  const setOpenRef = useRef(setOpen)
  useLayoutEffect(() => {
    setOpenRef.current = setOpen
    while (bubbles.current.length < count) bubbles.current.push(bubble())
    bubbles.current.length = count
  })

  // Send the bubbles out or back, one after another.
  useEffect(() => {
    const m = main.current
    const toggled = played.current !== open
    played.current = open
    m.turn.to = open ? 135 : 0
    if (toggled) m.s.v -= open ? 3 : 1.6
    const home = spots(count, radius, direction)
    bubbles.current.forEach((b, i) => {
      if (open) {
        b.next = { wait: toggled ? (i * STAGGER) / 1000 : 0, to: home[i], spring: OUT }
        b.s.to = 1
        tune(b.s, GROW)
      } else if (toggled) {
        b.next = { wait: ((count - 1 - i) * STAGGER * 0.66) / 1000, to: { x: 0, y: 0 }, spring: IN }
        b.drag = null
        b.s.to = 0.5
        tune(b.s, SHRINK)
      }
    })
    if (!open) setHovered(null)
  }, [open, count, radius, direction])

  useEffect(() => {
    if (!open) return
    const outside = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpenRef.current(false)
    }
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return
      if (root.current?.contains(document.activeElement)) mainButton.current?.focus()
      setOpenRef.current(false)
    }
    document.addEventListener("click", outside)
    addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("click", outside)
      removeEventListener("keydown", escape)
    }
  }, [open])

  useEffect(() => {
    const all = timers.current
    return () => {
      all.forEach(clearTimeout)
      if (hide.current) clearTimeout(hide.current)
    }
  }, [])

  // The pill is as wide as its message, plus 22px on each side.
  useLayoutEffect(() => {
    if (!showing || !messageRef.current) return
    tune(main.current.w, PILL)
    main.current.w.to = messageRef.current.offsetWidth + 44
  }, [showing, message])

  const after = (ms: number, fn: () => void) => {
    const id = setTimeout(() => {
      timers.current.delete(id)
      fn()
    }, ms)
    timers.current.add(id)
  }
  const endMessage = () => {
    if (hide.current) clearTimeout(hide.current)
    hide.current = null
    setShowing(false)
    tune(main.current.w, UNPILL)
    main.current.w.to = MAIN
    main.current.s.v -= 1.5
  }
  const select = (i: number, keyboard: boolean) => {
    const action = actions[i]
    bubbles.current[i].s.v += keyboard ? 0 : 4
    // The bubble is about to hide, so the focus goes back to the button.
    if (root.current?.contains(document.activeElement)) mainButton.current?.focus({ preventScroll: true })
    after(keyboard ? 0 : 80, () => setOpenRef.current(false))
    after(keyboard ? 300 : 320, () => {
      setMessage({ icon: action.icon, text: action.message ?? action.label })
      setShowing(true)
      main.current.s.v -= 2
      if (hide.current) clearTimeout(hide.current)
      hide.current = setTimeout(endMessage, messageDuration)
    })
    action.onSelect?.()
  }

  useAnimationFrame((_, delta) => {
    const m = main.current
    const list = bubbles.current
    const dt = Math.min(delta / 1000, 1 / 30) / 4
    const step = (s: Spring) => {
      if (reduce) {
        s.x = s.to
        s.v = 0
        return
      }
      s.v += (s.k * (s.to - s.x) - s.c * s.v) * dt
      s.x += s.v * dt
    }
    for (let i = 0; i < 4; i++) {
      clock.current += dt
      for (const b of list) {
        if (b.next && ((b.next.wait -= dt) <= 0 || reduce)) {
          tune(b.x, b.next.spring)
          tune(b.y, b.next.spring)
          b.x.to = b.next.to.x
          b.y.to = b.next.to.y
          b.next = null
        }
        step(b.x)
        step(b.y)
        step(b.s)
      }
      step(m.s)
      step(m.w)
      step(m.turn)
    }
    if (!mainBlob.current || !mainButton.current || !plus.current) return
    // Closed and quiet, the button breathes a little.
    const breathe = !open && !showing && !reduce ? Math.sin(clock.current * 2.2) * 0.015 : 0
    const at = `translate(${-m.w.x / 2}px, ${-MAIN / 2}px) scale(${m.s.x + breathe})`
    for (const el of [mainBlob.current, mainButton.current]) {
      el.style.width = `${m.w.x}px`
      el.style.transform = at
    }
    plus.current.style.transform = `rotate(${m.turn.x}deg)`
    list.forEach((b, i) => {
      const blob = blobs.current[i]
      const button = buttons.current[i]
      if (!blob || !button) return
      const to = `translate(${b.x.x - BUBBLE / 2}px, ${b.y.x - BUBBLE / 2}px)`
      // Stretch along the way it flies, thinner across.
      const stretch = 1 + Math.min(Math.hypot(b.x.v, b.y.v) / 2600, 0.32)
      const way = Math.atan2(b.y.v, b.x.v)
      blob.style.transform = `${to} rotate(${way}rad) scale(${b.s.x * stretch}, ${b.s.x / stretch})`
      button.style.transform = `${to} scale(${b.s.x})`
      button.style.opacity = String(Math.max(0, Math.min(1, (Math.hypot(b.x.x, b.y.x) - 18) / 40)))
    })
  })

  const pull = (e: PointerEvent, i: number) => {
    const b = bubbles.current[i]
    const d = b.drag
    if (!d || d.id !== e.pointerId || !root.current) return
    const zoom = root.current.getBoundingClientRect().width / root.current.offsetWidth || 1
    const dx = (e.clientX - d.x) / zoom
    const dy = (e.clientY - d.y) / zoom
    const r = Math.hypot(dx, dy)
    if (!d.live && r > 4) {
      d.live = true
      dragged.current = true
      b.s.to = 1.08
      setHovered(null)
    }
    if (!d.live) return
    const k = band(r) / (r || 1)
    const home = spots(count, radius, direction)[i]
    b.next = null
    tune(b.x, DRAG)
    tune(b.y, DRAG)
    b.x.to = home.x + dx * k
    b.y.to = home.y + dy * k
  }
  const letGo = (e: PointerEvent, i: number) => {
    const b = bubbles.current[i]
    const d = b.drag
    if (!d || d.id !== e.pointerId) return
    b.drag = null
    b.s.to = 1
    if (!d.live) return
    const home = spots(count, radius, direction)[i]
    tune(b.x, RELEASE)
    tune(b.y, RELEASE)
    b.x.to = home.x
    b.y.to = home.y
  }
  const arrows = (e: KeyboardEvent) => {
    if (!open || !count) return
    const now = buttons.current.indexOf(document.activeElement as HTMLButtonElement)
    const to = {
      ArrowRight: now + 1,
      ArrowDown: now + 1,
      ArrowLeft: now < 0 ? count - 1 : now - 1,
      ArrowUp: now < 0 ? count - 1 : now - 1,
      Home: 0,
      End: count - 1,
    }[e.key]
    if (to === undefined) return
    e.preventDefault()
    buttons.current[(to + count) % count]?.focus()
  }

  const blob = "absolute rounded-full bg-[var(--goo)] will-change-transform"
  // The filtered box: far on the side the bubbles go, near on the other, so it adds no scroll room.
  const far = radius + 98
  const near = 70
  const box = {
    left: direction === "right" ? near : far,
    right: direction === "left" ? near : far,
    top: direction === "down" ? near : far,
    bottom: direction === "up" ? near : far,
  }

  return (
    <div
      ref={root}
      onKeyDown={arrows}
      className={cn("relative isolate size-16 text-foreground [--goo:#e6e5e2] select-none dark:[--goo:#2c2c2c]", className)}
      style={{ "--goo": color, color: iconColor } as CSSProperties}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute"
        style={{
          left: MAIN / 2 - box.left,
          top: MAIN / 2 - box.top,
          width: box.left + box.right,
          height: box.top + box.bottom,
          filter: `url(#${goo})`,
        }}
      >
        {actions.map((a, i) => (
          <div
            key={a.label}
            ref={(el) => {
              blobs.current[i] = el
            }}
            className={cn(blob, "size-12")}
            style={{ left: box.left, top: box.top, transform: "translate(-50%, -50%) scale(.5)" }}
          />
        ))}
        <div ref={mainBlob} className={cn(blob, "h-16")} style={{ left: box.left, top: box.top, width: MAIN, transform: "translate(-50%, -50%)" }} />
      </div>

      <button
        ref={mainButton}
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => {
          if (showing) endMessage()
          setOpen(!open)
        }}
        className="absolute top-1/2 left-1/2 z-10 h-16 cursor-pointer touch-manipulation overflow-hidden rounded-full [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
        style={{ width: MAIN, transform: "translate(-50%, -50%)" }}
      >
        <span className={cn("absolute top-1/2 left-1/2 size-[22px] -translate-1/2 transition-opacity duration-200", showing && "opacity-0")}>
          <span ref={plus} className="block">
            <Plus className="size-[22px]" strokeWidth={2.2} />
          </span>
        </span>
        <span ref={messageRef} className="absolute top-1/2 left-1/2 -translate-1/2">
          <span
            className={cn(
              "flex items-center gap-2 text-base leading-none font-medium tracking-[-0.01em] whitespace-nowrap [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:[stroke-width:1.8]",
              showing
                ? "[transition:opacity_.35s_.08s,filter_.35s_.08s,transform_.5s_cubic-bezier(.16,1,.3,1)_.08s]"
                : "[transform:translateY(6px)] opacity-0 blur-[4px] [transition:opacity_.15s,filter_.15s,transform_.2s]",
              "motion-reduce:transition-none",
            )}
          >
            {message?.icon}
            {message && <span>{message.text}</span>}
          </span>
        </span>
      </button>

      {actions.map((a, i) => (
        <button
          key={a.label}
          ref={(el) => {
            buttons.current[i] = el
          }}
          type="button"
          aria-label={a.label}
          aria-hidden={!open || undefined}
          tabIndex={open ? 0 : -1}
          onPointerEnter={() => {
            if (!open || bubbles.current[i].drag?.live) return
            setHovered(i)
            bubbles.current[i].s.to = 1.14
            tune(bubbles.current[i].s, HOVER)
          }}
          onPointerLeave={() => {
            setHovered(null)
            if (open && !bubbles.current[i].drag) bubbles.current[i].s.to = 1
          }}
          onPointerDown={(e) => {
            if (!open || e.button !== 0) return
            dragged.current = false
            bubbles.current[i].drag = { id: e.pointerId, x: e.clientX, y: e.clientY, live: false }
            bubbles.current[i].s.to = 0.92
            if (e.nativeEvent.isTrusted) e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => pull(e, i)}
          onPointerUp={(e) => letGo(e, i)}
          onPointerCancel={(e) => letGo(e, i)}
          onClick={(e) => {
            // The click that ends a drag picks nothing.
            if (open && !(dragged.current && e.detail)) select(i, e.detail === 0)
            dragged.current = false
          }}
          className={cn(
            "group absolute top-1/2 left-1/2 grid size-12 cursor-pointer touch-none place-items-center rounded-full [-webkit-tap-highlight-color:transparent] [&>svg]:size-5 [&>svg]:[stroke-width:1.8]",
            "focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current",
            !open && "pointer-events-none",
          )}
          style={{ opacity: 0, transform: "translate(-50%, -50%) scale(.5)" }}
        >
          {a.icon}
          <span
            className={cn(
              "pointer-events-none absolute bottom-[calc(100%+10px)] left-1/2 rounded-full bg-muted px-[9px] py-[5px] text-xs leading-none font-medium whitespace-nowrap text-foreground",
              "[transform:translate(-50%,4px)_scale(.9)] opacity-0 [transition:opacity_.15s,transform_.25s_cubic-bezier(.34,1.56,.64,1)] motion-reduce:transition-none",
              "group-focus-visible:[transform:translate(-50%,0)] group-focus-visible:opacity-100",
              hovered === i && "[transform:translate(-50%,0)] opacity-100",
            )}
          >
            {a.label}
          </span>
        </button>
      ))}

      <span role="status" className="sr-only">
        {showing ? message?.text : ""}
      </span>
      <svg width="0" height="0" className="absolute" aria-hidden>
        <filter id={goo} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="10" result="blur" />
          <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" result="goo" />
          <feComposite in="SourceGraphic" in2="goo" operator="atop" />
        </filter>
      </svg>
    </div>
  )
}
