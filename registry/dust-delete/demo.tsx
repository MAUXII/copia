"use client"

import { useEffect, useRef, useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { DustDelete, type DustDeleteHandle, type DustDeleteProps } from "./dust-delete"

const MESSAGES = [
  { name: "Inês Rocha", time: "09:24", text: "Found the box of old photos. You were a very serious baby.", from: "#5ecbff", to: "#b79bff" },
  { name: "Theo Park", time: "11:02", text: "Dinner moved to eight. Bring the good olives, please!", from: "#ffc46b", to: "#ff5f8f" },
  { name: "Noor Haddad", time: "16:40", text: "The kiln is finally cool. Your blue bowl survived it.", from: "#8af0a4", to: "#1fa3c9" },
]

/** Deletes and undoes by itself, once in mid-air, until you press something. */
export default function Demo({
  cardColor,
  buttonColor,
  buttonTextColor,
  ...props
}: Pick<DustDeleteProps, "grain" | "undoTime" | "from" | "cardColor" | "buttonColor" | "buttonTextColor">) {
  const reduce = useReducedMotion()
  const dust = useRef<DustDeleteHandle>(null)
  const [n, setN] = useState(0)
  const next = useRef<ReturnType<typeof setTimeout>>(undefined)
  const { name, time, text, from, to } = MESSAGES[n % MESSAGES.length]

  useEffect(() => {
    // Called back in mid-air, gone again, called back late. Then the same, slower.
    const waits = [600, 950, 850, 1500]
    let timer: ReturnType<typeof setTimeout>
    const beat = (i: number) => {
      timer = setTimeout(
        () => {
          if (i % 2) dust.current?.undo()
          else dust.current?.remove()
          beat(i + 1)
        },
        waits[i] ?? (i % 2 ? 1700 : 2600),
      )
    }
    beat(0)
    const events = ["pointerdown", "keydown", "wheel"] as const
    const stop = (e: Event) => e.isTrusted && clearTimeout(timer)
    events.forEach((name) => addEventListener(name, stop, { passive: true, capture: true }))
    return () => {
      clearTimeout(timer)
      clearTimeout(next.current)
      events.forEach((name) => removeEventListener(name, stop, { capture: true }))
    }
  }, [])

  /** The viewer always passes the picker's value; its untouched default means "follow the theme". */
  const own = (color: string | undefined, untouched: string) => (color?.toLowerCase() === untouched ? undefined : color)

  return (
    <div className="grid flex-1 place-items-center p-6">
      <motion.div key={n} className="w-full max-w-[22rem]" initial={n ? { opacity: 0, y: reduce ? 0 : 14, scale: reduce ? 1 : 0.97 } : false} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 26 }}>
        <DustDelete
          {...props}
          ref={dust}
          cardColor={own(cardColor, "#262626")}
          buttonColor={own(buttonColor, "#fafafa")}
          buttonTextColor={own(buttonTextColor, "#0b0b0c")}
          // Really gone: the next message comes in.
          onDelete={() => (next.current = setTimeout(() => setN((i) => i + 1), 700))}
          className="w-full"
        >
          <div className="flex items-start gap-4">
            <span className="grid size-13 shrink-0 place-items-center rounded-full text-lg font-semibold text-white" style={{ backgroundImage: `linear-gradient(145deg, ${from}, ${to})` }}>
              {name[0]}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between">
                <span className="text-[17px] font-semibold tracking-tight">{name}</span>
                <span className="text-[13px] text-muted-foreground tabular-nums">{time}</span>
              </div>
              <p className="mt-0.5 text-[15px] leading-snug text-foreground/75">{text}</p>
            </div>
          </div>
        </DustDelete>
      </motion.div>
    </div>
  )
}
