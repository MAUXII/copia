"use client"

import { useEffect, useRef } from "react"
import { SignaturePad, type PenPoint, type SignaturePadHandle, type SignaturePadProps } from "./signature-pad"

/** The picker needs a colour to start from; left alone, the pad keeps its light and dark blue. */
const INK = "#1e3a8a"

/** "Copia" in one go, then the dot on the i and the line under it. */
const SIGNATURE = [
  "M128 60C112 42 78 60 70 96C64 130 86 152 114 138C128 131 134 112 148 107C130 104 124 142 142 145C160 147 168 112 149 107C158 116 168 114 180 104C178 126 171 160 164 184C169 152 178 108 197 105C214 104 212 143 189 145C202 147 214 130 223 107C218 126 214 145 227 145C239 145 244 109 270 105C245 98 235 146 255 146C268 146 277 126 281 104C275 126 273 146 286 146C298 146 314 129 330 113",
  "M229 84L229 84",
  "M92 172C160 156 262 152 338 160",
]
const GAP = 160

/** Samples the paths into pen points, slower in the curves like a hand. */
function sign(): PenPoint[][] {
  let t = 0
  return SIGNATURE.map((d) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
    path.setAttribute("d", d)
    const length = path.getTotalLength()
    const steps = Math.max(2, Math.round(length / 3))
    const stroke: PenPoint[] = []
    let heading: number | undefined
    for (let i = 0; i <= steps; i++) {
      const { x, y } = path.getPointAtLength((i / steps) * length)
      const last = stroke.at(-1)
      if (last) {
        const next = Math.atan2(y - last.y, x - last.x)
        const turn = heading === undefined ? 0 : Math.abs(Math.atan2(Math.sin(next - heading), Math.cos(next - heading)))
        heading = next
        t += (length / steps) * 1.3 + turn * 24
      }
      stroke.push({ x, y, t })
    }
    t += GAP
    return stroke
  })
}

/** Signs and clears by itself until you take the pen. */
export default function Demo({ inkColor }: Pick<SignaturePadProps, "inkColor">) {
  const root = useRef<HTMLDivElement>(null)
  const pad = useRef<SignaturePadHandle>(null)

  useEffect(() => {
    const el = root.current
    if (!el) return
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      void pad.current?.write(sign())
      return
    }
    let timer: ReturnType<typeof setTimeout>
    let stopped = false
    const play = async () => {
      const done = await pad.current?.write(sign())
      if (stopped || !done) return
      timer = setTimeout(() => {
        pad.current?.clear()
        timer = setTimeout(play, 750)
      }, 1000)
    }
    timer = setTimeout(play, 300)
    const stop = (event?: Event) => {
      if (event && !event.isTrusted) return
      stopped = true
      clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => el.addEventListener(name, stop, { capture: true, passive: true }))
    return () => {
      stop()
      events.forEach((name) => el.removeEventListener(name, stop, { capture: true }))
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <SignaturePad ref={pad} inkColor={inkColor === INK ? undefined : inkColor} />
    </div>
  )
}
