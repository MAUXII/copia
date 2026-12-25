"use client"

import { useEffect, useRef, useState, type CSSProperties } from "react"
import { cn } from "@/lib/utils"
import { IosCaret, type IosCaretProps } from "./ios-caret"

const TEXT =
  "The bus was late, so we walked. It took us past the bakery, over the old bridge and along the river, where the boats were still asleep. Nobody checked the time. By the second coffee we had a plan for the summer, and by the third a better one. We would rent the small house near the lighthouse, bring too many books and learn to cook one thing well. Some plans are only good for a morning. This one is still on the fridge, and every year we cross out a line."
const TINTS = { Blue: "#0a7cff", Purple: "#a63bdc", Pink: "#ee1d52", Orange: "#f7920a", Yellow: "#f8cf0b", Green: "#3fdb5c" }

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** A mouse selects a few words by itself and tries the switches, until yours does. */
export default function Demo({ flat, color, textColor, ...props }: Pick<IosCaretProps, "flat" | "magnification" | "readOnly" | "color" | "textColor">) {
  const stage = useRef<HTMLDivElement>(null)
  const mouse = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState(false)
  // The panel wins until the props change again.
  const [from, setFrom] = useState({ flat, color })
  const [tint, setTint] = useState(color ?? TINTS.Blue)
  const [plain, setPlain] = useState(!!flat)
  const [menu, setMenu] = useState(true)
  if (from.flat !== flat || from.color !== color) {
    setFrom({ flat, color })
    setTint(color ?? TINTS.Blue)
    setPlain(!!flat)
  }

  useEffect(() => {
    if (own) return
    let gone = false
    const box = stage.current!
    const field = box.querySelector("[data-field]")!.firstElementChild as HTMLElement
    const dot = mouse.current!
    let [x, y] = [0, 0]
    /** Middle of a phrase's left or right edge, on the screen. */
    const find = (phrase: string, edge: "left" | "right") => {
      const node = [...field.querySelectorAll("[aria-hidden] div")].at(-1)!.firstChild!
      const at = node.textContent!.indexOf(phrase)
      const r = document.createRange()
      r.setStart(node, at)
      r.setEnd(node, at + phrase.length)
      const list = r.getClientRects()
      const b = edge === "left" ? list[0] : list[list.length - 1]
      return [edge === "left" ? b.left + 1 : b.right - 1, b.top + b.height / 2, list.length]
    }
    /** The first of these phrases that sits on one line. */
    const whole = (phrases: string[]) => phrases.find((s) => find(s, "left")[2] === 1) ?? phrases[0]
    const button = (name: string) => {
      const b = box.querySelector(`[aria-label="${name}"]`)!.getBoundingClientRect()
      return [b.left + b.width * 0.55, b.top + b.height * 0.55]
    }
    const send = (type: string) => field.dispatchEvent(new window.PointerEvent(type, { bubbles: true, pointerId: 77, pointerType: "mouse", clientX: x, clientY: y, isPrimary: true }))
    const show = () => {
      const b = box.getBoundingClientRect()
      const f = field.getBoundingClientRect()
      dot.style.translate = `${x - b.left}px ${y - b.top}px`
      dot.style.opacity = "1"
      dot.dataset.text = `${x > f.left && x < f.right && y > f.top && y < f.bottom}`
    }
    const glide = async ([tx, ty]: number[], ms: number, down = false) => {
      const [sx, sy, start] = [x, y, performance.now()]
      for (let t = 0; t < 1 && !gone; ) {
        await new Promise(requestAnimationFrame)
        t = Math.min(1, (performance.now() - start) / ms)
        const q = down ? 1 - (1 - t) ** 1.7 : t * t * (3 - 2 * t)
        ;[x, y] = [sx + (tx - sx) * q, sy + (ty - sy) * q]
        show()
        if (down) send("pointermove")
      }
    }
    const pull = async (phrases: string[], ms: number) => {
      const phrase = whole(phrases)
      await glide(find(phrase, "left"), 520)
      if (gone) return
      send("pointerdown")
      await glide(find(phrase, "right"), ms, true)
      await wait(420)
      if (!gone) send("pointerup")
    }
    const press = async (name: string, act: () => void) => {
      await glide(button(name), 480)
      if (gone) return
      act()
      await wait(520)
    }
    const play = async () => {
      await document.fonts.ready
      await wait(250)
      ;[x, y] = find("a better one", "right")
      while (!gone) {
        await pull(["the boats were still asleep", "we had a plan for the summer", "second coffee we had", "had a plan for"], 2700)
        await wait(1300)
        if (gone) return
        await press("Purple", () => setTint(TINTS.Purple))
        if (gone) return
        await press("Flat", () => setPlain(true))
        if (gone) return
        await pull(["learn to cook one thing well", "bring too many books", "Some plans are only good", "too many books"], 2000)
        await wait(1300)
        if (gone) return
        await press("Glass", () => setPlain(false))
        if (gone) return
        await press("Blue", () => setTint(TINTS.Blue))
      }
    }
    play()
    return () => {
      gone = true
      send("pointercancel")
      dot.style.opacity = "0"
    }
  }, [own])

  const row = "grid gap-[.7em] portrait:grid-cols-[5em_minmax(0,1fr)] portrait:items-center"
  const choice = (label: string, options: [string, boolean, () => void][]) => (
    <div className={row}>
      <span className="text-muted-foreground">{label}</span>
      <div role="group" aria-label={label} className="grid h-[2.9em] grid-cols-2 rounded-[1em] bg-muted p-[.18em]">
        {options.map(([name, on, set]) => (
          <button key={name} type="button" aria-label={name} aria-pressed={on} onClick={set} className={cn("cursor-pointer rounded-[.84em] font-medium outline-ring transition-[background-color,box-shadow] duration-200 focus-visible:outline-2", on && "bg-background shadow-[0_.1em_.5em_rgb(0_0_0/.1)] dark:bg-foreground/18")}>
            {name}
          </button>
        ))}
      </div>
    </div>
  )
  return (
    <div
      ref={stage}
      className="relative flex min-h-80 flex-1 items-center justify-center gap-[2.6em] overflow-clip text-[min(2.42vw,4.2svh,34px)] portrait:flex-col portrait:gap-[1.6em] portrait:px-[6vw] portrait:pb-20 portrait:text-[clamp(17px,3.5vw,28px)] landscape:[@media(min-height:520px)]:pb-12"
      onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
      onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
    >
      <div data-field className="contents">
        <IosCaret {...props} flat={plain} menu={menu} color={tint} textColor={textColor === "#000000" ? undefined : textColor} defaultValue={TEXT} label="A short story" className="w-[24em] max-w-full text-[1em] tracking-[-.018em]" />
      </div>
      <div className="grid w-[11.4em] shrink-0 gap-[.55em] rounded-[.95em] bg-card p-[.85em] text-card-foreground shadow-[0_.6em_2em_rgb(0_0_0/.08),0_0_0_1px_rgb(0_0_0/.04)] portrait:w-full portrait:max-w-[24em] dark:shadow-[0_0_0_1px_rgb(255_255_255/.1)]">
        <b className="text-[max(.56em,10px)] font-semibold portrait:hidden">Caret</b>
        <div className="grid gap-[1.15em] text-[max(.45em,7px)] portrait:text-[13px]">
          <div className={row}>
            <span className="text-muted-foreground">Tint</span>
            <div role="group" aria-label="Tint" className="flex justify-between gap-[.3em] portrait:justify-start portrait:gap-[.6em] sm:portrait:gap-[1em]">
              {Object.entries(TINTS).map(([name, value]) => (
                <button key={name} type="button" aria-label={name} aria-pressed={tint === value} onClick={() => setTint(value)} className={cn("size-[2.2em] cursor-pointer rounded-full border-[.2em] border-card ring-[.14em] outline-offset-4 outline-ring transition-[box-shadow] duration-150 focus-visible:outline-2 portrait:size-[2.1em]", tint === value ? "ring-(--tint)" : "ring-transparent")} style={{ backgroundColor: value, "--tint": value } as CSSProperties} />
              ))}
            </div>
          </div>
          {choice("Loupe", [["Flat", plain, () => setPlain(true)], ["Glass", !plain, () => setPlain(false)]])}
          {choice("Edit Menu", [["On", menu, () => setMenu(true)], ["Off", !menu, () => setMenu(false)]])}
        </div>
      </div>
      <div ref={mouse} aria-hidden className="group pointer-events-none absolute top-0 left-0 z-40 opacity-0">
        <svg viewBox="0 0 24 24" className="absolute size-[max(18px,.8em)] group-data-[text=true]:hidden" style={{ left: -3, top: -2 }}>
          <path d="M5 2.5V18l3.7-3.5 2.4 5.9 2.9-1.2-2.4-5.8h5.1z" fill="#000" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
        <svg viewBox="0 0 12 24" className="absolute hidden h-[max(17px,.75em)] -translate-1/2 group-data-[text=true]:block">
          <path d="M3 3Q6 3 6 6V18Q6 21 3 21M9 3Q6 3 6 6M9 21Q6 21 6 18" fill="none" stroke="var(--background)" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M3 3Q6 3 6 6V18Q6 21 3 21M9 3Q6 3 6 6M9 21Q6 21 6 18" fill="none" stroke="var(--foreground)" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  )
}
