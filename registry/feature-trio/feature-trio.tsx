"use client"

import { AnimatePresence, animate, motion, MotionConfig, useInView, useMotionValue, useReducedMotion } from "motion/react"
import { Pause, Play } from "lucide-react"
import { type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type TrioCard = { title: string; text: string; /** Fills the square. */ visual: ReactNode }
export type TrioSet = { id: string; label: string; cards: TrioCard[] }

export type FeatureTrioProps = {
  sets: TrioSet[]
  value?: string
  defaultValue?: string
  onValueChange?: (id: string) => void
  /** Seconds on each set. 0 stops the walk. */
  seconds?: number
  /** Seconds between one card and the next when they change. */
  stagger?: number
  className?: string
}

const SPRING = { type: "spring", stiffness: 260, damping: 30 } as const

/** Three cards tell one thing, then all three turn to the next. */
export function FeatureTrio({ sets, value, defaultValue, onValueChange, seconds = 5, stagger = 0.07, className }: FeatureTrioProps) {
  const id = useId()
  const calm = useReducedMotion()
  const [own, setOwn] = useState(defaultValue ?? sets[0]?.id)
  const active = value ?? own
  const at = Math.max(0, sets.findIndex((s) => s.id === active))
  const now = sets[at]
  const [stopped, setStopped] = useState(false)
  const [over, setOver] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const seen = useInView(root, { amount: 0.4 })
  const clock = useMotionValue(0)
  const next = useRef(() => {})
  const go = (to: string) => {
    if (to === active) return
    setOwn(to)
    onValueChange?.(to)
  }
  useEffect(() => {
    next.current = () => go(sets[(at + 1) % sets.length].id)
  })
  useEffect(() => {
    clock.set(0)
  }, [active, clock])
  const runs = !stopped && !over && seen && !calm && seconds > 0 && sets.length > 1
  useEffect(() => {
    if (!runs) return
    const run = animate(clock, 1, { duration: seconds * (1 - clock.get()), ease: "linear", onComplete: () => next.current() })
    return () => run.stop()
  }, [active, runs, seconds, clock])
  if (!now) return null
  const key = (e: KeyboardEvent) => {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: sets.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    const goal = sets[(to + sets.length) % sets.length]
    go(goal.id)
    document.getElementById(`${id}-${goal.id}`)?.focus()
  }

  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <div ref={root} className={cn("@container w-full text-foreground", className)}>
        <div className="mb-4 flex items-center gap-2 @[620px]:mb-6">
          <div role="tablist" className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none]">
            {sets.map((s, i) => (
              <button key={s.id} id={`${id}-${s.id}`} type="button" role="tab" aria-selected={i === at} aria-controls={`${id}-panel`} tabIndex={i === at ? 0 : -1} onClick={() => go(s.id)} onKeyDown={key} className={cn("relative h-8 shrink-0 rounded-full px-3 text-[13px] font-medium transition-colors outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring", i !== at && "text-muted-foreground hover:text-foreground")}>
                {i === at && <motion.span layoutId={`${id}-on`} className="absolute inset-0 rounded-full bg-muted" />}
                <span className="relative">{s.label}</span>
              </button>
            ))}
          </div>
          {seconds > 0 && (
            <button type="button" aria-label={stopped ? "Play" : "Pause"} onClick={() => setStopped(!stopped)} className="relative grid size-8 shrink-0 place-items-center rounded-full outline-none hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">
              <svg viewBox="0 0 32 32" aria-hidden className="absolute inset-0 -rotate-90">
                <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.12" />
                <motion.circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" style={{ pathLength: clock }} />
              </svg>
              {stopped ? <Play className="size-3 translate-x-px fill-current" /> : <Pause className="size-3 fill-current" />}
            </button>
          )}
        </div>
        <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${now.id}`} onPointerEnter={(e) => e.pointerType === "mouse" && setOver(true)} onPointerLeave={() => setOver(false)} className="grid gap-x-2 gap-y-6 @[440px]:grid-cols-3">
          {[0, 1, 2].map((i) => {
            const card = now.cards[i]
            return (
              <div key={i} className="min-w-0">
                <div className="relative aspect-square overflow-hidden rounded-[14px] bg-muted @[620px]:rounded-[18px]">
                  <AnimatePresence initial={false}>
                    <motion.div key={now.id} className="absolute inset-0" initial={{ opacity: 0, scale: 1.06, filter: "blur(10px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0.98, filter: "blur(10px)" }} transition={{ duration: 0.55, ease: [0.3, 0, 0.1, 1], delay: i * stagger }}>
                      {card?.visual}
                    </motion.div>
                  </AnimatePresence>
                </div>
                <div className="grid pt-2.5 @[620px]:pt-3.5">
                  <AnimatePresence initial={false}>
                    <motion.div key={now.id} className="col-start-1 row-start-1" initial={{ opacity: 0, y: 8, filter: "blur(5px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -6, filter: "blur(5px)" }} transition={{ duration: 0.4, delay: 0.05 + i * stagger }}>
                      <h3 className="text-[13px] leading-[18px] font-medium @[620px]:text-[15px] @[620px]:leading-5">{card?.title}</h3>
                      <p className="mt-0.5 text-[12px] leading-[17px] text-pretty text-muted-foreground @[620px]:mt-1 @[620px]:text-[14px] @[620px]:leading-5">{card?.text}</p>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </MotionConfig>
  )
}
