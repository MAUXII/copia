"use client"

import { useEffect, useState } from "react"
import { TornadoText, type TornadoTextProps } from "./tornado-text"

const TEXT =
  "A first draft is mostly weather. Words blow in from everywhere, in no order, and for a while there is nothing to do but stand still and let them turn. Then one of them lands. The next one finds its place beside it, and the line begins to hold. By evening the air is clear, the page is full, and it looks as if it had always been written that way."

/** The storm comes back until you take hold of it. */
export default function Demo({ color, ...props }: Pick<TornadoTextProps, "duration" | "spin" | "size" | "debris" | "color">) {
  const [run, setRun] = useState(0)
  const [done, setDone] = useState(false)
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (!done || own) return
    const timer = setTimeout(() => {
      setDone(false)
      setRun((r) => r + 1)
    }, 2600)
    return () => clearTimeout(timer)
  }, [done, own])
  const take = (e: { nativeEvent: Event }) => e.nativeEvent.isTrusted && setOwn(true)
  return (
    <div className="flex min-h-80 flex-1" onPointerDownCapture={take} onKeyDownCapture={take}>
      <TornadoText
        {...props}
        color={color === "#000000" ? undefined : color}
        text={TEXT}
        run={run}
        onDone={() => setDone(true)}
        className="grid flex-1 place-items-center px-[7%] [@media(min-height:520px)]:pb-16"
        textClassName="max-w-[36em] text-[clamp(13px,min(3.9vw,3.6svh),27px)] leading-[1.75] tracking-[-.005em]"
      />
    </div>
  )
}
