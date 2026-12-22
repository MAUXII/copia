"use client"

import { useEffect, useRef } from "react"
import { ReceiptPrinter, type ReceiptPrint, type ReceiptPrinterHandle, type ReceiptPrinterProps } from "./receipt-printer"

const photo = (file: string) => `/demo/receipt-printer/${file}.webp`

const prints: ReceiptPrint[] = [
  { src: photo("fiery-profile"), alt: "A woman in profile, hair in the wind", title: "Golden hour", caption: "Roll 04, windy", date: "19:42", header: ["No. 01", "COPIA PHOTO"], focus: [0.5, 0] },
  { src: photo("fuji"), alt: "Mount Fuji under blossom", title: "Mount Fuji", caption: "Roll 04, no clouds", date: "06:10", header: ["No. 02", "COPIA PHOTO"], focus: [0.5, 1] },
  { src: photo("close-up-eye"), alt: "Close-up of an eye", title: "Look here", caption: "Roll 05, 85 mm", date: "14:27", header: ["No. 03", "COPIA PHOTO"], focus: [0.5, 0.4] },
  { src: photo("blurred-monochrome-portrait"), alt: "A person turning their head", title: "Hold still", caption: "Roll 05, half a second", date: "15:03", header: ["No. 04", "COPIA PHOTO"], focus: [0.5, 0.15] },
  { src: photo("kyoto"), alt: "A path under red shrine gates", title: "Ten thousand gates", caption: "Roll 06, before breakfast", date: "05:31", header: ["No. 05", "COPIA PHOTO"], focus: [0.5, 0.45] },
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
