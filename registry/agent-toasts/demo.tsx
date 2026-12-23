"use client"

import { useEffect, useRef, useState } from "react"
import { AgentToasts, type AgentToast, type AgentToastsProps } from "./agent-toasts"

const START: AgentToast[] = [
  { id: "tests", title: "Tests passed", body: "52 in 1m 12s", art: { kind: "tests", total: 52 } },
  { id: "merge", title: "Branch merged", body: "fix/checkout → main", art: { kind: "merge" } },
  { id: "deploy", title: "Deploy failed", body: "Migrate timed out", art: { kind: "steps", total: 5, done: 2, failed: true } },
  { id: "context", title: "Context almost full", body: "184k of 200k", art: { kind: "meter", value: 0.92 } },
  { id: "session", title: "Session finished", body: <>Auth <span className="text-emerald-600 dark:text-emerald-400">+142</span> <span className="text-rose-600 dark:text-rose-400">−38</span></>, art: { kind: "diff", added: 142, removed: 38 } },
]

/** They come in one by one, the pile opens, and the failed deploy is tried again. Until you take over. */
export default function Demo(props: Pick<AgentToastsProps, "peek" | "goodColor" | "badColor" | "busyColor" | "warnColor" | "mergeColor">) {
  const [toasts, setToasts] = useState<AgentToast[]>(START.slice(0, 1))
  const [open, setOpen] = useState(false)
  const [own, setOwn] = useState(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const change = (id: string, to: Partial<AgentToast>) => setToasts((all) => all.map((t) => (t.id === id ? { ...t, ...to } : t)))
  const later = (ms: number, run: () => void) => timers.current.push(setTimeout(run, ms))

  const retry = () => {
    change("deploy", { title: "Deploying", body: "Again from migrate", action: undefined, art: { kind: "steps", total: 5, done: 3 } })
    later(1700, () => change("deploy", { title: "Deploy live", body: "In 2m 4s", art: { kind: "steps", total: 5, done: 5 } }))
  }
  const compact = () => {
    change("context", { title: "Compacting", body: "Sums up 41 turns", action: undefined })
    later(1400, () => change("context", { title: "Context compacted", body: "184k → 62k tokens", art: { kind: "meter", value: 0.31 } }))
  }
  const withAction = (t: AgentToast): AgentToast => (t.id === "deploy" ? { ...t, action: { label: "Retry", onPress: retry } } : t.id === "context" ? { ...t, action: { label: "Compact", onPress: compact } } : t)

  useEffect(() => {
    if (own) return
    const all = timers.current
    const play = () => {
      setOpen(false)
      setToasts([START[0]])
      START.slice(1).forEach((t, i) => later(550 * (i + 1), () => setToasts((now) => [...now, withAction(t)])))
      later(2950, () => setOpen(true))
      later(4600, retry)
      later(7600, compact)
      later(11000, () => setOpen(false))
      later(12400, play)
    }
    play()
    return () => all.splice(0).forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [own])

  return (
    <div
      className="grid min-h-80 flex-1 grid-cols-[minmax(0,1fr)] place-items-center px-4 [@media(min-height:520px)]:pb-14"
      onPointerDownCapture={() => {
        if (own) return
        setOwn(true)
        setToasts((now) => START.map((t) => now.find((n) => n.id === t.id) ?? withAction(t)).map((t) => (t.title === "Deploying" || t.title === "Compacting" ? withAction(START.find((s) => s.id === t.id)!) : t)))
      }}
    >
      {toasts.length ? (
        <AgentToasts {...props} toasts={toasts} open={own ? undefined : open} onDismiss={(id) => setToasts((all) => all.filter((t) => t.id !== id))} className="text-[13px] max-[400px]:text-[13.5px] min-[700px]:text-[20px] min-[1100px]:text-[24px]" />
      ) : (
        <button type="button" onClick={() => setToasts(START.map(withAction))} className="cursor-pointer rounded-full bg-muted px-4 py-2 text-sm">
          Bring them back
        </button>
      )}
    </div>
  )
}
