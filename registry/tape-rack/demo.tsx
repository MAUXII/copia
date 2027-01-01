"use client"

import { useEffect, useState } from "react"
import { TapeRack, type Tape, type TapeRackProps } from "./tape-rack"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  gargantua: "/tPy2KCum5rJjoDxJlp0hpT3MB2N.jpg",
  coast: "/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg",
  hills: "/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg",
  tunnel: "/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg",
  red: "/gx3Iat10dc39XbDwbmdfKPsow3U.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}?tape-rack`

const photo = (name: string) => still(name)
const TAPES: Tape[] = [
  { title: "Paper Suns", artist: "Mira Vale", color: "#efe6cf", ink: "#2b2420", accent: "#d9822b", design: "sun" },
  { title: "Green Glass", artist: "The Low Season", color: "#7fd6a4", ink: "#ffffff", design: "photo", image: photo("tunnel") },
  { title: "Night Bus", artist: "Oskar Lund", color: "#4fc3bf", ink: "#10201f", accent: "#10201f", design: "bold" },
  { title: "Coast Road", artist: "Palma & Reyes", color: "#5b8f86", ink: "#ffffff", design: "photo", image: photo("coast") },
  { title: "Do the Change", artist: "Kid Tangent", color: "#ffd53d", ink: "#1a1a1c", accent: "#ec2f8b", design: "checks" },
  { title: "Red Room", artist: "Sable", color: "#e84a1f", ink: "#ffffff", design: "photo", image: photo("red") },
  { title: "Demo, June", artist: "Hana Ito", color: "#f3f1ec", ink: "#27408f", accent: "#27408f", design: "script" },
  { title: "Black & White", artist: "Vera Lang", color: "#1a1a1a", ink: "#ffffff", design: "photo", image: photo("gargantua") },
  { title: "Sunday League", artist: "Field Notes FC", color: "#f2ead8", ink: "#1d3a2c", accent: "#d4452c", design: "stripes" },
  { title: "Two Lights", artist: "Lido", color: "#5a35b8", ink: "#ffffff", design: "photo", image: photo("hills") },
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
