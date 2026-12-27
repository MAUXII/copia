"use client"

import { useEffect, useRef, useState } from "react"
import { ProjectCard, type ProjectCardProps, type ProjectStatus, type ProjectTask } from "./project-card"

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
    const fire = (type: string, target: Element | null, relatedTarget: Element | null = null) => target?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 77, pointerType: "mouse", isPrimary: true, button: 0, buttons: held ? 1 : 0, clientX: x, clientY: y, relatedTarget }))
    const move = () => {
      const box = el.getBoundingClientRect()
      cursor.style.transform = `translate(${x - box.left}px, ${y - box.top}px)`
      const next = document.elementFromPoint(x, y)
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
        held = document.elementFromPoint(x, y)
        // This pointer is not real, so it is captured by hand.
        for (let node = held; node && node !== el; node = node.parentElement) node.setPointerCapture = () => void (held = node)
        fire("pointerdown", held)
      },
      up: () => {
        const target = held
        held = null
        fire("pointerup", target)
        if (target?.contains(document.elementFromPoint(x, y))) target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }))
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

const PEOPLE = [{ id: "mara", name: "Mara", color: "#2ec35a" }, { id: "jonas", name: "Jonas", color: "#6f63f2" }, { id: "priya", name: "Priya", color: "#5a86f5" }]
const TASKS: ProjectTask[] = [
  { id: "a", title: "Welcome screen", done: true, person: "mara" },
  { id: "b", title: "Import from a file", done: true, person: "jonas" },
  { id: "c", title: "First-day checklist", done: false, person: "priya" },
  { id: "d", title: "Goodbye letter", done: false, person: "jonas" },
]

export default function ProjectCardDemo(props: Partial<ProjectCardProps>) {
  const [tasks, setTasks] = useState(TASKS)
  const [status, setStatus] = useState<ProjectStatus>("progress")
  const [open, setOpen] = useState(false)
  const { root, cursor } = useHand(async (hand) => {
    await hand.wait(600)
    await hand.press("button[aria-expanded]", 550)
    await hand.wait(600)
    await hand.press("li:nth-child(3) button", 550)
    await hand.wait(450)
    await hand.press("li:nth-child(4) button", 350)
    await hand.wait(500)
    await hand.press("button[aria-expanded] ~ div button[aria-expanded]", 500)
    await hand.wait(450)
    await hand.press("[role=radio]:nth-child(4)", 450)
    await hand.wait(500)
    await hand.to("[aria-label^=Jonas]", 550)
    await hand.wait(1000)
    await hand.to([0.9, 0.9], 450)
    await hand.wait(400)
    setOpen(false)
    await hand.wait(600)
    setTasks(TASKS)
    setStatus("progress")
  })
  return (
    <div ref={root} className="relative grid min-h-80 flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-3">
      <ProjectCard title="Onboarding flow" due="Due 24 Oct" people={PEOPLE} onOpenProject={() => {}} {...props} tasks={tasks} onTasksChange={setTasks} status={status} onStatusChange={setStatus} open={open} onOpenChange={setOpen} />
      {cursor}
    </div>
  )
}
