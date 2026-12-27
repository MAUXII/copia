"use client"

import { BellRing, Clock3, Coins, Gauge, Inbox, Lock, MessageSquareText, PhoneCall, Send, StickyNote, TriangleAlert, Zap } from "lucide-react"
import { useEffect, useState } from "react"
import { MorphingTooltip, type MorphingTooltipProps, TooltipAsk, TooltipGauge, TooltipLabel, TooltipProgress, TooltipRange, TooltipRating, TooltipSteps, TooltipSwitches, TooltipText } from "./morphing-tooltip"

const note = <StickyNote aria-hidden />

/** Order the demo opens them in, and how long each stays (ms). */
const TOUR: [id: string, ms: number][] = [["snooze", 550], ["share", 800], ["record", 850], ["budget", 1000], ["price", 850], ["quote", 1300], ["send", 1500], ["inbox", 900], ["draft", 900]]

export default function Demo(props: Pick<MorphingTooltipProps, "accentColor" | "side">) {
  const [open, setOpen] = useState<string | null>(null)
  const [touring, setTouring] = useState(true)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!touring || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    let timer = setTimeout(function next() {
      const [id, ms] = TOUR[step]
      setOpen(id)
      step = (step + 1) % TOUR.length
      timer = setTimeout(next, ms)
    }, 350)
    return () => clearTimeout(timer)
  }, [touring])

  // The two jobs start again each time their tooltip opens.
  const working = open === "quote" || open === "send"
  useEffect(() => {
    if (!working) return
    const start = performance.now()
    const timer = setInterval(() => setTick((performance.now() - start) / 1000), 60)
    return () => {
      clearInterval(timer)
      setTick(0)
    }
  }, [working, open])

  const items: MorphingTooltipProps["items"] = [
    { id: "snooze", label: "Snooze", icon: <Clock3 />, content: <TooltipLabel keys={["S"]}>Snooze until Monday</TooltipLabel> },
    { id: "inbox", label: "Inbox", icon: <Inbox />, content: <TooltipText title="Shared inbox" keys={["G", "I"]} foot={["Waiting", "12 replies"]}>Replies land here, and anyone on the team can answer.</TooltipText> },
    { id: "share", label: "Share notes", icon: <Lock />, content: <TooltipAsk title="Share 3 private notes?" yes="Share all" list={["Gate code and parking", "Boiler model and age", "Dog in the back yard"].map((label) => ({ icon: note, label }))} /> },
    { id: "record", label: "Record the call", icon: <PhoneCall />, content: <TooltipSwitches icon={<TriangleAlert aria-hidden className="text-amber-500" />} title="Calls will be recorded" options={[{ label: "Play the notice first", on: true }, { label: "Save the transcript" }]} /> },
    { id: "budget", label: "Budget", icon: <Gauge />, content: <TooltipGauge value={41} max={60} add={5} caption="of $60 this month" foot={["This campaign", "$3.20–4.10"]} /> },
    { id: "price", label: "Price of this message", icon: <Coins />, content: <TooltipRange title="Estimate" note="64 texts" low={3.2} high={4.1} /> },
    { id: "draft", label: "Quick draft", icon: <Zap />, content: <TooltipRating title="Quick draft" rows={[["Speed", 3], ["Detail", 2]]}>Best for short replies.</TooltipRating> },
    { id: "quote", label: "Write a quote", icon: <MessageSquareText />, content: <TooltipSteps steps={["Read the call", "Write the quote", "Check the prices"]} at={Math.min(2, 1 + Math.floor(tick / 0.85))} note="About 20 seconds" /> },
    { id: "send", label: "Send to everyone", icon: <Send />, content: <TooltipProgress title="Sending 64 texts" value={Math.min(64, Math.round(tick * 38))} max={64} /> },
    { id: "alert", label: "Alerts", icon: <BellRing />, content: <TooltipAsk icon={<BellRing aria-hidden />} title="Turn on alerts?" yes="Turn on" /> },
  ]

  const below = props.side === "bottom"
  return (
    <div className={`flex flex-1 justify-center overflow-hidden p-4 ${below ? "items-start pt-[max(1.5rem,28vh)]" : "items-end pb-[max(1.5rem,34vh)] [@media(max-height:480px)]:pb-6"}`} onPointerDownCapture={() => setTouring(false)} onKeyDownCapture={() => setTouring(false)}>
      <div>
        <MorphingTooltip {...props} items={items} value={open} onValueChange={(id) => {
            // Only a button picked by hand ends the tour, not a pointer that passes by.
            if (touring && id === null) return
            setTouring(false)
            setOpen(id)
          }} />
      </div>
    </div>
  )
}
