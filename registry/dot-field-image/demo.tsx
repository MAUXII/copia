"use client"

import { useEffect, useState } from "react"
import { DotFieldImage, type DotFieldImageProps } from "./dot-field-image"

const PICTURES = [
  { src: "/demo/dot-field-image/artistic-orchid.webp", alt: "An orchid", label: "Orchid, soft studio light" },
  { src: "/demo/dot-field-image/golden-lake.webp", alt: "A lake at sunset", label: "Lake at sunset, warm haze" },
]

/** Makes one picture after another. Press the frame for the next one. */
export default function Demo(props: Pick<DotFieldImageProps, "gap" | "speed" | "duration" | "warmColor" | "coolColor" | "color" | "background">) {
  const [turn, setTurn] = useState(0)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    const timer = setTimeout(
      () => {
        if (!loading) setTurn((n) => n + 1)
        setLoading(!loading)
      },
      loading ? 4300 : 3800,
    )
    return () => clearTimeout(timer)
  }, [loading, turn])

  return (
    <div className="flex min-h-80 flex-1">
      <div className="flex w-full items-center justify-center [container-type:size]">
        <DotFieldImage
          {...props}
          color={props.color?.toLowerCase() === "#fafafa" ? undefined : props.color}
          background={props.background?.toLowerCase() === "#262626" ? undefined : props.background}
          {...PICTURES[turn % 2]}
          loading={loading}
          className="mt-5 shrink-0 aspect-[5/6] h-auto w-[min(67cqh,86cqw,560px)]"
        />
      </div>
    </div>
  )
}
