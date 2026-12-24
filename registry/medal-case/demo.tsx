"use client"

import { useEffect, useState } from "react"
import { MedalCase, type Medal, type MedalCaseProps } from "./medal-case"

const MEDALS: Medal[] = [
  { id: "first", name: "First Light", detail: "Ran before sunrise, ten times", earned: "12 Jan 2026", color: "#ff5a3c", shape: "hexagon" },
  { id: "hill", name: "Hill Eater", detail: "1,000 m of climbing in one week", earned: "3 Feb 2026", color: "#7a4dff", shape: "diamond" },
  { id: "tide", name: "Low Tide", detail: "A half marathon by the sea", earned: "29 Mar 2026", color: "#2f63f6", shape: "marquise" },
  { id: "moss", name: "Moss Trail", detail: "Five runs without a road", earned: "18 Apr 2026", color: "#54c41c", shape: "emerald" },
  { id: "ice", name: "Cold Start", detail: "Ran at ten below zero", earned: "7 Jan 2026", color: "#18a9cf", shape: "shield" },
  { id: "heart", name: "Red Zone", detail: "Twenty minutes above 170 bpm", earned: "22 May 2026", color: "#f6394c", shape: "kite" },
  { id: "gold", name: "Golden Hour", detail: "Your best 10 km: 42:18", earned: "14 Jun 2026", color: "#fbb42c", shape: "bar" },
  { id: "long", name: "The Long One", detail: "Run 42.2 km in one go", color: "#16cfa4", shape: "pentagon" },
]

/** Opens, shows one medal and closes, until you press something. */
export default function Demo(props: Pick<MedalCaseProps, "stagger" | "metalColor" | "sideColor" | "foamColor" | "rimColor" | "textColor">) {
  const [open, setOpen] = useState(false)
  const [held, setHeld] = useState<string | null>(null)
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (own) return
    const plan: [number, () => void][] = [
      [120, () => setOpen(true)],
      [4900, () => setHeld("gold")],
      [8200, () => setHeld(null)],
      [9600, () => setOpen(false)],
    ]
    let timers: ReturnType<typeof setTimeout>[] = []
    const play = () => {
      timers = plan.map(([at, act]) => setTimeout(act, at))
    }
    play()
    const loop = setInterval(play, 11600)
    return () => {
      clearInterval(loop)
      timers.forEach(clearTimeout)
    }
  }, [own])
  return (
    <div
      className="flex min-h-80 flex-1 [@media(min-height:520px)]:pt-3 [@media(min-height:520px)]:pb-24"
      onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
      onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
    >
      <MedalCase className="h-auto" {...props} medals={MEDALS} title="season 26" subtitle="medals earned this season" open={open} onOpenChange={setOpen} selected={held} onSelect={setHeld} />
    </div>
  )
}
