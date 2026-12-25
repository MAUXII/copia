"use client"

import { useEffect, useState } from "react"
import { RouteTilt, type RoutePoint, type RouteTiltProps } from "./route-tilt"

const ROUTE: RoutePoint[] = [
  [0, 4, 250], [3, 24, 262], [7, 33, 284], [18, 38, 300], [27, 34, 312], [30, 24, 330], [37, 18, 352], [47, 18, 384],
  [53, 11, 420], [56, 2, 458], [64, -1, 476], [77, 3, 470], [84, 12, 452], [81, 25, 424], [74, 34, 396], [62, 40, 362],
  [53, 47, 332], [52, 57, 300], [47, 65, 272], [36, 68, 244], [28, 72, 218], [27, 84, 188], [21, 95, 158], [10, 103, 132], [1, 109, 112],
].map(([x, y, elevation]) => ({ x, y, elevation }))

/** Tilts by itself until you press something. */
export default function Demo(props: Pick<RouteTiltProps, "lean" | "exaggeration" | "lineColor" | "accentColor">) {
  const [tilted, setTilted] = useState(false)
  const [own, setOwn] = useState(false)

  useEffect(() => {
    if (own) return
    const timer = setTimeout(() => setTilted(!tilted), tilted ? 2900 : 1500)
    return () => clearTimeout(timer)
  }, [own, tilted])

  return (
    <div className="grid flex-1 place-items-center p-3" onPointerDownCapture={() => setOwn(true)} onKeyDownCapture={() => setOwn(true)}>
      <RouteTilt
        {...props}
        lineColor={props.lineColor?.toLowerCase() === "#fafafa" ? undefined : props.lineColor}
        route={ROUTE}
        title="Evening walk"
        subtitle="Prospect Park"
        distance={2.7}
        stats={[
          { label: "Distance", value: "2.7 mi" },
          { label: "Time", value: "1:06" },
          { label: "Climb", value: "437 ft" },
        ]}
        tilted={tilted}
        onTiltedChange={setTilted}
        className="h-[290px]"
      />
    </div>
  )
}
