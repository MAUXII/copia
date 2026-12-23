"use client"

import { useEffect, useState } from "react"
import { Activity, BookOpen, Rocket, TriangleAlert } from "lucide-react"
import { AgentCitations, type AgentCitationsProps, type CitationSource, type CitedSentence } from "./agent-citations"

const SOURCES: CitationSource[] = [
  { id: "incident", icon: <TriangleAlert className="size-[.85em]" strokeWidth={2.4} />, site: "Incidents", title: "Checkout was slow on Tuesday", quote: "Between 14:02 and 14:31, one payment in five took more than eight seconds. No payment was lost.", mark: "one payment in five took more than eight seconds" },
  { id: "deploy", icon: <Rocket className="size-[.85em]" strokeWidth={2.4} />, site: "Deploys", title: "Release 218", quote: "Release 218 went out at 13:58. It asks for the tax rate once for every item in the cart.", mark: "once for every item in the cart" },
  { id: "traces", icon: <Activity className="size-[.85em]" strokeWidth={2.4} />, site: "Traces", title: "Slowest calls, 14:00 to 14:30", quote: "The tax service answered 41 times in a single checkout, 190 ms each time.", mark: "41 times in a single checkout" },
  { id: "runbook", icon: <BookOpen className="size-[.85em]" strokeWidth={2.4} />, site: "Runbook", title: "Roll back a release", quote: "Any release from the last 24 hours can be rolled back with one press. It takes about two minutes.", mark: "rolled back with one press" },
]

const ANSWER: CitedSentence[] = [
  { text: "Checkout was slow for half an hour on Tuesday, but no payment was lost.", sources: ["incident"] },
  { text: "Release 218 asks for the tax rate once per item, so big carts wait the longest.", sources: ["deploy", "traces"] },
  { text: "You can roll it back safely today.", sources: ["runbook"] },
]

/** Writes the answer, then opens a chip or two until you point at one yourself. */
export default function Demo(props: Pick<AgentCitationsProps, "speed" | "color">) {
  const [done, setDone] = useState(false)
  const [active, setActive] = useState<number | null>(null)
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (!done || own) return
    const show = [1, null, 0, null, 2, null]
    let i = 0
    let timer = setTimeout(function next() {
      setActive(show[i % show.length])
      timer = setTimeout(next, show[i++ % show.length] === null ? 900 : i === 1 ? 4200 : 2600)
    }, 150)
    return () => clearTimeout(timer)
  }, [done, own])
  return (
    <div className="grid min-h-80 flex-1 place-items-center px-6 pt-14 pb-4 [@media(min-height:520px)]:pb-24" onPointerDownCapture={() => setOwn(true)} onKeyDownCapture={() => setOwn(true)}>
      <AgentCitations
        key={props.speed}
        {...props}
        sentences={ANSWER}
        sources={SOURCES}
        active={own ? undefined : active}
        onActiveChange={(i) => {
          if (i === null) return
          setOwn(true)
        }}
        onDone={() => setDone(true)}
        className="max-w-[31em] text-[15px] min-[700px]:text-[19px] min-[1100px]:text-[22px]"
      />
    </div>
  )
}
