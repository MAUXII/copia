import { TrackingHud, type TrackingHudProps } from "./tracking-hud"

export default function Demo(props: Pick<TrackingHudProps, "count" | "reach" | "sensitivity" | "effect" | "links" | "wander" | "color" | "pinColor">) {
  return (
    <div className="relative min-h-80 flex-1">
      <TrackingHud {...props} src="/demo/tracking-hud/twilight-city.webp" alt="A city at dusk, seen from above" className="absolute inset-0" />
    </div>
  )
}
