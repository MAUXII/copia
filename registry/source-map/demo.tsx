"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { SourceMap, type SourceField, type SourceMapProps } from "./source-map"

const MESSAGE = "Hi, a table for six, this Friday at 8\u00a0pm please. One of us is vegan.\n\nThanks, Nora"

const FIELDS: SourceField[] = [
  { name: "Name", from: "Nora", value: "Nora" },
  { name: "Guests", from: "six", value: "6" },
  { name: "Day", from: "this Friday", value: "Fri 24" },
  { name: "Time", from: "8\u00a0pm", value: "20:00" },
  { name: "Diet", from: "vegan", value: "1 vegan" },
]

/** The pickers' starting colours. Leaving one untouched keeps the piece's own. */
const DEFAULTS = { threadColor: "#3f9ae8", surfaceColor: "#262626" }

/** [wait before in ms, fields read, field that is lit]. */
const STEPS: [number, number, string | null][] = [
  [250, 1, null],
  [430, 2, null],
  [430, 3, null],
  [430, 4, null],
  [430, 5, null],
  [950, 5, "Guests"],
  [750, 5, "Time"],
  [750, 5, "Name"],
  [900, 5, null],
  [900, 0, null],
]

/** The first round plays through under the pointer; after it, pointing at a pair takes over. */
const FIRST_ROUND = 6500

/** Reads the message and lights a few pairs by itself, until you press, scroll or type. */
export default function Demo(props: Pick<SourceMapProps, keyof typeof DEFAULTS>) {
  const root = useRef<HTMLDivElement>(null)
  const [read, setRead] = useState(0)
  const [lit, setLit] = useState<string | null>(null)
  const [mine, setMine] = useState(false)
  const takeOver = useRef(() => {})

  useEffect(() => {
    const el = root.current
    if (!el) return
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setRead(FIELDS.length)
      setMine(true)
      return
    }
    let timer = 0
    let i = 0
    const next = () => {
      const [ms, count, name] = STEPS[i++ % STEPS.length]
      timer = window.setTimeout(() => {
        setRead(count)
        setLit(name)
        next()
      }, ms)
    }
    next()
    const mounted = performance.now()
    const give = () => {
      window.clearTimeout(timer)
      setRead(FIELDS.length)
      setMine(true)
    }
    takeOver.current = () => {
      if (performance.now() - mounted > FIRST_ROUND) give()
    }
    const stop = (e: Event) => {
      if (e.isTrusted) give()
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  const fields = useMemo(() => FIELDS.map((f, i) => (i < read ? f : { ...f, value: undefined })), [read])
  const colours: typeof props = {}
  for (const key of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) {
    if (props[key]?.toLowerCase() !== DEFAULTS[key]) colours[key] = props[key]
  }

  return (
    <div ref={root} className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-6">
      <SourceMap
        {...colours}
        title="Table for Friday"
        from="nora@example.com"
        message={MESSAGE}
        fields={fields}
        active={mine ? undefined : lit}
        onActiveChange={(name) => name && !mine && takeOver.current()}
      />
    </div>
  )
}
