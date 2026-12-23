"use client"

// Rebuilt from agent toasts by Phil Pitus (https://x.com/pitus_/status/2125619571705196849). Only the video was used.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

/** The little picture of a toast. */
export type AgentToastArt =
  /** Every test is a square. */
  | { kind: "tests"; total: number; failed?: number }
  /** A branch that comes back to the main line. */
  | { kind: "merge"; commits?: number }
  /** Steps on a line. The one after `done` runs, or has failed. */
  | { kind: "steps"; total: number; done: number; failed?: boolean }
  /** Earlier runs in grey, the new one in colour. */
  | { kind: "bars"; values: number[] }
  /** How full something is, from 0 to 1. */
  | { kind: "meter"; value: number }
  /** Lines added and removed. */
  | { kind: "diff"; added: number; removed: number }

export type AgentToast = {
  id: string
  title: string
  body?: ReactNode
  art: AgentToastArt
  action?: { label: string; onPress: () => void }
}

export type AgentToastsProps = {
  /** Oldest first. Change a toast in place and its picture moves on to the new state. */
  toasts: AgentToast[]
  /** Called when one is closed or swiped away. */
  onDismiss?: (id: string) => void
  /** Spreads the pile. Leave it out and pointing at it, or focus, does. */
  open?: boolean
  /** Toasts that peek out behind the front one. */
  peek?: number
  goodColor?: string
  badColor?: string
  /** What is on its way. */
  busyColor?: string
  /** A meter that is nearly full. */
  warnColor?: string
  mergeColor?: string
  className?: string
}

const SPRING = { type: "spring", stiffness: 380, damping: 34, mass: 0.9 } as const
const ROW = 3.9
const GAP = 0.55

