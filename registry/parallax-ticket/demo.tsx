"use client"

import { useEffect, useState } from "react"
import { ParallaxTicket, type ParallaxTicketProps } from "./parallax-ticket"

/** Floats, follows the pointer, and flips by itself until you press it. */
export default function Demo(
  props: Pick<ParallaxTicketProps, "tilt" | "depth" | "textColor" | "shadeColor" | "glareColor" | "codeColor" | "codeBackground">,
) {
  const [flipped, setFlipped] = useState(false)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const turn = (next: boolean) => {
      setFlipped(next)
      timer = setTimeout(() => turn(!next), next ? 1700 : 2600)
    }
    timer = setTimeout(() => turn(true), 2700)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center">
      {/* The negative margin gives back the height the scale leaves empty. */}
      <div className="-my-12 scale-[.72]">
        <ParallaxTicket
          {...props}
          image="https://image.tmdb.org/t/p/w1280/jHv81BZkKBhgkG1wNbUbMNvSEte.jpg"
          title={"Polar\nSounds"}
          details="Feb 14 · 21:00 · Tromsø"
          number="No. 0318"
          code="https://copiaui.dev"
          seat={[
            { label: "Row", value: "F" },
            { label: "Seat", value: "21" },
            { label: "Gate", value: "4" },
          ]}
          flipped={flipped}
          onFlippedChange={setFlipped}
        />
      </div>
    </div>
  )
}
