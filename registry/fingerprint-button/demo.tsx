"use client"

import { useEffect, useRef } from "react"
import { FingerprintButton, type FingerprintButtonProps } from "./fingerprint-button"

const TOUR = [[0.2, 0.6], [0.78, 0.45], [0.42, 0.35], [0.66, 0.7], [0.12, 0.4], [0.9, 0.6]]

export default function FingerprintButtonDemo(props: Partial<FingerprintButtonProps>) {
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const el = button.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    let up: ReturnType<typeof setTimeout>
    // The demo presses it like you do, until you do.
    const timer = setInterval(() => {
      const box = el.getBoundingClientRect()
      const [x, y] = TOUR[step++ % TOUR.length]
      el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: box.left + box.width * x, clientY: box.top + box.height * y }))
      up = setTimeout(() => window.dispatchEvent(new PointerEvent("pointerup")), 170)
    }, 1050)
    const stop = (e: Event) => e.isTrusted && clearInterval(timer)
    el.addEventListener("pointerdown", stop)
    el.addEventListener("keydown", stop)
    return () => {
      clearInterval(timer)
      clearTimeout(up)
      el.removeEventListener("pointerdown", stop)
      el.removeEventListener("keydown", stop)
    }
  }, [])
  return (
    <div className="grid flex-1 place-items-center p-6">
      <FingerprintButton {...props} ref={button}>Take action</FingerprintButton>
    </div>
  )
}
