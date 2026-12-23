"use client"

import { useEffect, useState, type ReactNode } from "react"
import { StickerSuitcase, type StickerSuitcaseProps, type SuitcaseSticker } from "./sticker-suitcase"

const name = (text: string, y: number, size: number, fill: string, width: number) => (
  <text x="50" y={y} textAnchor="middle" fontSize={size} fontWeight="800" fontFamily="Arial, Helvetica, sans-serif" textLength={width} lengthAdjust="spacingAndGlyphs" fill={fill}>
    {text}
  </text>
)
const pine = (x: number, y: number, s: number, fill: string) => <path key={`${x}`} d={`M${x} ${y - 13 * s}l${4 * s} ${6 * s}h${-2 * s}l${3.5 * s} ${5 * s}h${-2.5 * s}l${3 * s} ${5 * s}h${-12 * s}l${3 * s} ${-5 * s}h${-2.5 * s}l${3.5 * s} ${-5 * s}h${-2 * s}Z`} fill={fill} />
const art = (children: ReactNode) => (
  <svg viewBox="0 0 100 100" aria-hidden>
    {children}
  </svg>
)

const LAKE = art(
  <>
    <rect width="100" height="100" fill="#f7d9a8" />
    <rect width="100" height="30" fill="#f3b98a" />
    <circle cx="68" cy="26" r="9" fill="#fff3d6" />
    <path d="M-4 58 20 28l10 11 7-8 21 27Z" fill="#7d93a8" />
    <path d="M20 28l10 11-5 3-4-4-6 5-4-4Z" fill="#fbfdfe" />
    <path d="M30 60 57 21l12 15 7-6 28 32Z" fill="#54708a" />
    <path d="M57 21l12 15-5 4-5-5-5 7-6-5-3 2Z" fill="#fff" />
    <path d="M57 21l12 15 7-6 28 32H62c4-12-2-24-5-41Z" fill="#33506b" opacity="0.45" />
    <path d="M0 58c18-4 32 0 48-1s34-4 52 0v43H0Z" fill="#3f9aa3" />
    <path d="M30 60h52L60 84Z" fill="#54708a" opacity="0.4" />
    <path d="M14 68h22M58 66h26M34 75h30M20 82h14" stroke="#c8ecea" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
    {[4, 13, 22].map((x, i) => pine(x, 66 + i, 1.2 - i * 0.16, "#1f4a43"))}
    {[97, 88, 80].map((x, i) => pine(x, 66 + i, 1.25 - i * 0.18, "#1f4a43"))}
    <path d="M42 70h15l-2.5 4H45Z" fill="#c8442f" />
    <path d="M49 70v-9l6 8Z" fill="#fff8ea" />
    <rect y="83" width="100" height="17" fill="#1f4a43" />
    {name("LAKE ORRIN", 92.5, 7.5, "#f7d9a8", 46)}
  </>,
)

const LIGHTHOUSE = art(
  <>
    <rect width="100" height="100" fill="#12355b" />
    <path d="M50 26 106 4v34Z" fill="#ffe08a" opacity="0.85" />
    <path d="M50 26-6 12v24Z" fill="#ffe08a" opacity="0.5" />
    {[[18, 50], [30, 12], [76, 48], [84, 58], [12, 26], [66, 10]].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="1.1" fill="#fff" />
    ))}
    <path d="M42 34h16l6 46H36Z" fill="#fbf3e4" />
    <path d="M41 42h18l1.5 11h-21ZM38.5 64h23l1.5 11H37Z" fill="#dd4a34" />
    <path d="M52 34h6l6 46H53Z" fill="#12355b" opacity="0.2" />
    <rect x="39" y="31" width="22" height="4" rx="1" fill="#1b1f2b" />
    <rect x="43" y="21" width="14" height="10" fill="#ffd35c" />
    <path d="M47 21v10M53 21v10" stroke="#1b1f2b" strokeWidth="1.4" />
    <path d="M41 21a9 8 0 0 1 18 0Z" fill="#dd4a34" />
    <rect x="47" y="57" width="6" height="6" rx="3" fill="#12355b" />
    <path d="M22 84c8-10 18-8 26-8s22-1 30 8Z" fill="#33424f" />
    <path d="M-2 82c8-5 12 3 20 0s12-3 20 0 12 3 20 0 12-3 20 0 14 2 24-1v20H-2Z" fill="#2c8c9b" />
    <path d="M8 90c6-3 10 2 16 0M64 91c6-3 10 2 16 0M36 95c6-3 10 2 16 0" stroke="#bfe9ea" strokeWidth="1.6" fill="none" strokeLinecap="round" />
  </>,
)

