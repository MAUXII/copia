"use client"

import { useEffect, useState } from "react"
import { type Costume, COSTUMES, CostumeLogo, type CostumeLogoProps } from "./costume-logo"

/** The logo changes by itself until your pointer comes in. */
export default function CostumeLogoDemo(props: Partial<CostumeLogoProps>) {
  const [own, setOwn] = useState(false)
  const [at, setAt] = useState(0)
  useEffect(() => {
    if (own) return
    const timer = setTimeout(() => setAt(at + 1), at % 2 ? 1250 : 520)
    return () => clearTimeout(timer)
  }, [own, at])
  const shown: Costume | null = at % 2 ? COSTUMES[((at - 1) / 2) % COSTUMES.length] : null
  return (
    <div className="relative grid min-h-80 flex-1 place-items-center" onPointerMove={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <div className="flex items-center gap-7">
        <CostumeLogo label="Tripod, home" size={104} {...props} value={own ? undefined : shown} />
        <span className="text-[54px] leading-none font-semibold tracking-[-0.05em]">Tripod</span>
      </div>
    </div>
  )
}
