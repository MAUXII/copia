"use client"

// Rebuilt from Agents and subagents by nick (https://x.com/n___vc/status/2115869056582795401). Only the video was used.
import { useState, type CSSProperties } from "react"
import { Check, X } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type Subagent = {
  /** What it does now, or what it did: change the words when it finishes. */
  label: string
  done?: boolean
}
export type AgentTask = {
  id: string
  label: string
  /** "locked" never starts without you; "asking" waits for your answer now. */
  state: "waiting" | "running" | "done" | "locked" | "asking" | "declined"
  /** From 0 to 1, drawn as a pie while it runs. */
  progress?: number
  seconds?: number
  subagents?: Subagent[]
}

export type SubagentListProps = {
  tasks: AgentTask[]
  /** Your answer to a task that asks first. */
  onAnswer?: (id: string, approved: boolean) => void
  labels?: Partial<typeof LABELS>
  /** Text size in px. Everything else follows it. */
  size?: number
  runningColor?: string
  doneColor?: string
  className?: string
}

const LABELS = { asksFirst: "Asks first", approve: "Approve", decline: "Skip", skipped: "Skipped" }
const FOLD = { type: "spring", stiffness: 330, damping: 34 } as const
/** Heights in em: a task, a subagent, and the bends of the line above and below the subagents. */
const ROW = 2.35
const SUB = 1.85
const BEND = 0.85

function Mark({ task }: { task: AgentTask }) {
  const { state, progress = 0 } = task
  const turn = Math.min(1, Math.max(0, progress))
  const angle = turn * Math.PI * 2 - Math.PI / 2
  return (
    <svg viewBox="0 0 20 20" aria-hidden className="relative size-[1.25em] shrink-0 overflow-visible">
      <circle cx="10" cy="10" r="8.6" className="fill-background" />
      {state === "done" ? (
        <motion.g key="done" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}>
          <circle cx="10" cy="10" r="9.4" fill="var(--done)" />
          <motion.path d="m6 10.400 2.700 2.700 5.400-5.900" className="fill-none stroke-white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.25, delay: 0.08 }} />
        </motion.g>
      ) : state === "running" ? (
        <g key="running">
          <circle cx="10" cy="10" r="8.5" className="fill-none" stroke="var(--running)" strokeWidth="1.9" />
          {turn >= 0.999 ? <circle cx="10" cy="10" r="5.400" fill="var(--running)" /> : turn > 0.01 && <path d={`M10 10V4.600A5.400 5.400 0 ${turn > 0.5 ? 1 : 0} 1 ${(10 + 5.4 * Math.cos(angle)).toFixed(2)} ${(10 + 5.4 * Math.sin(angle)).toFixed(2)}Z`} fill="var(--running)" />}
        </g>
      ) : state === "locked" || state === "asking" ? (
        <g key="locked">
          <circle cx="10" cy="10" r="8.5" className="fill-none" stroke="var(--done)" strokeWidth="1.9" />
          <rect x="6.600" y="9" width="6.800" height="5" rx="1.200" fill="var(--done)" />
          <motion.path d="M8 9.200V7.700a2 2 0 0 1 4 0v1.500" className="fill-none" stroke="var(--done)" strokeWidth="1.400" initial={false} animate={{ y: state === "asking" ? -1.1 : 0 }} />
        </g>
      ) : (
        <g key="waiting" className="stroke-muted-foreground/60">
          <circle cx="10" cy="10" r="8.500" className="fill-none" strokeWidth="1.700" />
          {state === "declined" && <path d="M6.500 10h7" strokeWidth="1.700" strokeLinecap="round" />}
        </g>
      )}
    </svg>
  )
}

/** Seconds that roll over like a counter. */
function Seconds({ value }: { value: number }) {
  const reduce = useReducedMotion()
  return (
    <span className="flex text-muted-foreground tabular-nums">
      <span className="relative inline-grid h-[1.4em] justify-items-end overflow-hidden leading-[1.4em]">
        <AnimatePresence initial={false}>
          <motion.span key={value} className="[grid-area:1/1]" initial={{ y: reduce ? 0 : "100%", opacity: 0 }} animate={{ y: "0%", opacity: 1 }} exit={{ y: reduce ? 0 : "-100%", opacity: 0 }} transition={{ duration: 0.28, ease: "easeOut" }}>
            {value}
          </motion.span>
        </AnimatePresence>
      </span>
      <span className="leading-[1.4em]">s</span>
    </span>
  )
}

