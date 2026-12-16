"use client"

import dynamic from "next/dynamic"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

// Mood Spire is three.js: client only, after the first paint.
const MoodSpire = dynamic(() => import("@/components/site/mood-spire"), { ssr: false })

type Key = "cmd" | "c" | "v"
type State = { down: Key[]; lit: number }

/** ⌘+C lights "Copy.", ⌘+V lights "Paste.", then "Ship." — on a loop. */
const SEQUENCE: [State, number][] = [
  [{ down: ["cmd"], lit: 1 }, 300],
  [{ down: ["cmd", "c"], lit: 1 }, 450],
  [{ down: ["cmd"], lit: 1 }, 350],
  [{ down: ["cmd", "v"], lit: 2 }, 450],
  [{ down: [], lit: 2 }, 250],
  [{ down: [], lit: 3 }, 2600],
  [{ down: [], lit: 1 }, 700],
]

const ORDER: Key[] = ["cmd", "c", "v"]

/** The caps for each theme: a plain command key, a clear ember C showing its
 *  stem, and a V lit from inside, the colour of "Ship.". */
const CAPS = {
  light: { solid: "#EDECEA", ink: "#1C1C1C", ember: "#FF5A1F" },
  dark: { solid: "#2A2A2D", ink: "#F2F2F2", ember: "#FF5A1F" },
}

/** Follows the `dark` class the theme toggle sets on <html>. */
function useDark() {
  const [dark, setDark] = useState<boolean | null>(null)
  useEffect(() => {
    const root = document.documentElement
    const sync = () => setDark(root.classList.contains("dark"))
    sync()
    const mo = new MutationObserver(sync)
    mo.observe(root, { attributes: true, attributeFilter: ["class"] })
    return () => mo.disconnect()
  }, [])
  return dark
}

export function KeysHero() {
  const [state, setState] = useState<State>({ down: [], lit: 3 })
  const dark = useDark()

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    let timer: ReturnType<typeof setTimeout>
    const next = () => {
      const [value, delay] = SEQUENCE[step]
      setState(value)
      step = (step + 1) % SEQUENCE.length
      timer = setTimeout(next, delay)
    }
    // after the caps have dropped in
    timer = setTimeout(next, 1600)
    return () => clearTimeout(timer)
  }, [])

  const word = (index: number) =>
    cn("inline-block transition-opacity duration-500", state.lit >= index ? "opacity-100" : "opacity-25")

  const c = dark ? CAPS.dark : CAPS.light

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Fixed box so the headline never jumps while the canvas loads. */}
      <div className="relative h-[76px] w-[190px]" aria-hidden>
        {dark !== null ? (
          <MoodSpire
            transparent
            layout="row"
            spacing={4}
            scale={100}
            glow={1.4}
            press={7}
            parallax={3}
            speed={0}
            legendSize={2}
            entrance="rise"
            stagger={0.16}
            delay={0.35}
            view={{ tilt: 14 }}
            keys={[
              { legend: "⌘", finish: "solid", color: c.solid, ink: c.ink },
              { legend: "C", finish: "glass", color: c.ember, ink: "#FFFFFF" },
              { legend: "V", finish: "glow", color: c.ember, ink: "#1C1C1C" },
            ]}
            down={state.down.map((k) => ORDER.indexOf(k))}
            // On white paper bloom only adds a pale haze: keep it for the dark.
            advanced={{ bloom: dark ? 70 : 0 }}
          />
        ) : null}
      </div>
      <h1 className="text-5xl font-medium tracking-[-0.06em] sm:text-7xl lg:text-[92px] lg:leading-none">
        <span className={word(1)}>Copy.</span> <span className={word(2)}>Paste.</span>{" "}
        <span className={cn(word(3), "ember-text pr-[0.06em] font-serif font-light tracking-[-0.02em] italic")}>Ship.</span>
      </h1>
    </div>
  )
}
