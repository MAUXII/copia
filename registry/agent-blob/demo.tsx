"use client"

import { useEffect, useRef, useState } from "react"
import { AgentBlob, type AgentBlobProps, type BlobAgent } from "./agent-blob"

const AGENTS: BlobAgent[] = [
  { id: "a", title: "Fix the slow checkout", note: "Runs the tests again" },
  { id: "b", title: "Move the cart to the new API", note: "Wants to delete two files", state: "waiting" },
  { id: "c", title: "Write the release notes", note: "Reads 14 pull requests" },
  { id: "d", title: "Look for unused packages", note: "Checked 61 of 88" },
]

/** A hand that pulls the blob off the right edge, hangs it from the top, and opens it. In shares of the page. */
const TRIP: [number, number][] = [
  [1, 0.42],
  [0.84, 0.44],
  [0.6, 0.4],
  [0.42, 0.45],
  [0.4, 0],
]

/** On a phone it goes to the left edge, so the open list has nothing over its close button. */
const NARROW: [number, number][] = [...TRIP.slice(0, 3), [0.3, 0.45], [0, 0.42]]

export default function Demo({ color, inkColor, size = 40, ...props }: Pick<AgentBlobProps, "size" | "reach" | "color" | "inkColor" | "waitingColor">) {
  const box = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState(false)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const read = () => setScale(innerWidth >= 1100 ? 1.5 : innerWidth >= 700 ? 1.3 : 1)
    read()
    addEventListener("resize", read)
    return () => removeEventListener("resize", read)
  }, [])
  const [open, setOpen] = useState(false)
  const [asks, setAsks] = useState(false)
  useEffect(() => {
    if (own) return
    let frame = 0
    let start = 0
    let step = 0
    const trip = innerWidth < 480 ? NARROW : TRIP
    const send = (type: string, x: number, y: number) => {
      const el = box.current?.querySelector("button[aria-expanded]")
      const r = box.current?.getBoundingClientRect()
      if (el && r) el.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: r.left + x * r.width, clientY: r.top + y * r.height, pointerId: 77 }))
    }
    const play = (now: number) => {
      frame = requestAnimationFrame(play)
      start ||= now
      const t = (now - start) / 1000
      const legs = step < 2 ? trip : [...trip].reverse()
      const k = Math.min(1, Math.max(0, (step < 2 ? t - 0.7 : t - 8) / 1.9)) * (legs.length - 1)
      const i = Math.min(legs.length - 2, Math.floor(k))
      const f = (k - i) ** 2 * (3 - 2 * (k - i))
      const x = legs[i][0] + (legs[i + 1][0] - legs[i][0]) * f
      const y = legs[i][1] + (legs[i + 1][1] - legs[i][1]) * f
      if (step % 2 === 0 && k > 0) {
        send("pointerdown", x, y)
        step++
      } else if (step % 2 === 1) {
        send("pointermove", x, y)
        if (k >= legs.length - 1) {
          send("pointerup", x, y)
          step++
        }
      }
      setAsks(t > 2.4 && t < 12)
      setOpen(t > 3.3 && t < 7.4)
      if (t > 12.4) {
        start = now
        step = 0
      }
    }
    frame = requestAnimationFrame(play)
    return () => {
      cancelAnimationFrame(frame)
      send("pointerup", 0.5, 0.5)
    }
  }, [own])
  return (
    <div ref={box} className="relative min-h-80 flex-1 overflow-clip" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={() => setOwn(true)}>
      {/* A page to float over */}
      <div aria-hidden className="absolute inset-0 flex gap-[4%] p-[6%] [@media(min-height:520px)]:pt-24">
        <div className="flex w-[22%] flex-col gap-[1.1em] max-[480px]:hidden">
          {[70, 88, 56, 78, 64].map((w) => (
            <span key={w} className="h-[.7em] rounded-full bg-muted" style={{ width: `${w}%` }} />
          ))}
        </div>
        <div className="flex flex-1 flex-col gap-[1.1em]">
          <span className="h-[1.5em] w-[46%] rounded-full bg-muted" />
          <span className="mt-[.4em] h-[38%] rounded-[1.4em] bg-muted/70" />
          {[96, 90, 72].map((w) => (
            <span key={w} className="h-[.7em] rounded-full bg-muted" style={{ width: `${w}%` }} />
          ))}
        </div>
      </div>
      <AgentBlob
        {...props}
        size={size * scale}
        color={color === "#000000" ? undefined : color}
        inkColor={inkColor === "#ffffff" ? undefined : inkColor}
        agents={own || asks ? AGENTS : AGENTS.map((a) => ({ ...a, state: "running" }))}
        along={0.42}
        open={open}
        onOpenChange={setOpen}
      />
    </div>
  )
}
