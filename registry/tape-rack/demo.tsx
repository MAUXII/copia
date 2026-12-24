"use client"

import { useEffect, useState } from "react"
import { TapeRack, type Tape, type TapeRackProps } from "./tape-rack"

const photo = (name: string) => `/demo/tape-rack/${name}.webp`
const TAPES: Tape[] = [
  { title: "Paper Suns", artist: "Mira Vale", color: "#efe6cf", ink: "#2b2420", accent: "#d9822b", design: "sun" },
  { title: "Green Glass", artist: "The Low Season", color: "#7fd6a4", ink: "#ffffff", design: "photo", image: photo("pop-portrait") },
  { title: "Night Bus", artist: "Oskar Lund", color: "#4fc3bf", ink: "#10201f", accent: "#10201f", design: "bold" },
  { title: "Coast Road", artist: "Palma & Reyes", color: "#c05ea0", ink: "#ffffff", design: "photo", image: photo("coast-road") },
  { title: "Do the Change", artist: "Kid Tangent", color: "#ffd53d", ink: "#1a1a1c", accent: "#ec2f8b", design: "checks" },
  { title: "Red Room", artist: "Sable", color: "#e84a1f", ink: "#ffffff", design: "photo", image: photo("red-silhouette") },
  { title: "Demo, June", artist: "Hana Ito", color: "#f3f1ec", ink: "#27408f", accent: "#27408f", design: "script" },
  { title: "Black & White", artist: "Vera Lang", color: "#1a1a1a", ink: "#ffffff", design: "photo", image: photo("noir-portrait") },
  { title: "Sunday League", artist: "Field Notes FC", color: "#f2ead8", ink: "#1d3a2c", accent: "#d4452c", design: "stripes" },
  { title: "Two Palms", artist: "Lido", color: "#8fd9c4", ink: "#ffffff", design: "photo", image: photo("two-palms") },
]

/** Chosen tape, tape in the player, and how long to wait before it, in ms. */
const PLAY: [number, number | null, number][] = [
  [1, null, 650],
  [2, null, 620],
  [3, null, 620],
  [4, 3, 750],
  [5, 3, 1900],
  [6, 3, 800],
  [7, 3, 800],
  [7, null, 1700],
  [8, 7, 1500],
  [9, 7, 2200],
  [0, null, 1700],
]

/** Looks through the row and plays a tape, until you take over. */
export default function Demo(props: Pick<TapeRackProps, "gap" | "lift" | "shellColor" | "hubColor" | "accentColor">) {
  const [index, setIndex] = useState(0)
  const [loaded, setLoaded] = useState<number | null>(null)
  const [at, setAt] = useState(0)
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (own) return
    const timer = setTimeout(() => {
      setIndex(PLAY[at][0])
      setLoaded(PLAY[at][1])
      setAt((at + 1) % PLAY.length)
    }, PLAY[at][2])
    return () => clearTimeout(timer)
  }, [at, own])
  return (
    <div
      className="flex min-h-80 flex-1 overflow-clip"
      onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
      onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
    >
      <TapeRack {...props} className="h-auto text-[10px] [@media(min-height:520px)]:pt-8 [@media(min-height:520px)]:pb-24 min-[700px]:text-[13px] min-[1100px]:text-[15px]" tapes={TAPES} index={index} onIndexChange={setIndex} loaded={loaded} onLoadedChange={setLoaded} />
    </div>
  )
}
