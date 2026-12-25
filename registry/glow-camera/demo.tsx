"use client"

import { useEffect, useRef, useState } from "react"
import { Plus } from "lucide-react"
import { GlowCamera, type GlowCameraHandle, type GlowCameraProps } from "./glow-camera"

type Line = { id: number; mine?: boolean; text?: string; picture?: string }
const PHOTO = "/demo/glow-camera/red-umbrella.webp"
const START: Line[] = [
  { id: 1, text: "Did you make it before the rain?" },
  { id: 2, mine: true, text: "Just now. There is nobody here." },
  { id: 3, mine: true, text: "One umbrella, two crabs." },
  { id: 4, text: "I do not believe you" },
  { id: 5, text: "Show me!" },
]

/** Pulls the camera out, takes a picture for the chat and starts again, until you take over. */
export default function Demo(props: Pick<GlowCameraProps, "live" | "glow" | "speed" | "coolColor" | "warmColor" | "bodyColor">) {
  const camera = useRef<GlowCameraHandle>(null)
  const list = useRef<HTMLDivElement>(null)
  const [lines, setLines] = useState(START)
  const [own, setOwn] = useState(false)

  useEffect(() => {
    if (own) return
    let over = false
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
    const play = async () => {
      while (!over) {
        await wait(800)
        const start = performance.now()
        await new Promise<void>((done) => {
          const step = (now: number) => {
            const t = Math.min(1, (now - start) / 4300)
            if (over) return done()
            camera.current?.pull(0.46 * (1 - (1 - t) ** 1.7))
            if (t < 1) requestAnimationFrame(step)
            else done()
          }
          requestAnimationFrame(step)
        })
        if (over) return
        camera.current?.open()
        await wait(2700)
        if (over) return
        camera.current?.shoot()
        await wait(3000)
        if (over) return
        setLines(START)
      }
    }
    void play()
    return () => {
      over = true
    }
  }, [own])
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" })
  }, [lines])

  return (
    <div className="relative min-h-80 flex-1" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onWheelCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <GlowCamera
        ref={camera}
        {...props}
        view={
          // eslint-disable-next-line @next/next/no-img-element
          <img src={PHOTO} alt="A red umbrella alone on a beach" draggable={false} className="size-full scale-110 animate-[drift_9s_ease-in-out_infinite_alternate] object-cover object-[76%_50%] motion-reduce:animate-none" />
        }
        onCapture={(picture) => setLines((all) => [...all.filter((l) => l.id < 6), { id: all.length + 1, mine: true, picture: picture ?? PHOTO }])}
        className="absolute inset-0 bg-background text-[14px] [--camera-foot:1.3em] min-[700px]:text-[17px] min-[1100px]:text-[19px] [@media(min-height:520px)]:[--camera-foot:7em]"
      >
        <div className="mx-auto flex h-full max-w-[38em] flex-col px-[1.1em] pt-[1.7em] pb-[1em] [@media(min-height:520px)]:pb-28">
          <div ref={list} className="flex min-h-0 flex-1 flex-col gap-[.4em] overflow-clip [justify-content:safe_end]">
            {lines.map((l) =>
              l.picture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={l.id} src={l.picture} alt="The picture you took" className="h-[9em] w-[13em] shrink-0 animate-[land_.5s_.28s_cubic-bezier(.2,1.3,.4,1)_both] self-end rounded-[1.2em] object-cover object-[76%_50%] motion-reduce:animate-none" />
              ) : (
                <p key={l.id} className={l.mine ? "shrink-0 self-end rounded-[1.2em] bg-muted px-[.95em] py-[.5em]" : "shrink-0 self-start rounded-[1.2em] border border-border px-[.95em] py-[.45em]"}>
                  {l.text}
                </p>
              ),
            )}
          </div>
          <form
            className="mt-[.8em] flex h-[2.9em] shrink-0 items-center gap-[.6em] rounded-full bg-muted pr-[1.1em] pl-[.8em]"
            onSubmit={(e) => {
              e.preventDefault()
              const field = e.currentTarget.elements.namedItem("text") as HTMLInputElement
              const text = field.value.trim()
              if (text) setLines((all) => [...all, { id: all.length + 10, mine: true, text }])
              field.value = ""
            }}
          >
            <Plus aria-hidden className="size-[1.2em] text-muted-foreground" />
            <input name="text" autoComplete="off" aria-label="Message" placeholder="Message, or pull down for the camera" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground" />
          </form>
        </div>
      </GlowCamera>
      <style>{"@keyframes drift{from{transform:scale(1.12) translate(-2%,1%)}to{transform:scale(1.18) translate(2.5%,-2%)}}@keyframes land{from{opacity:0;transform:translateY(-3em) scale(.7)}}"}</style>
    </div>
  )
}
