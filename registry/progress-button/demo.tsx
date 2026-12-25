"use client"

import { useEffect, useRef, useState } from "react"
import { ProgressButton, type ProgressButtonProps, type ProgressPhase } from "./progress-button"

const NOTE: Record<ProgressPhase, string> = {
  idle: "Start it, then change your mind",
  running: "Press the button to pause it",
  paused: "Press again to go on",
  done: "You have the newest version",
  failed: "No connection",
}

/** Runs to the end once, then stops halfway, until you take over. */
export default function Demo({ color, inkColor, fillColor, ...props }: Pick<ProgressButtonProps, "duration" | "pausable" | "stickiness" | "color" | "inkColor" | "fillColor" | "failedColor">) {
  const box = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState(false)
  const [phase, setPhase] = useState<ProgressPhase>("idle")
  useEffect(() => {
    if (own) return
    const timers: ReturnType<typeof setTimeout>[] = []
    const press = (n: number) => box.current?.querySelectorAll("button")[n]?.click()
    const play = () => {
      const plan: [number, () => void][] = [
        [700, () => press(0)],
        [7600, () => press(0)],
        [9400, () => press(0)],
        [10600, () => press(0)],
        [11600, () => press(1)],
        [13000, play],
      ]
      plan.forEach(([ms, act]) => timers.push(setTimeout(act, ms)))
    }
    play()
    return () => timers.forEach(clearTimeout)
  }, [own])
  return (
    <div ref={box} className="flex min-h-80 flex-1 flex-col items-center justify-center gap-5 overflow-clip px-3 min-[700px]:gap-8 [@media(min-height:520px)]:pb-28" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <ProgressButton
        {...props}
        color={color === "#f8f8f8" ? undefined : color}
        inkColor={inkColor === "#0c0c0d" ? undefined : inkColor}
        fillColor={fillColor === "#c3c3c3" ? undefined : fillColor}
        onPhaseChange={setPhase}
        className="text-[27px] min-[700px]:text-[40px] min-[1100px]:text-[52px]"
      />
      <p className="text-[14px] text-muted-foreground min-[700px]:text-[18px] min-[1100px]:text-[22px]">{NOTE[phase]}</p>
    </div>
  )
}
