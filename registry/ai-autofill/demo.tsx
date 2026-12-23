"use client"

import { useEffect, useState } from "react"
import { AiAutofill, type AiAutofillProps, type AutofillField } from "./ai-autofill"
// Only for the wave. Its own install: npx shadcn@latest add @copia/distortion-wave
import { DistortionWave } from "../distortion-wave/distortion-wave"

const FIELDS: AutofillField[] = [
  { id: "title", label: "Title", placeholder: "Name this photo" },
  { id: "about", label: "Description", kind: "area", placeholder: "What is in it?" },
  { id: "tags", label: "Tags", kind: "tags" },
  { id: "album", label: "Collection", kind: "select", placeholder: "Choose one", options: ["Mountains", "Lakes", "Cities"] },
]
const suggest = () =>
  new Promise<Record<string, string | string[]>>((done) =>
    setTimeout(() => done({ title: "Boats on Lake Braies", about: "Wooden rowing boats tied up on a green alpine lake, with the Dolomites behind them.", tags: ["Lake", "Boats"], album: "Lakes" }), 2000),
  )

/** Fills itself in once. Change a field and its mark turns into a way back. */
export default function Demo({
  wave = false,
  ...props
}: Pick<AiAutofillProps, "duration" | "spread" | "color1" | "color2" | "color3" | "color4" | "color5"> & { wave?: boolean }) {
  const [auto, setAuto] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setAuto(true), 1600)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div className="flex min-h-80 flex-1">
      <AiAutofill
        {...props}
        key={String(wave)}
        wave={wave && DistortionWave}
        auto={auto}
        fields={FIELDS}
        suggest={suggest}
        media={
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/demo/ai-autofill/lake-braies.webp" alt="Wooden boats on a mountain lake" />
        }
        className="h-auto [@media(min-height:520px)]:[&>form]:pb-24"
      />
    </div>
  )
}
