"use client"

import { useEffect, useState } from "react"
import { LiquidStorage, type LiquidStorageItem, type LiquidStorageProps } from "./liquid-storage"

const ITEMS: LiquidStorageItem[] = [
  { id: "apps", label: "Apps", size: 11.8, color: "#1793ff" },
  { id: "photos", label: "Photos", size: 8.2, color: "#ffc928" },
  { id: "system", label: "System", size: 6.4, color: "#808085" },
  { id: "music", label: "Music", size: 4.6, color: "#22c3a6" },
  { id: "cache", label: "Cache", size: 7.2, color: "#f0362c", junk: true },
]

/** Shakes itself, points at the parts, cleans up and pours it back, until you take over. */
export default function Demo(props: Pick<LiquidStorageProps, "slosh" | "thickness" | "freedColor" | "textColor">) {
  const [emptied, setEmptied] = useState<string[]>([])
  const [active, setActive] = useState<string | null>(null)
  const [tilt, setTilt] = useState(0)
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (own) return
    const timers: ReturnType<typeof setTimeout>[] = []
    const play = () => {
      const at = (ms: number, run: () => void) => timers.push(setTimeout(run, ms))
      at(250, () => setTilt(1))
      at(640, () => setTilt(-1))
      at(1080, () => setTilt(0.8))
      at(1450, () => setTilt(0))
      at(2700, () => setActive("photos"))
      at(3450, () => setActive("music"))
      at(4300, () => setActive(null))
      at(4600, () => setEmptied(["cache"]))
      at(6900, () => setEmptied([]))
      at(8800, play)
    }
    play()
    return () => timers.forEach(clearTimeout)
  }, [own])
  const take = () => {
    if (own) return
    setOwn(true)
    setActive(null)
    setTilt(0)
  }
  return (
    <div className="grid min-h-80 flex-1 place-items-center px-[7%] [@media(min-height:520px)]:pb-24" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && take()} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && take()}>
      <LiquidStorage
        {...props}
        textColor={props.textColor === "#000000" ? undefined : props.textColor}
        items={ITEMS}
        total={50}
        emptied={emptied}
        onEmptiedChange={setEmptied}
        active={active}
        tilt={tilt}
        className="max-w-[66rem] max-[420px]:text-[13px] min-[700px]:text-[18px] min-[1100px]:text-[25px] [@media(max-height:400px)]:text-[15px]"
      />
    </div>
  )
}
