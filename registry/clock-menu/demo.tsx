"use client"

import { Camera, Hash, Music2, Play } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { ClockMenu, type ClockMenuProps } from "./clock-menu"

const groups: ClockMenuProps["groups"] = [
  { title: "Menu", links: [{ label: "About" }, { label: "Pricing" }, { label: "Resources" }, { label: "Our features" }] },
  { title: "Legal", look: "small", links: [{ label: "Privacy policy" }, { label: "Terms and conditions" }] },
  { title: "Social media", look: "icons", links: [{ label: "Photos", icon: <Camera className="size-4" /> }, { label: "Posts", icon: <Hash className="size-4" /> }, { label: "Songs", icon: <Music2 className="size-4" /> }, { label: "Videos", icon: <Play className="size-4" /> }] },
]
const SCRIPT: [number, () => Partial<{ open: boolean; pointed: string | null }>][] = [
  [700, () => ({ open: true })], [650, () => ({ pointed: "0-0" })], [420, () => ({ pointed: "0-1" })], [420, () => ({ pointed: "0-2" })], [420, () => ({ pointed: "0-3" })],
  [420, () => ({ pointed: "1-0" })], [420, () => ({ pointed: "1-1" })], [500, () => ({ pointed: null })], [500, () => ({ open: false })], [900, () => ({})],
]

export default function ClockMenuDemo(props: Partial<ClockMenuProps>) {
  const [open, setOpen] = useState(false)
  const [pointed, setPointed] = useState<string | null>(null)
  // Null keeps the theme of the page around it.
  const [dark, setDark] = useState<boolean | null>(null)
  const [page, setPage] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const hands = useRef(false)
  useEffect(() => {
    const read = setTimeout(() => setPage(!!root.current?.closest(".dark, .light")?.classList.contains("dark") || (!root.current?.closest(".light") && document.documentElement.classList.contains("dark"))))
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => clearTimeout(read)
    let step = 0
    let timer: ReturnType<typeof setTimeout>
    const next = () => {
      if (hands.current) return setPointed(null)
      const now = SCRIPT[step++ % SCRIPT.length][1]()
      if (now.open !== undefined) setOpen(now.open)
      if (now.pointed !== undefined) setPointed(now.pointed)
      timer = setTimeout(next, SCRIPT[step % SCRIPT.length][0])
    }
    timer = setTimeout(next, SCRIPT[0][0])
    return () => {
      clearTimeout(timer)
      clearTimeout(read)
    }
  }, [])
  const stop = () => {
    hands.current = true
    setPointed(null)
  }
  return (
    <div ref={root} className="flex min-h-0 flex-1">
      <div onPointerDownCapture={stop} onKeyDownCapture={stop} className={`flex flex-1 justify-center bg-background p-5 pt-[max(20px,calc(50svh-215px))] text-foreground transition-colors duration-300 [@media(max-height:460px)]:pt-4 [@media(max-height:460px)]:[zoom:0.72] ${dark === null ? "" : dark ? "dark" : "light"}`}>
        <ClockMenu groups={groups} {...props} open={open} onOpenChange={setOpen} pointed={pointed} dark={dark ?? page} onDarkChange={setDark} className="self-start" />
      </div>
    </div>
  )
}
