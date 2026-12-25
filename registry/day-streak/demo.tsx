"use client"

import { useEffect, useState, type ReactNode } from "react"
import { Plus, RotateCcw, X } from "lucide-react"
import { DayStreak, type DayStreakProps } from "./day-streak"

/** What the count becomes, and how long to wait before it does, in ms. */
const PLAY = [
  [9, 600],
  [10, 1650],
  [11, 5200],
  [0, 3000],
  [1, 2600],
  [8, 3000],
]

function Round({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-[6.4em] cursor-pointer touch-manipulation flex-col items-center gap-[.6em] rounded-xl text-[12px] text-muted-foreground outline-offset-4 outline-ring transition-colors hover:text-foreground focus-visible:outline-2 min-[620px]:text-[14px] min-[1100px]:text-[17px]"
    >
      <span className="grid size-10 place-items-center rounded-full border border-border bg-background text-foreground transition-[background-color,scale] group-hover:bg-muted group-active:scale-90 [&_svg]:size-4 min-[620px]:size-12 min-[1100px]:size-16 min-[1100px]:[&_svg]:size-6">{children}</span>
      {label}
    </button>
  )
}

/** Adds days by itself until you press something. */
export default function Demo({ color, ...props }: Pick<DayStreakProps, "days" | "milestone" | "color" | "textColor" | "flameColor" | "glowColor" | "coreColor" | "milestoneColor" | "milestoneGlowColor">) {
  const [count, setCount] = useState(8)
  const [at, setAt] = useState(0)
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (own) return
    const timer = setTimeout(() => {
      setCount(PLAY[at][0])
      setAt((at + 1) % PLAY.length)
    }, PLAY[at][1])
    return () => clearTimeout(timer)
  }, [at, own])
  return (
    <div
      className="flex min-h-80 flex-1 flex-col items-center justify-center gap-9 px-4 min-[1100px]:gap-14 [@media(min-height:520px)]:pb-24"
      onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
      onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
    >
      <DayStreak
        defaultOpen
        className="text-[min(3.75vw,17.5px)] min-[620px]:text-[22px] min-[1100px]:text-[29px]"
        {...props}
        color={color === "#000000" ? undefined : color}
        startDay={5}
        count={count}
      />
      <div className="flex gap-2">
        <Round label="Add a day" onClick={() => setCount(count + 1)}>
          <Plus />
        </Round>
        <Round label="Miss a day" onClick={() => setCount(0)}>
          <X />
        </Round>
        <Round label="Start over" onClick={() => setCount(8)}>
          <RotateCcw />
        </Round>
      </div>
    </div>
  )
}