const DESERT = art(
  <>
    <rect width="100" height="100" fill="#f26b4a" />
    <rect y="22" width="100" height="16" fill="#f78c50" />
    <rect y="38" width="100" height="16" fill="#fbb05e" />
    <circle cx="50" cy="46" r="18" fill="#ffe3a1" />
    <path d="M4 62V48h5v-5h15v6h5v13ZM66 62V43h6v-6h13v8h6v17Z" fill="#a8353c" />
    <path d="M24 49h5v13h-7ZM85 45h6v17h-9Z" fill="#7b2234" />
    <path d="M0 60c24-6 44 2 62 0s26-3 38 0v40H0Z" fill="#d9573e" />
    <path d="M0 74c30-9 50 5 100-3v29H0Z" fill="#8d2a38" />
    <g stroke="#1f5b4c" strokeLinecap="round" fill="none">
      <path d="M50 86V48" strokeWidth="8" />
      <path d="M50 72H39q-3 0-3-3v-9M50 66h11q3 0 3-3V52" strokeWidth="6" />
    </g>
    <path d="M49 84V50M37 67v-6" stroke="#58a184" strokeWidth="1.5" strokeLinecap="round" />
    {name("RED MESA", 92, 9, "#ffe3a1", 62)}
  </>,
)

const BALLOON = art(
  <>
    <rect width="100" height="100" fill="#8fd0ee" />
    <path d="M-4 78c8-9 18-9 26-3 9-8 22-6 28 2 10-7 22-6 28 1 8-5 18-4 26 4v20H-4Z" fill="#fff" />
    <path d="M74 26h16a5 5 0 0 0 0-10 7 7 0 0 0-13 1 5 5 0 0 0-3 9Z" fill="#fff" opacity="0.9" />
    <path d="M50 10c18 0 29 12 29 27 0 14-13 22-20 31H41c-7-9-20-17-20-31 0-15 11-27 29-27Z" fill="#f4c23b" />
    <path d="M50 10c-10 0-16 12-16 27 0 14 6 22 9 31h-2c-7-9-20-17-20-31 0-15 11-27 29-27ZM50 10c10 0 16 12 16 27 0 14-6 22-9 31h2c7-9 20-17 20-31 0-15-11-27-29-27Z" fill="#e4502f" />
    <path d="M50 10c4 0 7 12 7 27 0 14-3 22-4 31h-6c-1-9-4-17-4-31 0-15 3-27 7-27Z" fill="#fff3d6" />
    <path d="M43 69l1 8M57 69l-1 8" stroke="#6b3a1c" strokeWidth="1.4" />
    <rect x="42.5" y="76" width="15" height="10" rx="2.5" fill="#8a4f27" />
    <path d="M43 80h14" stroke="#c98a4b" strokeWidth="1.6" />
  </>,
)

const BEACH = art(
  <>
    <rect width="100" height="100" fill="#ffd98a" />
    <circle cx="30" cy="42" r="15" fill="#ff7a59" />
    <rect y="50" width="100" height="24" fill="#1f9fb0" />
    <path d="M14 56h32M20 62h20M60 58h22" stroke="#ffd98a" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M-2 82c24-14 60-16 104-4v24H-2Z" fill="#f6e3b8" />
    <path d="M-2 82c24-14 60-16 104-4v3c-44-10-80-9-104 5Z" fill="#fff" />
    <path d="M62 86c-1-22 1-36 9-50" stroke="#7a4a2a" strokeWidth="5" fill="none" strokeLinecap="round" />
    <g fill="#17705a">
      <path d="M71 35C60 22 46 24 40 36c10-5 20-5 31-1Z" />
      <path d="M71 35c-14-1-22 8-21 20 5-9 11-15 21-20Z" />
      <path d="M71 35c4-14 16-20 29-13-11 1-20 5-29 13Z" />
      <path d="M71 35c12-4 24 2 26 15-7-8-15-13-26-15Z" />
      <path d="M71 35c5 6 8 14 5 25-5-7-7-15-5-25Z" />
    </g>
    <path d="M71 35c-6-9-14-12-22-9 8 0 15 3 22 9Z" fill="#2fa07c" />
    <path d="M22 90l22-7 3 5-22 6Z" fill="#e4502f" />
    <path d="M28 88l3 5M36 85.5l3 5" stroke="#fff" strokeWidth="2.2" />
  </>,
)

