"use client"

// Rebuilt from a progress button by Aviral (https://x.com/aviralj02/status/2109600408251584896). Only the video was used.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react"
import { AnimatePresence, animate, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type ProgressPhase = "idle" | "running" | "paused" | "done" | "failed"

export type ProgressButtonProps = {
  /** The real work. Tell it how far you are, from 0 to 1. `await report(0.4)` also waits while it is paused. */
  task?: (report: (progress: number) => Promise<void>, signal: AbortSignal) => Promise<unknown>
  /** Without a task the fill just runs this long, in ms. */
  duration?: number
  /** Called with every new phase. */
  onPhaseChange?: (phase: ProgressPhase) => void
  /** The words of each phase. Letters that stay the same do not move. */
  labels?: Partial<Record<ProgressPhase, string>>
  /** A press on the button while it runs makes it wait. */
  pausable?: boolean
  /** Back to the start after this long, in ms. 0 keeps the last word. */
  settle?: number
  /** How long the neck of the drop holds on, 0 to 1. */
  stickiness?: number
  /** The button and its drop. The text colour of the theme when left out. */
  color?: string
  /** What is written on it. */
  inkColor?: string
  /** The part that is done. A little softer than the button when left out. */
  fillColor?: string
  /** The button when the work failed. */
  failedColor?: string
  className?: string
}

const WORDS: Record<ProgressPhase, string> = { idle: "Update", running: "Updating", paused: "Paused", done: "Updated", failed: "Try again" }
// In em: height, room for the icon, room after the words, and the space between button and drop.
const [TALL, LEAD, TRAIL, GAP] = [2.75, 2.6, 1.25, 0.66]

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/** The outline of a pill and a drop that melt into each other, by walking a grid over their distance field. */
function outline(w: number, h: number, drop: { x: number; r: number }, sticky: number, step: number) {
  // Melted, the shape grows by up to a quarter of the reach. The grid has to hold all of it.
  const pad = step * 2 + sticky / 4
  const cols = Math.ceil((Math.max(w, drop.x + drop.r) + pad * 2) / step) + 1
  const rows = Math.ceil((h + pad * 2) / step) + 1
  const field = (x: number, y: number) => {
    const qx = Math.max(0, Math.abs(x - w / 2) - (w / 2 - h / 2))
    // 2.3 in place of 2 squares the round ends a little
    const pill = (qx ** 2.3 + Math.abs(y) ** 2.3) ** (1 / 2.3) - h / 2
    const ball = Math.hypot(x - drop.x, y) - drop.r
    const near = Math.max(sticky - Math.abs(pill - ball), 0) / sticky
    return Math.min(pill, ball) - (near * near * sticky) / 4
  }
  const v = new Float32Array(cols * rows)
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) v[j * cols + i] = field(i * step - pad, j * step - pad - h / 2)
  const next = new Map<number, number>()
  const at = (id: number): [number, number] => {
    const n = id >> 1
    const t = v[n] / (v[n] - v[n + (id & 1 ? cols : 1)])
    return [((n % cols) + (id & 1 ? 0 : t)) * step - pad, (Math.floor(n / cols) + (id & 1 ? t : 0)) * step - pad - h / 2]
  }
  // For each way the corners can be inside: from which edge to which. 0 top, 1 right, 2 bottom, 3 left.
  const turns: Record<number, number[]> = { 1: [0, 3], 2: [1, 0], 3: [1, 3], 4: [2, 1], 5: [0, 3, 2, 1], 6: [2, 0], 7: [2, 3], 8: [3, 2], 9: [0, 2], 10: [1, 0, 3, 2], 11: [1, 2], 12: [3, 1], 13: [0, 1], 14: [3, 0] }
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < cols - 1; i++) {
      const n = j * cols + i
      const pairs = turns[(v[n] < 0 ? 1 : 0) | (v[n + 1] < 0 ? 2 : 0) | (v[n + cols + 1] < 0 ? 4 : 0) | (v[n + cols] < 0 ? 8 : 0)]
      if (!pairs) continue
      const edge = [n * 2, (n + 1) * 2 + 1, (n + cols) * 2, n * 2 + 1]
      for (let k = 0; k < pairs.length; k += 2) next.set(edge[pairs[k]], edge[pairs[k + 1]])
    }
  let d = ""
  while (next.size) {
    const loop: [number, number][] = []
    let id = next.keys().next().value as number
    for (let to = next.get(id); to !== undefined; to = next.get(id)) {
      loop.push(at(id))
      next.delete(id)
      id = to
    }
    const mid = (i: number) => [0, 1].map((k) => ((loop[i][k] + loop[(i + 1) % loop.length][k]) / 2).toFixed(2)).join(" ")
    d += `M${mid(loop.length - 1)}${loop.map((p, i) => `Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${mid(i)}`).join("")}Z`
  }
  return d
}

