"use client"

import { useEffect, useState } from "react"
import { AgentNotch, type AgentNotchProps, type AgentNotchStep } from "./agent-notch"

const RUN: { label: string; ms: number; done?: AgentNotchStep }[] = [
  { label: "Reading file", ms: 900, done: { text: "Read __root.tsx", detail: "55 lines" } },
  { label: "Thinking", ms: 1300 },
  { label: "Reading dropdown-menu.tsx", ms: 700, done: { text: "Read dropdown-menu.tsx", detail: "257 lines" } },
  { label: "Searching for usages", ms: 1000, done: { text: "Found 14 usages", detail: "6 files" } },
  { label: "Editing sidebar.tsx", ms: 1100, done: { text: "Edited sidebar.tsx", detail: "+18 −4" } },
  { label: "Running tests", ms: 1200, done: { text: "Ran tests", detail: "42 passed" } },
]

/** Works through a small task again and again. Press the notch to see its earlier steps. */
export default function Demo({ color, ...props }: Pick<AgentNotchProps, "size" | "grid" | "speed" | "color" | "firstColor" | "secondColor" | "thirdColor" | "textColor" | "doneColor" | "failedColor">) {
  const [at, setAt] = useState(0)
  const [open, setOpen] = useState<boolean>()
  const done = at >= RUN.length
  useEffect(() => {
    const timer = setTimeout(() => setAt(done ? 0 : at + 1), done ? 3200 : RUN[at].ms)
    return () => clearTimeout(timer)
  }, [at, done])
  return (
    <div className="min-h-80 flex-1 max-[700px]:[@media(min-height:520px)]:pt-16">
      <AgentNotch
        className="min-[700px]:[zoom:1.4] min-[1100px]:[zoom:1.55]"
        {...props}
        color={color === "#000000" ? undefined : color}
        label={done ? "Done in 6.5s" : RUN[at].label}
        state={done ? "done" : "working"}
        history={RUN.slice(0, at).flatMap((s) => s.done ?? [])}
        open={open ?? done}
        onOpenChange={setOpen}
      />
    </div>
  )
}
