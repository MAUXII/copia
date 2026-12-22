"use client"

import { useEffect, useState } from "react"
import { House, Inbox, Layers, Settings2 } from "lucide-react"
import { SidebarCollapse, type SidebarCollapseProps } from "./sidebar-collapse"

const ITEMS = [
  { id: "home", label: "Home", icon: <House /> },
  { id: "inbox", label: "Inbox", icon: <Inbox />, badge: 4 },
  { id: "projects", label: "Projects", icon: <Layers /> },
  { id: "settings", label: "Settings", icon: <Settings2 /> },
]

const LOGO = (
  <span
    className="block size-7 rounded-[9px]"
    style={{
      background:
        "radial-gradient(70% 70% at 12% 10%, #ffe0ae 0, transparent 70%), radial-gradient(75% 75% at 88% 96%, #ff3d88 0, transparent 72%), #ff8765",
    }}
  />
)

// [open, page], one every 900ms
const PLAN: [boolean, string][] = [
  [true, "home"],
  [true, "projects"],
  [true, "inbox"],
  [false, "inbox"],
]

/** Folds, opens and changes page by itself until you press something. */
export default function Demo({
  badgeColor,
  badgeTextColor,
}: Pick<SidebarCollapseProps, "badgeColor" | "badgeTextColor">) {
  const [open, setOpen] = useState(true)
  const [page, setPage] = useState("home")
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let n = 0
    const timer = setInterval(() => {
      const [nextOpen, nextPage] = PLAN[++n % PLAN.length]
      setOpen(nextOpen)
      setPage(nextPage)
    }, 900)
    return () => clearInterval(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-4">
      <div className="scale-[1.14]">
        <SidebarCollapse
          items={ITEMS}
          title="Fieldnote"
          logo={LOGO}
          // The viewer always passes the picker's value; its untouched default means "follow the theme".
          badgeColor={badgeColor?.toLowerCase() === "#fafafa" ? undefined : badgeColor}
          badgeTextColor={badgeTextColor?.toLowerCase() === "#0b0b0c" ? undefined : badgeTextColor}
          open={open}
          onOpenChange={setOpen}
          value={page}
          onValueChange={setPage}
        />
      </div>
    </div>
  )
}
