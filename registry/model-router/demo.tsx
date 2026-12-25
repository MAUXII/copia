"use client"

import { useEffect, useState } from "react"
import { ModelRouter, type ModelRoute, type ModelRouterProps, type RouterMode } from "./model-router"

const ROUTES: ModelRoute[] = [
  { id: "atlas", name: "Atlas Large", price: 0.0126, latency: 2.2 },
  { id: "nova", name: "Nova", price: 0.0048, latency: 1.3 },
  { id: "swift", name: "Swift Mini", price: 0.0007, latency: 0.6 },
  { id: "local", name: "Local 9B", price: 0.0019, latency: 1.1 },
]

const MODES: RouterMode[] = [
  { name: "Cost", shares: [0.06, 0.21, 0.49, 0.24] },
  { name: "Balanced", shares: [0.17, 0.42, 0.27, 0.14] },
  { name: "Quality", shares: [0.58, 0.3, 0.08, 0.04] },
]

/** Mode, what is down, and how long it stays, in ms. */
const SHOW: [string, string[], number][] = [
  ["Balanced", [], 1300],
  ["Quality", [], 1700],
  ["Quality", ["atlas"], 2600],
  ["Cost", [], 2400],
]

/** Changes its mind until you do it yourself. */
export default function Demo(props: Pick<ModelRouterProps, "speed" | "density" | "firstColor" | "secondColor" | "thirdColor" | "fourthColor" | "downColor">) {
  const [at, setAt] = useState(0)
  const [own, setOwn] = useState(false)
  const [mode, setMode] = useState("Balanced")
  const [down, setDown] = useState<string[]>([])
  useEffect(() => {
    if (own) return
    const [m, d, stay] = SHOW[at]
    setMode(m)
    setDown(d)
    const timer = setTimeout(() => setAt((at + 1) % SHOW.length), stay)
    return () => clearTimeout(timer)
  }, [at, own])
  return (
    <div className="relative min-h-80 flex-1" onPointerDownCapture={() => setOwn(true)} onKeyDownCapture={() => setOwn(true)}>
      <div className="absolute inset-0 mx-auto max-w-[1180px] p-6 max-[480px]:px-4 [@media(min-height:520px)]:pt-20 [@media(min-height:520px)]:pb-28">
        <ModelRouter
          {...props}
          routes={ROUTES}
          modes={MODES}
          liveMode="Balanced"
          mode={mode}
          onModeChange={setMode}
          down={down}
          onDownChange={setDown}
          className="text-[13px] max-[480px]:text-[12.5px] min-[700px]:text-[16px] min-[1100px]:text-[18px]"
        />
      </div>
    </div>
  )
}
