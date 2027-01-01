"use client"

import { useEffect, useRef } from "react"
import { PhotoTimeline, type PhotoTimelineProps, type TimelineWork } from "./photo-timeline"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  dunes: "/uUVQCwBsWdQDMssXv1TRvYKnXgS.jpg",
  duel: "/f6ahdeUZPwUVirr86gcZ1QmiasQ.jpg",
  glacier: "/iEp8R4AwftEmn7otXT8tuWOvi1Y.jpg",
  keys: "/5vPW6MPAyCFd84FEQQgtPDmVDPQ.jpg",
  coast: "/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg",
  grass: "/ulPs1hyDtE22lkDvFk5yUT6EWIW.jpg",
  rails: "/1wT3hf8eC7wGrb9M1SF9AypRaMW.jpg",
  dusk: "/xFlBpDX3LKWfw02ThAqmtZviNDr.jpg",
  flowers: "/8xlq21ppNksi2qkH9zYg6go1pDt.jpg",
  corridor: "/kCEXA22ASuq7Y29jnngyaisyA0X.jpg",
  eclipse: "/uvzXZptrdnLQPPuBHwNGzmLPFIq.jpg",
  joi: "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg",
  vegas: "/9V3jPJyACY1AI1sYvRIwdq8fLNO.jpg",
  brutal: "/moznI7GGqXWZz1AKfRiObxb171V.jpg",
  stairs: "/7GF2CRqOcdOegmvEXjC9KTOAZPh.jpg",
  snow: "/rYrFGcM1MuqrGcrX1lSFSaJVgmx.jpg",
  arch: "/cqa3sa4c4jevgnEJwq3CMF8UfTG.jpg",
  mars: "/85HTanlbuRqW4Zf1tFV3aHouTOW.jpg",
  light: "/lFPuvESRxNpbuILbCC4thdHod5z.jpg",
  tunnel: "/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg",
  counter: "/8e6avmXiqurj5LHkmdHBq6rc5jm.jpg",
}
const still = (name: string) => `https://image.tmdb.org/t/p/w1280${STILLS[name]}`

type Hand = { to: (place: string | [number, number], ms?: number) => Promise<void>; press: (selector: string, ms?: number) => Promise<void>; down: () => void; up: () => void; type: (selector: string, text: string, ms?: number) => Promise<void>; wait: (ms: number) => Promise<void> }

