"use client"

import { useEffect, useRef, useState } from "react"
import { PREVIEW_THEMES } from "@/lib/previews"
import type { ControlValues } from "@/lib/jsx"
import { cn } from "@/lib/utils"

type Props = { origin: string; slug: string; name: string; values?: ControlValues; light?: boolean; run?: number; className?: string }

/**
 * The live demo of a Copia Original piece, in a frame from its own site. Theme,
 * props and "play again" travel as messages. It opens like any other piece; a
 * still picture takes its place only if the demo does not answer.
 */
export function OriginalStage({ origin, slug, name, values, light = false, run = 0, className }: Props) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [ready, setReady] = useState(false)
  const [late, setLate] = useState(false)
  const state = useRef({ values, light, run })

  useEffect(() => {
    state.current = { values, light, run }
    frame.current?.contentWindow?.postMessage({ type: "copia:stage", values, light, run }, origin)
  }, [origin, values, light, run])

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== origin || event.source !== frame.current?.contentWindow || event.data?.type !== "copia:ready") return
      setReady((was) => {
        // Its first word: it may have started after the state was sent.
        if (!was) frame.current?.contentWindow?.postMessage({ type: "copia:stage", ...state.current }, origin)
        return true
      })
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [origin])

  useEffect(() => {
    if (ready) return
    const timer = setTimeout(() => setLate(true), 9000)
    return () => clearTimeout(timer)
  }, [ready])

  const suffix = PREVIEW_THEMES.find((t) => t.theme === (light ? "light" : "dark"))!.suffix
  return (
    <div className={cn("relative overflow-hidden", light ? "light bg-background" : "dark bg-background", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- it lives on the other site */}
      {late && !ready && <img src={`${origin}/previews/${slug}${suffix}.webp`} alt="" className="absolute inset-0 size-full object-contain" />}
      <iframe
        ref={frame}
        src={`${origin}/embed/${slug}`}
        title={`${name} demo`}
        allow="autoplay; clipboard-write; fullscreen"
        className={cn("absolute inset-0 size-full transition-opacity duration-200", !ready && "pointer-events-none opacity-0")}
      />
    </div>
  )
}
