"use client"

import { useEffect, useRef, useState } from "react"
import { HeartbeatFire, type HeartbeatFireProps } from "./heartbeat-fire"

/** Pace each activity settles at, and what it burns, in kcal a minute. */
const PACE: Record<string, [bpm: number, burn: number]> = { Walk: [108, 5], Run: [176, 26], Cycle: [148, 17], Row: [162, 21] }

/** A workout that runs by itself, with the clock sped up. Every button works. */
export default function Demo(props: Pick<HeartbeatFireProps, "height" | "kick" | "hotColor" | "flameColor" | "tipColor" | "textColor">) {
  const [activity, setActivity] = useState("Run")
  const [playing, setPlaying] = useState(true)
  const [run, setRun] = useState({ seconds: 279, calories: 97, bpm: 146 })
  const [own, setOwn] = useState(false)
  const age = useRef(0)
  useEffect(() => {
    const timer = setInterval(() => {
      age.current += 0.1
      setRun((r) => {
        const [pace, burn] = PACE[activity]
        // Rises to the pace, then drifts around it.
        const goal = playing ? pace + Math.sin(age.current * 0.5) * 6 + Math.sin(age.current * 1.3) * 3 : 92
        const bpm = r.bpm + (goal - r.bpm) * (playing ? 0.05 : 0.02)
        return playing ? { seconds: r.seconds + 0.9, calories: r.calories + burn * 0.018, bpm } : { ...r, bpm }
      })
    }, 100)
    return () => clearInterval(timer)
  }, [activity, playing])
  // Until you touch it, it slows to a walk and picks up again.
  useEffect(() => {
    if (own) return
    const timer = setTimeout(() => setActivity(activity === "Run" ? "Cycle" : "Run"), activity === "Run" ? 7000 : 5000)
    return () => clearTimeout(timer)
  }, [own, activity])
  const take = (e: { nativeEvent: Event }) => e.nativeEvent.isTrusted && setOwn(true)
  return (
    <div className="flex min-h-80 flex-1" onPointerDownCapture={take} onKeyDownCapture={take}>
      <HeartbeatFire
        {...props}
        textColor={props.textColor === "#000000" ? undefined : props.textColor}
        {...run}
        playing={playing}
        onPlayingChange={setPlaying}
        onStop={() => {
          setPlaying(false)
          setRun((r) => ({ ...r, seconds: 0, calories: 0 }))
        }}
        activity={activity}
        onActivityChange={setActivity}
        className="flex-1 min-[700px]:text-[17px] min-[1100px]:text-[23px] [@media(max-height:400px)]:text-[12px] [@media(min-height:520px)]:pt-14 [@media(min-height:520px)]:pb-22"
      />
    </div>
  )
}
