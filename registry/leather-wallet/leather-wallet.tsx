"use client"

// Rebuilt from a card wallet by Chánh Đại (https://x.com/iamncdai/status/2117279668240044542). Only the video was used.
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { AnimatePresence, animate, motion, useMotionTemplate, useMotionValue, useReducedMotion } from "motion/react"
import { ArrowRight } from "lucide-react"
import { cn } from "@/lib/utils"

export type WalletCard = {
  id: string
  name: string
  /** Last digits of the number. */
  digits: string
  balance: string
  color: string
  icon?: ReactNode
  /** The last few payments, newest first. Three fit. */
  activity?: { label: string; amount: string }[]
}

export type LeatherWalletProps = {
  /** From the back of the wallet to the front. */
  cards: WalletCard[]
  /** The card that is pulled out. Leave it out and a press or a pull does it. */
  value?: string | null
  /** Called with the card that comes out, or null when it goes back. */
  onValueChange?: (id: string | null) => void
  /** Shows the tops of the cards. A press on the leather tucks them in. */
  open?: boolean
  /** Called when the cards are tucked in or come out. */
  onOpenChange?: (open: boolean) => void
  /** What is stamped on the leather. */
  brand?: ReactNode
  /** How much of each card looks out, in em. */
  peek?: number
  /** How rough the leather is, 0 to 1. */
  grain?: number
  /** The leather. */
  leatherColor?: string
  /** The thread along the edge. */
  stitchColor?: string
  /** The words on the cards. */
  textColor?: string
  className?: string
}

// In em: the wallet is 25.8 wide and 16 high, and a pulled card shows 14.4 above the rim.
const LIFT = 14.4
const SPRING = { type: "spring", stiffness: 300, damping: 29 } as const
const FRONT = "M20 0H121C140 0 143 7 152 17C160 26 169 30 180.5 30S201 26 209 17C218 7 221 0 240 0H341A20 20 0 0 1 361 20V202A22 22 0 0 1 339 224H22A22 22 0 0 1 0 202V20A20 20 0 0 1 20 0Z"
const SEAM = "M10.5 21V198A15 15 0 0 0 25.5 213.5H335.5A15 15 0 0 0 350.5 198V21"

type SlotProps = {
  card: WalletCard
  /** Where its top is, in em. The rim is 0 and up is less. */
  rest: number
  lifted: boolean
  hidden: boolean
  delay: number
  shine: number
  onPoint: (on: boolean) => void
  onLift: (on: boolean) => void
}

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

