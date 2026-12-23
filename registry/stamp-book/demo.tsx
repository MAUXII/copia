"use client"

import { useEffect, useState } from "react"
import { StampBook, type StampBookProps } from "./stamp-book"

const NAVY = "#1f2350"
const CREAM = "#f6ecd3"

/** Rows of nested arcs, the wave pattern of old prints. */
const WAVES = Array.from({ length: 8 }, (_, row) =>
  Array.from({ length: 7 }, (_, i) => ({ x: i * 24 - (row % 2 ? 12 : 0), y: 78 + row * 11 })),
).flat()

function Whale() {
  return (
    <svg viewBox="0 0 126 166" aria-hidden>
      <rect width="126" height="166" fill={CREAM} />
      <rect width="126" height="146" fill="#2f9a94" />
      <circle cx="98" cy="50" r="10" fill="#e8593a" />
      <g fill={CREAM}>
        <path d="M80 58h30a5 5 0 0 0 0-10 7 7 0 0 0-12-3 6 6 0 0 0-10 4 4.5 4.5 0 0 0-8 9Z" />
        <path d="M2 56h26a4 4 0 0 0 0-8 6 6 0 0 0-10-3 5 5 0 0 0-9 3 4 4 0 0 0-7 8Z" />
      </g>
      {WAVES.map(({ x, y }, i) => (
        <g key={i} fill="#2f9a94" stroke={CREAM} strokeWidth="1.1">
          <circle cx={x} cy={y + 12} r="12" />
          <circle cx={x} cy={y + 12} r="8" />
          <circle cx={x} cy={y + 12} r="4" />
        </g>
      ))}
      <rect y="146" width="126" height="20" fill={CREAM} />
      {/* Tail, body, belly, then the ink lines on top. */}
      <g stroke={NAVY} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
        <path d="M95 92c6-6 7-14 5-22 6 1 10 4 12 9 3-5 7-7 12-7-1 11-8 18-17 20 0 9-4 16-10 21Z" fill="#23707c" />
        <path d="M11 101c0-22 17-34 38-34 25 0 38 12 47 25 4 5 8 5 11 1-1 22-19 37-49 37-29 0-47-9-47-29Z" fill="#23707c" />
        <path d="M12 106c12 6 26 8 40 5 8-2 13 0 14 6 1 5-1 9-5 13h-3c-26 0-43-7-46-24Z" fill={CREAM} />
        <path d="M62 112c8 0 14 5 15 14-9 1-16-3-18-10Z" fill="#1c5d69" />
        <path d="M22 116c3 5 7 8 12 10M33 114c2 6 6 10 11 13M45 113c1 6 4 11 8 14" fill="none" strokeWidth="1.7" />
        <path d="M47 60c-1-8-7-11-12-9M47 60c0-9 6-13 12-10" fill="none" stroke={CREAM} strokeWidth="2.6" />
      </g>
      <circle cx="30" cy="96" r="3" fill={NAVY} />
      <circle cx="31" cy="95" r="1" fill={CREAM} />
      <circle cx="39" cy="103" r="3.2" fill="#e8593a" opacity="0.7" />
      <g fontFamily="Arial Black, Arial, sans-serif" fontWeight="900">
        <text x="63.5" y="25" textAnchor="middle" fontSize="20" textLength="112" lengthAdjust="spacingAndGlyphs" fill="#e8593a">SLOW SEA</text>
        <text x="62" y="23.5" textAnchor="middle" fontSize="20" textLength="112" lengthAdjust="spacingAndGlyphs" fill={NAVY}>SLOW SEA</text>
        <text x="6" y="36" fontSize="6.5" fill={NAVY}>FIELD SERIES</text>
        <text x="121" y="142" textAnchor="end" fontSize="21" fill="#e8593a" stroke={NAVY} strokeWidth="3" paintOrder="stroke">84</text>
        <text x="1" y="160" fontSize="9.5" fill={NAVY}>COPIA</text>
        <text x="125" y="160" textAnchor="end" fontSize="9.5" fill={NAVY}>AIR POST</text>
      </g>
    </svg>
  )
}

function Poppy() {
  const ink = "#4b4a63"
  return (
    <svg viewBox="0 0 116 179" aria-hidden>
      <rect width="116" height="179" fill="#eceadd" />
      <g fill="none" stroke={ink} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M40 168c2-24-2-44 6-68M41 150c-9-3-16-10-19-20 9 2 16 8 19 20ZM42 139c8-2 15-9 18-18-9 2-16 8-18 18ZM41 158c-8 0-14-3-19-8" />
        <path d="M44 118c10-10 20-20 22-36" />
        <path d="M66 82c-5-2-7-8-4-13 5 0 9 4 8 9-1 2-2 3-4 4Z" fill="#d9d6c4" />
        <path d="M47 100c-13 3-25-3-28-15 5-3 11-3 15 0-2-9 3-17 11-20 7 4 10 11 9 19 5-3 11-2 15 2-3 10-12 15-22 14Z" fill="#dd7a66" />
        <path d="M34 85c5 3 9 8 11 14M54 84c-4 4-7 9-7 15M45 66c-1 8 0 16 1 24" strokeWidth="0.8" />
        <circle cx="46" cy="93" r="4" fill={ink} />
      </g>
      <g fill={ink} fontFamily="Georgia, serif">
        <text transform="translate(93 14) rotate(90)" fontSize="15" letterSpacing="1.5">quiet hours</text>
        <text x="108" y="160" textAnchor="end" fontSize="16">63</text>
        <text x="108" y="170" textAnchor="end" fontSize="7" letterSpacing="0.8">COPIA</text>
      </g>
    </svg>
  )
}

const STAMPS = [
  { label: "Stamp: a poppy drawn in ink, 63", art: <Poppy />, width: 132, height: 195, paper: "#faf9f4" },
  { label: "Stamp: a whale in teal waves, 84", art: <Whale />, width: 142, height: 182, paper: CREAM },
]

type Step = { cover: number; peek: boolean; open: boolean }
/** One loop: [how long it stays, what the book does]. */
const LOOP: [number, Partial<Step>][] = [
  [600, { peek: false, open: false }],
  [650, { peek: true }],
  [1500, { open: true }],
  [750, { open: false, peek: false }],
]

/** Opens, closes and changes cover by itself until you press, type or scroll. */
export default function Demo(props: Pick<StampBookProps, "coverColor" | "frost">) {
  const [state, setState] = useState<Step>({ cover: 0, peek: false, open: false })
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const run = (i: number) => {
      const [ms, change] = LOOP[i % LOOP.length]
      const nextCover = i > 0 && i % LOOP.length === 0
      setState((s) => ({ ...s, ...change, cover: nextCover ? (s.cover + 1) % 3 : s.cover }))
      timer = setTimeout(() => run(i + 1), ms)
    }
    run(0)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      setTouched(true)
      setState((s) => ({ ...s, peek: false }))
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center overflow-hidden px-6 py-4">
      <StampBook
        {...props}
        stamps={STAMPS}
        title="Collected"
        subtitle="Mini archive"
        cover={state.cover}
        onCoverChange={(cover) => setState((s) => ({ ...s, cover }))}
        peek={state.peek}
        open={state.open}
        onOpenChange={(open) => setState((s) => ({ ...s, open }))}
      />
    </div>
  )
}
