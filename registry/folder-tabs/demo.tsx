"use client"

import { useEffect, useRef, useState } from "react"
import { FolderTabs, type FolderTab, type FolderTabsProps } from "./folder-tabs"

const page = (value: string, label: string, figure: string, line: string): FolderTab => ({
  value,
  label,
  content: (
    <div className="grid gap-2 px-7 pt-8 pb-9">
      <b className="text-[56px] leading-none font-semibold tracking-[-0.04em] tabular-nums">{figure}</b>
      <span className="text-[15px] leading-snug text-muted-foreground">{line}</span>
    </div>
  ),
})

const TABS = [
  page("route", "Route", "212 km", "Four days along the coast, mostly downhill."),
  page("weather", "Weather", "19°", "Sun until Thursday, then wind from the west."),
  page("beds", "Beds", "3 of 4", "One night still needs a place to sleep."),
  page("costs", "Costs", "€ 486", "Shared by three, trains included."),
  page("riders", "Riders", "3", "Ana, Rui and Mateus are in."),
  page("bikes", "Bikes", "2", "Rui rents his in Porto."),
  page("notes", "Notes", "14", "The last one is about the ferry."),
]

/** Walks through the tabs by itself until you press something. */
export default function Demo({
  surfaceColor,
  trackColor,
  ...props
}: Pick<FolderTabsProps, "radius" | "inset" | "surfaceColor" | "trackColor">) {
  const root = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState("route")
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    const scroller = () => root.current?.querySelector("[role=tablist]")?.parentElement?.parentElement
    const steps: [number, () => void][] = [
      [1000, () => setTab("weather")],
      [1000, () => setTab("costs")],
      [1100, () => setTab("beds")],
      [1300, () => scroller()?.scrollBy({ left: 260, behavior: "smooth" })],
      [900, () => setTab("bikes")],
      [1300, () => setTab("route")],
    ]
    let timer: ReturnType<typeof setTimeout>
    const run = (i: number) => {
      timer = setTimeout(() => {
        steps[i][1]()
        run((i + 1) % steps.length)
      }, steps[i][0])
    }
    run(0)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div ref={root} className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-6">
      <FolderTabs
        {...props}
        tabs={TABS}
        label="Trip"
        value={tab}
        onValueChange={setTab}
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        surfaceColor={surfaceColor?.toLowerCase() === "#232323" ? undefined : surfaceColor}
        trackColor={trackColor?.toLowerCase() === "#131313" ? undefined : trackColor}
        className="max-w-[440px]"
      />
    </div>
  )
}
