"use client"

import { useEffect, useRef, useState } from "react"
import { PixelFocus, type PixelFocusHandle, type PixelFocusProps } from "./pixel-focus"

type Controls = Pick<PixelFocusProps, "pixel" | "size" | "scatter" | "sway" | "frameColor">

/** Where the square goes, as [seconds, x, y]. */
const PATH = [
  [0, 0.27, 0.32],
  [0.7, 0.42, 0.3],
  [1.5, 0.57, 0.36],
  [2.3, 0.6, 0.6],
  [3.1, 0.42, 0.62],
  [3.9, 0.36, 0.4],
]
const LOOP = 6.4

/** The square wanders over the plant by itself until you take over. */
export default function Demo({ frameColor, sway = 7, ...props }: Controls) {
  const focus = useRef<PixelFocusHandle>(null)
  const byHand = useRef(-1e4)
  const [whole, setWhole] = useState(false)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    const start = performance.now()
    const timer = setInterval(() => {
      const t = ((performance.now() - start) / 1000) % LOOP
      setWhole(t > 4 && t < 5.7)
      // A pointer over the picture leads; the path waits for it to leave.
      if (performance.now() - byHand.current < 900) return
      const stop = PATH.findLast(([at]) => at <= t) ?? PATH[0]
      focus.current?.moveTo(stop[1], stop[2])
    }, 60)
    return () => clearInterval(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      setTouched(true)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="flex flex-1 items-center justify-center overflow-hidden" onPointerMove={(e) => e.isTrusted && (byHand.current = performance.now())}>
      <div className="h-[min(100vh,600px)] w-full max-w-[900px]">
        <PixelFocus
          {...props}
          ref={focus}
          src="https://image.tmdb.org/t/p/w1280/8xlq21ppNksi2qkH9zYg6go1pDt.jpg?pixel-focus"
          alt="A young woman in a dress made of flowers"
          sway={sway}
          still={0.4}
          focused={whole}
          onFocusedChange={setWhole}
          // The viewer always passes the picker's value; its untouched default means "follow the theme".
          frameColor={frameColor?.toLowerCase() === "#fafafa" ? undefined : frameColor}
        />
      </div>
    </div>
  )
}
