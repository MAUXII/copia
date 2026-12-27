"use client"

import { ArrowUp, Plus } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { ChatMinimap, type ChatMessage, type ChatMinimapProps } from "./chat-minimap"

const P = ({ children }: { children: React.ReactNode }) => <p className="mb-3 last:mb-0">{children}</p>
const talk: [string, React.ReactNode][] = [
  ["Plan 3 days in Lisbon for two", <><P>Three days is enough to see the old town, the river and one trip out of the city.</P><P><b>Day 1.</b> Start in Alfama before nine, when the streets are still quiet. Walk up to the castle, then down to the river for lunch.</P><P><b>Day 2.</b> Belém in the morning, LX Factory in the afternoon.</P><P><b>Day 3.</b> Take the train to Sintra. It leaves every half hour from Rossio.</P></>],
  ["Where do we eat near Alfama?", <><P>Three small places, all less than ten minutes on foot from the cathedral.</P><P>A tavern with four tables and one fish of the day. A wine bar that serves plates to share. A bakery that sells out of custard tarts by eleven.</P><P>Book the tavern. The other two do not take bookings.</P></>],
  ["Is Sintra worth a full day?", <><P>Yes, if you see two palaces and not four. Pena is the famous one and it is busy from ten. Go there first, on the earliest ticket.</P><P>After lunch, Quinta da Regaleira has gardens, tunnels and a well that you can walk down.</P></>],
  ["What if it rains on day 2?", <><P>Swap the walk in Belém for museums. The tile museum and the Gulbenkian are both indoors, and the metro stops near the second one.</P><P>The rain in spring is short. Keep the afternoon open.</P></>],
  ["How much cash do we need?", <><P>Very little. Cards work almost everywhere, also on trams.</P><P>Take about 40 euros for bakeries, tips and the small tavern.</P></>],
  ["Write the packing list", <><P>Shoes with grip, because the pavement is smooth stone. A light jacket for the evening. A small bag for the train.</P><P>Leave the umbrella at home and buy a coat that folds.</P></>],
]
const messages: ChatMessage[] = talk.flatMap(([q, a], i) => [
  { id: `q${i}`, from: "user" as const, content: q },
  { id: `a${i}`, from: "assistant" as const, content: a },
])

/** Questions that the demo jumps to, one after the other. */
const TOUR = [["q1", "q3"], ["q4", "q5"], ["q2", "q0"]]

export default function ChatMinimapDemo(props: Partial<ChatMinimapProps>) {
  const root = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [pointed, setPointed] = useState<string | null>(null)
  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timers: ReturnType<typeof setTimeout>[] = []
    let round = 0
    const play = () => {
      const [first, last] = TOUR[round++ % TOUR.length]
      const at = (ms: number, run: () => void) => timers.push(setTimeout(run, ms))
      timers = []
      at(700, () => setOpen(true))
      at(1400, () => setPointed(first))
      at(1850, () => setPointed(last))
      at(2350, () => {
        const all = [...el.querySelectorAll<HTMLElement>("[role=menuitem]")]
        all[Number(last.slice(1))]?.click()
        setPointed(null)
      })
      at(3500, play)
    }
    play()
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      timers.forEach(clearTimeout)
      setPointed(null)
    }
    const events = ["pointerdown", "pointermove", "wheel", "keydown"]
    events.forEach((name) => el.addEventListener(name, stop, { capture: true, passive: true }))
    return () => {
      timers.forEach(clearTimeout)
      events.forEach((name) => el.removeEventListener(name, stop, true))
    }
  }, [])
  return (
    <div className="grid flex-1 place-items-center p-5">
      <div ref={root} className="h-[min(520px,calc(100svh-40px))] w-full max-w-[520px] overflow-hidden rounded-3xl border border-border bg-background">
        <ChatMinimap
          messages={messages}
          {...props}
          open={open}
          onOpenChange={setOpen}
          pointed={pointed}
          footer={
            <div className="p-3 pt-0">
              <div className="flex h-12 items-center gap-2 rounded-full bg-muted pr-2 pl-4 text-[14px] text-muted-foreground">
                <Plus className="size-4.5" />
                <span className="flex-1">Ask anything</span>
                <span className="grid size-8 place-items-center rounded-full bg-foreground text-background"><ArrowUp className="size-4" /></span>
              </div>
            </div>
          }
        />
      </div>
    </div>
  )
}
