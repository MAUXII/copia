"use client"

import { type ReactNode, useEffect, useRef } from "react"
import { AudioLines, Check, CloudSun, MapPin, Mic, Play } from "lucide-react"
import { FeatureTrio, type FeatureTrioProps, type TrioSet } from "./feature-trio"

/** Film stills without text, from TMDB. The films are in meta.json → assets. */
const STILLS: Record<string, string> = {
  river: "/8xuLnoLM8zJ5BgUjMPQ81Wi4u6k.jpg",
  mars: "/85HTanlbuRqW4Zf1tFV3aHouTOW.jpg",
  tunnel: "/lInQVVbPjKFGX7GDcxNMXALy2Y4.jpg",
}
const still = (name: string) => STILLS[name] ? `https://image.tmdb.org/t/p/w1280${STILLS[name]}` : `/demo/feature-trio/${name}.webp`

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

const photo = (file: string, over?: ReactNode) => <><img src={still(file)} alt="" className="size-full object-cover" />{over}</>
const middle = (children: ReactNode) => <div className="absolute inset-0 grid place-items-center p-3">{children}</div>
const play = <span className="absolute inset-0 grid place-items-center"><span className="grid size-11 place-items-center rounded-full bg-white/25 text-white shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.6)] backdrop-blur-md"><Play className="size-4 translate-x-px fill-current" /></span></span>
const wave = (
  <span className="flex h-12 items-center gap-[3px]" aria-hidden>
    {[10, 22, 34, 16, 42, 28, 12, 36, 46, 24, 14, 30, 18].map((h, i) => <i key={i} className="w-[3px] animate-pulse rounded-full bg-foreground" style={{ height: h, animationDelay: `${i * 90}ms`, animationDuration: "1.1s" }} />)}
  </span>
)
const rows = (list: [string, string][]) => (
  <ul className="grid w-full gap-1 text-[11px] font-medium">
    {list.map(([name, side]) => <li key={name} className="flex h-7 items-center justify-between gap-2 rounded-lg bg-background px-2.5"><span className="truncate">{name}</span><span className="shrink-0 text-muted-foreground tabular-nums">{side}</span></li>)}
  </ul>
)
const pill = (icon: ReactNode, text: string) => <span className="flex h-7 items-center gap-1.5 rounded-full bg-background px-3 text-[11px] font-medium shadow-sm">{icon}{text}</span>

const SETS: TrioSet[] = [
  { id: "listen", label: "Listen", cards: [
    { title: "Walk with a voice", text: "Stories that know the street you are on.", visual: photo("river", play) },
    { title: "Read by neighbours", text: "Recorded at kitchen tables, not in studios.", visual: middle(wave) },
    { title: "Stops when you stop", text: "It waits at the corner while you look.", visual: middle(rows([["The old pier", "4:12"], ["Lemon market", "2:50"], ["Sea wall", "6:03"]])) },
  ] },
  { id: "record", label: "Record", cards: [
    { title: "One button", text: "Hold it, talk, let go. It is on the map.", visual: middle(<span className="grid size-14 place-items-center rounded-full bg-foreground text-background shadow-[0_0_0_10px_rgb(128_128_128/0.14)]"><Mic className="size-5" /></span>) },
    { title: "Any face, any age", text: "The oldest voice here is ninety-four.", visual: photo("portrait-mei") },
    { title: "Wind comes off", text: "We keep the gulls. You can keep the wind.", visual: middle(<span className="grid justify-items-center gap-1.5">{pill(<AudioLines className="size-3" />, "Before")}{pill(<Check className="size-3" />, "After")}</span>) },
  ] },
  { id: "travel", label: "Travel", cards: [
    { title: "Works on the train", text: "A whole city fits in eleven megabytes.", visual: middle(rows([["Lisbon", "11 MB"], ["Kyoto", "9 MB"], ["Tromsø", "6 MB"]])) },
    { title: "Finds the light", text: "Walks end where the sun goes down.", visual: photo("mars", <span className="absolute inset-x-0 bottom-3 flex justify-center text-foreground">{pill(<CloudSun className="size-3" />, "19:42")}</span>) },
    { title: "Leaves a pin", text: "So your friends hear it where you stood.", visual: photo("tunnel", <span className="absolute inset-0 grid place-items-center text-foreground">{pill(<MapPin className="size-3" />, "Harbour tunnel")}</span>) },
  ] },
]

export default function FeatureTrioDemo(props: Partial<FeatureTrioProps>) {
  const { root, cursor } = useHand(async (hand) => {
    await hand.wait(1700)
    await hand.press("[role=tab]:nth-of-type(2)", 700)
    await hand.wait(1700)
    await hand.press("[role=tab]:nth-of-type(3)", 500)
    await hand.wait(1900)
    await hand.press("[role=tab]:nth-of-type(1)", 500)
  })
  return (
    <div ref={root} className="relative grid min-h-80 flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-4">
      <FeatureTrio sets={SETS} {...props} className="max-w-[500px] [@media(min-height:520px)]:max-w-[760px]" />
      {cursor}
    </div>
  )
}