/**
 * A button that fills up while it works. A stop button buds off its side like a drop, and melts back in when
 * the work ends or when you change your mind.
 */
export function ProgressButton({
  task,
  duration = 4000,
  onPhaseChange,
  labels,
  pausable = true,
  settle = 1800,
  stickiness = 0.5,
  color,
  inkColor,
  fillColor,
  failedColor = "#ff5c4d",
  className,
}: ProgressButtonProps) {
  const words = { ...WORDS, ...labels }
  const clip = useId().replace(/[^a-zA-Z0-9]/g, "")
  const reduce = useStill()
  const [phase, setPhase] = useState<ProgressPhase>("idle")
  const root = useRef<HTMLDivElement>(null)
  const rulers = useRef<Record<string, HTMLSpanElement | null>>({})
  const paths = useRef<(SVGPathElement | null)[]>([])
  const fill = useRef<SVGRectElement>(null)
  const pill = useRef<HTMLButtonElement>(null)
  const stop = useRef<HTMLButtonElement>(null)
  const art = useRef<SVGSVGElement>(null)
  const work = useRef<{ abort: AbortController; go: (() => void)[]; paused: boolean; since: number } | null>(null)
  const sim = useRef({ em: 14, w: 0, vw: 0, out: 0, vo: 0, p: 0, goal: 0, frame: 0, last: 0, phase: "idle" as ProgressPhase, shown: 1 })
  const live = useRef({ onPhaseChange, words })
  useEffect(() => {
    live.current = { onPhaseChange, words }
  })
  const wide = useCallback((name: ProgressPhase) => LEAD + TRAIL + (rulers.current[name]?.offsetWidth ?? 80) / sim.current.em, [])

  const paint = useCallback(() => {
    const s = sim.current
    const busy = Math.min(1.2, Math.max(0, s.out))
    const across = s.w + busy * (TALL + GAP)
    const left = -across / 2
    const ball = { x: s.w - TALL / 2 + busy * (TALL + GAP), r: (TALL / 2) * (0.78 + 0.22 * Math.min(1, busy)) }
    // At rest nothing melts, so the button is a clean pill
    const melting = stickiness * (1.25 - Math.min(1, busy)) * Math.min(1, busy * 3)
    const d = outline(s.w, TALL, ball, TALL * Math.max(0.04, melting), 0.11)
    paths.current.forEach((el) => el?.setAttribute("d", d))
    // The viewBox moves instead of the shape, so the fill can count from the left end of the pill
    art.current?.setAttribute("viewBox", `${-12 - left} ${-TALL / 2 - 0.4} 24 ${TALL + 0.8}`)
    fill.current?.setAttribute("width", String(Math.max(0, s.p * s.w)))
    if (pill.current) {
      pill.current.style.width = `${s.w}em`
      pill.current.style.transform = `translateX(${left}em)`
    }
    if (stop.current) {
      stop.current.style.transform = `translateX(${left + ball.x - TALL / 2}em)`
      stop.current.style.opacity = String(Math.min(1, Math.max(0, busy * 1.6 - 0.35)))
    }
  }, [stickiness])

  const run = useCallback(() => {
    const s = sim.current
    if (s.frame) return
    s.last = 0
    const step = (now: number) => {
      const dt = Math.min(0.032, (now - (s.last || now - 16)) / 1000)
      s.last = now
      const busy = s.phase === "running" || s.phase === "paused"
      const w = wide(s.phase)
      if (reduce) Object.assign(s, { w, out: busy ? 1 : 0, vw: 0, vo: 0 })
      else
        for (let i = 0; i < 2; i++) {
          s.vw += ((w - s.w) * 420 - s.vw * 32) * (dt / 2)
          s.w += s.vw * (dt / 2)
          s.vo += (((busy ? 1 : 0) - s.out) * 250 - s.vo * (busy ? 21 : 30)) * (dt / 2)
          s.out += s.vo * (dt / 2)
        }
      s.p += (s.goal - s.p) * Math.min(1, dt * (s.goal < s.p ? 13 : 18))
      paint()
      const still = Math.abs(w - s.w) < 0.002 && Math.abs(s.vw) < 0.01 && Math.abs((busy ? 1 : 0) - s.out) < 0.002 && Math.abs(s.vo) < 0.01 && Math.abs(s.goal - s.p) < 0.001
      s.frame = still ? 0 : requestAnimationFrame(step)
    }
    s.frame = requestAnimationFrame(step)
  }, [paint, reduce, wide])

  const turn = useCallback(
    (next: ProgressPhase) => {
      sim.current.phase = next
      setPhase(next)
      live.current.onPhaseChange?.(next)
      run()
    },
    [run],
  )

  useLayoutEffect(() => {
    const s = sim.current
    const fit = () => {
      s.em = parseFloat(getComputedStyle(root.current!).fontSize)
      s.w = wide(s.phase)
      paint()
      root.current!.style.visibility = "visible"
    }
    fit()
    void document.fonts?.ready.then(fit)
    const watch = new ResizeObserver(fit)
    watch.observe(root.current!)
    return () => {
      watch.disconnect()
      cancelAnimationFrame(s.frame)
      s.frame = 0
    }
  }, [paint, wide])
  useEffect(() => () => work.current?.abort.abort(), [])
  useEffect(() => {
    if (phase !== "done" || !settle) return
    const timer = setTimeout(() => turn("idle"), settle)
    return () => clearTimeout(timer)
  }, [phase, settle, turn])

  const start = async () => {
    const s = sim.current
    const job = { abort: new AbortController(), go: [] as (() => void)[], paused: false, since: performance.now() }
    work.current = job
    const { signal } = job.abort
    s.goal = 0
    s.p = 0
    turn("running")
    const report = async (n: number) => {
      if (work.current !== job) return
      s.goal = Math.min(1, Math.max(0, n))
      run()
      if (job.paused) await new Promise<void>((done) => job.go.push(done))
    }
    const timer = async () => {
      let gone = 0
      for (let last = performance.now(); gone < duration && !signal.aborted; ) {
        await new Promise(requestAnimationFrame)
        const now = performance.now()
        if (!job.paused) gone += Math.min(100, now - last)
        last = now
        void report(gone / duration)
      }
    }
    let ok = true
    try {
      await (task ? task(report, signal) : timer())
    } catch {
      ok = false
    }
    if (work.current !== job) return
    work.current = null
    if (ok) {
      s.goal = 1
      turn("done")
      // The full bar fades with the change of words, and the next run starts empty
      setTimeout(() => sim.current.phase !== "running" && (sim.current.goal = sim.current.p = 0, paint()), 260)
    } else {
      s.goal = 0
      turn("failed")
      if (!reduce && root.current) animate(root.current, { x: [0, -7, 7, -5, 5, 0] }, { duration: 0.4 })
    }
  }
  const cancel = () => {
    const job = work.current
    if (!job) return
    work.current = null
    job.abort.abort()
    job.go.forEach((done) => done())
    sim.current.goal = 0
    turn("idle")
    pill.current?.focus({ preventScroll: true })
  }
  const press = () => {
    const job = work.current
    if (!job) return void start()
    // The second half of a double click is not a wish to pause
    if (!pausable || performance.now() - job.since < 350) return
    job.paused = !job.paused
    if (!job.paused) job.go.splice(0).forEach((done) => done())
    turn(job.paused ? "paused" : "running")
  }

  const busy = phase === "running" || phase === "paused"
  const icon = { className: "absolute inset-0 size-full", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const
  const swap = { initial: { opacity: 0, scale: reduce ? 1 : 0.5 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: reduce ? 1 : 0.5 }, transition: { duration: 0.18 } }
  return (
    <div
      ref={root}
      onKeyDown={(e) => e.key === "Escape" && cancel()}
      className={cn("invisible relative h-[2.75em] w-[24em] max-w-full text-[15px] leading-none font-medium select-none [--body:#18181b] [--done:#4b4b52] [--ink:#ffffff] dark:[--body:#f8f8f8] dark:[--done:#c3c3c3] dark:[--ink:#0c0c0d]", className)}
      style={{ color: "var(--ink)", ...(color && { "--body": color }), ...(inkColor && { "--ink": inkColor }), ...(fillColor && { "--done": fillColor }) } as CSSProperties}
    >
      <svg ref={art} aria-hidden viewBox="-12 -1.775 24 3.55" className="pointer-events-none absolute top-[-.4em] left-1/2 h-[3.55em] w-[24em] -translate-x-1/2 overflow-visible">
        <clipPath id={clip}>
          <path ref={(el) => void (paths.current[0] = el)} />
        </clipPath>
        <path ref={(el) => void (paths.current[1] = el)} className="transition-[fill] duration-300" style={{ fill: phase === "failed" ? failedColor : "var(--body)" }} />
        <g clipPath={`url(#${clip})`}>
          <rect ref={fill} x="0" y="-3" height="6" className="fill-[var(--done)] transition-opacity duration-200" opacity={phase === "done" ? 0 : phase === "paused" ? 0.7 : 1} />
        </g>
      </svg>
      <button
        ref={pill}
        type="button"
        onClick={press}
        aria-label={phase === "running" ? (pausable ? `${words.running}. Press to pause` : words.running) : phase === "paused" ? `${words.paused}. Press to go on` : words[phase]}
        className={cn("absolute top-0 left-1/2 h-full rounded-full outline-offset-3 outline-ring focus-visible:outline-2", (!busy || pausable) && "cursor-pointer")}
      >
        <span aria-hidden className="absolute top-1/2 left-[.95em] size-[1.1em] -translate-y-1/2 overflow-clip">
          <AnimatePresence initial={false}>
            {phase === "done" ? (
              <motion.svg key="done" {...icon} {...swap}>
                <motion.path d="M4.5 12.8 9.6 17.8 19.5 7" initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, delay: 0.1 }} />
              </motion.svg>
            ) : phase === "paused" ? (
              <motion.svg key="paused" {...icon} {...swap}>
                <path d="M8 5.5v13L18.5 12Z" fill="currentColor" />
              </motion.svg>
            ) : phase === "failed" ? (
              <motion.svg key="failed" {...icon} {...swap}>
                <path d="M19.5 12A7.5 7.5 0 1 1 17 6.4L19.5 9M19.5 4.5V9H15" />
              </motion.svg>
            ) : (
              <motion.svg key="arrow" {...icon} {...swap}>
                <motion.path
                  d="M12 4.5v15M5.8 13.3 12 19.5l6.2-6.2"
                  initial={false}
                  // Out at the bottom, in again at the top, for as long as it works
                  animate={phase === "running" && !reduce ? { y: [0, 26, 26, -26, -26, 0, 0] } : { y: 0 }}
                  transition={phase === "running" && !reduce ? { duration: 1.05, repeat: Infinity, times: [0, 0.26, 0.3, 0.301, 0.34, 0.62, 1], ease: "easeInOut" } : { duration: 0.2 }}
                />
              </motion.svg>
            )}
          </AnimatePresence>
        </span>
        <span aria-hidden className="absolute top-1/2 left-[2.6em] flex -translate-y-1/2 whitespace-pre">
          <AnimatePresence initial={false} mode="popLayout">
            {[...words[phase]].map((letter, i) => (
              <motion.span
                key={i + letter}
                initial={reduce ? { opacity: 0 } : { opacity: 0, filter: "blur(4px)", x: -3 }}
                animate={{ opacity: 1, filter: "blur(0px)", x: 0, transition: { duration: 0.2, delay: 0.05 + Math.max(0, i - 4) * 0.025 } }}
                exit={{ opacity: 0, filter: reduce ? "none" : "blur(4px)", transition: { duration: 0.12 } }}
              >
                {letter}
              </motion.span>
            ))}
          </AnimatePresence>
        </span>
      </button>
      <button ref={stop} type="button" data-stop inert={!busy} aria-label="Stop" onClick={cancel} className="group absolute top-0 left-1/2 grid h-full w-[2.75em] cursor-pointer place-items-center rounded-full opacity-0 outline-offset-3 outline-ring focus-visible:outline-2">
        <svg aria-hidden viewBox="0 0 24 24" className="size-[1.1em] transition-transform duration-300 ease-out group-hover:rotate-90 group-active:scale-75" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
      <span aria-hidden className="pointer-events-none invisible absolute top-0 left-0 flex size-0 overflow-clip">
        {(Object.keys(words) as ProgressPhase[]).map((name) => (
          <span key={name} ref={(el) => void (rulers.current[name] = el)} className="shrink-0 whitespace-pre">
            {[...words[name]].map((letter, i) => (
              <span key={i} className="inline-block whitespace-pre">
                {letter}
              </span>
            ))}
          </span>
        ))}
      </span>
      <span role="status" className="sr-only">
        {phase === "idle" ? "" : words[phase]}
      </span>
    </div>
  )
}
