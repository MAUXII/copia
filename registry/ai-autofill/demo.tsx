"use client"

import { useEffect, useState } from "react"
import { AiAutofill, type AiAutofillProps, type AutofillField } from "./ai-autofill"
// Only for the wave. Its own install: npx shadcn@latest add @copia/distortion-wave
import { DistortionWave } from "../distortion-wave/distortion-wave"

const FIELDS: AutofillField[] = [
  { id: "title", label: "Title", placeholder: "Name this photo" },
  { id: "about", label: "Description", kind: "area", placeholder: "What is in it?" },
  { id: "tags", label: "Tags", kind: "tags" },
  { id: "album", label: "Collection", kind: "select", placeholder: "Choose one", options: ["Mountains", "Coasts", "Cities"] },
]
const suggest = () =>
  new Promise<Record<string, string | string[]>>((done) =>
    setTimeout(() => done({ title: "The green dress", about: "A woman in a green dress stands between dark rocks while the sea breaks behind her.", tags: ["Coast", "Waves"], album: "Coasts" }), 2000),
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
          <img src="https://image.tmdb.org/t/p/w1280/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg" alt="A woman in a green dress between dark rocks and the sea" />
        }
        className="h-auto [@media(min-height:520px)]:[&>form]:pb-24"
      />
    </div>
  )
}
