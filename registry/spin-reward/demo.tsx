"use client"

import { useEffect, useRef } from "react"
import { SpinReward, type SpinRewardPrize, type SpinRewardProps } from "./spin-reward"

const PRIZES: SpinRewardPrize[] = [
  { name: "Sea of Clouds", detail: "No. 12 of 40, rare", content: <Picture src="/demo/spin-reward/sea-of-clouds.webp" /> },
  { name: "Desert Bloom", detail: "No. 31 of 40, common", content: <Picture src="/demo/spin-reward/desert-bloom.webp" /> },
  { name: "Lake Braies", detail: "No. 7 of 40, rare", content: <Picture src="/demo/spin-reward/lake-braies.webp" /> },
]

function Picture({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" draggable={false} className="size-full object-cover" />
}

/** Spins by itself once unless you press something first. */
export default function Demo(props: Pick<SpinRewardProps, "turns" | "color" | "paleColor" | "glowColor">) {
  const root = useRef<HTMLDivElement>(null)
  const next = useRef(0)
  useEffect(() => {
    const timer = setTimeout(() => root.current?.querySelector<HTMLElement>("[role=button]")?.click(), 5000)
    const stop = (e: Event) => e.isTrusted && clearTimeout(timer)
    const events = ["pointerdown", "keydown"] as const
    events.forEach((name) => addEventListener(name, stop, true))
    return () => {
      clearTimeout(timer)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
  }, [])

  return (
    <div ref={root} className="flex min-h-80 flex-1">
      <SpinReward {...props} draw={() => PRIZES[next.current++ % PRIZES.length]} title="Give it a spin" className="h-auto" />
    </div>
  )
}
