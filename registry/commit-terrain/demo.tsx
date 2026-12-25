"use client"

import { useEffect, useState } from "react"
import { CommitTerrain, type CommitTerrainProps, type CommitYear } from "./commit-terrain"

const YEARS = 10
const FIRST = 2017

/** The same numbers on every visit. */
function dice(seed: number) {
  return () => {
    seed = (seed * 16_807) % 2_147_483_647
    return seed / 2_147_483_647
  }
}
/** Ten years of somebody learning, working too much, resting and starting again. */
const COMMITS: CommitYear[] = Array.from({ length: YEARS }, (_, y) => {
  const roll = dice(y * 97 + 11)
  const pace = [0.12, 0.95, 1.15, 0.62, 0.8, 0.86, 0.66, 0.74, 0.03, 0.02][y]
  return {
    year: FIRST + y,
    days: Array.from({ length: 365 }, (_, d) => {
      const week = Math.floor(d / 7)
      const burst = Math.max(0, Math.sin(week / 4.1 + y * 1.7)) * 0.55 + Math.max(0, Math.sin(week / 9.3 + y * 0.8)) * 0.45
      const busy = y === 0 ? (week > 3 && week < 14 && Math.abs(week - 4 - (d % 7) * 1.1) < 2.4 ? 0.8 : 0.02) : y > 7 ? pace : pace * (0.45 + burst * 0.75)
      if (roll() > busy) return y === 1 && week < 50 ? 2 : 0
      return 1 + Math.floor(roll() ** 1.5 * (4 + burst * 9))
    }),
  }
})
/** Two hills and a bay. */
const HILLS: CommitYear[] = COMMITS.map(({ year }, y) => {
  const first = new Date(Date.UTC(year, 0, 1)).getUTCDay()
  return {
    year,
    days: Array.from({ length: 365 }, (_, d) => {
      const x = Math.floor((d + first) / 7) / 52
      const z = (y * 7 + ((d + first) % 7)) / (YEARS * 7)
      const hill = (cx: number, cz: number, a: number, b: number, turn: number) => {
        const [dx, dz] = [x - cx, z - cz]
        return Math.exp(-(((dx * Math.cos(turn) + dz * Math.sin(turn)) / a) ** 2) - ((-dx * Math.sin(turn) + dz * Math.cos(turn)) / b) ** 2)
      }
      const bay = hill(0.42, 1.05, 0.16, 0.2, 0)
      const land = hill(0.55, 0.5, 0.42, 0.17, -0.5) + hill(0.82, 0.83, 0.13, 0.14, 0.3) * 0.88 + hill(0.08, 0.86, 0.16, 0.2, 0) * 0.5 - bay * 0.5
      return Math.max(0, Math.round((land + Math.sin(x * 19 + z * 7) * 0.02 - 0.16) * 60))
    }),
  }
})

/** Rises, melts into the hills and lies down again, until you touch it. */
export default function Demo(props: Pick<CommitTerrainProps, "peak" | "otherPeak" | "lowColor" | "highColor" | "emptyColor" | "switchColor">) {
  const [own, setOwn] = useState(false)
  const [turn, setTurn] = useState(0)
  const [flat, setFlat] = useState(true)
  const [other, setOther] = useState(false)
  useEffect(() => {
    if (own) return
    const steps = [() => setFlat(false), () => setOther(true), () => setFlat(true), () => setFlat(false), () => setOther(false), () => setFlat(true)]
    const timer = setTimeout(() => {
      steps[turn % steps.length]()
      setTurn(turn + 1)
    }, [900, 1500, 2100, 1300, 1500, 2100][turn % 6])
    return () => clearTimeout(timer)
  }, [own, turn])
  return (
    <div
      className="relative flex min-h-80 flex-1 [@media(min-height:520px)]:pb-20"
      onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
      onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
    >
      <CommitTerrain
        {...props}
        emptyColor={props.emptyColor === "#ecf1ed" ? undefined : props.emptyColor}
        data={COMMITS}
        other={HILLS}
        names={["Commits", "Hills"]}
        flat={flat}
        onFlatChange={setFlat}
        showOther={other}
        onShowOtherChange={setOther}
        className="flex-1"
      />
    </div>
  )
}
