"use client"

import { Check, Lock, Paperclip } from "lucide-react"
import { type Feature, FeaturePanel, type FeaturePanelProps } from "./feature-panel"

const card = "rounded-2xl bg-background p-3.5 text-foreground shadow-[0_10px_30px_rgb(0_0_0/0.18)] text-[13px] leading-5"
const quiet = "text-muted-foreground"

const FEATURES: Feature[] = [
  { id: "ask", title: "Ask in your own words", text: "Write what you want to know. The answer comes with its page.", color: "#2f9e5b", example: <div className={card}><p className={quiet}>Which hotel did we like?</p><p className="mt-2 font-medium">The one on the north side, room 12. You wrote “never again the bus”.</p></div> },
  { id: "sort", title: "Mail that sorts itself", text: "Bills, tickets and people go to their own place.", color: "#6b4de6", example: <div className={card}>{[["Tickets", "3"], ["Bills", "2"], ["People", "14"]].map(([a, b], i) => <p key={a} className={`flex justify-between py-1 ${i ? "border-t border-border" : ""}`}><span className="font-medium">{a}</span><span className={quiet}>{b}</span></p>)}</div> },
  { id: "days", title: "Days with room in them", text: "It moves small things, so you keep two free hours.", color: "#d97b06", example: <div className={card}><p className="font-medium">Thursday</p><div className="mt-2 grid gap-1"><span className="rounded-lg bg-muted px-2 py-1">9:00 Dentist</span><span className="rounded-lg border border-dashed border-foreground/25 px-2 py-2.5 text-center text-muted-foreground">Free until 13:00</span></div></div> },
  { id: "files", title: "Every file, one search", text: "Names, dates, and what is written inside.", color: "#e0561f", example: <div className={card}>{["Lease, signed.pdf", "Kitchen plan 4.dwg", "Voice note, May 2"].map((f) => <p key={f} className="flex items-center gap-2 py-1"><Paperclip className="size-3.5 shrink-0 text-muted-foreground" /><span className="truncate">{f}</span></p>)}</div> },
  { id: "team", title: "Share one thing, not all", text: "Choose a page. The rest of your notes stays shut.", color: "#d9467c", example: <div className={card}><p className="flex items-center gap-2 font-medium"><Check className="size-3.5" />Trip to Tromsø</p><p className={`mt-1.5 flex items-center gap-2 ${quiet}`}><Lock className="size-3.5" />Everything else</p></div> },
  { id: "keep", title: "It works without a network", text: "On the train, in the air, and it catches up later.", color: "#2f74e0", example: <div className={card}><p className="font-medium">No network</p><p className={quiet}>4 changes wait here.</p><span className="mt-2.5 block h-1 overflow-hidden rounded-full bg-muted"><span className="block h-full w-2/3 bg-foreground" /></span></div> },
]

export default function FeaturePanelDemo(props: Partial<FeaturePanelProps>) {
  return (
    <div className="relative grid min-h-80 flex-1 grid-cols-[minmax(0,1fr)] place-items-center px-5 py-4 [@media(min-height:520px)]:px-8">
      <div className="w-full max-w-[1040px]">
        <FeaturePanel features={FEATURES} title="Small things it does all day" seconds={2.2} {...props} />
      </div>
    </div>
  )
}
