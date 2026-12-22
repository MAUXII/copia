"use client"

import { useEffect, useState } from "react"
import { CartButton, type CartButtonProps } from "./cart-button"

/** What the loop puts in the cart, and how long each step stays (ms). */
const STEPS: [quantity: number, stay: number][] = [
  [1, 620],
  [2, 480],
  [3, 980],
  [2, 200],
  [1, 200],
  [0, 900],
]

/** Fills and empties the basket by itself until you press; then the quantity is yours. */
export default function Demo({
  itemColor,
  color,
  buttonColor,
  buttonTextColor,
  max,
}: Pick<CartButtonProps, "itemColor" | "color" | "buttonColor" | "buttonTextColor" | "max">) {
  const [quantity, setQuantity] = useState(0)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const play = (i: number) => {
      const [next, stay] = STEPS[i % STEPS.length]
      setQuantity(next)
      timer = setTimeout(() => play(i + 1), stay)
    }
    timer = setTimeout(() => play(0), 500)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true, capture: true }))
    return () => events.forEach((name) => removeEventListener(name, stop, { capture: true }))
  }, [])

  // The viewer always passes the pickers' values; an untouched default means "follow the theme".
  const own = (value: string | undefined, untouched: string) => (value?.toLowerCase() === untouched ? undefined : value)

  return (
    <div className="grid flex-1 place-items-center p-6">
      <div className="translate-y-4 scale-[.92] max-[479px]:-mx-4 min-[480px]:scale-[1.2]">
        <CartButton
          name="Blood orange"
          quantity={quantity}
          onQuantityChange={setQuantity}
          max={max}
          itemColor={itemColor}
          color={own(color, "#262626")}
          buttonColor={own(buttonColor, "#fafafa")}
          buttonTextColor={own(buttonTextColor, "#0b0b0c")}
        />
      </div>
    </div>
  )
}
