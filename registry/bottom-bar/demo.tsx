"use client"

import { Bookmark, House, Search, UserRound } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { BottomBar, type BottomBarProps } from "./bottom-bar"

const TABS = [
  { id: "home", label: "Home", icon: <House strokeWidth={1.9} />, color: "#2b8cff" },
  { id: "search", label: "Search", icon: <Search strokeWidth={1.9} />, color: "#ff8a1f" },
  { id: "saved", label: "Saved", icon: <Bookmark strokeWidth={1.9} />, color: "#ff4d6d" },
  { id: "profile", label: "Profile", icon: <UserRound strokeWidth={1.9} />, color: "#1fb871" },
]
/** The order it walks through by itself: short hops and long ones. */
const TOUR = ["saved", "home", "profile", "search"]

/** The pickers' starting colours. Leaving one untouched keeps its light and dark pair. */
const DEFAULTS = { activeColor: "#2b8cff", iconColor: "#a1a1a1", pillColor: "#1c3049", surfaceColor: "#262626" }
type Colours = Pick<BottomBarProps, keyof typeof DEFAULTS>

/** Walks from tab to tab by itself, until you press, scroll or type. */
export default function Demo(props: Colours) {
  const root = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState(TABS[0].id)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let i = 0
    const timer = setInterval(() => setTab(TOUR[i++ % TOUR.length]), 1200)
    const stop = (e: Event) => {
      if (e.isTrusted) clearInterval(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      clearInterval(timer)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  const colours: Colours = {}
  for (const key of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) {
    if (props[key]?.toLowerCase() !== DEFAULTS[key]) colours[key] = props[key]
  }
  // Picking one active colour replaces the four of the demo.
  const tabs = colours.activeColor ? TABS.map((t) => ({ ...t, color: undefined })) : TABS

  return (
    <div ref={root} className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-6">
      <div className="w-full scale-100 min-[440px]:scale-[1.35] min-[640px]:scale-[1.45]">
        <BottomBar {...colours} tabs={tabs} value={tab} onValueChange={setTab} />
      </div>
    </div>
  )
}
