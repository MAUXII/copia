"use client"

/* eslint-disable @next/next/no-img-element */
import { ArrowRight, Minus, Plus, Search, X } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type TripPlace = { id: string; label: string; src: string }
export type TripStep = "where" | "when" | "who"
export type Trip = { place: string | null; length: "weekend" | "week" | "month"; month: string | null; guests: number[] }

export type TripSearchProps = {
  places: TripPlace[]
  /** Months to choose from, as 2027-03. */
  months: string[]
  /** Kinds of guest, in the order of `trip.guests`. */
  guests?: { label: string; note: string }[]
  value?: Trip
  onValueChange?: (trip: Trip) => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
  step?: TripStep
  onStepChange?: (step: TripStep) => void
  onSearch?: (trip: Trip) => void
  color?: string
  locale?: string
  className?: string
}

const EMPTY: Trip = { place: null, length: "week", month: null, guests: [0, 0, 0] }
const STEPS: TripStep[] = ["where", "when", "who"]
const ASK = { where: "Where to?", when: "When is it?", who: "Who is coming?" }
const SPRING = { type: "spring", stiffness: 330, damping: 34 } as const
const GUESTS = [{ label: "Adults", note: "13 and over" }, { label: "Children", note: "2 to 12" }, { label: "Pets", note: "Any size" }]

