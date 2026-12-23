"use client"

import { useEffect, useState } from "react"
import { VoiceGlow, type VoiceGlowProps, type VoiceGlowState } from "./voice-glow"

const SAID = "Set a timer for ten minutes and remind me to call Ana".split(" ")

/** Listens to one sentence, thinks, stops, and starts again, until you press a button or type. */
export default function Demo(props: Pick<VoiceGlowProps, "microphone" | "pitch" | "height" | "firstColor" | "secondColor" | "thirdColor" | "fourthColor">) {
  const [state, setState] = useState<VoiceGlowState>("idle")
  const [words, setWords] = useState(0)
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (own) return
    const timers: ReturnType<typeof setTimeout>[] = []
    const later = (ms: number, run: () => void) => timers.push(setTimeout(run, ms))
    const play = () => {
      setWords(0)
      later(700, () => setState("listening"))
      SAID.forEach((_, i) => later(1500 + i * 270, () => setWords(i + 1)))
      later(5200, () => setState("thinking"))
      later(9400, () => setState("idle"))
      later(11000, play)
    }
    play()
    return () => timers.forEach(clearTimeout)
  }, [own])
  return (
    <div
      className="grid min-h-80 flex-1 place-items-center px-5 [@media(min-height:520px)]:pb-12"
      onPointerDownCapture={() => {
        if (own) return
        setOwn(true)
        setWords(0)
      }}
      onKeyDownCapture={() => setOwn(true)}
    >
      <VoiceGlow
        {...props}
        state={state}
        onStateChange={(next) => {
          setWords(0)
          setState(next)
        }}
        transcript={SAID.slice(0, words).join(" ")}
        className="h-[15em] max-w-[52em] text-[15px] max-[480px]:h-[20em] min-[700px]:h-[17em] min-[700px]:text-[18px] min-[1100px]:text-[20px]"
      />
    </div>
  )
}
