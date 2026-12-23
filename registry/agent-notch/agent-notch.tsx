"use client"

// Rebuilt from the agent status pill by Kevin Grajeda (https://x.com/k_grajeda/status/2008640405886382541). Only the video was used.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type AgentNotchStep = {
  /** What was done: "Read tooltip.tsx". */
  text: string
  /** A quiet result beside it: "63 lines". */
  detail?: string
}

export type AgentNotchProps = {
  /** What the agent does now. */
  label: string
  state?: "working" | "waiting" | "done" | "failed"
  /** Finished steps, oldest first. The last one stays above the label. */
  history?: AgentNotchStep[]
  /** Shows the earlier steps too. Leave it out and a press toggles it. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Text size in px. Everything else follows it. */
  size?: number
  /** Pixels per side of the little grid. */
  grid?: number
  /** Time between two patterns, in ms. */
  speed?: number
  /** The notch. Black on a light page and dark grey on a dark one when left out. */
  color?: string
  textColor?: string
  /** The three colours the grid drifts through while it works. */
  firstColor?: string
  secondColor?: string
  thirdColor?: string
  doneColor?: string
  failedColor?: string
  className?: string
}

const SHOWN = 5
const SPRING = { type: "spring", stiffness: 420, damping: 30, mass: 0.9 } as const
const SIGN = {
  done: ["....", "...#", "#.#.", ".#.."],
  failed: ["#..#", ".##.", ".##.", "#..#"],
  waiting: [".##.", ".##.", "....", ".##."],
}

/** A small connected shape: a walk over the grid, brightest where it ends. */
function shape(grid: number) {
  const cells = new Array<number>(grid * grid).fill(0)
  let x = Math.floor(Math.random() * grid)
  let y = Math.floor(Math.random() * grid)
  const steps = Math.round(grid * grid * 0.6)
  for (let i = 0; i < steps; i++) {
    cells[y * grid + x] = Math.max(cells[y * grid + x], 0.3 + (0.7 * i) / steps)
    if (Math.random() < 0.5) x = Math.min(grid - 1, Math.max(0, x + (Math.random() < 0.5 ? -1 : 1)))
    else y = Math.min(grid - 1, Math.max(0, y + (Math.random() < 0.5 ? -1 : 1)))
  }
  return cells
}

function sign(name: keyof typeof SIGN, grid: number): number[] {
  return Array.from({ length: grid * grid }, (_, i) => {
    const row = Math.floor(((Math.floor(i / grid) + 0.5) / grid) * 4)
    return SIGN[name][row][Math.floor((((i % grid) + 0.5) / grid) * 4)] === "#" ? 1 : 0
  })
}

function Pixels({ state, grid, speed, colors }: { state: NonNullable<AgentNotchProps["state"]>; grid: number; speed: number; colors: string[] }) {
  const reduce = useReducedMotion()
  const [tick, setTick] = useState({ n: 0, cells: sign("waiting", grid) })
  useEffect(() => {
    if (state !== "working" || reduce) return
    const next = () => setTick({ n: Math.floor(performance.now() / 1400), cells: shape(grid) })
    next()
    const timer = setInterval(next, speed)
    return () => clearInterval(timer)
  }, [state, reduce, grid, speed])
  const cells = state !== "working" ? sign(state, grid) : reduce || tick.cells.length !== grid * grid ? new Array<number>(grid * grid).fill(0.8) : tick.cells
  const color = state === "working" ? colors[tick.n % 3] : state === "done" ? colors[3] : state === "failed" ? colors[4] : colors[0]
  return (
    <span
      aria-hidden
      className="grid size-[.92em] shrink-0 transition-[color] duration-700 [filter:drop-shadow(0_0_.28em_currentColor)]"
      style={{ gridTemplateColumns: `repeat(${grid}, 1fr)`, color }}
    >
      {cells.map((on, i) => (
        <span key={i} className={cn("bg-current ease-out", state === "working" ? "transition-opacity" : "transition-opacity duration-300")} style={{ opacity: on, transitionDuration: state === "working" ? `${speed * 0.8}ms` : undefined }} />
      ))}
    </span>
  )
}

/**
 * A tab that hangs from the top edge and tells what an agent does. The finished step sits above, the
 * current one below, and a tiny grid of pixels reshuffles while it works, then settles into a sign.
 */
