import type { ReactNode } from "react"
import { UnfoldCards, type UnfoldCard, type UnfoldCardsProps } from "./unfold-cards"

/** Shapes behind the furniture, drawn on a 72 x 100 card. */
const SHAPES: Record<string, ReactNode> = {
  scallop: [20, 40, 60, 80].map((y) => <ellipse key={y} cx={36} cy={y} rx={33} ry={16} />),
  arch: <rect x={4} y={4} width={64} height={92} rx={32} />,
  petals: (
    <>
      <path d="M36 50C6 50 4 28 4 4c24 0 32 16 32 46Zm0 0c0-30 8-46 32-46 0 24-2 46-32 46Z" />
      <path d="M36 50c-30 0-32 22-32 46 24 0 32-16 32-46Zm0 0c0 30 8 46 32 46 0-24-2-46-32-46Z" />
    </>
  ),
  waist: <path d="M4 4h64v26c0 12-8 20-20 20 12 0 20 8 20 20v26H4V70c0-12 8-20 20-20C12 50 4 42 4 30Z" />,
  bolt: <path d="M4 4h64l-9 28h8L56 58h9l6 38H1l6-38h9L5 32h8Z" />,
  steps: <path d="M4 4h64v36a22 22 0 0 1-22 22h22v34H4V60a22 22 0 0 1 22-22H4Z" />,
  moons: (
    <>
      <ellipse cx={36} cy={17} rx={32} ry={13} />
      <circle cx={36} cy={64} r={32} />
    </>
  ),
}

/** Free photos from Lummi (lummi.ai), cut out; authors in meta.json → assets. */
const SHOP = [
  { file: "shell-chair", label: "Shell chair", shape: "scallop", frame: "#b5e8ff", fill: "#1c4d47", flap: "#1c4d47", ink: "#b5e8ff" },
  { file: "striped-armchair", label: "Striped armchair", shape: "waist", frame: "#e27ab8", fill: "#ff4530", flap: "#ff4530", ink: "#ffc9de" },
  { file: "yellow-armchair", label: "Yellow armchair", shape: "arch", frame: "#1c4d47", fill: "#b9ef98", flap: "#b9ef98", ink: "#1c4d47" },
  { file: "white-chair", label: "White chair", shape: "steps", frame: "#ffe796", fill: "#d9480f", flap: "#ffe796", ink: "#d9480f" },
  { file: "lavender-armchair", label: "Lavender armchair", shape: "petals", frame: "#ff96b8", fill: "#ff2a00", flap: "#ff96b8", ink: "#7d1620" },
  { file: "peach-chair", label: "Peach chair", shape: "bolt", frame: "#7d1620", fill: "#c9b4ff", flap: "#7d1620", ink: "#c9b4ff" },
  { file: "orange-lamp", label: "Orange lamp", shape: "moons", frame: "#c9b4ff", fill: "#7d1620", flap: "#c9b4ff", ink: "#7d1620" },
]

const cards: UnfoldCard[] = SHOP.map(({ file, label, shape, frame, fill, flap, ink }) => ({
  label,
  front: (
    <div className="relative grid place-items-center" style={{ background: frame }}>
      <svg viewBox="0 0 72 100" preserveAspectRatio="none" fill={fill} aria-hidden className="absolute inset-0 size-full">
        {SHAPES[shape]}
      </svg>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/demo/unfold-cards/${file}.webp`} alt="" draggable={false} className="relative h-[52%] w-[68%] object-contain drop-shadow-[0_0.6em_0.5em_rgb(0_0_0/0.22)]" />
    </div>
  ),
  back: (
    <div className="flex items-end justify-center pb-[9%] text-[4cqh] font-semibold tracking-tight" style={{ background: flap, color: ink }}>
      <span>{label}</span>
    </div>
  ),
}))

export default function Demo(props: Pick<UnfoldCardsProps, "interval" | "duration" | "distance" | "shadeColor">) {
  return (
    <div className="relative min-h-svh flex-1">
      <UnfoldCards interval={1250} {...props} cards={cards} className="absolute inset-0" />
    </div>
  )
}
