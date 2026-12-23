"use client"

import { useEffect, useState } from "react"
import { LenticularCard, type LenticularCardProps } from "./lenticular-card"

const frames = [
  { src: "/demo/lenticular-card/kyoto.webp", title: "Kyoto", detail: "Days 1 to 4" },
  { src: "/demo/lenticular-card/fuji.webp", title: "Mt. Fuji", detail: "Days 5 and 6" },
  { src: "/demo/lenticular-card/shibuya.webp", title: "Tokyo", detail: "Days 7 to 10" },
]

/** Sways by itself until you click, scroll or press a key; then it is yours to tilt. */
export default function Demo({ sway = true, ...props }: Pick<LenticularCardProps, "rib" | "sway" | "textColor" | "shadeColor" | "glintColor">) {
  const [touched, setTouched] = useState(false)
  const playing = sway && !touched

  useEffect(() => {
    const halt = (e: Event) => {
      if (e.isTrusted) setTouched(true)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const name of events) window.addEventListener(name, halt, { passive: true })
    return () => {
      for (const name of events) window.removeEventListener(name, halt)
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      {/* A short window (the preview recorder) gets the same piece, scaled to fit. */}
      <div
        className="w-[19rem] max-w-full [@media(max-height:400px)]:-my-28 [@media(max-height:400px)]:scale-[0.6]"
        // While it plays itself, a passing cursor does not take over.
        onPointerMoveCapture={(e) => playing && e.stopPropagation()}
      >
        <LenticularCard {...props} sway={playing} frames={frames} />
      </div>
    </div>
  )
}