const CABIN = art(
  <>
    <rect width="100" height="100" fill="#1b2350" />
    <path d="M-4 40C14 12 30 40 48 20s34 8 56-14v26c-22 16-34-2-52 16S20 40-4 60Z" fill="#4fd8a8" opacity="0.8" />
    <path d="M-4 48c20-24 36 4 54-14s34 6 54-12v14c-22 14-36-2-54 14S16 46-4 62Z" fill="#a6f2c4" opacity="0.55" />
    {[[14, 10], [38, 8], [90, 44], [70, 8], [6, 26]].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="1.3" fill="#fff" />
    ))}
    {[pine(14, 80, 1.7, "#0f1b3a"), pine(86, 80, 1.9, "#0f1b3a"), pine(74, 78, 1.2, "#16264e")]}
    <path d="M-2 78c24-8 70-8 104 0v24H-2Z" fill="#eef4fb" />
    <rect x="32" y="60" width="36" height="22" fill="#a4512e" />
    <path d="M32 66h36M32 72h36M32 78h36" stroke="#7a3820" strokeWidth="1.2" />
    <path d="M26 62 50 42l24 20-4 3-20-16-20 16Z" fill="#fff" />
    <path d="M32 62 50 47l18 15Z" fill="#7a3820" />
    <rect x="38" y="66" width="10" height="9" fill="#ffd35c" />
    <rect x="54" y="66" width="9" height="16" fill="#3c1d12" />
    {name("FELL HUT", 92, 8.5, "#1b2350", 50)}
  </>,
)

const COMPASS = art(
  <>
    <rect width="100" height="100" fill="#e4502f" />
    <circle cx="50" cy="50" r="33" fill="none" stroke="#fff3d6" strokeWidth="3.5" />
    <g fill="#fff3d6">
      <path d="M50 8l9 33-9 9-9-9ZM50 92l-9-33 9-9 9 9ZM8 50l33-9 9 9-9 9ZM92 50l-33 9-9-9 9-9Z" />
    </g>
    <path d="M50 8v42l9-9ZM50 92V50l-9 9ZM8 50h42l-9 9ZM92 50H50l9-9Z" fill="#12355b" />
    <circle cx="50" cy="50" r="5" fill="#f4c23b" />
  </>,
)

const STICKERS: SuitcaseSticker[] = [
  { id: "lake", label: "Lake Orrin", art: LAKE, size: 86, x: 57, y: 55, rotate: -6, curl: -140, points: 15 },
  { id: "lighthouse", label: "the lighthouse", art: LIGHTHOUSE, size: 68, x: 183, y: 50, rotate: 7, curl: -38, points: 15 },
  { id: "compass", label: "the compass", art: COMPASS, size: 36, x: 125, y: 32, rotate: 12, curl: -100, points: 5 },
  { id: "beach", label: "the palm beach", art: BEACH, size: 62, x: 202, y: 122, rotate: -8, curl: 42, points: 15 },
  { id: "desert", label: "Red Mesa", art: DESERT, size: 52, shape: "square", x: 48, y: 134, rotate: 7, curl: -138, points: 10 },
  { id: "balloon", label: "the balloon", art: BALLOON, size: 54, x: 128, y: 88, rotate: 5, curl: 160, points: 10 },
  { id: "cabin", label: "the fell hut", art: CABIN, size: 50, shape: "square", x: 128, y: 146, rotate: -7, curl: -42, points: 10 },
]
const START = 2

/** Fills up sticker by sticker until you take over. */
export default function Demo(props: Pick<StickerSuitcaseProps, "leatherColor" | "metalColor" | "gripColor" | "paperColor" | "coinColor">) {
  const [placed, setPlaced] = useState(() => STICKERS.slice(0, START).map((s) => s.id))
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const step = (n: number) => {
      setPlaced(STICKERS.slice(0, n).map((s) => s.id))
      timer = setTimeout(() => step(n < STICKERS.length ? n + 1 : START), n < STICKERS.length ? 860 : 1700)
    }
    timer = setTimeout(() => step(START + 1), 500)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center overflow-hidden p-4">
      <div className="max-[430px]:scale-[0.82] [@media(min-width:640px)_and_(min-height:440px)]:scale-150">
        <StickerSuitcase {...props} stickers={STICKERS} placed={placed} onPlacedChange={setPlaced} noun="places" />
      </div>
    </div>
  )
}
