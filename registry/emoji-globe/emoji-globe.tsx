"use client"

import { AnimatePresence, animate, motion, MotionConfig, useMotionValue, useMotionValueEvent, useReducedMotion } from "motion/react"
import { ArrowUp, ChevronDown, ChevronUp, Smile } from "lucide-react"
import { type FormEvent, type PointerEvent, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { cn } from "@/lib/utils"

export type GlobeEmoji = { char: string; words: string }

export type EmojiGlobeProps = {
  value?: string
  defaultValue?: string
  onValueChange?: (text: string) => void
  onSend?: (text: string) => void
  open?: boolean
  onOpenChange?: (open: boolean) => void
  emojis?: GlobeEmoji[]
  placeholder?: string
  /** Address of the picture for an emoji. The default shows Apple's emojis on every system. `null` uses the emojis of the system. */
  emojiUrl?: ((char: string) => string) | null
  /** Width of the globe. */
  size?: number
  /** Turns a minute while nobody touches it. */
  spin?: number
  className?: string
}

const LIST =
  "😀 grin happy smile|😂 laugh cry joy funny|🥹 touched tears|😊 smile blush happy|😍 love heart eyes|😘 kiss love|😎 cool sunglasses|🤔 think hmm|😴 sleep tired night|🥳 party birthday|😭 cry sad tears|😡 angry mad|🤯 mind blown|😱 scream scared|🥶 cold freeze winter|🥵 hot summer|🤗 hug|🤝 deal hands agree|👋 wave hello bye|👍 yes good thumb|👎 no bad thumb|👏 clap bravo|🙌 hooray hands|🙏 thanks please|💪 strong muscle|👀 eyes look|🫶 love hands heart|✌️ peace two|🤞 luck fingers|❤️ heart love red|🧡 heart orange|💛 heart yellow|💚 heart green|💙 heart blue|💜 heart purple|🖤 heart black|💔 broken heart sad|✨ sparkles new shine|⭐ star|🌟 star shine|🔥 fire hot|💥 boom|💯 hundred full|🎉 party celebrate|🎊 confetti party|🎈 balloon birthday|🎁 gift present|🎂 cake birthday|🍰 cake sweet|🍕 pizza food|🍔 burger food|🍟 fries food|🌮 taco food|🍣 sushi food|🍜 noodles ramen food|🥗 salad food|🍞 bread food|🧀 cheese food|🥐 croissant bread|🍳 egg breakfast|🍎 apple red fruit|🍊 orange fruit|🍋 lemon fruit|🍌 banana fruit|🍉 watermelon summer fruit|🍇 grapes fruit|🍓 strawberry fruit|🍒 cherry fruit|🥑 avocado fruit|🥕 carrot|🌽 corn|🌶️ pepper hot|🍪 cookie sweet|🍩 donut sweet|🍫 chocolate sweet|🍦 ice cream sweet summer|☕ coffee morning|🍵 tea green|🍺 beer drink|🍷 wine drink|🥂 cheers drink party|🐶 dog pet|🐱 cat pet|🐭 mouse|🐰 rabbit|🦊 fox|🐻 bear|🐼 panda bear|🐨 koala|🐯 tiger|🦁 lion|🐮 cow|🐷 pig|🐸 frog green|🐵 monkey|🐔 chicken|🐧 penguin winter|🐦 bird|🦆 duck bird|🦉 owl bird night|🐝 bee|🦋 butterfly|🐢 turtle|🐙 octopus sea|🐬 dolphin sea|🐳 whale sea|🦈 shark sea|🌸 flower blossom spring|🌹 rose flower love|🌻 sunflower flower|🌷 tulip flower spring|🌵 cactus desert|🌴 palm beach summer|🌲 tree forest|🍀 luck clover green|🍁 leaf autumn|🍄 mushroom|🌍 earth world globe|🌙 moon night|☀️ sun day summer|⛅ cloud sun weather|🌧️ rain weather|⛈️ storm weather|❄️ snow winter cold|🌈 rainbow|🌊 wave sea|⚡ lightning fast|⚽ football ball sport|🏀 basketball ball sport|🎾 tennis ball sport|🏐 volleyball ball sport|🏆 trophy win|🥇 gold medal win first|🎸 guitar music|🎧 headphones music|🎵 note music|🎬 film movie|🎮 game play|🎯 target goal|🎲 dice game|🧩 puzzle game|🚗 car drive|🚲 bike|🚀 rocket launch fast|✈️ plane travel|🚢 ship sea travel|🏠 home house|🏖️ beach summer travel|⛺ tent camp|🗼 tower travel|📷 camera photo|💻 laptop work|📱 phone|💡 idea light|📚 books read|✏️ pencil write|📌 pin|📅 calendar date|⏰ alarm clock time|🔒 lock safe|🔑 key|💸 money fly|💎 gem diamond|👑 crown king queen|🎓 graduate school|🩹 heal|🧠 brain smart|👻 ghost|🤖 robot|👽 alien space|💀 skull dead|✅ done yes check|❌ no wrong cross|❓ question|❗ important"
export const GLOBE_EMOJIS: GlobeEmoji[] = LIST.split("|").map((e) => ({ char: e.slice(0, e.indexOf(" ")), words: e.slice(e.indexOf(" ") + 1) }))

const SPRING = { type: "spring", stiffness: 320, damping: 30 } as const
const BAND = 38

/** Points spread evenly over a ball. */
const spread = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const y = 1 - ((i + 0.5) / n) * 2
    const r = Math.sqrt(1 - y * y)
    const a = i * Math.PI * (3 - Math.sqrt(5))
    return { x: Math.cos(a) * r, y, z: Math.sin(a) * r }
  })
