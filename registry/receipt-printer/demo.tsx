"use client"

import { useEffect, useRef } from "react"
import { ReceiptPrinter, type ReceiptPrint, type ReceiptPrinterHandle, type ReceiptPrinterProps } from "./receipt-printer"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  boat: "/iTyh3hqTUjiRqQo8Uz1w1KtQti9.jpg",
  pink: "/moTOuNKnM2phZCYPF49Y1Hb7WJj.jpg",
  rails: "/1wT3hf8eC7wGrb9M1SF9AypRaMW.jpg",
  flowers: "/8xlq21ppNksi2qkH9zYg6go1pDt.jpg",
  corridor: "/kCEXA22ASuq7Y29jnngyaisyA0X.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}?receipt-printer`

const photo = (file: string) => still(file)

const prints: ReceiptPrint[] = [
  { src: photo("pink"), alt: "A woman in a pink jumper", title: "The red phone", caption: "Roll 04, room nine", date: "19:42", header: ["No. 01", "COPIA PHOTO"], focus: [0.6, 0.4] },
  { src: photo("rails"), alt: "A man in a red cap on a railway line", title: "The long walk", caption: "Roll 04, no clouds", date: "06:10", header: ["No. 02", "COPIA PHOTO"], focus: [0.48, 0.3] },
  { src: photo("corridor"), alt: "A red space suit in a white corridor", title: "Look here", caption: "Roll 05, 18 mm", date: "14:27", header: ["No. 03", "COPIA PHOTO"], focus: [0.5, 0.5] },
  { src: photo("boat"), alt: "A figure before a white sky", title: "Hold still", caption: "Roll 05, half a second", date: "15:03", header: ["No. 04", "COPIA PHOTO"], focus: [0.51, 0.5] },
  { src: photo("flowers"), alt: "A young woman in a dress made of flowers", title: "Ten thousand flowers", caption: "Roll 06, before breakfast", date: "05:31", header: ["No. 05", "COPIA PHOTO"], focus: [0.5, 0.45] },
]

type DemoProps = Omit<ReceiptPrinterProps, "prints" | "ref" | "className" | "onPrint" | "onTear">

/** Tears and tosses by itself until you click, scroll or press a key. */
export default function Demo({ deskColor, ...props }: DemoProps) {
  const printer = useRef<ReceiptPrinterHandle>(null)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let since = 0
    // Holds each finished sheet for a moment, then tears it.
    const timer = setInterval(() => {
      if (++since >= 4 && printer.current?.tear()) since = -11
    }, 100)
    const stop = (event: Event) => event.isTrusted && clearInterval(timer)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => {
      clearInterval(timer)
      events.forEach((name) => removeEventListener(name, stop))
    }
  }, [])

  return (
    <div className="relative min-h-80 flex-1 self-stretch">
      <ReceiptPrinter
        {...props}
        // The picker always sends a value; its untouched default means "follow the theme".
        deskColor={deskColor?.toLowerCase() === "#f4f4f4" ? undefined : deskColor}
        ref={printer}
        prints={prints}
        className="absolute inset-0"
      />
    </div>
  )
}
