"use client"

import { useEffect, useRef, useState } from "react"
import { type Trip, TripSearch, type TripSearchProps, type TripStep } from "./trip-search"

const places = [["lake-braies", "Dolomites"], ["kyoto", "Kyoto"], ["orange-dune", "Sahara"], ["red-umbrella", "Algarve"], ["northern-lights", "Tromsø"]].map(([id, label]) => ({ id, label, src: `/demo/trip-search/${id}.webp` }))
const months = ["2027-03", "2027-04", "2027-05", "2027-06", "2027-07", "2027-08"]
const none: Trip = { place: null, length: "week", month: null, guests: [0, 0, 0] }

type Frame = { ms: number; open: boolean; step: TripStep; trip: Trip }
const kyoto = { ...none, place: "kyoto" }
const april = { ...kyoto, length: "weekend" as const, month: "2027-04" }
const FILM: Frame[] = [
  { ms: 900, open: false, step: "where", trip: none },
  { ms: 1100, open: true, step: "where", trip: none },
  { ms: 450, open: true, step: "where", trip: kyoto },
  { ms: 650, open: true, step: "when", trip: kyoto },
  { ms: 450, open: true, step: "when", trip: { ...kyoto, length: "weekend" } },
  { ms: 650, open: true, step: "when", trip: april },
  { ms: 600, open: true, step: "who", trip: april },
  { ms: 320, open: true, step: "who", trip: { ...april, guests: [1, 0, 0] } },
  { ms: 650, open: true, step: "who", trip: { ...april, guests: [2, 0, 0] } },
  { ms: 1500, open: false, step: "who", trip: { ...april, guests: [2, 0, 0] } },
]

export default function TripSearchDemo(props: Partial<TripSearchProps>) {
  const [at, setAt] = useState<number | null>(0)
  const [trip, setTrip] = useState(none)
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<TripStep>("where")
  const now = useRef(0)
  useEffect(() => {
    if (at === null || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = setTimeout(() => {
      now.current = (at + 1) % FILM.length
      setAt(now.current)
    }, FILM[at].ms)
    return () => clearTimeout(timer)
  }, [at])
  // The first touch keeps the state of the film and hands it over.
  const take = () => {
    if (at === null) return
    setTrip(FILM[at].trip)
    setOpen(FILM[at].open)
    setStep(FILM[at].step)
    setAt(null)
  }
  const film = at === null ? null : FILM[at]
  return (
    <div onPointerDownCapture={take} onKeyDownCapture={take} className="flex flex-1 justify-center p-5 pt-[max(20px,calc(50svh-235px))] [@media(max-height:520px)]:pt-3 [@media(max-height:520px)]:[zoom:0.57]">
      <TripSearch places={places} months={months} {...props} value={film?.trip ?? trip} onValueChange={setTrip} open={film?.open ?? open} onOpenChange={setOpen} step={film?.step ?? step} onStepChange={setStep} className="max-w-[380px] self-start" />
    </div>
  )
}
