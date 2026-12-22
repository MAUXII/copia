"use client"

import { useEffect, useRef, useState } from "react"
import { SpoilerText, type SpoilerTextProps } from "./spoiler-text"

// Where each press lands, as a share of the hidden phrase.
const PRESSES = [0.24, 0.7, 0.5, 0.88]

/** Presses the hidden phrase by itself, there and back, until you do. */
export default function Demo({ speckColor, toggle = true }: Pick<SpoilerTextProps, "toggle" | "speckColor">) {
  const line = useRef<HTMLParagraphElement>(null)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let count = 0
    let timer: ReturnType<typeof setTimeout>
    const press = () => {
      const el = line.current?.querySelector("[role=button]")
      const box = el?.getBoundingClientRect()
      if (el && box) {
        const clientX = box.left + box.width * PRESSES[count % PRESSES.length]
        el.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1, clientX, clientY: box.top + box.height / 2 }))
      }
      // 880 ms of motion either way, then a short look at the result.
      timer = setTimeout(press, count++ % 2 ? 1250 : 1650)
    }
    timer = setTimeout(press, 700)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <p
        ref={line}
        className="text-center text-[clamp(34px,10.5vw,54px)] leading-[1.16] font-semibold tracking-[-0.035em] text-balance"
      >
        <span className="text-muted-foreground">
          Nobody stole
          <br />
          the diamond.
        </span>
        <br />
        <SpoilerText
          className="-mx-[.14em] px-[.14em]"
          toggle={toggle}
          // The viewer always passes the picker's value; its untouched default means "follow the text".
          speckColor={speckColor?.toLowerCase() === "#fafafa" ? undefined : speckColor}
        >
          The cat sat on it.
        </SpoilerText>
      </p>
    </div>
  )
}