const onArc = (c: number, r: number, degrees: number) => [c + Math.cos((degrees / 180) * Math.PI) * r, c + Math.sin((degrees / 180) * Math.PI) * r] as const
const arc = (c: number, r: number, from: number, to: number) => {
  const a = onArc(c, r, from)
  const b = onArc(c, r, to)
  return `M${a[0].toFixed(2)} ${a[1].toFixed(2)} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${b[0].toFixed(2)} ${b[1].toFixed(2)}`
}

/** Pictures of Apple's emojis, from the open package `emoji-datasource-apple`. The art belongs to Apple. */
export const appleEmoji = (char: string) => `https://cdn.jsdelivr.net/npm/emoji-datasource-apple@16.0.0/img/apple/64/${[...char].map((c) => c.codePointAt(0)?.toString(16)).join("-")}.png`

const EMOJI = /(\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)/u
const never = () => () => {}
// Apple's own systems have these emojis already, so nothing is loaded there.
const needsPictures = () => !/Mac OS X|iPhone|iPad/.test(navigator.userAgent)

const loaded = new Map<string, HTMLImageElement>()
function load(src: string) {
  let img = loaded.get(src)
  if (!img || (img.complete && !img.naturalWidth)) {
    img = new Image()
    img.src = src
    loaded.set(src, img)
  }
  return img
}

function EmojiPicture({ char, src }: { char: string; src: string }) {
  const [ready, setReady] = useState(false)
  // The letter stays in place, so the text keeps its width, and shows if the picture does not come.
  return (
    <span className="relative inline-block whitespace-pre">
      <span className={cn(ready && "text-transparent")}>{char}</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" aria-hidden draggable={false} onLoad={() => setReady(true)} className={cn("absolute top-1/2 left-1/2 size-[1.2em] max-w-none -translate-x-1/2 -translate-y-1/2", !ready && "opacity-0")} />
    </span>
  )
}

/** Text with the same emojis as the globe. For the messages that you show. */
export function EmojiText({ children, emojiUrl = appleEmoji }: { children: string; emojiUrl?: EmojiGlobeProps["emojiUrl"] }) {
  const pictures = useSyncExternalStore(never, needsPictures, () => false)
  if (!pictures || !emojiUrl) return children
  return children.split(EMOJI).map((part, i) => (i % 2 ? <EmojiPicture key={`${i}${part}`} char={part} src={emojiUrl(part)} /> : part))
}

