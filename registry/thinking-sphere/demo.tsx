"use client"

import { useEffect, useState } from "react"
import { ThinkingSphere, type ThinkingSphereProps } from "./thinking-sphere"

const ANSWERS = ["Found it.", "Yes, on Friday.", "Three ways\nto fix it.", "All done."]

/** Thinks and answers by itself. Press it to ask again. */
export default function Demo({
  color,
  ...props
}: Pick<ThinkingSphereProps, "dots" | "size" | "fontSize" | "energy" | "interactive" | "color">) {
  const [step, setStep] = useState({ thinking: false, n: 0, first: true })
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused && !step.thinking) return
    const wait = step.first ? 500 : step.thinking ? 1750 : 2600
    const timer = setTimeout(
      () => setStep(({ thinking, n }) => ({ thinking: !thinking, n: thinking ? n + 1 : n, first: false })),
      wait,
    )
    return () => clearTimeout(timer)
  }, [step, paused])

  return (
    <div className="relative grid flex-1 place-items-center p-6">
      <button
        type="button"
        onClick={() => {
          setPaused(true)
          setStep(({ thinking, n }) => ({ thinking: !thinking, n: thinking ? n + 1 : n, first: false }))
        }}
        className="block w-full max-w-xl cursor-pointer rounded-[28px] focus-visible:outline-2 focus-visible:outline-ring"
      >
        <ThinkingSphere
          {...props}
          thinking={step.thinking}
          text={ANSWERS[(step.n + ANSWERS.length - 1) % ANSWERS.length]}
          className="h-68"
          // The untouched control follows the theme.
          color={color?.toLowerCase() === "#fafafa" ? undefined : color}
        />
      </button>
    </div>
  )
}
