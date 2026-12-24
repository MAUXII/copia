"use client"

import { useEffect, useState } from "react"
import { StandingCalendar, type StandingCalendarDay, type StandingCalendarProps, type StandingCalendarView } from "./standing-calendar"

const noise = (n: number) => Math.abs(Math.sin(n * 12.9898 + 4.1) * 43758.5453) % 1
const FULL = [27, 75, 118, 146, 153, 209]

/** A year at a small restaurant that does not exist: shut on Mondays and for two weeks in August. */
const DAYS: StandingCalendarDay[] = Array.from({ length: 366 }, (_, i) => {
  const date = new Date(Date.UTC(2025, 9, 6 + i))
  const iso = date.toISOString().slice(0, 10)
  const day = date.getUTCDay()
  const month = date.getUTCMonth()
  if (day === 1 || (month === 7 && date.getUTCDate() > 9 && date.getUTCDate() < 24)) return { date: iso }
  if (FULL.includes(i)) return { date: iso, value: 172 + Math.round(noise(i) * 12) }
  const week = [82, 0, 58, 66, 84, 118, 134][day]
  const season = 1 + 0.16 * Math.sin((i / 366) * Math.PI * 4 + 0.6) + (month === 11 ? 0.18 : 0)
  return { date: iso, value: Math.min(168, Math.round(week * season * (0.78 + noise(i + 7) * 0.44))) }
})
const open = DAYS.filter((d) => d.value !== undefined)
const best = open.reduce((a, b) => (b.value! > a.value! ? b : a))
const saturdays = open.filter((d) => new Date(d.date).getUTCDay() === 6)

/** View, picked level, and how long to wait before it, in ms. */
const PLAY: [StandingCalendarView, number | null, number][] = [
  ["skyline", null, 850],
  ["ranked", null, 4000],
  ["skyline", null, 3000],
  ["skyline", 4, 1800],
  ["skyline", null, 2600],
  ["calendar", null, 1600],
]

/** Stands up, sorts itself and lies down again until you press something. */
export default function Demo({ busyColor = "#1c8a60", fullColor = "#d64f37", ...props }: Pick<StandingCalendarProps, "height" | "turn" | "quietColor" | "steadyColor" | "busyColor" | "fullColor">) {
  const [view, setView] = useState<StandingCalendarView>("calendar")
  const [level, setLevel] = useState<number | null>(null)
  const [at, setAt] = useState(0)
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (own) return
    const timer = setTimeout(() => {
      setView(PLAY[at][0])
      setLevel(PLAY[at][1])
      setAt((at + 1) % PLAY.length)
    }, PLAY[at][2])
    return () => clearTimeout(timer)
  }, [at, own])
  return (
    <div
      className="flex min-h-80 flex-1 flex-col items-center p-5 [@media(min-height:520px)]:px-6 [@media(min-height:520px)]:pt-[4.5rem] [@media(min-height:520px)]:pb-28"
      onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
      onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
    >
      <StandingCalendar
        className="min-h-0 max-w-[1180px] flex-1 text-[12px] min-[700px]:text-[14px] min-[1100px]:text-[17px]"
        {...props}
        busyColor={busyColor}
        fullColor={fullColor}
        days={DAYS}
        unit="guests seated in a year"
        levelLabels={["Closed", "Quiet", "Steady", "Busy", "Full house"]}
        stats={[
          { label: "Nights open", value: `${open.length}`, note: `of ${DAYS.length} in the book` },
          { label: "Biggest night", value: `${best.value}`, note: new Date(best.date).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) },
          { label: "Full-house nights", value: `${open.filter((d) => d.value! >= 170).length}`, note: "170 guests or more", color: fullColor },
          { label: "Average Saturday", value: `${Math.round(saturdays.reduce((s, d) => s + d.value!, 0) / saturdays.length)}`, note: `guests, over ${saturdays.length} Saturdays`, color: busyColor },
        ]}
        view={view}
        onViewChange={setView}
        level={level}
        onLevelChange={setLevel}
      />
    </div>
  )
}
