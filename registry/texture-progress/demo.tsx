"use client"

import { useEffect, useState } from "react"
import { TextureProgress, type ProgressTexture, type TextureProgressProps } from "./texture-progress"

const JOBS: { texture: ProgressTexture; label: string; detail: string; at: number; speed: number }[] = [
  { texture: "drops", label: "Exporting film", detail: "24 of 57 clips", at: 0.42, speed: 1 },
  { texture: "bands", label: "Sending files", detail: "3.1 of 4.6 GB", at: 0.67, speed: 1.2 },
  { texture: "threads", label: "Drawing frames", detail: "Frame 412 of 1450", at: 0.28, speed: 0.9 },
  { texture: "diamond", label: "Building tiles", detail: "237 of 430 tiles", at: 0.55, speed: 0.75 },
  { texture: "grain", label: "Syncing photos", detail: "1,840 of 2,512", at: 0.73, speed: 0.7 },
  { texture: "liquid", label: "Filling backup", detail: "112 of 310 GB", at: 0.36, speed: 1.1 },
]

export default function TextureProgressDemo({ texture, label, ...props }: Partial<TextureProgressProps>) {
  const [clock, setClock] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setClock((c) => (c + 1) % 34), 260)
    return () => clearInterval(timer)
  }, [])
  // Wait, run to the end, rest there, run out, and come back.
  const value = (at: number, speed: number) => {
    if (clock < 4) return at
    if (clock < 22) return Math.min(1, at + (clock - 3) * 0.075 * speed)
    if (clock < 27) return 0
    return Math.min(at, (clock - 26) * 0.13 * speed)
  }
  const jobs = texture ? JOBS.filter((j) => j.texture === texture) : JOBS
  return (
    <div className="grid min-h-80 flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-4">
      <div className={`grid w-full gap-2.5 ${texture ? "max-w-[340px]" : "max-w-[470px] min-[420px]:grid-cols-2 [@media(min-height:520px)]:max-w-[620px]"}`}>
        {jobs.map((j) => <TextureProgress key={j.texture} {...props} texture={j.texture} label={label ?? j.label} detail={props.detail ?? j.detail} value={props.value ?? value(j.at, j.speed)} />)}
      </div>
    </div>
  )
}
