"use client"

import { useEffect, useState } from "react"
import { AiVoice, type AiVoiceProps } from "./ai-voice"

/** The pickers' starting colours. Leaving them untouched keeps the light and dark pairs. */
const DEFAULT_RECORD = "#fb2c36"
const DEFAULT_WAVE = "#000000"
const untouched = (color: string | undefined, initial: string) => (color?.toLowerCase() === initial ? undefined : color)

/** Records, reviews and sends by itself, until you press, type or scroll. Then it is yours. */
export default function Demo({ recordColor, waveColor, ...props }: Pick<AiVoiceProps, "microphone" | "recordColor" | "waveColor">) {
  const [auto, setAuto] = useState(true)

  useEffect(() => {
    if (!auto) return
    const stop = (event: Event) => {
      if (event.isTrusted) setAuto(false)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) window.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      for (const type of events) window.removeEventListener(type, stop, { capture: true })
    }
  }, [auto])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <div className="w-60 scale-[1.3]">
        <AiVoice {...props} demo={auto} recordColor={untouched(recordColor, DEFAULT_RECORD)} waveColor={untouched(waveColor, DEFAULT_WAVE)} />
      </div>
    </div>
  )
}
