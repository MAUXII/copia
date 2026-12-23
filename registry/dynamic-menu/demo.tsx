"use client"

import { useEffect, useState } from "react"
import { DynamicMenu, type DynamicMenuProps } from "./dynamic-menu"

const ITEMS = [
  { label: "Projects", href: "#projects", badge: "24" },
  { label: "Studio", href: "#studio" },
  { label: "Notes", href: "#notes", badge: "New" },
  { label: "Say hello", href: "#hello" },
]

/** Opens and closes by itself until you press something. */
export default function Demo({ openWidth, color, textColor }: Pick<DynamicMenuProps, "openWidth" | "color" | "textColor">) {
  const [open, setOpen] = useState(false)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const toggle = (next: boolean) => {
      setOpen(next)
      timer = setTimeout(() => toggle(!next), next ? 2800 : 1400)
    }
    timer = setTimeout(() => toggle(true), 1500)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop, true))
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <DynamicMenu
        brand="Marrow"
        items={ITEMS}
        open={open}
        onOpenChange={setOpen}
        onSelect={(_, event) => event.preventDefault()}
        openWidth={openWidth}
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        color={color?.toLowerCase() === "#262626" ? undefined : color}
        textColor={textColor?.toLowerCase() === "#fafafa" ? undefined : textColor}
      />
    </div>
  )
}
