"use client"

import { useEffect, useState, type ReactNode } from "react"
import { House, Inbox, Search, UserRound } from "lucide-react"
import { cn } from "@/lib/utils"
import { RubberDock, RubberDockBlock as Block, type RubberDockProps } from "./rubber-dock"

type DemoProps = Pick<RubberDockProps, "expandedWidth" | "color" | "activeIconColor" | "iconColor" | "surfaceColor">

/** The self-playing loop: [second, tab, open]. */
const STEPS: [number, number, boolean][] = [
  [1.4, 2, false],
  [2.1, 2, true],
  [3.4, 0, true],
  [4.6, 0, false],
]
const LOOP = 5.4

const tile = "rounded-[14px] bg-foreground/[.05]"
const BARS = [30, 46, 38, 62, 54, 76, 70, 100, 84, 66, 58, 49]
const QUERY = "slow roast"

const Head = ({ title, note }: { title: string; note: string }) => (
  <Block className="mb-4 flex items-baseline justify-between">
    <h3 className="font-semibold tracking-[-.01em]">{title}</h3>
    <small className="text-xs text-muted-foreground">{note}</small>
  </Block>
)

const Row = ({ index, art, title, text, time, unread }: { index: number; art: string; title: string; text: string; time?: string; unread?: boolean }) => (
  <Block index={index} className="flex items-center gap-3 py-[9px]">
    <span aria-hidden className={cn("size-9 shrink-0 rounded-full bg-linear-to-br", art)} />
    <span className="min-w-0 flex-1">
      <b className="block text-[13px] font-medium">{title}</b>
      <span className="block truncate text-xs text-muted-foreground">{text}</span>
    </span>
    {time && <time className="text-[11px] text-muted-foreground">{time}</time>}
    {unread && <span className="size-[7px] rounded-full bg-amber-500" />}
  </Block>
)

function Switch({ index, label, start = false }: { index: number; label: string; start?: boolean }) {
  const [on, setOn] = useState(start)
  return (
    <Block index={index} className="flex h-[46px] items-center justify-between text-sm">
      {label}
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => setOn(!on)}
        className={cn("group/sw relative h-[26px] w-[42px] cursor-pointer rounded-full transition-colors duration-250", on ? "bg-emerald-500" : "bg-foreground/[.14]")}
      >
        <span
          className={cn(
            "absolute top-[3px] left-[3px] h-5 w-5 rounded-full bg-white transition-[translate,width] duration-[450ms,200ms] ease-[cubic-bezier(.34,1.56,.64,1)] group-active/sw:w-[26px]",
            on && "translate-x-4 group-active/sw:translate-x-2.5",
          )}
        />
      </button>
    </Block>
  )
}

/** Types the query each time the search card opens. */
function Typed({ run }: { run: boolean }) {
  const [length, setLength] = useState(0)
  useEffect(() => {
    if (!run) return
    let n = 0
    let timer = setTimeout(function next() {
      setLength(n++)
      if (n <= QUERY.length) timer = setTimeout(next, 70)
    }, 260)
    return () => {
      clearTimeout(timer)
      setLength(0)
    }
  }, [run])
  return (
    <span className="text-sm">
      {QUERY.slice(0, length)}
      <i className="ml-0.5 inline-block h-4 w-[1.5px] animate-pulse bg-foreground align-[-3px]" />
    </span>
  )
}

const home: ReactNode = (
  <>
    <Head title="Today" note="Until 4 pm" />
    <div className="mb-3 grid grid-cols-3 gap-2">
      {[["Cups", "412", "+9%"], ["Beans", "6.8 kg", ""], ["Tips", "$94", "+3%"]].map(([name, value, change], i) => (
        <Block key={name} index={i + 1} className={cn(tile, "p-3")}>
          <small className="mb-1.5 block text-[11px] text-muted-foreground">{name}</small>
          <b className="text-[17px] font-semibold tracking-[-.02em]">{value}</b>
          <em className="ml-1 text-[11px] text-emerald-700 not-italic dark:text-emerald-400">{change}</em>
        </Block>
      ))}
    </div>
    <Block index={4} className={cn(tile, "flex h-[118px] items-end gap-1.5 px-3.5 pt-3.5 pb-3")}>
      {BARS.map((height, i) => (
        <span
          key={i}
          className={cn(
            "flex-1 origin-bottom scale-y-0 rounded-[5px] transition-[scale] duration-200 group-data-on/panel:scale-y-100 group-data-on/panel:delay-(--delay) group-data-on/panel:duration-800 group-data-on/panel:ease-[cubic-bezier(.34,1.56,.64,1)] motion-reduce:transition-none!",
            height === 100 ? "bg-emerald-500" : "bg-foreground/[.14]",
          )}
          style={{ height: `${height}%`, "--delay": `${i * 35 + 220}ms` } as React.CSSProperties}
        />
      ))}
    </Block>
  </>
)