/** Runs from 0 to 1 when it first shows, and again whenever `key` changes. */
function useRun(key: string, ms: number, still: boolean) {
  const [run, setRun] = useState({ key: "", t: 0 })
  useEffect(() => {
    if (still) return
    let frame = 0
    let start = 0
    const step = (now: number) => {
      start ||= now + 160
      const t = Math.min(1, Math.max(0, (now - start) / ms))
      setRun({ key, t })
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [key, ms, still])
  return still ? 1 : run.key === key ? run.t : 0
}

/** Squares that fill column by column. The front is still blue when it passes. */
function Squares({ cols, rows, fill, t }: { cols: number; rows: number; fill: (i: number) => string | null; t: number }) {
  const size = Math.min(56 / cols, 20 / rows)
  const pad = size * 0.16
  const head = t * (cols + 5)
  return (
    <g transform={`translate(${(56 - cols * size) / 2} ${(28 - rows * size) / 2})`}>
      {Array.from({ length: cols * rows }, (_, i) => {
        const col = Math.floor(i / rows)
        const color = fill(i)
        const age = head - col - ((i % rows) / rows) * 0.8
        return (
          <g key={i} transform={`translate(${col * size + pad / 2} ${(i % rows) * size + pad / 2})`}>
            <rect width={size - pad} height={size - pad} rx={size * 0.18} fill="currentColor" opacity={0.16} />
            {color && age > 0 && (
              <>
                <rect width={size - pad} height={size - pad} rx={size * 0.18} fill="var(--busy)" opacity={Math.min(1, age) * (age < 4 ? 1 : 0)} />
                <rect width={size - pad} height={size - pad} rx={size * 0.18} fill={color} opacity={Math.min(1, Math.max(0, (age - 1.6) / 2))} />
              </>
            )}
          </g>
        )
      })}
    </g>
  )
}

function Art({ art, still }: { art: AgentToastArt; still: boolean }) {
  const t = useRun(JSON.stringify(art), art.kind === "merge" ? 1100 : 800, still)
  const at = (from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)))
  let picture: ReactNode = null
  if (art.kind === "tests") {
    const rows = 4
    const cols = Math.ceil(art.total / rows)
    picture = <Squares cols={cols} rows={rows} t={t} fill={(i) => (i >= art.total ? null : i >= art.total - (art.failed ?? 0) ? "var(--bad)" : "var(--good)")} />
  } else if (art.kind === "meter") {
    const color = art.value > 0.8 ? "var(--warn)" : "var(--busy)"
    picture = <Squares cols={9} rows={3} t={t} fill={(i) => (i < Math.round(art.value * 27) ? color : null)} />
  } else if (art.kind === "diff") {
    const all = art.added + art.removed || 1
    const lit = Math.min(27, Math.max(2, Math.round(all / 10)))
    const added = Math.round((lit * art.added) / all)
    picture = <Squares cols={9} rows={3} t={t} fill={(i) => (i < added ? "var(--good)" : i < lit ? "var(--bad)" : null)} />
  } else if (art.kind === "bars") {
    const top = Math.max(...art.values)
    const width = 56 / art.values.length
    picture = art.values.map((v, i) => {
      const grow = at((i / art.values.length) * 0.7, (i / art.values.length) * 0.7 + 0.3)
      const height = (v / top) * 22 * (1 - (1 - grow) ** 3)
      const newest = i === art.values.length - 1
      return <rect key={i} x={i * width + 1} y={25 - height} width={width - 2} height={height} rx={1.4} fill={newest ? (t < 1 ? "var(--busy)" : "var(--good)") : "currentColor"} opacity={newest ? 1 : 0.3} style={{ transition: "fill .3s" }} />
    })
  } else if (art.kind === "steps") {
    const gap = 46 / (art.total - 1)
    const head = t * Math.min(art.done + 0.6, art.total - 1)
    picture = (
      <>
        <path d="M5 14H51" stroke="currentColor" strokeWidth={1.5} opacity={0.2} />
        <path d={`M5 14H${5 + Math.min(head, art.done) * gap}`} stroke="var(--good)" strokeWidth={1.8} />
        {Array.from({ length: art.total }, (_, i) => {
          const x = 5 + i * gap
          const passed = i < art.done && head >= i
          const here = i === art.done && t === 1
          if (here && art.failed)
            return (
              <g key={i} transform={`translate(${x} 14)`} stroke="#fff" strokeWidth={1.5} strokeLinecap="round">
                <circle r={5} fill="var(--bad)" stroke="none" />
                <path d="M-1.7-1.7 1.7 1.7M1.7-1.7-1.7 1.7" />
              </g>
            )
          if (i === art.total - 1 && art.done >= art.total && t === 1)
            return (
              <g key={i} transform={`translate(${x} 14)`} fill="none" stroke="#fff" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
                <circle r={5} fill="var(--good)" stroke="none" />
                <path d="M-2.2.2-.6 1.8 2.3-1.6" />
              </g>
            )
          return <circle key={i} cx={x} cy={14} r={passed ? 3 : 2.8} fill={passed ? "var(--good)" : "var(--toast)"} stroke={passed ? "none" : here || (i === Math.floor(head) && i <= art.done) ? "var(--busy)" : "currentColor"} strokeOpacity={here || i === Math.floor(head) ? 1 : 0.4} strokeWidth={1.6} className={cn(here && !still && "animate-pulse")} />
        })}
      </>
    )
  } else {
    const commits = Math.min(3, art.commits ?? 2)
    const merged = t === 1
    const color = merged ? "var(--merge)" : "var(--busy)"
    picture = (
      <>
        <path d="M4 21H52" stroke="currentColor" strokeWidth={1.5} opacity={0.22} />
        <path d="M6 21C15 21 13 8 21 8H33C41 8 39 21 47 21" fill="none" stroke={color} strokeWidth={1.6} opacity={0.65} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - at(0, 0.8)} />
        <circle cx={5} cy={21} r={2.8} fill="currentColor" opacity={0.45} />
        {Array.from({ length: commits }, (_, i) => (
          <circle key={i} cx={27 + (i - (commits - 1) / 2) * 8} cy={8} r={3 * at(0.3 + i * 0.12, 0.45 + i * 0.12)} fill={color} />
        ))}
        <circle cx={47} cy={21} r={4.4 * at(0.78, 0.98)} fill={color} />
      </>
    )
  }
  return (
    <svg aria-hidden viewBox="0 0 56 28" className="h-[2.2em] w-[4.4em] shrink-0 [&_*]:[transition:fill_.3s]">
      {picture}
    </svg>
  )
}

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/**
 * Notices from a coding agent, each with a picture that draws what happened. They pile up; point at the
 * pile and it opens into a list you can act on.
 */
