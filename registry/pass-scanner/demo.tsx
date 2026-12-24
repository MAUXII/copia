"use client"

import { useEffect, useRef, useState } from "react"
import { PassScanner, type PassScannerHandle, type PassScannerProps, type PassScannerTicket } from "./pass-scanner"

const TICKET: PassScannerTicket = {
  airline: "Nordlys Air",
  passenger: "Ida Holm",
  flight: "NL 482",
  date: "14 Mar 2027",
  from: { code: "OSL", city: "Oslo" },
  to: { code: "LIS", city: "Lisbon" },
  gate: "B12",
  boarding: "08:45",
  seat: "18A",
  cabin: "Y",
  sequence: "0029",
}

/** Swipes well, then too fast, again and again until you take the pass. */
export default function Demo(props: Pick<PassScannerProps, "sound" | "bend" | "bodyColor" | "paperColor" | "inkColor" | "accentColor" | "readyColor" | "readingColor" | "errorColor" | "successColor">) {
  const reader = useRef<PassScannerHandle>(null)
  const [own, setOwn] = useState(false)
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    if (own) return
    const timer = setTimeout(() => {
      reader.current?.swipe(turn % 2 ? "fast" : "good")
      setTurn(turn + 1)
    }, turn === 0 ? 300 : turn % 2 ? 8200 : 2900)
    return () => clearTimeout(timer)
  }, [own, turn])
  return (
    <div
      className="grid min-h-80 flex-1 place-items-center overflow-clip [@media(min-height:520px)]:pt-10 [@media(min-height:520px)]:pb-28"
      onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
      onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
    >
      <PassScanner ref={reader} {...props} ticket={TICKET} className="text-[min(1.9vw,6.3px)] max-[700px]:[@media(min-height:520px)]:text-[min(1.86vw,12px)] min-[701px]:[@media(min-height:520px)]:text-[min(1.7vw,1.55vh,13px)]" />
    </div>
  )
}
