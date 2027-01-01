"use client"

import { useEffect, useState } from "react"
import { TheaterSeats, type TheaterHall, type TheaterSeatsProps } from "./theater-seats"

// Two real halls of Cinépolis JK Iguatemi, São Paulo, copied from the public seat maps in December 2026.
const IMAX = [
  ".......ooooooooooooooo......",
  ...Array(3).fill("...oo..ooooooooooooooo..oooo"),
  ".......ooooooooooooooo..oooo",
  "........oooooooooooooo..oooo",
  "...oo..ooooooooooooooo..oooo",
  ...Array(9).fill("ooooo..ooooooooooooooo..oooo"),
  "o".repeat(28),
]
const VIP = ["...oooooooo...", ".wcoooooocw...", ...Array(2).fill(".oooooooooo..."), ...Array(3).fill(".oooooooooooo."), "o".repeat(14)]

/** Made-up sales: people come in groups and like the middle and the back. */
function sold(map: string[], keep: string[]) {
  const out: string[] = []
  map.forEach((line, r) => {
    const total = line.replace(/\./g, "").length
    let n = 0
    for (let c = 0; c < line.length; c++) {
      if (line[c] === ".") continue
      const id = `${String.fromCharCode(65 + r)}${total - n++}`
      const group = Math.abs(Math.sin((r + 1) * 12.9898 + Math.floor((c + r) / 2) * 78.233) * 43758.5453) % 1
      const liked = 0.24 + 0.24 * (r / map.length) - Math.abs(c / line.length - 0.5) * 0.4
      if (line[c] === "o" && group < liked && !keep.includes(id)) out.push(id)
    }
  })
  return out
}

const HALLS: TheaterHall[] = [
  { name: "Sala 1 IMAX", map: IMAX, first: "right", screen: [20, 10.5], door: { side: "left", from: "E", to: "F" }, taken: sold(IMAX, ["M12", "M13"]), price: 78 },
  { name: "Sala 7 VIP", map: VIP, first: "right", seating: "sofas", screen: [10.6, 5.7], taken: sold(VIP, ["E5", "E6", "E7", "E8"]), price: 112 },
]
const OWN = { seatColor: "#24232a", wallColor: "#8a4537", floorColor: "#a3263d", lightColor: "#ffe9d2" }

/** Sits down by itself until you press something. */
export default function Demo({ accentColor, ...colors }: Pick<TheaterSeatsProps, "accentColor" | "seatColor" | "wallColor" | "floorColor" | "lightColor">) {
  const [inside, setInside] = useState(false)
  const [own, setOwn] = useState(false)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (own) return
    const timer = setTimeout(() => {
      setInside(!inside)
      setSeen(true)
    }, inside ? 7000 : seen ? 4500 : 1500)
    return () => clearTimeout(timer)
  }, [own, inside, seen])
  // A colour left as it was means: whatever the hall has.
  const changed = Object.fromEntries(Object.entries(colors).filter(([k, v]) => v !== OWN[k as keyof typeof OWN]))

  return (
    <div className="flex min-h-80 flex-1" onPointerDownCapture={() => setOwn(true)} onKeyDownCapture={() => setOwn(true)}>
      <TheaterSeats
        {...changed}
        accentColor={accentColor}
        title="The Long Tide"
        subtitle="Cinépolis JK Iguatemi"
        screen="https://image.tmdb.org/t/p/w1280/ln2Gre4IYRhpjuGVybbtaF4CLo5.jpg?theater-seats"
        halls={HALLS}
        currency="R$"
        defaultSeats={["M12", "M13"]}
        inside={inside}
        onInsideChange={setInside}
        // Tall stages keep the bottom free: the viewer puts its install bar there.
        className="h-auto rounded-none [@media(min-height:520px)]:pb-20"
      />
    </div>
  )
}