/** A pointer that shows the piece by itself. It stops for good when you take over. */
function useHand(play: (hand: Hand) => Promise<void>) {
  const root = useRef<HTMLDivElement>(null)
  const mark = useRef<SVGSVGElement>(null)
  const script = useRef(play)
  useEffect(() => {
    const el = root.current
    const cursor = mark.current
    if (!el || !cursor || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let live = true
    let over: Element | null = null
    let held: Element | null = null
    const first = el.getBoundingClientRect()
    let x = first.left + first.width * 0.7
    let y = first.top + first.height * 0.85
    // Only what is inside the piece: on a page that scrolls, the point can lie over something else.
    const under = () => {
      const hit = document.elementFromPoint(x, y)
      return hit && el.contains(hit) ? hit : null
    }
    const fire = (type: string, target: Element | null, relatedTarget: Element | null = null) => target?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 77, pointerType: "mouse", isPrimary: true, button: 0, buttons: held ? 1 : 0, clientX: x, clientY: y, relatedTarget }))
    const move = () => {
      const box = el.getBoundingClientRect()
      const scale = box.width / el.offsetWidth || 1 // A card shows the piece smaller.
      cursor.style.transform = `translate(${(x - box.left) / scale}px, ${(y - box.top) / scale}px)`
      const next = under()
      if (next !== over) {
        fire("pointerout", over, next)
        fire("pointerover", next, over)
        over = next
      }
      fire("pointermove", held ?? next)
    }
    const hand: Hand = {
      wait: (ms) => new Promise((done) => setTimeout(() => live && done(), ms)),
      to: (place, ms = 550) =>
        new Promise((done) => {
          const from = [x, y]
          const start = performance.now()
          const step = (time: number) => {
            if (!live) return
            const t = Math.min(1, Math.max(0, (time - start) / ms))
            const k = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
            const area = (typeof place === "string" ? el.querySelector(place) : el)?.getBoundingClientRect()
            if (area) {
              const [u, v] = typeof place === "string" ? [0.5, 0.5] : place
              x = from[0] + (area.left + area.width * u - from[0]) * k
              y = from[1] + (area.top + area.height * v - from[1]) * k
              move()
            }
            if (t < 1) requestAnimationFrame(step)
            else done()
          }
          requestAnimationFrame(step)
        }),
      press: async (selector, ms) => {
        await hand.to(selector, ms)
        hand.down()
        await hand.wait(90)
        hand.up()
      },
      down: () => {
        held = under()
        // This pointer is not real, so it is captured by hand.
        for (let node = held; node && node !== el; node = node.parentElement) node.setPointerCapture = () => void (held = node)
        fire("pointerdown", held)
      },
      up: () => {
        const target = held
        held = null
        fire("pointerup", target)
        if (target?.contains(under())) target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }))
      },
      type: async (selector, text, ms = 60) => {
        const field = el.querySelector<HTMLInputElement>(selector)
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
        for (let i = 1; field && i <= text.length; i++) {
          set?.call(field, text.slice(0, i))
          field.dispatchEvent(new Event("input", { bubbles: true }))
          await hand.wait(ms)
        }
      },
    }
    const stop = (e: Event) => {
      if (!e.isTrusted || !live) return
      live = false
      if (held) fire("pointerup", held)
      cursor.style.opacity = "0"
    }
    const events = ["pointermove", "pointerdown", "wheel", "keydown", "touchstart"] as const
    for (const name of events) window.addEventListener(name, stop, { capture: true, passive: true })
    cursor.style.opacity = "1"
    move()
    const loop = async () => {
      while (live) await script.current(hand)
    }
    void loop()
    return () => {
      live = false
      for (const name of events) window.removeEventListener(name, stop, { capture: true })
    }
  }, [])
  const cursor = (
    <span aria-hidden className="pointer-events-none absolute inset-0 z-50 overflow-clip">
      <svg ref={mark} viewBox="0 0 24 24" className="absolute top-0 left-0 size-6 opacity-0 drop-shadow-sm">
        <path d="M5 3.5v15.2l4.1-3.9 2.6 5.9 2.8-1.2-2.6-5.8h5.7z" className="fill-foreground stroke-background" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    </span>
  )
  return { root, cursor }
}

const WORKS: TimelineWork[] = ([
  ["coast", "The green dress", 2021.1, 1.5], ["glacier", "White out", 2021.35, 0.75], ["rails", "Road to the salt", 2021.5, 2.1], ["flowers", "Queen of May", 2021.7, 1.5], ["joi", "She turned twice", 2021.95, 1.19], ["ridge", "Dry sea", 2022.1, 1.4],
  ["tunnel", "Crossing", 2022.6, 0.75], ["grass", "After one rain", 2022.75, 1.5], ["vegas", "Low sun", 2022.95, 2.4], ["mars", "One set of steps", 2023.1, 1.41], ["arch", "The gate", 2023.3, 1.2], ["brutal", "House with no light", 2023.45, 1.6],
  ["keys", "Eleven keys", 2024.05, 0.75], ["dusk", "Blue hour", 2024.2, 1.78], ["corridor", "Only red", 2024.4, 1.33], ["snow", "Nine below", 2024.55, 1.5], ["stairs", "Down is up", 2024.8, 1.75], ["duel", "Two at noon", 2025, 2.15],
  ["dunes", "Valley, lost", 2025.5, 1.9], ["eclipse", "Three moons", 2025.65, 0.8], ["counter", "Green noise", 2025.8, 1.78], ["light", "Way out", 2026, 1.78],
] as const).map(([id, title, at, ratio]) => ({ id, title, at, ratio, src: still(id), alt: title }))

export default function PhotoTimelineDemo(props: Partial<PhotoTimelineProps>) {
  const { root, cursor } = useHand(async (hand) => {
    await hand.to([0.02, 0.62], 10)
    await hand.wait(300)
    await hand.to([0.3, 0.6], 2300)
    await hand.wait(500)
    await hand.to([0.55, 0.36], 1900)
    await hand.wait(500)
    await hand.to([0.86, 0.6], 2200)
    await hand.wait(700)
    await hand.to([0.36, 0.7], 900)
    await hand.wait(300)
  })
  return (
    <div ref={root} className="relative min-h-80 flex-1 overflow-hidden">
      <div className="absolute inset-0"><PhotoTimeline works={WORKS} {...props} /></div>
      {cursor}
    </div>
  )
}