function Slot({ card, rest, lifted, hidden, delay, shine, onPoint, onLift }: SlotProps) {
  const reduce = useStill()
  const y = useMotionValue(0.4)
  const transform = useMotionTemplate`translateY(${y}em)`
  const [pulling, setPulling] = useState(false)
  const [log, setLog] = useState(false)
  const pulled = useRef(false)
  useEffect(() => {
    if (pulling) return
    const run = animate(y, rest, reduce ? { duration: 0 } : { ...SPRING, delay })
    return () => run.stop()
  }, [y, rest, delay, pulling, reduce])

  const grab = (e: PointerEvent<HTMLElement>) => {
    if (e.button || hidden) return
    const id = e.pointerId
    const em = parseFloat(getComputedStyle(e.currentTarget).fontSize)
    const from = { at: e.clientY, y: y.get() }
    let speed = 0
    let last = { at: e.clientY, t: e.timeStamp }
    pulled.current = false
    const move = (p: globalThis.PointerEvent) => {
      if (p.pointerId !== id) return
      if (!pulled.current && Math.abs(p.clientY - from.at) < 6) return
      if (!pulled.current) setPulling(true)
      pulled.current = true
      const to = from.y + (p.clientY - from.at) / em
      // Past the end the card gets heavy
      y.set(to < -LIFT ? -LIFT + (to + LIFT) * 0.25 : Math.min(0.4, to))
      speed = (p.clientY - last.at) / em / Math.max(1, p.timeStamp - last.t)
      last = { at: p.clientY, t: p.timeStamp }
    }
    const end = (p: globalThis.PointerEvent) => {
      if (p.pointerId !== id) return
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", end)
      window.removeEventListener("pointercancel", end)
      if (!pulled.current) return
      setPulling(false)
      const goal = y.get() + speed * 160
      onLift(lifted ? goal < -LIFT * 0.72 : goal < -LIFT * 0.6)
      setTimeout(() => (pulled.current = false))
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", end)
    window.addEventListener("pointercancel", end)
  }

  const rows = card.activity?.slice(0, 3) ?? []
  return (
    <motion.div
      className="absolute top-0 left-[1.1em] h-[15.4em] w-[23.6em] touch-none"
      style={{ transform }}
      onPointerEnter={() => onPoint(true)}
      onPointerLeave={() => onPoint(false)}
      onPointerDown={grab}
    >
      <div
        className="absolute inset-0 overflow-clip rounded-[.85em] shadow-[0_-.1em_.5em_rgb(0_0_0/.2)]"
        style={{ background: `linear-gradient(168deg, color-mix(in oklab, ${card.color}, white 13%) 0%, ${card.color} 42%, color-mix(in oklab, ${card.color}, black 9%) 100%)` }}
      >
        <span aria-hidden className="absolute inset-0 rounded-[inherit] shadow-[inset_0_.07em_0_rgb(255_255_255/.3),inset_0_0_0_.07em_rgb(255_255_255/.08)]" />
        {shine > 0 && !reduce && (
          <motion.span key={shine} aria-hidden initial={{ x: "-60%" }} animate={{ x: "330%" }} transition={{ duration: 0.8, ease: [0.3, 0.1, 0.4, 1] }} className="absolute inset-y-0 left-0 w-[38%] -skew-x-12 bg-linear-to-r from-transparent via-white/45 to-transparent" />
        )}
      </div>
      <button
        type="button"
        data-card={card.id}
        tabIndex={hidden ? -1 : 0}
        aria-expanded={lifted}
        aria-label={`${card.name}, ends in ${card.digits}${lifted ? `, balance ${card.balance}` : ""}`}
        // Only the first press of a double click counts, or the card would go right back
        onClick={(e) => !pulled.current && !hidden && e.detail < 2 && onLift(!lifted)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && onPoint(true)}
        onBlur={() => onPoint(false)}
        className="absolute inset-0 flex cursor-pointer items-start justify-between rounded-[.85em] px-[.95em] pt-[.78em] text-left outline-offset-[-.25em] outline-white focus-visible:outline-2"
      >
        <span className="leading-[1.15] font-medium">{card.name}</span>
        <span aria-hidden className="flex items-center gap-[.55em] pt-[.08em] opacity-75">
          <span className="font-mono text-[.78em] tracking-[.02em]">
            <span className="tracking-[-.05em]">••••</span> {card.digits}
          </span>
          <span className="grid size-[1em] place-items-center [&_svg]:size-full">{card.icon}</span>
        </span>
      </button>
      <div className={cn("pointer-events-none absolute inset-x-[.95em] top-[3.1em]", !lifted && "invisible")}>
        <AnimatePresence>
          {lifted &&
            log &&
            rows.map((row, i) => (
              <motion.div
                key={row.label}
                initial={{ opacity: 0, y: reduce ? 0 : "-60%" }}
                animate={{ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.25, ease: "easeOut" } }}
                exit={{ opacity: 0, transition: { duration: 0.1 } }}
                className="flex justify-between border-b border-white/15 py-[.62em] text-[.93em] leading-none last:border-0"
              >
                <span className="opacity-85">{row.label}</span>
                <span className="tabular-nums">{row.amount}</span>
              </motion.div>
            ))}
        </AnimatePresence>
      </div>
      <div inert={!lifted} className="pointer-events-none absolute inset-x-[.95em] bottom-[2.1em] flex items-end justify-between">
        <span className="flex flex-col gap-[.35em] leading-none">
          <span className="text-[.75em] opacity-65">Balance</span>
          <span className="text-[1.75em] tracking-[-.02em] tabular-nums">{card.balance}</span>
        </span>
        {rows.length > 0 && (
          <button
            type="button"
            data-activity
            aria-pressed={log}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setLog(!log)}
            className="pointer-events-auto -m-[.6em] flex cursor-pointer items-center gap-[.35em] rounded-full p-[.6em] text-[.86em] leading-none outline-white transition-opacity hover:opacity-75 focus-visible:outline-2"
          >
            {log ? "Hide" : "Activity"}
            <ArrowRight className={cn("size-[1.05em] transition-transform duration-300", log && "-rotate-90")} />
          </button>
        )}
      </div>
    </motion.div>
  )
}

/**
 * A leather wallet with cards that look out of it. Point at one and the others make room, press it or pull it
 * up and it slides out with its balance. A press on the leather tucks everything in.
 */