const START = { yaw: 0.4, pitch: 0.25 }
type Globe = { yaw: number; pitch: number; vy: number; vp: number; goal: { yaw: number; pitch: number } | null; hover: number; touched: number }

/** A message field whose emojis live on a globe. Search bends around it, and the globe turns to what you mean. */
export function EmojiGlobe({ value, defaultValue = "", onValueChange, onSend, open: given, onOpenChange, emojis = GLOBE_EMOJIS, placeholder = "Message", emojiUrl = appleEmoji, size = 240, spin = 1.6, className }: EmojiGlobeProps) {
  const id = useId()
  const calm = useReducedMotion()
  const [ownText, setOwnText] = useState(defaultValue)
  const [ownOpen, setOwnOpen] = useState(false)
  const text = value ?? ownText
  const open = given ?? ownOpen
  const [query, setQuery] = useState("")
  const [step, setStep] = useState(0)
  const [focus, setFocus] = useState(false)
  const [caret, setCaret] = useState(0)
  const [flight, setFlight] = useState<{ char: string; from: [number, number]; to: [number, number]; key: number } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const message = useRef<HTMLInputElement>(null)
  const mirror = useRef<HTMLSpanElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const globe = useRef<Globe>({ ...START, vy: 0, vp: 0, goal: null, hover: -1, touched: 0 })
  const held = useRef<{ x: number; y: number; moved: boolean; time: number } | null>(null)
  const flights = useRef(0)
  const seats = useMemo(() => spread(emojis.length), [emojis.length])
  // The side that people see first also loads first, from the middle out.
  const order = useMemo(() => {
    const depth = seats.map((p) => p.y * Math.sin(START.pitch) + (p.z * Math.cos(START.yaw) - p.x * Math.sin(START.yaw)) * Math.cos(START.pitch))
    return seats.map((_, i) => i).sort((a, b) => depth[b] - depth[a])
  }, [seats])
  // The pictures start on their way when somebody comes near, not with the page.
  const warm = () => {
    if (emojiUrl && needsPictures()) for (const i of order) load(emojiUrl(emojis[i].char))
  }

  const found = useMemo(() => {
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
    if (!words.length) return []
    const hits = emojis.map((e, i) => ({ i, first: e.words.startsWith(words[0]), ok: words.every((w) => e.words.split(" ").some((x) => x.startsWith(w))) }))
    return hits.filter((h) => h.ok).sort((a, b) => Number(b.first) - Number(a.first)).map((h) => h.i)
  }, [query, emojis])
  const at = found.length ? ((step % found.length) + found.length) % found.length : -1
  const chosen = at >= 0 ? found[at] : -1
  const searching = query.trim().length > 0

  const setText = (next: string) => {
    setOwnText(next)
    onValueChange?.(next)
  }
  const setOpen = (next: boolean) => {
    setOwnOpen(next)
    if (next !== open) onOpenChange?.(next)
    if (!next) setQuery("")
  }

  // The globe turns to the match, the short way round.
  useEffect(() => {
    const g = globe.current
    if (chosen < 0) {
      g.goal = null
      return
    }
    const p = seats[chosen]
    let yaw = -Math.atan2(p.x, p.z)
    yaw += Math.round((g.yaw - yaw) / (Math.PI * 2)) * Math.PI * 2
    g.goal = { yaw, pitch: Math.asin(p.y) }
  }, [chosen, seats])

  const scene = useRef({ found: new Set<number>(), chosen, searching, spin, size, calm })
  useEffect(() => {
    scene.current = { found: new Set(found), chosen, searching, spin, size, calm }
  }, [found, chosen, searching, spin, size, calm])

  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext("2d")
    if (!open || !el || !ctx) return
    const ratio = Math.min(2, devicePixelRatio || 1)
    // Every emoji becomes one small picture. After that only the pictures move.
    const url = needsPictures() ? emojiUrl : null
    const pictures: (CanvasImageSource | null)[] = emojis.map(() => null)
    const own = (char: string) => {
      const pic = document.createElement("canvas")
      pic.width = pic.height = 72
      const c = pic.getContext("2d")
      if (c) {
        c.font = '54px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'
        c.textAlign = "center"
        c.textBaseline = "middle"
        c.fillText(char, 36, 40)
      }
      return pic
    }
    let live = true
    for (const i of order) {
      const { char } = emojis[i]
      if (!url) {
        pictures[i] = own(char)
        continue
      }
      const img = load(url(char))
      if (img.complete && img.naturalWidth) pictures[i] = img
      else {
        img.addEventListener("load", () => void (pictures[i] = img), { once: true })
        // No network, or no such picture: the system draws it.
        img.addEventListener("error", () => live && (pictures[i] = own(char)), { once: true })
      }
    }
    // It grows in when its picture is there.
    const swell = new Float32Array(emojis.length)
    const light = new Float32Array(emojis.length).fill(1)
    let frame = 0
    let last = performance.now()
    const paint = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000)
      last = now
      const g = globe.current
      const s = scene.current
      if (s.calm && g.goal) Object.assign(g, g.goal)
      else if (g.goal) {
        g.vy += ((g.goal.yaw - g.yaw) * 70 - g.vy * 14) * dt
        g.vp += ((g.goal.pitch - g.pitch) * 70 - g.vp * 14) * dt
      } else if (!held.current) {
        const slow = Math.exp(-dt * 2.2)
        const idle = s.calm || g.hover >= 0 || now - g.touched < 1500 ? 0 : (s.spin * Math.PI * 2) / 60
        g.vy = idle + (g.vy - idle) * slow
        g.vp *= slow
      }
      if (!held.current && !(s.calm && g.goal)) {
        g.yaw += g.vy * dt
        g.pitch += g.vp * dt
      }
      g.pitch = Math.max(-1.35, Math.min(1.35, g.pitch))
      const wide = s.size
      const px = Math.round(wide * ratio)
      if (el.width !== px) el.width = el.height = px
      ctx.setTransform(ratio, 0, 0, ratio, (wide / 2) * ratio, (wide / 2) * ratio)
      ctx.clearRect(-wide / 2, -wide / 2, wide, wide)
      ctx.imageSmoothingQuality = "high"
      const r = wide * 0.44
      const [sy, cy, sp, cp] = [Math.sin(g.yaw), Math.cos(g.yaw), Math.sin(g.pitch), Math.cos(g.pitch)]
      const drawn = seats.map((p, i) => {
        const x = p.x * cy + p.z * sy
        const z1 = -p.x * sy + p.z * cy
        return { i, x: x * r, y: -(p.y * cp - z1 * sp) * r, z: p.y * sp + z1 * cp }
      })
      drawn.sort((a, b) => a.z - b.z)
      const base = r * 0.265
      const ease = 1 - Math.exp(-dt * 14)
      for (const d of drawn) {
        const hit = s.found.has(d.i)
        const wants = d.i === s.chosen ? 1.75 : d.i === g.hover ? 1.4 : s.searching && !hit ? 0.72 : 1
        const picture = pictures[d.i]
        if (!picture) continue
        swell[d.i] += (wants - swell[d.i]) * ease
        light[d.i] += ((s.searching && !hit ? 0.1 : 1) - light[d.i]) * ease
        if (d.z < -0.25) continue
        const side = base * (0.5 + 0.5 * Math.max(0, d.z)) * swell[d.i]
        ctx.globalAlpha = light[d.i] * Math.min(1, Math.max(0, (d.z + 0.25) * 1.5))
        ctx.drawImage(picture, d.x - side / 2, d.y - side / 2, side, side)
      }
      ctx.globalAlpha = 1
      frame = requestAnimationFrame(paint)
    }
    frame = requestAnimationFrame(paint)
    return () => {
      live = false
      cancelAnimationFrame(frame)
    }
  }, [open, emojis, seats, order, emojiUrl])

  const under = (e: PointerEvent) => {
    const box = canvas.current?.getBoundingClientRect()
    if (!box) return -1
    const g = globe.current
    const r = size * 0.44
    const mx = e.clientX - box.left - box.width / 2
    const my = e.clientY - box.top - box.height / 2
    let best = -1
    let near = r * 0.17
    seats.forEach((p, i) => {
      if (searching && !found.includes(i)) return
      const z1 = -p.x * Math.sin(g.yaw) + p.z * Math.cos(g.yaw)
      if (p.y * Math.sin(g.pitch) + z1 * Math.cos(g.pitch) < 0.1) return
      const d = Math.hypot((p.x * Math.cos(g.yaw) + p.z * Math.sin(g.yaw)) * r - mx, -(p.y * Math.cos(g.pitch) - z1 * Math.sin(g.pitch)) * r - my)
      if (d < near) {
        near = d
        best = i
      }
    })
    return best
  }
  const pick = (i: number, from?: [number, number]) => {
    const area = root.current?.getBoundingClientRect()
    const field = message.current
    const ball = canvas.current?.getBoundingClientRect()
    if (!area || !field || !ball) return
    const seat = field.getBoundingClientRect()
    // The emoji flies to the end of the words.
    const pen = document.createElement("canvas").getContext("2d")
    if (pen) pen.font = getComputedStyle(field).font
    const words = Math.min(seat.width - 24, pen?.measureText(text).width ?? 0)
    setFlight({ char: emojis[i].char, key: ++flights.current, from: from ?? [ball.left + ball.width / 2 - area.left, ball.top + ball.height / 2 - area.top], to: [seat.left - area.left + words + 11, seat.top - area.top + seat.height / 2] })
  }
  const landed = () => {
    if (!flight) return
    setText(text + flight.char)
    setFlight(null)
  }
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    held.current = { x: e.clientX, y: e.clientY, moved: false, time: performance.now() }
  }
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    const h = held.current
    const g = globe.current
    if (!h) {
      g.hover = under(e)
      e.currentTarget.style.cursor = g.hover >= 0 ? "pointer" : "grab"
      return
    }
    const dx = e.clientX - h.x
    const dy = e.clientY - h.y
    if (!h.moved && Math.hypot(dx, dy) < 4) return
    h.moved = true
    const now = performance.now()
    const dt = Math.max(8, now - h.time) / 1000
    const r = size * 0.44
    g.goal = null
    g.hover = -1
    g.yaw += dx / r
    g.pitch += dy / r
    g.vy = g.vy * 0.5 + (dx / r / dt) * 0.5
    g.vp = g.vp * 0.5 + (dy / r / dt) * 0.5
    Object.assign(h, { x: e.clientX, y: e.clientY, time: now })
  }
  const up = (e: PointerEvent<HTMLCanvasElement>) => {
    const h = held.current
    held.current = null
    if (!h) return
    globe.current.touched = performance.now()
    if (h.moved) {
      if (performance.now() - h.time > 90) globe.current.vy = globe.current.vp = 0
      return
    }
    globe.current.vy = globe.current.vp = 0
    const i = under(e)
    const area = root.current?.getBoundingClientRect()
    if (i >= 0 && area) pick(i, [e.clientX - area.left, e.clientY - area.top])
  }

  // The search is a band that bends around the globe. It gets longer when there is something to count.
  const box = size + BAND * 2 + 12
  const c = box / 2
  const r = size / 2 + 5 + BAND / 2
  const end = useMotionValue(286)
  const band = useRef<SVGPathElement>(null)
  useMotionValueEvent(end, "change", (v) => band.current?.setAttribute("d", arc(c, r, 192, v)))
  const long = searching ? 330 : 286
  useEffect(() => {
    if (calm) end.set(long)
    else {
      const run = animate(end, long, SPRING)
      return () => run.stop()
    }
  }, [long, calm, end])
  const shown = query.length > 13 ? query.slice(-13) : query
  const cut = Math.max(0, caret - (query.length - shown.length))
  const buttons = [{ way: -1, degrees: 321, label: "Match before", icon: ChevronUp }, { way: 1, degrees: 333, label: "Next match", icon: ChevronDown }]

  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      <div
        ref={root}
        className={cn("relative w-[min(340px,100%)] text-foreground", className)}
        onPointerEnter={warm}
        onFocus={warm}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !open) return
          e.stopPropagation()
          if (query) setQuery("")
          else {
            setOpen(false)
            message.current?.focus()
          }
        }}
      >
        <AnimatePresence>
          {open && (
            <motion.div key="globe" role="dialog" aria-label="Emojis" className="absolute bottom-full left-1/2 z-10 mb-1" style={{ width: box, height: box - BAND, marginLeft: -box / 2, originX: 0.12, originY: 1 }} initial={{ opacity: 0, scale: 0.3, filter: "blur(10px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0.5, filter: "blur(10px)", transition: { duration: 0.18 } }}>
              <div className="absolute rounded-full bg-muted shadow-[inset_0_-14px_34px_rgb(0_0_0/0.1),0_14px_40px_rgb(0_0_0/0.16)] dark:shadow-[inset_0_-14px_34px_rgb(0_0_0/0.45),0_14px_40px_rgb(0_0_0/0.4)]" style={{ width: size, height: size, left: c - size / 2, top: c - size / 2 }} />
              <canvas ref={canvas} aria-hidden onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => (held.current = null)} onPointerLeave={() => (globe.current.hover = -1)} className="absolute touch-none rounded-full" style={{ width: size, height: size, left: c - size / 2, top: c - size / 2 }} />
              <svg viewBox={`0 0 ${box} ${box}`} width={box} height={box} aria-hidden className="pointer-events-none absolute top-0 left-0 overflow-visible">
                <path ref={band} d={arc(c, r, 192, 286)} fill="none" strokeWidth={BAND - 4} strokeLinecap="round" className={cn("transition-[stroke] duration-150", focus ? "stroke-foreground" : "stroke-muted")} />
                <path id={`${id}-words`} d={arc(c, r - 5, 194, 320)} fill="none" />
                <path id={`${id}-count`} d={arc(c, r - 4.5, 270, 316)} fill="none" />
                <text className={cn("text-[15px] font-medium", focus ? "fill-background" : "fill-foreground")}>
                  <textPath href={`#${id}-words`}>
                    {query ? (
                      <>
                        {shown.slice(0, cut)}
                        {focus && <tspan fontWeight={300}>|</tspan>}
                        {shown.slice(cut)}
                      </>
                    ) : (
                      <>
                        {focus && <tspan fontWeight={300}>|</tspan>}
                        <tspan opacity="0.55">Search</tspan>
                      </>
                    )}
                  </textPath>
                </text>
                {searching && (
                  <motion.text key={`${at}/${found.length}`} initial={{ opacity: 0 }} animate={{ opacity: 0.65 }} className={cn("text-[12px] tabular-nums", focus ? "fill-background" : "fill-foreground")}>
                    <textPath href={`#${id}-count`} startOffset="100%" textAnchor="end">{found.length ? `${at + 1} of ${found.length}` : "None"}</textPath>
                  </motion.text>
                )}
              </svg>
              {/* The real field lies over the band. Its letters are clear, the band shows them. */}
              <input
                ref={search}
                type="text"
                aria-label="Search emojis"
                autoComplete="off"
                spellCheck={false}
                value={query}
                onFocus={() => setFocus(true)}
                onBlur={() => setFocus(false)}
                onSelect={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setCaret(e.target.selectionStart ?? e.target.value.length)
                  setStep(0)
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    e.preventDefault()
                    setStep(at + (e.key === "ArrowDown" ? 1 : -1))
                  } else if (e.key === "Enter" && chosen >= 0) {
                    e.preventDefault()
                    pick(chosen)
                  }
                }}
                className="absolute cursor-text bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent"
                style={{ left: 0, top: 0, width: c + 30, height: c, clipPath: `path("${arc(c, r + BAND / 2, 188, 282)} L${onArc(c, r - BAND / 2, 282).join(" ")} A${r - BAND / 2} ${r - BAND / 2} 0 0 0 ${onArc(c, r - BAND / 2, 188).join(" ")} Z")` }}
              />
              <AnimatePresence>
                {searching && found.length > 1 && buttons.map(({ way, degrees, label, icon: Icon }) => {
                  const [bx, by] = onArc(c, r, degrees)
                  return (
                    <motion.button key={label} type="button" aria-label={label} onPointerDown={(e) => e.preventDefault()} onClick={() => setStep(at + way)} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }} whileTap={{ scale: 0.9 }} className={cn("absolute grid size-6 place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-ring", focus ? "text-background hover:bg-background/20" : "hover:bg-foreground/10")} style={{ left: bx - 12, top: by - 12, rotate: degrees - 360 }}>
                      <Icon className="size-4" />
                    </motion.button>
                  )
                })}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            if (!text.trim()) return
            onSend?.(text)
            setText("")
            setOpen(false)
          }}
          className="flex h-12 items-center gap-1 rounded-full bg-muted p-1.5"
        >
          <motion.button type="button" aria-label="Emojis" aria-expanded={open} whileTap={{ scale: 0.92 }} onClick={() => { setOpen(!open); if (!open) requestAnimationFrame(() => search.current?.focus({ preventScroll: true })) }} className={cn("grid size-9 shrink-0 place-items-center rounded-full transition-colors outline-none focus-visible:outline-2 focus-visible:outline-ring", open ? "bg-foreground text-background" : "text-muted-foreground hover:bg-foreground/8 hover:text-foreground")}>
            <Smile className="size-5" />
          </motion.button>
          <span className="relative h-full min-w-0 flex-1">
            <input ref={message} type="text" aria-label={placeholder} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} onScroll={(e) => mirror.current && (mirror.current.style.transform = `translateX(${-e.currentTarget.scrollLeft}px)`)} className="size-full bg-transparent px-1 text-[15px] text-transparent caret-foreground outline-none placeholder:text-muted-foreground" />
            {/* A field cannot show pictures. This copy lies exactly over its clear letters. */}
            <span aria-hidden className="pointer-events-none absolute inset-x-1 inset-y-0 flex items-center overflow-hidden text-[15px]">
              <span ref={mirror} className="whitespace-pre">
                <EmojiText emojiUrl={emojiUrl}>{text}</EmojiText>
              </span>
            </span>
          </span>
          <motion.button type="submit" aria-label="Send" whileTap={{ scale: 0.92 }} initial={false} animate={{ opacity: text.trim() ? 1 : 0.3 }} className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-background outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <ArrowUp className="size-4.5" strokeWidth={2.5} />
          </motion.button>
        </form>
        {flight && (
          <motion.span key={flight.key} aria-hidden className="pointer-events-none absolute top-0 left-0 z-20 -mt-4 -ml-4 grid size-8 place-items-center text-[26px] leading-none" initial={{ x: flight.from[0], y: flight.from[1], scale: 1.3 }} animate={{ x: flight.to[0], y: flight.to[1], scale: 0.6 }} transition={{ x: { duration: 0.42, ease: "easeInOut" }, y: { duration: 0.42, ease: [0.5, -0.35, 0.8, 0.6] }, scale: { duration: 0.42 } }} onAnimationComplete={landed}>
            <EmojiText emojiUrl={emojiUrl}>{flight.char}</EmojiText>
          </motion.span>
        )}
        <span role="status" className="sr-only">{chosen >= 0 ? `${emojis[chosen].words.split(" ")[0]}, ${at + 1} of ${found.length}` : searching ? "No emoji found" : ""}</span>
      </div>
    </MotionConfig>
  )
}