const SHIMMER = "animate-[subagent-shimmer_1.7s_linear_infinite] bg-[linear-gradient(100deg,var(--foreground)_35%,color-mix(in_oklab,var(--foreground)_38%,var(--background))_50%,var(--foreground)_65%)] bg-[length:260%_100%] bg-clip-text text-transparent motion-reduce:animate-none motion-reduce:bg-none motion-reduce:text-foreground"

/**
 * A plan an agent works through. The step that runs opens and lists its subagents on a branch of the
 * line, then folds shut with a check. A step with a lock stops and asks you first.
 */
export function SubagentList({ tasks, onAnswer, labels, size = 17, runningColor = "#f5a524", doneColor = "#2f7bf6", className }: SubagentListProps) {
  const words = { ...LABELS, ...labels }
  const reduce = useReducedMotion()
  const [opened, setOpened] = useState<string | null>(null)
  const fold = reduce ? { duration: 0 } : FOLD

  return (
    <ol className={cn("w-full text-foreground", className)} style={{ fontSize: size, "--running": runningColor, "--done": doneColor } as CSSProperties}>
      {tasks.map((task, i) => {
        const subs = task.subagents ?? []
        const unfolded = subs.length > 0 && (task.state === "running" || (task.state === "done" && opened === task.id))
        const passed = task.state === "done"
        const canOpen = passed && subs.length > 0
        const Row = canOpen ? "button" : "div"
        return (
          <li key={task.id} className="relative" style={{ "--line": passed ? "var(--done)" : "color-mix(in oklab,var(--foreground) 20%,var(--background))" } as CSSProperties} aria-current={task.state === "running" || task.state === "asking" ? "step" : undefined}>
            <Row
              {...(canOpen && { type: "button" as const, "aria-expanded": unfolded, onClick: () => setOpened(unfolded ? null : task.id) })}
              className={cn("relative flex w-full items-center gap-[.95em] text-left", canOpen && "cursor-pointer rounded-lg outline-ring focus-visible:outline-2")}
              style={{ height: `${ROW}em` }}
            >
              <Mark task={task} />
              <span className={cn("min-w-0 flex-1 truncate font-medium transition-colors duration-300", task.state === "running" ? SHIMMER : task.state === "done" ? "text-muted-foreground" : task.state === "locked" || task.state === "asking" ? "text-foreground" : "text-muted-foreground/65", task.state === "declined" && "line-through")}>{task.label}</span>
              {task.state === "locked" && (
                <span className="rounded-full bg-[color-mix(in_oklab,var(--running)_20%,var(--background))] px-[.75em] py-[.25em] text-[.84em] font-medium whitespace-nowrap text-[color-mix(in_oklab,var(--running)_72%,var(--foreground))]">{words.asksFirst}</span>
              )}
              {task.state === "asking" && (
                <motion.span initial={{ opacity: 0, scale: 0.9, filter: "blur(4px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} transition={{ duration: 0.25 }} className="flex gap-[.4em] text-[.84em] font-medium">
                  <button type="button" onClick={() => onAnswer?.(task.id, false)} className="flex h-[2.2em] cursor-pointer items-center gap-[.35em] rounded-full bg-muted px-[.9em] outline-offset-2 outline-ring hover:bg-foreground/12 focus-visible:outline-2">
                    <X className="size-[1em]" aria-hidden />
                    {words.decline}
                  </button>
                  <button type="button" onClick={() => onAnswer?.(task.id, true)} className="flex h-[2.2em] cursor-pointer items-center gap-[.35em] rounded-full bg-[var(--done)] px-[.9em] text-white outline-offset-2 outline-ring transition-[scale] focus-visible:outline-2 active:scale-95">
                    <Check className="size-[1em]" aria-hidden />
                    {words.approve}
                  </button>
                </motion.span>
              )}
              {task.state === "declined" && <span className="text-muted-foreground">{words.skipped}</span>}
              {(task.state === "running" || task.state === "done") && task.seconds !== undefined && <Seconds value={Math.floor(task.seconds)} />}
            </Row>
            {unfolded && <span aria-hidden className="absolute left-[.575em] h-[.55em] w-[.1em] bg-[var(--line)]" style={{ top: `${ROW - 0.55}em` }} />}
            <AnimatePresence initial={false}>
              {unfolded && (
                <motion.div
                  key="subs"
                  initial={{ height: 0 }}
                  animate={{ height: `${subs.length * SUB + BEND * 2}em` }}
                  exit={{ height: 0 }}
                  transition={fold}
                  className="relative overflow-hidden"
                >
                  {/* The line leaves the step, runs past the subagents and comes back */}
                  <svg viewBox="0 0 20 17" aria-hidden className="absolute top-0 left-[.3em] h-[.85em] w-[1em] fill-none stroke-[var(--line)] transition-colors" strokeWidth="2">
                    <path d="M6.500 0C6.500 10 17.500 7 17.500 17" />
                  </svg>
                  <span aria-hidden className="absolute left-[1.175em] w-[.1em] -translate-x-1/2 bg-[var(--line)] transition-colors" style={{ top: `${BEND}em`, bottom: `${BEND}em` }} />
                  <svg viewBox="0 0 20 17" aria-hidden className="absolute bottom-0 left-[.3em] h-[.85em] w-[1em] fill-none stroke-[var(--line)] transition-colors" strokeWidth="2">
                    <path d="M17.500 0C17.500 10 6.500 7 6.500 17" />
                  </svg>
                  <ul style={{ paddingTop: `${BEND}em` }}>
                    {subs.map((sub, k) => (
                      <motion.li
                        key={k}
                        initial={{ opacity: 0, y: reduce ? 0 : "-.5em", filter: "blur(4px)" }}
                        animate={{ opacity: 1, y: "0em", filter: "blur(0px)" }}
                        transition={{ duration: 0.3 }}
                        className="relative flex items-center pl-[2.2em]"
                        style={{ height: `${SUB}em` }}
                      >
                        <span
                          aria-hidden
                          className={cn("absolute left-[1.175em] size-[.5em] -translate-x-1/2 rounded-full transition-[background-color,box-shadow] duration-300", sub.done ? "bg-[color-mix(in_oklab,var(--foreground)_42%,var(--background))]" : "bg-[var(--running)] shadow-[0_0_0_.22em_color-mix(in_oklab,var(--running)_22%,transparent)]")}
                        />
                        <span className="relative grid min-w-0 text-[.94em]">
                          <AnimatePresence initial={false}>
                            <motion.span
                              key={sub.label}
                              initial={{ opacity: 0, filter: "blur(4px)" }}
                              animate={{ opacity: 1, filter: "blur(0px)" }}
                              exit={{ opacity: 0, filter: "blur(4px)" }}
                              transition={{ duration: 0.25 }}
                              className="truncate [grid-area:1/1]"
                            >
                              <span className={sub.done ? "text-muted-foreground" : SHIMMER}>{sub.label}</span>
                            </motion.span>
                          </AnimatePresence>
                        </span>
                      </motion.li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
            {/* Down to the next step: coloured once this one is done */}
            {i < tasks.length - 1 && (
              <>
                <span aria-hidden className={cn("absolute bottom-[-.55em] left-[.575em] w-[.1em] bg-[color-mix(in_oklab,var(--foreground)_20%,var(--background))]", unfolded ? "h-[.55em]" : "h-[1.1em]")} />
                <motion.span aria-hidden className={cn("absolute bottom-[-.55em] left-[.575em] w-[.1em] origin-top bg-[var(--done)]", unfolded ? "h-[.55em]" : "h-[1.1em]")} initial={false} animate={{ scaleY: passed ? 1 : 0 }} transition={reduce ? { duration: 0 } : { duration: 0.35, ease: "easeOut" }} />
              </>
            )}
          </li>
        )
      })}
      <style>{"@keyframes subagent-shimmer{from{background-position:130% 0}to{background-position:-130% 0}}"}</style>
    </ol>
  )
}