export function LeatherWallet({
  cards,
  value,
  onValueChange,
  open: openProp,
  onOpenChange,
  brand = "Wallet",
  peek = 2.4,
  grain = 0.5,
  leatherColor = "#232328",
  stitchColor = "#8d8d94",
  textColor = "#ffffff",
  className,
}: LeatherWalletProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const root = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState<string | null>(null)
  const [ownOpen, setOwnOpen] = useState(true)
  const [point, setPoint] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  // The first card to shine is the front one, as soon as it is out
  const [shine, setShine] = useState<Record<string, number>>({})
  const lifted = value === undefined ? own : value
  const open = (openProp ?? ownOpen) && ready
  const front = cards.at(-1)?.id
  const n = cards.length
  const spot = cards.findIndex((c) => c.id === point)

  useEffect(() => {
    const start = setTimeout(() => setReady(true), 150)
    return () => clearTimeout(start)
  }, [])
  useEffect(() => {
    if (!open || !front) return
    const timer = setTimeout(() => setShine((s) => ({ ...s, [front]: (s[front] ?? 0) + 1 })), 620)
    return () => clearTimeout(timer)
  }, [open, front])

  const lift = (card: string | null) => {
    setOwn(card)
    onValueChange?.(card)
    if (card) setShine((s) => ({ ...s, [card]: (s[card] ?? 0) + 1 }))
  }
  const fold = () => {
    if (lifted) return lift(null)
    setOwnOpen(!open)
    onOpenChange?.(!open)
  }
  const keys = (e: KeyboardEvent) => {
    if (e.key === "Escape" && lifted) {
      e.preventDefault()
      lift(null)
    }
    const by = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0
    if (!by || !open) return
    e.preventDefault()
    const list = [...(root.current?.querySelectorAll<HTMLElement>("[data-card]") ?? [])]
    const at = list.indexOf(document.activeElement as HTMLElement)
    const next = list[at < 0 ? (by > 0 ? 0 : n - 1) : (at + by + n) % n]
    if (lifted) lift(next.dataset.card!)
    next.focus()
  }
  const rest = (i: number) => {
    if (cards[i].id === lifted) return -LIFT
    if (!open || lifted) return 0.15
    return -(n - i) * peek + (spot < 0 ? 0 : i > spot ? 0.45 : -0.5)
  }

  return (
    <div className={cn("grid size-full place-items-center [container-type:size]", className)} style={{ "--leather": leatherColor, color: textColor } as CSSProperties}>
      {/* The sizes below count from the text size, which follows the space there is */}
      <div ref={root} onKeyDown={keys} className="relative h-[31em] w-[25.8em] text-[min(calc(100cqw/26.6),calc(100cqh/31.6))] select-none">
        <div className="absolute inset-x-0 top-[15em] h-[16em] drop-shadow-[0_1.1em_1.3em_rgb(0_0_0/.28)]">
          <span aria-hidden className="absolute inset-0 rounded-[1.5em] bg-[color-mix(in_oklab,var(--leather),black_55%)]" />
          {cards.map((card, i) => (
            <Slot
              key={card.id}
              card={card}
              rest={rest(i)}
              lifted={card.id === lifted}
              hidden={!open || (!!lifted && card.id !== lifted)}
              delay={open && !lifted && spot < 0 ? i * 0.055 : 0}
              shine={shine[card.id] ?? 0}
              onPoint={(on) => setPoint((p) => (on ? card.id : p === card.id ? null : p))}
              onLift={(on) => lift(on ? card.id : null)}
            />
          ))}
          <svg aria-hidden viewBox="0 0 361 224" className="pointer-events-none absolute inset-0 size-full overflow-visible">
            <defs>
              <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity=".1" />
                <stop offset=".25" stopColor="#fff" stopOpacity=".02" />
                <stop offset="1" stopColor="#000" stopOpacity=".16" />
              </linearGradient>
              <filter id={`${id}g`} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
                <feTurbulence type="turbulence" baseFrequency=".2 .23" numOctaves="4" seed="7" result="n" />
                <feDiffuseLighting in="n" surfaceScale="1.5" diffuseConstant=".62" lightingColor="#fff">
                  <feDistantLight azimuth="235" elevation="52" />
                </feDiffuseLighting>
                <feComposite in2="SourceAlpha" operator="in" />
              </filter>
              {/* The rim throws a soft shade on the cards */}
              <filter id={`${id}s`} x="-10%" y="-20%" width="120%" height="140%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>
            <path d={FRONT} fill="#000" opacity=".4" filter={`url(#${id}s)`} transform="translate(0 -1.5)" />
            <path d={FRONT} fill="var(--leather)" />
            <path d={FRONT} filter={`url(#${id}g)`} opacity={grain} style={{ mixBlendMode: "soft-light" }} />
            <path d={FRONT} fill={`url(#${id}l)`} />
            <path d={FRONT} fill="none" stroke="#fff" strokeOpacity=".09" strokeWidth="1.2" />
            <path d={SEAM} fill="none" stroke="#000" strokeOpacity=".45" strokeWidth="1.7" strokeDasharray="4.6 3" strokeLinecap="round" transform="translate(.4 1)" />
            <path d={SEAM} fill="none" stroke={stitchColor} strokeWidth="1.15" strokeDasharray="4.6 3" strokeLinecap="round" />
          </svg>
          <button
            type="button"
            data-leather
            aria-expanded={open}
            aria-label={lifted ? "Put the card back" : open ? "Tuck the cards in" : "Show the cards"}
            onClick={fold}
            className="absolute inset-x-0 top-[2.2em] bottom-0 flex cursor-pointer items-end rounded-[1.5em] px-[1.95em] pb-[1.75em] outline-offset-2 outline-ring focus-visible:outline-2"
          >
            <span className="flex items-center gap-[.5em] text-[1.2em] leading-none font-medium opacity-85">{brand}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
