"use client"

import { AnimatePresence, animate, motion, MotionConfig, useMotionValue, useReducedMotion } from "motion/react"
import { Check, Lock } from "lucide-react"
import { type ReactNode, useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

export type LinkedParty = { name: string; /** Fills a round seat of 64 px. */ logo: ReactNode }

export type LinkAccountsProps = {
  from: LinkedParty
  to: LinkedParty
  /** One line for each step. The last one is shown with the lock. */
  steps: string[]
  /** Step that runs now. Give `steps.length` when all is done. */
  step: number
  /** Small rows under the answer. */
  details?: { label: string; value: string }[]
  doneLabel?: string
  onDone?: () => void
  /** Colour of the tick. */
  color?: string
  /** Turns a minute of the two logos. */
  speed?: number
  className?: string
}

const SPRING = { type: "spring", stiffness: 260, damping: 28 } as const
const NEAR = 38
const APART = 76

function Spinner({ calm }: { calm: boolean | null }) {
  return (
    <motion.svg viewBox="0 0 20 20" className="size-4 shrink-0" animate={calm ? undefined : { rotate: 360 }} transition={{ duration: 0.8, ease: "linear", repeat: Infinity }}>
      <circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="2.4" opacity="0.18" />
      <path d="M10 2a8 8 0 0 1 8 8" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </motion.svg>
  )
}

/** Two accounts go around each other, part to agree on a lock, and end as one. */
export function LinkAccounts({ from, to, steps, step, details, doneLabel = "Done", onDone, color = "#34c759", speed = 26, className }: LinkAccountsProps) {
  const calm = useReducedMotion()
  const done = step >= steps.length
  const locked = !done && steps.length > 1 && step === steps.length - 1
  const left = useRef<HTMLDivElement>(null)
  const right = useRef<HTMLDivElement>(null)
  // 1 = they go around, 0 = they stand side by side.
  const orbit = useMotionValue(calm ? 0 : locked || done ? 0 : 1)
  const space = useMotionValue(locked ? APART : done ? 0 : NEAR)
  const merge = useMotionValue(done ? 1 : 0)
  const pace = useRef(speed)
  useEffect(() => {
    pace.current = speed
  }, [speed])

  useEffect(() => {
    const runs = [animate(orbit, calm || locked || done ? 0 : 1, { ...SPRING, stiffness: 120, damping: 22 }), animate(space, done ? 0 : locked || calm ? APART : NEAR, { ...SPRING, stiffness: 150, damping: 20 }), animate(merge, done ? 1 : 0, { ...SPRING, stiffness: 190, damping: 22 })]
    return () => runs.forEach((r) => r.stop())
  }, [calm, locked, done, orbit, space, merge])

  useEffect(() => {
    let frame = 0
    let last = performance.now()
    let angle = Math.PI
    const paint = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000)
      last = now
      const o = orbit.get()
      const m = merge.get()
      angle += ((dt * pace.current * Math.PI * 2) / 60) * o
      // Out of the orbit, the angle goes on to the next place with "from" at the left.
      const rest = Math.ceil((angle - Math.PI) / (Math.PI * 2) - 1e-4) * Math.PI * 2 + Math.PI
      angle += (rest - angle) * Math.min(1, dt * 6) * (1 - o)
      const x = Math.cos(angle) * space.get()
      const depth = Math.sin(angle)
      for (const [el, side] of [[left.current, 1], [right.current, -1]] as const) {
        if (!el) continue
        const z = depth * side
        // At the end the first one goes behind the second.
        const size = (1 + z * 0.24) * (side === 1 ? 1 - 0.5 * m : 1 + 0.12 * m)
        el.style.transform = `translate3d(${x * side}px, ${z * 5}px, 0) scale(${size})`
        el.style.zIndex = z + (side === -1 ? m * 2 : 0) > 0 ? "2" : "1"
        el.style.opacity = String(side === 1 ? Math.max(0, 1 - m * 1.6) : 1)
        el.style.filter = z < 0 && m < 0.5 ? `brightness(${1 + z * 0.14})` : ""
      }
      frame = requestAnimationFrame(paint)
    }
    frame = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(frame)
  }, [orbit, space, merge])

  const words = done ? `${to.name} is connected` : `Connecting to ${to.name}`
  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <div className={cn("flex w-[min(320px,100%)] flex-col items-center rounded-[28px] bg-muted px-4 pt-7 pb-4 text-foreground", className)}>
        <div className="relative h-[72px] w-full">
          <AnimatePresence>
            {locked && (
              <motion.div key="lock" aria-hidden className="absolute inset-0 grid place-items-center" initial={{ opacity: 0, scale: 0.6, filter: "blur(6px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0.6, filter: "blur(6px)" }}>
                <span className="relative h-1 w-[84px]">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                    <motion.span key={i} className="absolute top-0 size-1 rounded-full bg-foreground" style={{ left: `${i * 13.4}%` }} animate={{ opacity: [0.16, 0.9, 0.16] }} transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.09 }} />
                  ))}
                </span>
                <span className="absolute grid size-8 place-items-center rounded-full bg-background shadow-[0_1px_2px_rgb(0_0_0/0.12)]"><Lock className="size-3.5" strokeWidth={2.5} /></span>
              </motion.div>
            )}
          </AnimatePresence>
          {[{ party: from, ref: left }, { party: to, ref: right }].map(({ party, ref }, i) => (
            <div key={i} ref={ref} aria-hidden className="absolute top-1 left-[calc(50%-32px)] size-16 will-change-transform">
              <div className="size-full overflow-hidden rounded-full shadow-[0_0_0_3px_var(--muted),0_4px_14px_rgb(0_0_0/0.14)]">{party.logo}</div>
              {i === 1 && (
                <AnimatePresence>
                  {done && (
                    <motion.span key="tick" className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full text-white ring-3 ring-muted" style={{ backgroundColor: color }} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 420, damping: 18, delay: 0.16 }}>
                      <Check className="size-3.5" strokeWidth={3.5} />
                    </motion.span>
                  )}
                </AnimatePresence>
              )}
            </div>
          ))}
        </div>
        <div role="status" className="relative mt-4 h-6 w-full text-center text-[17px] font-semibold tracking-[-0.02em]">
          <AnimatePresence initial={false}>
            <motion.p key={words} className="absolute inset-x-0 truncate" initial={{ opacity: 0, y: 8, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -8, filter: "blur(6px)" }}>{words}</motion.p>
          </AnimatePresence>
        </div>
        <motion.div className="relative mt-4 w-full overflow-hidden rounded-2xl bg-background" initial={false} animate={{ height: done ? (details?.length ?? 0) * 34 + 12 : 48 }}>
          <AnimatePresence initial={false}>
            {done ? (
              <motion.dl key="details" className="absolute inset-x-0 top-0 px-3.5 py-1.5 text-[14px]" initial={{ opacity: 0, filter: "blur(6px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(6px)" }}>
                {details?.map((d) => (
                  <div key={d.label} className="flex h-[34px] items-center justify-between gap-4"><dt className="text-muted-foreground">{d.label}</dt><dd className="truncate font-medium">{d.value}</dd></div>
                ))}
              </motion.dl>
            ) : (
              <motion.div key="steps" className="absolute inset-x-0 top-0 flex h-12 items-center gap-2.5 px-3.5 text-[14px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, filter: "blur(6px)" }}>
                <Spinner calm={calm} />
                <span className="relative h-5 min-w-0 flex-1 overflow-hidden">
                  <AnimatePresence initial={false}>
                    <motion.span key={step} className="absolute inset-x-0 truncate leading-5" initial={{ y: 20, opacity: 0, filter: "blur(4px)" }} animate={{ y: 0, opacity: 1, filter: "blur(0px)" }} exit={{ y: -20, opacity: 0, filter: "blur(4px)" }}>{steps[Math.max(0, step)]}</motion.span>
                  </AnimatePresence>
                </span>
                <span aria-hidden className="flex flex-col gap-1">
                  {steps.map((_, i) => (
                    <motion.span key={i} className="w-1 rounded-full bg-foreground" initial={false} animate={{ height: i === step ? 10 : 4, opacity: i <= step ? 1 : 0.2 }} />
                  ))}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
        <motion.button type="button" onClick={onDone} disabled={!done} whileTap={{ scale: 0.98 }} initial={false} animate={{ opacity: done ? 1 : 0.35 }} className="mt-2 h-11 w-full rounded-2xl bg-foreground text-[15px] font-medium text-background outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          {doneLabel}
        </motion.button>
      </div>
    </MotionConfig>
  )
}
