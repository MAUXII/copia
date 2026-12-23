"use client"

import { useEffect, useState } from "react"
import { ThoughtDrawing, type ThoughtDrawingProps, type ThoughtStep } from "./thought-drawing"

const STEPS: ThoughtStep[] = [
  { text: "Looking through his messages", shape: "search" },
  { text: "He solved a puzzle cube last month", shape: "cube" },
  { text: "He likes puzzles and building things", shape: "puzzle" },
  { text: "A robot arm he builds himself is both", shape: "arm" },
  { text: "His birthday is on the 14th", shape: "gift" },
]

/** Thinks about a birthday present again and again. */
export default function Demo({ color, ...props }: Pick<ThoughtDrawingProps, "dot" | "morph" | "dust" | "turn" | "color">) {
  const [run, setRun] = useState(0)
  const [count, setCount] = useState(1)
  const done = count > STEPS.length
  useEffect(() => {
    const timer = setTimeout(
      () => {
        if (!done) return setCount(count + 1)
        setCount(1)
        setRun(run + 1)
      },
      done ? 2600 : count === 1 ? 1800 : count === 2 ? 3400 : 2600,
    )
    return () => clearTimeout(timer)
  }, [count, done, run])
  return (
    <div className="relative min-h-80 flex-1">
      <div className="absolute inset-0 mx-auto max-w-[1240px] px-5 py-4 [@media(min-height:520px)]:pt-10 [@media(min-height:520px)]:pb-28">
        <ThoughtDrawing key={run} {...props} color={color === "#000000" ? undefined : color} steps={STEPS.slice(0, count)} done={done} className="text-[14px] min-[700px]:text-[18px] min-[1100px]:text-[21px]" />
      </div>
    </div>
  )
}
