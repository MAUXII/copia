"use client"

import { useEffect, useRef, useState } from "react"
import { Landmark } from "lucide-react"
import { LightTransfer, type LightTransferProps } from "./light-transfer"

/** What presses itself, and the wait before it, in ms. */
const PLAY: [string, number][] = [["5", 1150], ["0", 420], ["8", 380], ["back", 420], ["0", 420], ["send", 620], ["send", 5200]]

/** Types an amount and sends it, over and over, until you press something. */
export default function Demo(props: Pick<LightTransferProps, "light" | "bend" | "duration" | "lightColor" | "secondColor" | "buttonColor" | "buttonTextColor">) {
  const box = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (own) return
    let timer: ReturnType<typeof setTimeout>
    const step = (i: number) => {
      const [key, wait] = PLAY[i % PLAY.length]
      timer = setTimeout(() => {
        const keys = box.current?.querySelectorAll<HTMLElement>("button")
        const el = key === "send" ? keys?.[keys.length - 1] : box.current?.querySelector<HTMLElement>(`[data-key="${key}"]`)
        el?.click()
        step(i + 1)
      }, wait)
    }
    step(0)
    return () => clearTimeout(timer)
  }, [own])

  return (
    <div ref={box} className="relative min-h-80 flex-1" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <LightTransfer
        {...props}
        from={{ name: "Everyday account", detail: "$4,210.50 left", icon: <Landmark className="size-[1.15em]" strokeWidth={1.8} /> }}
        to={{ name: "Juno Okafor", detail: "Ceramics class, spring" }}
        balance={4210.5}
        receipt="March 20, 10:42"
        className="absolute inset-0 text-[11.5px] min-[520px]:[@media(min-height:520px)]:text-[14.5px] max-[519px]:[@media(min-height:520px)]:pb-20 max-[519px]:[@media(min-height:520px)]:text-[13.5px] min-[1100px]:[@media(min-height:700px)]:text-[17px] [@media(min-height:520px)]:pb-24"
      />
    </div>
  )
}
