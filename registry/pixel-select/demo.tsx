"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { PixelSelect, type PixelOption, type PixelSelectProps } from "./pixel-select"

const MOODS: PixelOption[] = [
  { value: "aurora", label: "Polar Night", colors: ["#19d3a2", "#7a4dff"] },
  { value: "ember", label: "Last Ember", colors: ["#ffb01f", "#ff3d2e"] },
  { value: "tide", label: "Spring Tide", colors: ["#16a6f0", "#2447e8"] },
  { value: "moss", label: "Deep Moss", colors: ["#a6e22b", "#1fa04a"] },
  { value: "bloom", label: "Late Bloom", colors: ["#ff9ecb", "#e0359a"] },
]
const PLAY: [string, number][] = [["", 700], ["Last Ember", 1700], ["", 900], ["Late Bloom", 1700], ["", 1000], ["Deep Moss", 1700], ["", 1000], ["Spring Tide", 1700], ["", 1000]]

/** Picks a mood by itself until you do. The light on the page follows. */
export default function Demo({ surfaceColor, textColor, ...props }: Pick<PixelSelectProps, "pixel" | "speed" | "scatter" | "surfaceColor" | "textColor">) {
  const [mood, setMood] = useState("tide")
  const stage = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let i = 0
    let timer: ReturnType<typeof setTimeout>
    const next = () => {
      const [label, wait] = PLAY[i]
      timer = setTimeout(() => {
        const all = [...(stage.current?.querySelectorAll<HTMLElement>(label ? "[role=option]" : "[role=combobox]") ?? [])]
        all.find((el) => !label || el.textContent === label)?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }))
        // Its own presses leave no focus ring behind.
        ;(document.activeElement as HTMLElement | null)?.blur()
        i = i === PLAY.length - 1 ? 1 : i + 1
        next()
      }, wait)
    }
    next()
    const stop = (e: Event) => {
      if (e.isTrusted) clearTimeout(timer)
    }
    addEventListener("pointerdown", stop, true)
    addEventListener("keydown", stop, true)
    return () => {
      clearTimeout(timer)
      removeEventListener("pointerdown", stop, true)
      removeEventListener("keydown", stop, true)
    }
  }, [])

  return (
    <div ref={stage} className="relative grid flex-1 place-items-center overflow-clip text-[clamp(15px,min(3.2vw,4vh),30px)] [@media(min-height:520px)]:pb-28 [@media(max-height:400px)]:text-[14px]">
      {MOODS.map((m) => (
        <div
          key={m.value}
          aria-hidden
          className={cn("absolute inset-0 transition-opacity duration-1000", m.value === mood ? "opacity-[.17] dark:opacity-20" : "opacity-0")}
          style={{ background: `radial-gradient(60% 80% at 16% 108%, ${m.colors[0]}, transparent 70%), radial-gradient(60% 80% at 86% 108%, ${m.colors[1]}, transparent 70%)` }}
        />
      ))}
      <div className="relative h-[15.4em]">
        <PixelSelect
          options={MOODS}
          value={mood}
          onChange={setMood}
          {...props}
          surfaceColor={surfaceColor === "#ffffff" ? undefined : surfaceColor}
          textColor={textColor === "#000000" ? undefined : textColor}
          className="text-[1em]"
        />
      </div>
    </div>
  )
}
