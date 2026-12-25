"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { motion } from "motion/react"
import { StreamText, type StreamTextProps } from "./stream-text"

const REPLY = "The lighthouse had not been lit in forty years, yet every night at nine the keeper climbed the stairs. He wiped the glass, checked the brass, and watched the dark sea for a ship that never came. Tonight, far out, a light answered."
const EFFECTS = [
  { id: "edge", name: "Soft edge", unit: "letter" },
  { id: "decode", name: "Decode", unit: "letter" },
  { id: "pixels", name: "Pixels", unit: "letter" },
  { id: "blur", name: "Blur", unit: "letter" },
  { id: "rise", name: "Rise", unit: "phrase" },
] as const

/** Writes the same reply in all five ways, one after the other, until you pick one. */
export default function Demo({ effect = "edge", ...props }: Pick<StreamTextProps, "effect" | "speed" | "tail" | "duration" | "color" | "frontColor">) {
  const [picked, setPicked] = useState(effect)
  const [run, setRun] = useState(0)
  const own = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => setPicked(effect), [effect])
  useEffect(() => () => clearTimeout(timer.current), [])
  const now = EFFECTS.find((e) => e.id === picked)!
  const next = useCallback(() => {
    timer.current = setTimeout(() => {
      if (own.current) return
      setPicked((p) => EFFECTS[(EFFECTS.findIndex((e) => e.id === p) + 1) % EFFECTS.length].id)
      setRun((n) => n + 1)
    }, 900)
  }, [])
  return (
    <div className="flex min-h-80 flex-1 flex-col items-center justify-center gap-[clamp(16px,5vh,56px)] px-6 py-5 [@media(min-height:520px)]:pb-24">
      <StreamText
        {...props}
        key={run}
        text={REPLY}
        effect={picked}
        unit={now.unit}
        onDone={next}
        className="max-w-[26em] text-[length:clamp(17px,3.1vw,34px)] leading-[1.42] tracking-[-.015em] text-pretty text-foreground"
      />
      <div role="group" aria-label="Effect" className="flex rounded-full bg-muted p-1 text-[13px] font-medium max-sm:text-xs">
        {EFFECTS.map((e) => (
          <button
            key={e.id}
            type="button"
            aria-pressed={e.id === picked}
            onClick={() => {
              own.current = true
              clearTimeout(timer.current)
              setPicked(e.id)
              setRun((n) => n + 1)
            }}
            className="relative cursor-pointer rounded-full px-3.5 py-1.5 whitespace-nowrap text-muted-foreground outline-ring transition-colors focus-visible:outline-2 aria-pressed:text-foreground max-sm:px-2"
          >
            {e.id === picked && <motion.span layoutId="stream-text-tab" transition={{ type: "spring", stiffness: 500, damping: 38 }} className="absolute inset-0 rounded-full bg-background shadow-sm dark:bg-foreground/12" />}
            <span className="relative">{e.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