export function AgentToasts({
  toasts,
  onDismiss,
  open: openProp,
  peek = 2,
  goodColor = "#3ddc68",
  badColor = "#d1294b",
  busyColor = "#4a83ea",
  warnColor = "#e0a21b",
  mergeColor = "#7a3fe0",
  className,
}: AgentToastsProps) {
  const reduce = useStill()
  const root = useRef<HTMLUListElement>(null)
  const [own, setOwn] = useState(false)
  const swiped = useRef<Record<string, number>>({})
  const asked = openProp ?? own
  const open = asked && toasts.length > 1
  const spread = open || toasts.length === 1
  const height = open ? toasts.length * ROW + (toasts.length - 1) * GAP : ROW + Math.min(peek, Math.max(0, toasts.length - 1)) * 0.6

  useEffect(() => {
    if (!own) return
    const press = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOwn(false)
    addEventListener("pointerdown", press)
    return () => removeEventListener("pointerdown", press)
  }, [own])

  return (
    <motion.ul
      ref={root}
      aria-label="Agent notices"
      aria-live="polite"
      initial={false}
      animate={{ height: `${height}em` }}
      transition={reduce ? { duration: 0 } : SPRING}
      onPointerEnter={(e) => e.pointerType === "mouse" && setOwn(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOwn(false)}
      onClick={() => setOwn(true)}
      onFocus={(e) => (e.target as HTMLElement).matches(":focus-visible") && setOwn(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOwn(false)}
      onKeyDown={(e) => e.key === "Escape" && setOwn(false)}
      className={cn("relative w-[26em] max-w-full text-[14px] text-foreground [--toast:#ffffff] dark:[--toast:#26262a]", className)}
      style={{ "--good": goodColor, "--bad": badColor, "--busy": busyColor, "--warn": warnColor, "--merge": mergeColor } as CSSProperties}
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast, i) => {
          const depth = toasts.length - 1 - i
          const hidden = !open && depth > peek
          return (
            <motion.li
              key={toast.id}
              initial={{ opacity: 0, bottom: "-1.6em", scale: 0.96, filter: "blur(6px)" }}
              animate={{
                opacity: hidden ? 0 : 1,
                filter: "blur(0px)",
                bottom: open ? `${depth * (ROW + GAP)}em` : `${Math.min(depth, peek + 1) * 0.6}em`,
                scale: open ? 1 : 1 - Math.min(depth, peek + 1) * 0.045,
                x: 0,
              }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: swiped.current[toast.id] ? Math.sign(swiped.current[toast.id]) * 260 : 0, scale: 0.94, filter: "blur(6px)", transition: { duration: 0.22 } }}
              transition={reduce ? { duration: 0 } : { ...SPRING, opacity: { duration: 0.22 }, filter: { duration: 0.22 } }}
              drag={spread && onDismiss && !reduce ? "x" : false}
              dragSnapToOrigin
              dragElastic={0.7}
              dragConstraints={{ left: 0, right: 0 }}
              onDragEnd={(_, info) => {
                if (Math.abs(info.offset.x) < 90 && Math.abs(info.velocity.x) < 500) return
                swiped.current[toast.id] = info.offset.x
                onDismiss?.(toast.id)
              }}
              inert={hidden}
              className="absolute inset-x-0 flex origin-bottom touch-pan-y items-center gap-[1em] rounded-[1.25em] bg-[var(--toast)] px-[1em] shadow-[0_0_0_1px_rgb(0_0_0/.08),0_.6em_1.6em_-.7em_rgb(0_0_0/.35)] dark:shadow-[0_0_0_1px_rgb(255_255_255/.07),0_.6em_1.4em_-.6em_rgb(0_0_0/.8)]"
              style={{ height: `${ROW}em`, zIndex: i }}
            >
              <div className={cn("flex min-w-0 flex-1 items-center gap-[1em] transition-opacity duration-200", !open && depth > 0 && "opacity-0")} inert={!open && depth > 0}>
                <Art art={toast.art} still={!!reduce} />
                <span className="relative grid min-w-0 flex-1">
                  <AnimatePresence initial={false}>
                    <motion.span
                      key={toast.title}
                      initial={{ opacity: 0, y: reduce ? 0 : "40%", filter: "blur(4px)" }}
                      animate={{ opacity: 1, y: "0%", filter: "blur(0px)" }}
                      exit={{ opacity: 0, y: reduce ? 0 : "-40%", filter: "blur(4px)" }}
                      transition={{ duration: reduce ? 0 : 0.24 }}
                      className="col-start-1 row-start-1 min-w-0 leading-[1.4]"
                    >
                      <span className="block truncate font-medium">{toast.title}</span>
                      {toast.body && <span className="block truncate text-[.9em] text-muted-foreground">{toast.body}</span>}
                    </motion.span>
                  </AnimatePresence>
                </span>
                <AnimatePresence initial={false}>
                  {toast.action && (
                    <motion.button
                      key={toast.action.label}
                      type="button"
                      onClick={toast.action.onPress}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.12 } }}
                      whileTap={{ scale: 0.95 }}
                      className="shrink-0 cursor-pointer rounded-full px-[.95em] py-[.4em] text-[.92em] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      style={{ color: `color-mix(in oklab, ${busyColor} 78%, var(--foreground))`, backgroundColor: `color-mix(in oklab, ${busyColor} 14%, transparent)` }}
                    >
                      {toast.action.label}
                    </motion.button>
                  )}
                </AnimatePresence>
                {onDismiss && (
                  <button
                    type="button"
                    aria-label={`Close: ${toast.title}`}
                    onClick={() => onDismiss(toast.id)}
                    className={cn("-mr-[.3em] grid size-[1.9em] shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground transition-[opacity,width,margin] duration-200 outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", !asked && "-ml-[1em] w-0 opacity-0")}
                  >
                    <X className="size-[1em]" />
                  </button>
                )}
              </div>
            </motion.li>
          )
        })}
      </AnimatePresence>
    </motion.ul>
  )
}
