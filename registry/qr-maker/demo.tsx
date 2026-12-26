"use client"

import { Coffee, Heart, Zap } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { QrMaker, type QrLook, type QrMakerProps } from "./qr-maker"

const centers = [
  { id: "heart", label: "Heart", icon: <Heart fill="currentColor" /> },
  { id: "zap", label: "Lightning", icon: <Zap fill="currentColor" /> },
  { id: "coffee", label: "Coffee", icon: <Coffee strokeWidth={2.6} /> },
]

/** The looks that the demo goes through by itself. */
const TOUR: QrLook[] = [
  { color: "#111111", dots: "squares", eyes: "square", center: null },
  { color: "#111111", dots: "dots", eyes: "round", center: null },
  { color: "#ff3b30", dots: "dots", eyes: "round", center: "heart" },
  { color: "#0a66ff", dots: "lines", eyes: "soft", center: "zap" },
  { color: "#7a3cf0", dots: "lines", eyes: "round", center: "coffee" },
]

export default function QrMakerDemo(props: Partial<QrMakerProps>) {
  const [look, setLook] = useState(TOUR[0])
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    const timer = setInterval(() => setLook(TOUR[++step % TOUR.length]), 1250)
    const stop = () => clearInterval(timer)
    el.addEventListener("pointerdown", stop, true)
    el.addEventListener("keydown", stop, true)
    return () => {
      stop()
      el.removeEventListener("pointerdown", stop, true)
      el.removeEventListener("keydown", stop, true)
    }
  }, [])
  return (
    <div ref={root} className="grid flex-1 place-items-center p-6 [@media(max-height:420px)]:[zoom:0.7]">
      <QrMaker value="https://copiaui.dev" centers={centers} {...props} look={look} onLookChange={setLook} />
    </div>
  )
}
