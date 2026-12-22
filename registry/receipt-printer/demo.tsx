"use client"

import { useEffect, useRef } from "react"
import { ReceiptPrinter, type ReceiptPrinterHandle, type ReceiptPrinterProps } from "./receipt-printer"

const items = [
  { name: "Flat white", quantity: 2, price: 4.5 },
  { name: "Almond croissant", quantity: 1, price: 3.8 },
  { name: "Oat milk", quantity: 2, price: 0.6 },
  { name: "Banana bread", quantity: 1, price: 3.2 },
]

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Prints, tears and prints again by itself until you click, scroll or press a key. */
export default function Demo({ paperColor, ...props }: Pick<ReceiptPrinterProps, "paperColor" | "inkColor" | "mutedInkColor" | "tax" | "sound">) {
  const printer = useRef<ReceiptPrinterHandle>(null)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let stop = false
    const halt = (e: Event) => {
      if (e.isTrusted) stop = true
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const name of events) window.addEventListener(name, halt, { passive: true })
    // Keeps asking until the printer is ready for the next step.
    const until = async (act: () => boolean | undefined) => {
      while (!stop && !act()) await wait(200)
    }
    ;(async () => {
      while (!stop) {
        await wait(3900)
        await until(() => printer.current?.tear())
        await wait(900)
        await until(() => printer.current?.print())
      }
    })()
    return () => {
      stop = true
      for (const name of events) window.removeEventListener(name, halt)
    }
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      {/* A short window (the preview recorder) gets the same piece, scaled to fit. */}
      <div className="[@media(max-height:400px)]:-my-24 [@media(max-height:400px)]:scale-[0.66]">
        <ReceiptPrinter
          {...props}
          // White is the light-mode default; leaving it out keeps the dimmer paper in dark mode.
          paperColor={paperColor === "#ffffff" ? undefined : paperColor}
          ref={printer}
          merchant="Copia Coffee"
          order="#4182"
          date="14 Oct 2026 · 08:42"
          items={items}
          className="h-[27.5rem]"
        />
      </div>
    </div>
  )
}
