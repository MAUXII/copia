"use client"

import { useEffect, useState } from "react"
import { ContextMap, type ContextItem, type ContextMapProps } from "./context-map"

const START: ContextItem[] = [
  { id: "system", label: "System prompt", kind: "system", tokens: 6200, fixed: true, detail: "Rules and tone" },
  { id: "tools", label: "Tool definitions", kind: "tools", tokens: 14800, detail: "8 tools ready", parts: ["GitHub", "Terminal", "Search", "Read file", "Edit file", "Browser", "Sentry", "Slack"] },
  { id: "memory", label: "Project memory", kind: "memory", tokens: 9400, detail: "Notes from the last refactor" },
  { id: "chat", label: "Chat", kind: "chat", tokens: 3200, detail: "You and the agent" },
]
/** What the agent reads next, in order. */
const NEXT: ContextItem[] = [
  { id: "spec", label: "checkout.spec.ts", kind: "file", tokens: 12400, detail: "Read at 0:12" },
  { id: "payment", label: "payment.ts", kind: "file", tokens: 21600, detail: "Read at 0:24" },
  { id: "tests", label: "Test run", kind: "result", tokens: 28400, detail: "20 runs, 3 failed", parts: ["Unit", "Checkout", "Refunds", "Webhooks"] },
  { id: "stripe", label: "stripe.ts", kind: "file", tokens: 15800, detail: "Read at 0:41" },
  { id: "search", label: "Search results", kind: "result", tokens: 24600, detail: "14 matches for “idempotency”" },
  { id: "logs", label: "Server logs", kind: "result", tokens: 26000, detail: "Last 200 lines" },
]

/** An agent at work: it reads until the window is nearly full, compacts, and goes on. */
export default function Demo(props: Pick<ContextMapProps, "gap" | "warnAt" | "systemColor" | "toolsColor" | "memoryColor" | "fileColor" | "chatColor" | "resultColor">) {
  const [items, setItems] = useState(START)
  /** A press holds the agent for a while, so the open block stays put. */
  const [held, setHeld] = useState(0)
  useEffect(() => {
    if (!held) return
    const timer = setTimeout(() => setHeld(0), 8000)
    return () => clearTimeout(timer)
  }, [held])
  const compact = () =>
    setItems((all) => [
      ...all.filter((i) => ["system", "tools", "memory"].includes(i.id)),
      { id: "summary", label: "Summary", kind: "chat", tokens: 5200, detail: "Everything so far, in short" },
      { id: "chat", label: "Chat", kind: "chat", tokens: 2400, detail: "You and the agent" },
    ])
  useEffect(() => {
    if (held) return
    const timer = setInterval(() => {
      setItems((all) => {
        const next = NEXT.find((n) => !all.some((i) => i.id === n.id))
        const grown = all.map((i) => (i.id === "chat" ? { ...i, tokens: i.tokens + 2300 } : i))
        return next ? [...grown, next] : grown
      })
    }, 750)
    return () => clearInterval(timer)
  }, [held])
  const full = items.reduce((n, i) => n + i.tokens, 0) > 172000
  useEffect(() => {
    if (!full || held) return
    const timer = setTimeout(compact, 1300)
    return () => clearTimeout(timer)
  }, [full, held])
  return (
    <div onClick={() => setHeld((n) => n + 1)} className="flex min-h-80 flex-1 p-4 [@media(min-height:520px)]:px-[4vw] [@media(min-height:520px)]:pt-20 [@media(min-height:520px)]:pb-20">
      <ContextMap {...props} className="min-[900px]:text-base" title="Checkout fixer" items={items} limit={200000} onCompact={compact} onDrop={(id) => setItems((all) => all.filter((i) => i.id !== id))} />
    </div>
  )
}