/** Hops between tabs, opens and swaps cards, until you take over. */
export default function Demo({ expandedWidth, color, activeIconColor, iconColor, surfaceColor }: DemoProps) {
  const [tab, setTab] = useState(0)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let timers: ReturnType<typeof setTimeout>[] = []
    const play = () => {
      timers = STEPS.map(([at, tab, open]) =>
        setTimeout(() => {
          setTab(tab)
          setOpen(open)
        }, at * 1000),
      )
      timers.push(setTimeout(play, LOOP * 1000))
    }
    play()
    const events = ["pointerdown", "keydown", "wheel"] as const
    const stop = (e?: Event) => {
      if (e && !e.isTrusted) return
      timers.forEach(clearTimeout)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => stop()
  }, [])

  // The viewer always passes the picker's value; its untouched default means "follow the theme".
  const own = (value: string | undefined, untouched: string) => (value?.toLowerCase() === untouched ? undefined : value)

  return (
    <div className="grid flex-1 place-items-center p-3">
      {/* No height of its own, so the card grows both ways without moving the page. It is a little too tall for a small preview. */}
      <div className="flex h-0 items-center justify-center [@media(max-height:400px)]:scale-[.85]">
        <RubberDock
          value={tab}
          onValueChange={setTab}
          open={open}
          onOpenChange={setOpen}
          expandedWidth={expandedWidth}
          color={own(color, "#fafafa")}
          activeIconColor={own(activeIconColor, "#0b0b0c")}
          iconColor={own(iconColor, "#a1a1a1")}
          surfaceColor={own(surfaceColor, "#262626")}
          tabs={[
            { label: "Today", icon: <House strokeWidth={1.8} />, panel: home },
            {
              label: "Search",
              icon: <Search strokeWidth={1.8} />,
              panel: (
                <>
                  <Block className={cn(tile, "mb-3 flex h-11 items-center gap-2.5 px-3.5")}>
                    <Search aria-hidden className="size-[18px] text-muted-foreground" />
                    <Typed run={open && tab === 1} />
                  </Block>
                  <Block index={1} className="mb-3.5 flex flex-wrap gap-1.5">
                    {["Beans", "Filters", "Kettles", "Cups"].map((chip) => (
                      <span key={chip} className="rounded-full bg-foreground/[.09] px-2.5 py-1.5 text-xs font-medium text-foreground/70">
                        {chip}
                      </span>
                    ))}
                  </Block>
                  <Row index={2} art="from-orange-300 to-red-500" title="Night Shift" text="Cocoa, plum and a long finish" />
                  <Row index={3} art="from-lime-300 to-teal-500" title="Garden Wall" text="Light, green apple, best as filter" />
                </>
              ),
            },
            {
              label: "Inbox",
              icon: <Inbox strokeWidth={1.8} />,
              badge: 2,
              panel: (
                <>
                  <Head title="Inbox" note="2 new" />
                  <Row index={1} art="from-violet-400 to-indigo-600" title="Oat milk is late" text="The van is stuck behind a parade" time="4m" unread />
                  <Row index={2} art="from-sky-300 to-blue-600" title="Table six says thanks" text="They want the name of the cake" time="25m" unread />
                  <Row index={3} art="from-pink-300 to-fuchsia-600" title="Rota for Friday" text="You open, Bea closes" time="2h" />
                </>
              ),
            },
            {
              label: "Profile",
              icon: <UserRound strokeWidth={1.8} />,
              panel: (
                <>
                  <Block className="mb-4 flex items-center gap-3.5">
                    <span aria-hidden className="size-[52px] rounded-full bg-linear-to-br from-amber-200 to-rose-500" />
                    <span>
                      <b className="block font-semibold">Bea Lindqvist</b>
                      <span className="text-xs text-muted-foreground">Opens at 7, never late</span>
                    </span>
                  </Block>
                  <Switch index={1} label="New orders" start />
                  <Switch index={2} label="Low stock" start />
                  <Switch index={3} label="Weekly report" />
                </>
              ),
            },
          ]}
        />
      </div>
    </div>
  )
}
