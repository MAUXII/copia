"use client"

import { useEffect, useState } from "react"
import { LiquidArrowButton, type LiquidArrowButtonProps } from "./liquid-arrow-button"

export default function LiquidArrowButtonDemo(props: Partial<LiquidArrowButtonProps>) {
  const [open, setOpen] = useState<boolean | undefined>(false)
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const timer = setInterval(() => setOpen((was) => (was === undefined ? was : !was)), 1100)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="grid flex-1 place-items-center p-6">
      {/* The demo plays until you point at the button. Then it is yours. */}
      <span className="mr-2" onPointerOver={() => setOpen(undefined)} onFocus={() => setOpen(undefined)}>
        <LiquidArrowButton {...props} open={open}>Explore more</LiquidArrowButton>
      </span>
    </div>
  )
}
