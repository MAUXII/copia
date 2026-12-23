"use client"

import { useEffect, useState } from "react"
import { SubagentList, type AgentTask, type SubagentListProps } from "./subagent-list"

/** Each subagent: how long it takes, what it says while it works, and what it says after. */
const PLAN: { id: string; label: string; subs: [number, string, string][] }[] = [
  { id: "collect", label: "Collect fee data", subs: [[0.9, "Querying fee endpoints", "Queried 6 endpoints"], [0.9, "Normalizing rates", "Normalized rates to USD"]] },
  { id: "compare", label: "Compare validators", subs: [[0.8, "Ranking by uptime", "Ranked 40 validators"], [0.8, "Scoring commission", "Scored commission"]] },
  { id: "draft", label: "Draft the report", subs: [[0.8, "Pulling sources", "Pulled 24 sources"], [0.9, "Writing fee overview", "Wrote fee overview"], [0.9, "Writing validator section", "Wrote validator section"]] },
]
const HOLD = 0.35
/** Shown seconds run faster than the demo, so it stays short. */
const PACE = 2.4

function at(time: number, answer: boolean | null): AgentTask[] {
  let from = 0.7
  const tasks = PLAN.map(({ id, label, subs }): AgentTask => {
    const whole = subs.reduce((n, [s]) => n + s, 0) + HOLD
    const t = time - from
    from += whole + 0.15
    if (t < 0) return { id, label, state: "waiting" }
    let start = 0
    const shown = subs.flatMap(([length, now, after]) => {
      const mine = t - start
      start += length
      return mine < 0 ? [] : [{ label: mine >= length ? after : now, done: mine >= length }]
    })
    return { id, label, state: t >= whole ? "done" : "running", progress: t / (whole - HOLD), seconds: Math.min(t, whole) * PACE, subagents: shown }
  })
  return [...tasks, { id: "send", label: "Send to team", state: answer === null ? (time > from ? "asking" : "locked") : answer ? "done" : "declined" }]
}

/** Runs a plan to its last step, which waits for you. */
export default function Demo({ size, ...props }: Pick<SubagentListProps, "size" | "runningColor" | "doneColor">) {
  const [time, setTime] = useState(0)
  const [answer, setAnswer] = useState<boolean | null>(null)
  const over = time > 14
  useEffect(() => {
    const timer = setInterval(() => setTime((t) => t + 0.1), 100)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!over) return
    setTime(0)
    setAnswer(null)
  }, [over])
  return (
    <div className="grid min-h-80 flex-1 place-items-center px-6 [@media(min-height:520px)]:pb-12">
      <SubagentList {...props} size={size} tasks={at(time, answer)} onAnswer={(_, yes) => setAnswer(yes)} className="max-w-[27em] min-[700px]:[@media(min-height:520px)]:[zoom:1.25] min-[1100px]:[@media(min-height:640px)]:[zoom:1.5]" />
    </div>
  )
}
