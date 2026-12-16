"use client"

import { AnimatePresence, motion } from "motion/react"
import { useEffect, useRef, useState } from "react"
import { PullToRefresh, type PullState, type PullToRefreshHandle, type PullToRefreshProps } from "./pull-to-refresh"

type Row = { id: number; title: string; text: string; time: string; unread?: boolean; hue: [string, string] }

const START: Row[] = [
  { id: 1, title: "New template order", text: "Someone just bought the full kit", time: "2m", unread: true, hue: ["#ff8fd0", "#6a35ff"] },
  { id: 2, title: "Feedback on v2", text: "The dock feels so good, can we…", time: "18m", unread: true, hue: ["#7fe3ff", "#2b8cff"] },
  { id: 3, title: "Invoice paid", text: "Payment received, thank you", time: "1h", hue: ["#d6ff5a", "#0a8a8f"] },
  { id: 4, title: "Weekly digest", text: "Your numbers for the week", time: "3h", hue: ["#ffb866", "#c31f86"] },
  { id: 5, title: "Payout sent", text: "Your monthly payout is on its way", time: "1d", hue: ["#fff27a", "#ff4a2e"] },
]
const POOL: Omit<Row, "id">[] = [
  { title: "Nova sold again", text: "Two new orders since lunch", time: "now", unread: true, hue: ["#7dffea", "#3a3cff"] },
  { title: "New review on Kalypso", text: "Cleanest kit I bought this year", time: "now", unread: true, hue: ["#ffd3f1", "#ff4f9a"] },
  { title: "Render done", text: "Your 4K export is ready", time: "now", unread: true, hue: ["#c2ffd6", "#0a9a6a"] },
]
const LABEL: Record<PullState, string> = { idle: "Updated just now", pulling: "Pull to refresh", armed: "Release to refresh", refreshing: "Updating…" }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** An inbox that pulls itself every few seconds until you drag it; each refresh lands a new message on top. */
export default function Demo({ threshold = 88, color }: Pick<PullToRefreshProps, "threshold" | "color">) {
  const [rows, setRows] = useState(START)
  const [state, setState] = useState<PullState>("idle")
  const [touched, setTouched] = useState(false)
  const pull = useRef<PullToRefreshHandle>(null)
  const next = useRef(0)

  useEffect(() => {
    if (touched) return
    const first = setTimeout(() => pull.current?.pull(), 700)
    const id = setInterval(() => pull.current?.pull(), 3800)
    return () => {
      clearTimeout(first)
      clearInterval(id)
    }
  }, [touched])

  const refresh = async () => {
    await wait(1300)
    const row = POOL[next.current++ % POOL.length]
    setRows((r) => [{ ...row, id: Date.now() }, ...r].slice(0, 4))
  }

  return (
    <div className="grid flex-1 place-items-center p-6" onPointerDown={() => setTouched(true)}>
      <div className="w-[340px] overflow-hidden rounded-[28px] bg-muted">
        <div className="relative z-30 flex items-baseline justify-between bg-muted px-5 pt-5 pb-3">
          <h3 className="text-base font-semibold tracking-tight text-foreground">Inbox</h3>
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.small
              key={state}
              className="text-xs text-muted-foreground"
              initial={{ opacity: 0, y: 4, filter: "blur(3px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -4, filter: "blur(3px)" }}
              transition={{ duration: 0.18 }}
            >
              {LABEL[state]}
            </motion.small>
          </AnimatePresence>
        </div>
        <PullToRefresh ref={pull} threshold={threshold} color={color} onRefresh={refresh} onStateChange={setState} className="h-[210px] bg-muted">
          <ul className="px-5">
            <AnimatePresence initial={false}>
              {rows.map((row) => (
                <motion.li
                  key={row.id}
                  layout
                  initial={{ opacity: 0, y: -16, scale: 0.96, filter: "blur(4px)", height: 0 }}
                  animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)", height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  className="flex items-center gap-3 py-2.5"
                >
                  <span aria-hidden className="size-[38px] flex-none rounded-full" style={{ background: `radial-gradient(70% 70% at 20% 15%, ${row.hue[0]}, transparent 70%), ${row.hue[1]}` }} />
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[13px] font-medium text-foreground">{row.title}</b>
                    <span className="block truncate text-xs text-muted-foreground">{row.text}</span>
                  </span>
                  <time className="text-[11px] text-muted-foreground">{row.time}</time>
                  <span aria-hidden className="size-[7px] flex-none rounded-full" style={{ background: row.unread ? "#ff9f0a" : "transparent" }} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </PullToRefresh>
      </div>
    </div>
  )
}
