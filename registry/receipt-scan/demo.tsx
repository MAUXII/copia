"use client"

import { useEffect, useRef } from "react"
import { ReceiptScan, type ReceiptScanHandle, type ReceiptScanProps } from "./receipt-scan"

const LINES = [
  { label: "Cortado", price: "3.80" },
  { label: "Plum tart", price: "5.40" },
  { label: "Rye loaf", price: "6.50" },
]

/** Scans by itself every few seconds, until you press, scroll or type. */
export default function Demo(props: Pick<ReceiptScanProps, "duration" | "paperColor" | "inkColor" | "coolColor" | "warmColor" | "deepColor">) {
  const root = useRef<HTMLDivElement>(null)
  const receipt = useRef<ReceiptScanHandle>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = window.setTimeout(function again() {
      receipt.current?.scan()
      timer = window.setTimeout(again, 3700)
    }, 200)
    const stop = (e: Event) => {
      if (e.isTrusted) window.clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) el.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const type of events) el.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center px-6">
      <ReceiptScan
        {...props}
        ref={receipt}
        merchant="LITTLE RYE"
        address="9 Mill Lane, by the bridge"
        date="21/12/2026"
        time="08:47"
        lines={LINES}
        total="15.70"
        code="0412 7718 2093"
      />
    </div>
  )
}
