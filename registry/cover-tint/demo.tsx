"use client"

import { CalendarDays, MapPin, Ticket } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { CoverTint, type CoverTintProps } from "./cover-tint"

const covers = [
  { id: "ridge", alt: "A figure on a dune", src: "https://image.tmdb.org/t/p/w1280/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg?cover-tint" },
  { id: "tunnel", alt: "A motorbike in a tunnel", src: "https://image.tmdb.org/t/p/w1280/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg?cover-tint" },
  { id: "pink", alt: "A woman in a pink room", src: "https://image.tmdb.org/t/p/w1280/moTOuNKnM2phZCYPF49Y1Hb7WJj.jpg?cover-tint" },
  { id: "hills", alt: "A couple over the city", src: "https://image.tmdb.org/t/p/w1280/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg?cover-tint" },
]
const rows = [
  { icon: <CalendarDays />, name: "Starts", value: "Fri 7 Nov, 19:00" },
  { icon: <MapPin />, name: "Place", value: "Old Harbour, Lisbon" },
  { icon: <Ticket />, name: "Tickets", value: "Free, 80 seats" },
]

export default function CoverTintDemo(props: Partial<CoverTintProps>) {
  const [cover, setCover] = useState(covers[0].id)
  const hands = useRef(false)
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    const timer = setInterval(() => !hands.current && setCover(covers[++step % covers.length].id), 1700)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="grid flex-1 place-items-center p-5 [@media(max-height:420px)]:[zoom:0.72]">
      <div onPointerDownCapture={() => (hands.current = true)} onKeyDownCapture={() => (hands.current = true)} className="w-full max-w-[600px]">
        <CoverTint covers={covers} {...props} value={cover} onValueChange={setCover} className="rounded-3xl">
          <h2 className="text-[26px] leading-tight font-semibold tracking-[-0.03em]">Slow Light, an evening of photographs</h2>
          <dl className="mt-4 divide-y divide-foreground/10 rounded-2xl bg-background/35 px-3.5 text-[14px]">
            {rows.map((row) => (
              <div key={row.name} className="flex h-11 items-center gap-2.5 [&_svg]:size-4">
                {row.icon}
                <dt className="flex-1">{row.name}</dt>
                <dd className="font-medium">{row.value}</dd>
              </div>
            ))}
          </dl>
          <button type="button" className="mt-4 h-11 w-full cursor-pointer rounded-full bg-foreground text-[15px] font-medium text-background outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-[0.98]">Create event</button>
        </CoverTint>
      </div>
    </div>
  )
}
