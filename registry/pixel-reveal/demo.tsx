"use client"

import { useEffect, useState } from "react"
import { RefreshCw } from "lucide-react"
import { PixelReveal, type PixelRevealProps } from "./pixel-reveal"

const PICTURES = [
  { src: "/demo/pixel-reveal/desert-bloom.webp", alt: "Flowers in a desert" },
  { src: "/demo/pixel-reveal/lake-braies.webp", alt: "A mountain lake" },
  { src: "/demo/pixel-reveal/sea-of-clouds.webp", alt: "Peaks above the clouds" },
]

/** Makes one picture after another. */
export default function Demo(props: Pick<PixelRevealProps, "cell" | "speed" | "duration" | "color" | "background">) {
  const [turn, setTurn] = useState(0)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    const timer = setTimeout(
      () => {
        if (!loading) setTurn((n) => n + 1)
        setLoading(!loading)
      },
      loading ? 3300 : 4200,
    )
    return () => clearTimeout(timer)
  }, [loading, turn])

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4">
      <PixelReveal
        {...props}
        color={props.color?.toLowerCase() === "#fafafa" ? undefined : props.color}
        background={props.background?.toLowerCase() === "#262626" ? undefined : props.background}
        {...PICTURES[turn % 3]}
        loading={loading}
        className="size-60"
      />
      <button
        type="button"
        disabled={loading}
        onClick={() => {
          setTurn((n) => n + 1)
          setLoading(true)
        }}
        className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground outline-ring transition-opacity hover:text-foreground focus-visible:outline-2 disabled:opacity-40"
      >
        <RefreshCw className="size-3.5" />
        Make another
      </button>
    </div>
  )
}
