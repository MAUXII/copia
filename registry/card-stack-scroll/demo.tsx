import { CardStackScroll, type CardStackScrollProps } from "./card-stack-scroll"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  gargantua: "/tPy2KCum5rJjoDxJlp0hpT3MB2N.jpg",
  hal: "/ywSZYk8D8kOt572L6k2SBDbdlEC.jpg",
  cymbal: "/gin2Zg2THaFBoTOxy77QHz5ls3b.jpg",
  window: "/c6OLXfKAk5BKeR6broC8pYiCquX.jpg",
  cycles: "/y5UsyvmYx7UgrEMKisUcjzzXUBx.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/original${STILLS[name]}`

const CARDS = [
  { file: "hal", title: "Look closer" },
  { file: "window", title: "Glass" },
  { file: "gargantua", title: "Contrast" },
  { file: "cycles", title: "Chrome" },
  { file: "cymbal", title: "Detail" },
]

const items = CARDS.map((card, i) => (
  <div key={card.file} className="relative size-full">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={still(card.file)} alt="" draggable={false} className="absolute inset-0 size-full object-cover" />
    <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
    <div className="absolute inset-x-6 bottom-5 flex items-end justify-between text-white">
      <span className="text-3xl font-medium">{card.title}</span>
      <span className="font-mono text-xs">0{i + 1}</span>
    </div>
  </div>
))

export default function Demo(props: Pick<CardStackScrollProps, "top" | "peek" | "scaleStep" | "autoScroll">) {
  return (
    <div className="flex-1 px-4">
      <div className="flex h-[45vh] flex-col items-center justify-end gap-3 pb-10">
        <span className="text-center text-[10px] tracking-widest text-muted-foreground uppercase">
          Scroll down
          <br />
          to see the card stack
        </span>
        <span className="h-12 w-px bg-muted-foreground/50" />
      </div>
      <CardStackScroll autoScroll={160} {...props} items={items} className="mx-auto w-full max-w-2xl" />
    </div>
  )
}