/** The search bar grows into the three questions. One is open at a time, and each answer folds up into its line and opens the next. */
export function TripSearch({ places, months, guests = GUESTS, value, onValueChange, open, onOpenChange, step, onStepChange, onSearch, color = "#e0245e", locale = "en", className }: TripSearchProps) {
  const [ownTrip, setOwnTrip] = useState(EMPTY)
  const [ownOpen, setOwnOpen] = useState(false)
  const [ownStep, setOwnStep] = useState<TripStep>("where")
  const [words, setWords] = useState("")
  const root = useRef<HTMLDivElement>(null)
  const calm = useReducedMotion()
  const spring = calm ? { duration: 0 } : SPRING
  const trip = value ?? ownTrip
  const on = open ?? ownOpen
  const now = step ?? ownStep
  const put = (next: Partial<Trip>) => {
    const all = { ...trip, ...next }
    setOwnTrip(all)
    onValueChange?.(all)
  }
  const go = (next: TripStep) => {
    setOwnStep(next)
    onStepChange?.(next)
  }
  const show = (next: boolean) => {
    setOwnOpen(next)
    onOpenChange?.(next)
    if (next) go("where")
  }
  const close = useRef(show)
  useEffect(() => {
    close.current = show
  })
  useEffect(() => {
    if (!on) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      close.current(false)
      setTimeout(() => root.current?.querySelector<HTMLElement>("[data-pill]")?.focus(), 50)
    }
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && close.current(false)
    document.addEventListener("keydown", key)
    document.addEventListener("pointerdown", away)
    return () => {
      document.removeEventListener("keydown", key)
      document.removeEventListener("pointerdown", away)
    }
  }, [on])

  const month = (m: string, how: "short" | "long") => new Intl.DateTimeFormat(locale, { month: how, timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`))
  const count = trip.guests.reduce((a, b) => a + b, 0)
  const place = places.find((p) => p.id === trip.place)
  const said = {
    where: place?.label ?? "Anywhere",
    when: trip.month ? `${trip.length[0].toUpperCase()}${trip.length.slice(1)} in ${month(trip.month, "long")}` : "Any week",
    who: count ? `${count} ${count === 1 ? "guest" : "guests"}` : "Add guests",
  }
  const last = now === "who"
  const found = places.filter((p) => p.label.toLowerCase().includes(words.trim().toLowerCase()))
  const ring = "outline-none focus-visible:ring-2 focus-visible:ring-ring"

  const body: Record<TripStep, ReactNode> = {
    where: (
      <>
        <label className="mx-4 flex h-12 items-center gap-2.5 rounded-xl border border-border px-3.5 focus-within:border-foreground">
          <Search className="size-4.5" />
          <input value={words} onChange={(e) => setWords(e.target.value)} placeholder="Search places" aria-label="Search places" className="w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground" />
        </label>
        <div role="radiogroup" aria-label="Place" className="mt-3.5 flex gap-3 overflow-x-auto px-4 pb-4 [scrollbar-width:none]">
          {found.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={p.id === trip.place} onClick={() => (put({ place: p.id }), go("when"))} className={cn("w-26 shrink-0 cursor-pointer rounded-xl text-left text-[13px]", ring)}>
              <span className="relative block aspect-square overflow-hidden rounded-xl">
                <img src={p.src} alt="" draggable={false} className="size-full object-cover" />
                <motion.span aria-hidden initial={false} animate={{ opacity: p.id === trip.place ? 1 : 0, scale: p.id === trip.place ? 1 : 1.06 }} transition={{ duration: calm ? 0 : 0.2 }} className="absolute inset-0 rounded-xl border-[2.5px] border-foreground shadow-[inset_0_0_0_2px_var(--color-background)]" />
              </span>
              <span className={cn("mt-1.5 block truncate", p.id === trip.place && "font-semibold")}>{p.label}</span>
            </button>
          ))}
          {!found.length && <p className="py-6 text-[14px] text-muted-foreground">No place with this name.</p>}
        </div>
      </>
    ),
    when: (
      <div className="px-4 pb-4">
        <div role="radiogroup" aria-label="Length" className="flex rounded-full bg-muted p-1">
          {(["weekend", "week", "month"] as const).map((l) => (
            <button key={l} type="button" role="radio" aria-checked={l === trip.length} onClick={() => put({ length: l })} className={cn("relative h-9 flex-1 cursor-pointer rounded-full text-[14px] font-medium capitalize", ring)}>
              {l === trip.length && <motion.span layoutId="trip-length" transition={spring} className="absolute inset-0 rounded-full bg-background shadow-sm" />}
              <span className="relative">{l}</span>
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Month" className="mt-3.5 grid grid-cols-3 gap-2">
          {months.map((m) => {
            const mine = m === trip.month
            return (
              <button key={m} type="button" role="radio" aria-checked={mine} onClick={() => put({ month: mine ? null : m })} className={cn("cursor-pointer rounded-xl border py-3 text-center text-[14px] font-medium transition-colors", mine ? "border-foreground bg-foreground text-background" : "border-border", ring)}>
                {month(m, "short")}
                <span className="block text-[12px] font-normal opacity-60">{m.slice(0, 4)}</span>
              </button>
            )
          })}
        </div>
      </div>
    ),
    who: (
      <ul className="px-4 pb-2">
        {guests.map((g, i) => (
          <li key={g.label} className="flex items-center gap-2 border-t border-border py-3.5 first:border-0 first:pt-0">
            <span className="flex-1 text-[15px] font-medium">{g.label}<span className="block text-[13px] font-normal text-muted-foreground">{g.note}</span></span>
            {[-1, 1].map((by) => (
              <button key={by} type="button" aria-label={`${by > 0 ? "More" : "Fewer"} ${g.label.toLowerCase()}`} disabled={by < 0 && !trip.guests[i]} onClick={() => put({ guests: trip.guests.map((n, j) => (j === i ? Math.max(0, n + by) : n)) })} className={cn("grid size-8 cursor-pointer place-items-center rounded-full border border-border active:scale-90 disabled:cursor-default disabled:opacity-30", by > 0 && "order-3", ring)}>
                {by > 0 ? <Plus className="size-4" /> : <Minus className="size-4" />}
              </button>
            ))}
            <span aria-live="polite" className="relative order-2 grid h-6 w-7 place-items-center overflow-hidden text-[15px] tabular-nums">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span key={trip.guests[i]} initial={{ y: calm ? 0 : 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: calm ? 0 : -14, opacity: 0 }} transition={{ duration: 0.16 }}>{trip.guests[i]}</motion.span>
              </AnimatePresence>
            </span>
          </li>
        ))}
      </ul>
    ),
  }

  return (
    <motion.div
      ref={root}
      role="search"
      initial={false}
      animate={{ height: on ? "auto" : 64, borderRadius: on ? 28 : 32 }}
      transition={spring}
      className={cn("relative w-full overflow-hidden border border-border bg-card text-card-foreground shadow-[0_10px_34px_-14px_rgb(0_0_0/0.35)]", className)}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {on ? (
          <motion.div key="open" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.22, delay: calm ? 0 : 0.07 } }} exit={{ opacity: 0, transition: { duration: 0.12 } }} className="p-2.5">
            <div className="flex items-center justify-between px-2 pt-0.5 pb-2.5 text-[15px] font-semibold">
              Plan a stay
              <button type="button" aria-label="Close search" onClick={() => show(false)} className={cn("grid size-8 cursor-pointer place-items-center rounded-full bg-muted", ring)}><X className="size-4" /></button>
            </div>
            <div className="space-y-2">
              {STEPS.map((s, i) => {
                const mine = s === now
                return (
                  <motion.section key={s} initial={calm ? false : { opacity: 0, y: 18 + i * 14 }} animate={{ opacity: 1, y: 0 }} transition={spring} className={cn("overflow-hidden rounded-[20px] border bg-background transition-[box-shadow,border-color] duration-300", mine ? "border-border shadow-[0_8px_24px_-14px_rgb(0_0_0/0.4)]" : "border-transparent bg-muted/60")}>
                    <h3>
                      <button type="button" aria-expanded={mine} onClick={() => go(s)} className={cn("relative flex w-full items-center justify-between rounded-[20px] px-4 text-left", mine ? "cursor-default" : "cursor-pointer", ring, "focus-visible:ring-inset")}>
                        <motion.span initial={false} animate={{ fontSize: mine ? "22px" : "14px", paddingBlock: mine ? 15 : 14, opacity: mine ? 1 : 0.6 }} transition={spring} className="leading-7 font-semibold tracking-[-0.03em]">{mine ? ASK[s] : s[0].toUpperCase() + s.slice(1)}</motion.span>
                        <motion.span initial={false} animate={{ opacity: mine ? 0 : 1, x: mine && !calm ? 8 : 0 }} transition={{ duration: 0.16 }} className="absolute right-4 text-[14px] font-medium">{said[s]}</motion.span>
                      </button>
                    </h3>
                    <motion.div inert={!mine} initial={false} animate={{ height: mine ? "auto" : 0, opacity: mine ? 1 : 0 }} transition={calm ? { duration: 0 } : { ...SPRING, opacity: { duration: mine ? 0.25 : 0.12, delay: mine ? 0.06 : 0 } }} className="overflow-hidden">{body[s]}</motion.div>
                  </motion.section>
                )
              })}
            </div>
            <div className="flex items-center justify-between px-2 pt-3 pb-1">
              <button type="button" onClick={() => (put(EMPTY), setWords(""), go("where"))} className={cn("cursor-pointer rounded text-[14px] font-medium underline underline-offset-3", ring)}>Clear all</button>
              <motion.button
                type="button"
                layout={!calm}
                transition={spring}
                onClick={() => {
                  if (!last) return go(STEPS[STEPS.indexOf(now) + 1])
                  onSearch?.(trip)
                  show(false)
                }}
                className={cn("flex h-11 cursor-pointer items-center gap-2 px-5 text-[15px] font-semibold text-white active:scale-[0.97]", ring)}
                style={{ background: color, borderRadius: 14 }}
              >
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span key={last ? "s" : "n"} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="flex items-center gap-2">{last ? <><Search className="size-4" strokeWidth={2.6} />Search</> : <>Next<ArrowRight className="size-4" strokeWidth={2.4} /></>}</motion.span>
                </AnimatePresence>
              </motion.button>
            </div>
          </motion.div>
        ) : (
          <motion.button key="closed" data-pill type="button" onClick={() => show(true)} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.2, delay: calm ? 0 : 0.1 } }} exit={{ opacity: 0, transition: { duration: 0.1 } }} className={cn("flex h-[62px] w-full cursor-pointer items-center gap-3.5 rounded-full px-5 text-left", ring, "focus-visible:ring-inset")}>
            <Search className="size-5" strokeWidth={2.4} />
            <span className="min-w-0 text-[15px] leading-5 font-semibold">
              {place?.label ?? "Where to?"}
              <span className="block truncate text-[13px] font-normal text-muted-foreground">{place ? "" : "Anywhere · "}{said.when} · {said.who}</span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