export function AgentNotch({
  label,
  state = "working",
  history = [],
  open: openProp,
  onOpenChange,
  size = 18,
  grid = 4,
  speed = 170,
  color,
  textColor = "#ffffff",
  firstColor = "#ffc08a",
  secondColor = "#ff8fa0",
  thirdColor = "#9ccfff",
  doneColor = "#7ee2a8",
  failedColor = "#ff7a70",
  className,
}: AgentNotchProps) {
  const reduce = useReducedMotion()
  const [own, setOwn] = useState(false)
  const open = openProp ?? own
  const measure = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ width: number; height: number } | null>(null)
  const last = history.at(-1)
  const first = Math.max(0, history.length - SHOWN)
  const shown = open ? history.slice(first) : last ? [last] : []

  // An unseen copy with the final words gives the size, so words that fade out never hold it open.
  useLayoutEffect(() => {
    const el = measure.current
    if (!el) return
    const read = () => setBox((b) => (b?.width === el.offsetWidth && b.height === el.offsetHeight ? b : { width: el.offsetWidth, height: el.offsetHeight }))
    read()
    const watch = new ResizeObserver(read)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  const line = (step: AgentNotchStep) => (
    <>
      <span className="opacity-55">{step.text}</span>
      {step.detail && <span className="opacity-80">{step.detail}</span>}
    </>
  )
  const swap = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }
    : { initial: { opacity: 0, y: "35%", filter: "blur(4px)" }, animate: { opacity: 1, y: "0%", filter: "blur(0px)" }, exit: { opacity: 0, y: "-35%", filter: "blur(4px)", transition: { duration: 0.13 } }, transition: { duration: 0.24, delay: 0.07, ease: "easeOut" as const } }
  const row = "flex h-[1.65em] w-max items-center gap-[.55em] whitespace-nowrap"

  return (
    <div
      className={cn("relative flex w-full justify-center overflow-x-clip leading-none [--notch:#000] dark:[--notch:#1d1d20]", className)}
      style={{ fontSize: size, ...(color && { "--notch": color }) } as CSSProperties}
    >
      <div aria-hidden className="absolute inset-x-0 top-0 h-[.5em] bg-[var(--notch)]" />
      <motion.button
        type="button"
        aria-expanded={open}
        aria-label={`${label}. ${open ? "Hide" : "Show"} earlier steps`}
        onClick={() => {
          setOwn(!open)
          onOpenChange?.(!open)
        }}
        initial={false}
        animate={box ? { width: box.width, height: box.height } : {}}
        transition={reduce ? { duration: 0 } : SPRING}
        className="relative mt-[.5em] cursor-pointer rounded-b-[1.35em] bg-[var(--notch)] shadow-[0_.5em_1.6em_-.5em_rgb(0_0_0/.35)] outline-offset-4 outline-ring focus-visible:outline-2"
        style={{ color: textColor }}
      >
        {/* The two inner corners where the tab grows out of the edge */}
        {(["right-full [background:radial-gradient(circle_at_0_100%,transparent_calc(.85em-.5px),var(--notch)_.85em)]", "left-full [background:radial-gradient(circle_at_100%_100%,transparent_calc(.85em-.5px),var(--notch)_.85em)]"] as const).map((side) => (
          <span key={side} aria-hidden className={cn("absolute top-0 size-[.85em]", side)} />
        ))}
        <span className="absolute inset-0 flex flex-col items-center justify-end overflow-hidden rounded-b-[inherit] pb-[.62em]">
          <AnimatePresence initial={false}>
            {shown.slice(0, -1).map((step, i) => (
              <motion.span
                key={first + i}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 0.35 + (0.5 * (i + 1)) / shown.length, height: "1.65em" }}
                exit={{ opacity: 0, height: 0 }}
                transition={reduce ? { duration: 0 } : { ...SPRING, opacity: { duration: 0.2 } }}
                className={cn(row, "overflow-hidden")}
              >
                {line(step)}
              </motion.span>
            ))}
          </AnimatePresence>
          <span className={cn("relative w-full transition-[height] duration-300", last ? "h-[1.65em]" : "h-0")}>
            <AnimatePresence initial={false}>
              {last && (
                <motion.span key={history.length} {...swap} className="absolute inset-0 flex justify-center">
                  <span className={row}>{line(last)}</span>
                </motion.span>
              )}
            </AnimatePresence>
          </span>
          <span className="relative h-[1.75em] w-full text-[1.12em] font-medium">
            <AnimatePresence initial={false}>
              <motion.span key={label} {...swap} className="absolute inset-0 flex justify-center">
                <span className={cn(row, "h-full")}>
                  <Pixels state={state} grid={grid} speed={speed} colors={[firstColor, secondColor, thirdColor, doneColor, failedColor]} />
                  {label}
                </span>
              </motion.span>
            </AnimatePresence>
          </span>
        </span>
      </motion.button>
      <div aria-hidden className="pointer-events-none invisible absolute top-0">
        <div ref={measure} className="flex w-max flex-col items-center px-[1.15em] pt-[.35em] pb-[.62em]">
          {shown.map((step, i) => (
            <span key={i} className={row}>
              {line(step)}
            </span>
          ))}
          <span className="flex h-[1.75em] items-center gap-[.55em] text-[1.12em] font-medium whitespace-nowrap">
            <span className="size-[.92em]" />
            {label}
          </span>
        </div>
      </div>
      <span role="status" className="sr-only">
        {label}
      </span>
    </div>
  )
}
