"use client"

import { useEffect, useRef, useState } from "react"
import { PassScanner, type PassScannerHandle, type PassScannerProps, type PassScannerTicket } from "./pass-scanner"

const TICKET: PassScannerTicket = {
  airline: "Northern Air",
  tagline: "Shaping the journey",
  partner: "A red rose alliance member",
  passenger: "Ida Holm",
  role: "Product designer",
  flight: "TD1887",
  date: "2 Aug 2026",
  from: { code: "MAN", city: "Manchester, UK" },
  to: { code: "REM", city: "Remote, Global" },
  gate: "A12",
  boarding: "08:45",
  boardingNote: "2 Aug 2026",
  seat: "18A",
  seatNote: "Window",
  cabin: "J",
  cabinNote: "Business",
  sequence: "0029",
}

/** Lifts the pass out too early, then swipes it through, again and again until you take it. */
export default function Demo(props: Pick<PassScannerProps, "sound" | "bend" | "bodyColor" | "paperColor" | "inkColor" | "accentColor" | "readyColor" | "readingColor" | "errorColor" | "successColor">) {
  const reader = useRef<PassScannerHandle>(null)
  const [own, setOwn] = useState(false)
  const [low, setLow] = useState(true)
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    // Less air above the reader on a low stage, so both stay readable.
    const query = window.matchMedia("(max-height: 519px)")
    const read = () => setLow(query.matches)
    read()
    query.addEventListener("change", read)
    return () => query.removeEventListener("change", read)
  }, [])
  useEffect(() => {
    if (own) return
    const timer = setTimeout(
      () => {
        reader.current?.swipe(turn % 2 ? "good" : "lifted")
        setTurn(turn + 1)
      },
      turn === 0 ? 500 : turn % 2 ? 2500 : 5600,
    )
    return () => clearTimeout(timer)
  }, [own, turn])
  return (
    <div
      className="grid min-h-80 flex-1 place-items-center overflow-clip [@media(min-height:520px)]:pb-20"
      onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
      onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
    >
      <PassScanner
        ref={reader}
        {...props}
        ticket={TICKET}
        distance={low ? 5.5 : 12}
        className="text-[min(1.85vw,1.86svh)] [@media(min-height:520px)]:text-[min(1.88vw,1.42svh,14px)]"
      />
    </div>
  )
}
