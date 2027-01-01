import { TrackingHud, type TrackingHudProps } from "./tracking-hud"

export default function Demo(props: Pick<TrackingHudProps, "count" | "reach" | "sensitivity" | "effect" | "links" | "wander" | "color" | "pinColor">) {
  return (
    <div className="relative min-h-80 flex-1">
      <TrackingHud {...props} src="https://image.tmdb.org/t/p/original/5Tx8wzR4kqGfBzrsgmq62QhsB2L.jpg?tracking-hud" alt="People cross a bridge below a wall of towers" className="absolute inset-0" />
    </div>
  )
}
