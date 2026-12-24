"use client"

import { useEffect, useRef } from "react"
import { SignedBadge, type SignedBadgeHandle, type SignedBadgeProps } from "./signed-badge"

/** "Theo", with a long tail. */
const SIGNATURE = [
  "M.7 1.15C1.5.85 2.6.7 3.5.85",
  "M2.15.9C2 1.75 1.75 2.55 1.35 3.05C1.05 3.4.7 3.15 1 2.8C1.7 2.2 2.95 1.6 3.35.75C3.55.25 3.05.3 2.95.95C2.85 1.75 2.75 2.4 2.55 3C2.85 2.2 3.45 1.9 3.55 2.3C3.6 2.65 3.35 3.05 3.85 2.95C4.45 2.8 4.95 2.25 4.65 1.95C4.25 1.75 3.95 2.55 4.35 2.85C4.85 3.1 5.4 2.55 5.75 2.1C5.35 2.05 5.2 2.8 5.6 2.85C6.1 2.9 6.3 2.15 5.9 2.05C6.6 2.4 7.2 2.05 7.8 1.85C8.7 1.55 9.4 1.95 10.4 1.35",
]

/** A felt table with a pass on it. It gets signed and sealed by itself until you touch it. */
export default function Demo({ cardColor, inkColor, ...props }: Pick<SignedBadgeProps, "holdDuration" | "lanyard" | "cardColor" | "inkColor" | "sleeveColor" | "strapColor" | "statusColor">) {
  const badge = useRef<SignedBadgeHandle>(null)

  useEffect(() => {
    let timers: number[] = []
    const later = (ms: number, act: () => void) => timers.push(window.setTimeout(act, ms))
    const play = () => {
      later(250, () => badge.current?.sign(SIGNATURE))
      later(1500, () => badge.current?.hold(true))
      later(7600, () => badge.current?.reset())
      later(8400, play)
    }
    play()
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      timers.forEach(clearTimeout)
      timers = []
      badge.current?.hold(false)
    }
    addEventListener("pointerdown", stop, true)
    addEventListener("keydown", stop, true)
    return () => {
      timers.forEach(clearTimeout)
      removeEventListener("pointerdown", stop, true)
      removeEventListener("keydown", stop, true)
    }
  }, [])

  return (
    <div className="relative grid flex-1 place-items-center overflow-clip pt-[6vh] text-[min(3.1vw,2.8vh,24px)] [@media(min-height:520px)]:text-[min(3.3vw,2.5vh,24px)] [--felt:#a9c79c] [--glow:#dbe9c8] [--deep:#7fa878] dark:[--felt:#2f5636] dark:[--glow:#5d8552] dark:[--deep:#183421] [@media(min-height:520px)]:pb-24">
      <div aria-hidden className="absolute inset-0 bg-(--felt) [background-image:radial-gradient(46%_60%_at_72%_0%,var(--glow),transparent),radial-gradient(50%_60%_at_8%_100%,var(--deep),transparent),radial-gradient(40%_50%_at_100%_80%,var(--glow),transparent_80%),radial-gradient(38%_52%_at_24%_18%,var(--deep),transparent_76%)]" />
      <svg aria-hidden className="absolute inset-0 size-full opacity-30 mix-blend-overlay">
        <filter id="felt">
          <feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#felt)" />
      </svg>
      <SignedBadge
        ref={badge}
        name="Theo Lambert"
        avatar="/demo/signed-badge/avatar.webp"
        details={["Studio Fold", "Speaker"]}
        title="Paper & Type 2027"
        field={{ label: "Issued on", value: "Feb 12, 2027" }}
        notes={["All three days", "Backstage", "Dinner"]}
        {...props}
        cardColor={cardColor === "#ffffff" ? undefined : cardColor}
        inkColor={inkColor === "#000000" ? undefined : inkColor}
        className="text-[1em]"
      />
    </div>
  )
}
