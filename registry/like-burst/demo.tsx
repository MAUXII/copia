"use client"

import { useEffect, useState } from "react"
import { LikeBurst, type LikeBurstProps } from "./like-burst"

/** Seconds of one self-playing loop: like, two more likes arrive, unlike. */
const LIKE = 0.5
const OTHERS = 1.3
const UNLIKE = 1.95
const LOOP = 2.4

/** Likes itself, and hears from other people, until you take over. */
export default function Demo({ color, outlineColor }: Pick<LikeBurstProps, "color" | "outlineColor">) {
  const [liked, setLiked] = useState(false)
  const [count, setCount] = useState(1284)

  useEffect(() => {
    let timers: ReturnType<typeof setTimeout>[] = []
    const at = (seconds: number, run: () => void) => timers.push(setTimeout(run, seconds * 1000))
    const play = () => {
      timers = []
      at(LIKE, () => setLiked(true))
      at(OTHERS, () => setCount((n) => n + 2))
      at(UNLIKE, () => setLiked(false))
      at(LOOP, play)
    }
    play()
    const events = ["pointerdown", "keydown", "wheel"] as const
    const stop = (e?: Event) => {
      if (e && !e.isTrusted) return
      timers.forEach(clearTimeout)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => stop()
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <div className="scale-[1.6]">
        <LikeBurst
          liked={liked}
          onLikedChange={setLiked}
          count={count}
          color={color}
          // The viewer always passes the picker's value; its untouched default means "follow the theme".
          outlineColor={outlineColor?.toLowerCase() === "#c7c7c7" ? undefined : outlineColor}
        />
      </div>
    </div>
  )
}
