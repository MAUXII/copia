"use client"

import { ArrowUpRight, Flame, Heart, Trophy, Zap } from "lucide-react"
import { LightRoute, type LightRouteProps, type RouteMoment } from "./light-route"

/** A made-up morning ride: over the ridge and back along the water. */
const ROUTE: LightRouteProps["route"] = [
  [8.4, 5.2, 14], [9.4, 7.4, 20], [7.6, 9.2, 34], [4.8, 9.2, 60], [3.1, 7.4, 128], [1.9, 5.6, 214], [-0.6, 5.0, 262], [-1.5, 3.2, 305], [0.2, 1.1, 372], [3.0, 0.5, 398], [5.6, 0.3, 330], [8.3, -0.5, 246], [9.6, 1.0, 150], [8.9, 3.0, 58], [8.0, 4.4, 16],
]
const METRICS: LightRouteProps["metrics"] = [
  { label: "Heart", unit: "bpm", values: [98, 171, 160, 142, 151, 168, 176, 162, 120, 116, 118, 139, 152, 134, 118], color: "#ff8a4c", lowColor: "#3f9a68" },
  { label: "Speed", unit: "km/h", values: [22, 52, 41, 30, 18, 14, 13, 19, 27, 34, 41, 37, 44, 31, 18], color: "#28c3dc", digits: 1 },
  { label: "Height", unit: "m", values: ROUTE.map((p) => p[2]), color: "#a98bff" },
]
const ICON = { strokeWidth: 2.2 }
const MOMENTS: RouteMoment[] = [
  { at: 0.1, title: "Sprint", detail: "Hit 52 km/h", icon: <Flame {...ICON} />, color: "#ff5a52" },
  { at: 0.36, title: "Big climb", detail: "+303 m", icon: <ArrowUpRight {...ICON} />, color: "#ff8f4d" },
  { at: 0.53, title: "Best 5 km", detail: "9 min 12", icon: <Trophy {...ICON} />, color: "#e9bd6a" },
  { at: 0.7, title: "Settled", detail: "Heart at 116", icon: <Heart {...ICON} />, color: "#62c987" },
  { at: 0.87, title: "Fastest split", detail: "37 km/h", icon: <Zap {...ICON} />, color: "#5cc6e0" },
]

export default function Demo({ lineColor, ...props }: Pick<LightRouteProps, "climb" | "fall" | "duration" | "spin" | "lineColor">) {
  return (
    <div className="relative min-h-80 flex-1">
      <LightRoute
        {...props}
        lineColor={lineColor === "#ffffff" ? undefined : lineColor}
        route={ROUTE}
        metrics={METRICS}
        moments={MOMENTS}
        label="Ridge and river, 38 km"
        className="absolute inset-0 p-[1.2em] text-[11px] min-[700px]:text-[15px] min-[1100px]:text-[17px] [@media(min-height:520px)]:pt-[2em] [@media(min-height:520px)]:pb-28 max-[519px]:[@media(min-height:520px)]:pt-[5.8em] max-[519px]:[@media(min-height:520px)]:text-[13px]"
      />
    </div>
  )
}
