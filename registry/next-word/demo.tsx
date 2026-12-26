import { NextWord, type NextWordProps, type NextWordStep } from "./next-word"

const SENTENCE: NextWordStep[] = [
  "Good software should feel",
  {
    options: [
      { word: "quiet", chance: 58, then: [", like a room with"] },
      { word: "fast", chance: 27, then: [", like a door with"] },
      { word: "alive", chance: 15, then: [", like a street with"] },
    ],
  },
  {
    options: [
      { word: "good light", chance: 64 },
      { word: "no handle", chance: 21 },
      { word: "music on", chance: 15 },
    ],
  },
  ".",
]

export default function Demo(props: Pick<NextWordProps, "color" | "speed" | "showChances" | "explore">) {
  return (
    <div className="grid flex-1 place-items-center overflow-hidden px-8 pt-6 pb-20">
      <NextWord explore delay={1400} {...props} steps={SENTENCE} className="w-full max-w-[13em] text-[clamp(2rem,8.4vw,5rem)] leading-[1.08] font-medium tracking-[-0.045em]" />
    </div>
  )
}
