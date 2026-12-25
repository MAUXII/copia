"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { GooeyFilters, type GooeyFiltersProps } from "./gooey-filters"

const FILTERS = [
  { id: "o", label: "Open now" },
  { id: "q", label: "Quiet" },
  { id: "d", label: "Dogs" },
  { id: "l", label: "Late" },
]
/** Each place with the letters of the filters it passes. */
const PLACES = "Fernhill:oqd,Low Tide:ol,Paper Crane:oqd,Oat House:od,Nine Lamps:ql,Moss & Co:oqd,Half Moon:ol,Tin Roof:od,Blue Door:oql,Little Owl:oqd,Salt Yard:o,Corner Ten:dl,Amber Room:oql,Good Neighbour:od,Slow Boat:oqdl,The Annex:q,Plum:od,Second Cup:oqd,North Pier:ol,Juniper:oqd,Post Office:o,Kettle:q,Wild Pear:oqdl,Old Mill:o"
  .split(",")
  .map((p) => p.split(":"))
const PLAY: [string, number][] = [["q", 800], ["d", 1300], ["l", 1450], ["l", 1300], ["q", 1000], ["d", 900]]

/** Cafés in a small town. It taps its own filters until you do. */
export default function Demo({ inkColor, paperColor, ...props }: Pick<GooeyFiltersProps, "reach" | "wobble" | "speed" | "inkColor" | "paperColor">) {
  const [on, setOn] = useState<string[]>([])
  const stage = useRef<HTMLDivElement>(null)
  const left = PLACES.filter(([, tags]) => on.every((id) => tags.includes(id)))

  useEffect(() => {
    let i = 0
    let timer: ReturnType<typeof setTimeout>
    const next = () => {
      const [id, wait] = PLAY[i]
      timer = setTimeout(() => {
        const name = FILTERS.find((f) => f.id === id)?.label
        stage.current?.querySelector<HTMLElement>(`button[aria-label="${name}"]`)?.click()
        i = (i + 1) % PLAY.length
        next()
      }, wait)
    }
    next()
    const stop = (e: Event) => {
      if (e.isTrusted) clearTimeout(timer)
    }
    addEventListener("pointerdown", stop, true)
    addEventListener("keydown", stop, true)
    return () => {
      clearTimeout(timer)
      removeEventListener("pointerdown", stop, true)
      removeEventListener("keydown", stop, true)
    }
  }, [])

  return (
    <div ref={stage} className="grid flex-1 place-content-center justify-items-center gap-[1.4em] overflow-clip px-[1em] text-[clamp(17px,2.5vw,33px)] [@media(min-height:520px)]:pb-28">
      <GooeyFilters
        filters={FILTERS}
        count={left.length}
        value={on}
        onChange={setOn}
        noun="cafés"
        {...props}
        inkColor={inkColor === "#000000" ? undefined : inkColor}
        paperColor={paperColor === "#ffffff" ? undefined : paperColor}
        className="text-[1em]"
      />
      <p className="max-w-[34em] text-center text-[1em] leading-[1.55] font-medium tracking-[-.015em] text-balance max-[640px]:text-[.86em]">
        {PLACES.map(([name, tags]) => (
          <span key={name} className={cn("mx-[.4em] inline-block transition-opacity duration-500", on.every((id) => tags.includes(id)) ? "opacity-90" : "opacity-15")}>
            {name}
          </span>
        ))}
      </p>
    </div>
  )
}
