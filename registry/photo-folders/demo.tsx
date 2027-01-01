"use client"

import { useEffect, useRef, useState } from "react"
import { PhotoFolders, type PhotoFoldersProps } from "./photo-folders"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  ridge: "/lzWHmYdfeFiMIY4JaMmtR7GEli3.jpg",
  coast: "/foFq1RZWQIgFuCQ0nyYccywjFyX.jpg",
  dusk: "/xFlBpDX3LKWfw02ThAqmtZviNDr.jpg",
  hills: "/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg",
  tunnel: "/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg",
}
const still = (name: string) => STILLS[name] ? `https://image.tmdb.org/t/p/w780${STILLS[name]}` : `/demo/photo-folders/${name}.webp`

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

const PHOTOS = ["portrait-mei", "tunnel", "yellow-armchair", "coast", "portrait-ravi", "peach-chair", "hills", "portrait-ines", "shell-chair", "dusk", "lavender-armchair", "ridge"].map((id) => ({ id, src: still(id), alt: id.replace("portrait-", "portrait of ").replaceAll("-", " ") }))
const FOLDERS = [{ id: "trips", name: "Trips" }, { id: "faces", name: "Faces" }, { id: "chairs", name: "Chairs" }]

export default function PhotoFoldersDemo(props: Partial<PhotoFoldersProps>) {
  const [places, setPlaces] = useState<Record<string, string>>({})
  const { root, cursor } = useHand(async (hand) => {
    await hand.wait(600)
    for (const id of ["tunnel", "coast", "hills"]) await hand.press(`[data-photo=${id}]`, 330)
    await hand.press("[data-move=trips]", 450)
    await hand.wait(1300)
    for (const id of ["yellow-armchair", "peach-chair"]) await hand.press(`[data-photo=${id}]`, 330)
    await hand.press("[data-folder=chairs]", 600)
    await hand.wait(1300)
    await hand.press("[data-folder=trips]", 500)
    await hand.wait(1300)
    await hand.press("[data-folder=trips]", 150)
    await hand.wait(400)
    setPlaces({})
    await hand.wait(500)
  })
  return (
    <div ref={root} className="relative grid min-h-80 flex-1 grid-cols-[minmax(0,1fr)] place-items-center overflow-hidden p-4">
      <div className="h-[288px] w-full max-w-[330px] [@media(min-height:520px)]:h-[430px] [@media(min-height:520px)]:max-w-[460px]">
        <PhotoFolders photos={PHOTOS} folders={FOLDERS} columns={6} text="Choose photos, then a folder." {...props} value={places} onValueChange={setPlaces} />
      </div>
      {cursor}
    </div>
  )
}
