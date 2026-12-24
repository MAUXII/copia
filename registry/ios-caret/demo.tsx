"use client"

import { useEffect, useRef, useState } from "react"
import { IosCaret, type IosCaretProps } from "./ios-caret"

const TEXT =
  "The bus was late, so we walked. It took us past the bakery, over the old bridge and along the river, where the boats were still asleep. Nobody checked the time. By the second coffee we had a plan for the summer, and by the third a better one."
const ACTIONS = [{ label: "UPPERCASE", run: (words: string) => (words === words.toUpperCase() ? words.toLowerCase() : words.toUpperCase()) }]

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** A finger selects a few words by itself, until yours does. */
export default function Demo(props: Pick<IosCaretProps, "flat" | "magnification" | "readOnly" | "color" | "textColor">) {
  const stage = useRef<HTMLDivElement>(null)
  const finger = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState(false)
  useEffect(() => {
    if (own) return
    let gone = false
    const field = stage.current!.firstElementChild as HTMLElement
    const dot = finger.current!
    let [fx, fy] = [0, 0]
    /** Middle of a phrase's left or right edge, on the screen. */
    const find = (phrase: string, edge: "left" | "right" | "mid") => {
      const node = [...field.querySelectorAll("[aria-hidden] div")].at(-1)!.firstChild!
      const at = node.textContent!.indexOf(phrase)
      const r = document.createRange()
      r.setStart(node, at)
      r.setEnd(node, at + phrase.length)
      const list = r.getClientRects()
      const box = edge === "left" ? list[0] : list[list.length - 1]
      return [edge === "left" ? box.left : edge === "right" ? box.right : (box.left + box.right) / 2, box.top + box.height / 2, box.height]
    }
    const send = (type: string) => field.dispatchEvent(new window.PointerEvent(type, { bubbles: true, pointerId: 77, pointerType: "touch", clientX: fx, clientY: fy, isPrimary: true }))
    const show = (down: boolean, seen = true) => {
      const box = stage.current!.getBoundingClientRect()
      dot.style.translate = `${fx - box.left}px ${fy - box.top}px`
      dot.style.scale = down ? "0.86" : "1.1"
      dot.style.opacity = seen ? (down ? "1" : "0.55") : "0"
    }
    const glide = async (tx: number, ty: number, ms: number, down: boolean) => {
      const [sx, sy, start] = [fx, fy, performance.now()]
      for (let t = 0; t < 1 && !gone; ) {
        await new Promise(requestAnimationFrame)
        t = Math.min(1, (performance.now() - start) / ms)
        const q = t * t * (3 - 2 * t)
        ;[fx, fy] = [sx + (tx - sx) * q, sy + (ty - sy) * q]
        show(down)
        if (down) send("pointermove")
      }
    }
    const tap = async () => {
      show(true)
      send("pointerdown")
      await wait(70)
      if (gone) return
      send("pointerup")
      show(false)
      await wait(90)
    }
    const play = async () => {
      await document.fonts.ready
      await wait(350)
      while (!gone) {
        const word = find("walked", "mid")
        ;[fx, fy] = [word[0] + 70, word[1] + 90]
        await glide(word[0], word[1], 550, false)
        if (gone) return
        await tap()
        await tap()
        await wait(750)
        if (gone) return
        const from = find("walked", "right")
        await glide(from[0], from[1] + from[2] * 0.62, 380, false)
        if (gone) return
        send("pointerdown")
        const to = find("over the old bridge", "right")
        await glide(to[0], to[1] + from[2] * 0.62, 2300, true)
        await wait(500)
        if (gone) return
        send("pointerup")
        show(false)
        await wait(400)
        show(false, false)
        await wait(2400)
      }
    }
    play()
    return () => {
      gone = true
      send("pointercancel")
      dot.style.opacity = "0"
    }
  }, [own])
  return (
    <div ref={stage} className="relative grid min-h-80 flex-1 place-items-center overflow-clip px-[7%] pt-8 [@media(min-height:520px)]:pb-16" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <IosCaret
        {...props}
        textColor={props.textColor === "#000000" ? undefined : props.textColor}
        defaultValue={TEXT}
        actions={ACTIONS}
        label="A short story"
        className="w-full max-w-[24em] text-[clamp(18px,min(4vw,5.8svh),42px)] tracking-[-.01em]"
      />
      <div ref={finger} aria-hidden className="pointer-events-none absolute top-0 left-0 -mt-4 -ml-4 size-8 rounded-full bg-foreground/18 opacity-0 ring-1 ring-foreground/25 backdrop-blur-[1px] transition-[scale,opacity] duration-150" />
    </div>
  )
}
