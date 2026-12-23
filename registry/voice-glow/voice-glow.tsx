"use client"

// Rebuilt from a voice input by Jakub Antalik (https://x.com/Jakubantalik/status/2123457524070273426). Only the video was used.
import { useEffect, useId, useRef, useState, type FormEvent } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { ArrowUp, AudioLines, Mic, MicOff, X } from "lucide-react"
import { cn } from "@/lib/utils"

export type VoiceGlowState = "idle" | "listening" | "thinking"

export type VoiceGlowProps = {
  state?: VoiceGlowState
  onStateChange?: (state: VoiceGlowState) => void
  /** How loud it is, from 0 to 1. A function is read on every frame. Left out, it makes up a voice. */
  level?: number | (() => number)
  /** Uses the real microphone while it listens. The browser asks first. */
  microphone?: boolean
  /** Called when the microphone cannot be used. */
  onMicrophoneError?: (error: unknown) => void
  /** What was heard so far. */
  transcript?: string
  /** Called with typed words. */
  onSubmit?: (text: string) => void
  placeholder?: string
  listeningLabel?: string
  thinkingLabel?: string
  /** Space from one dot to the next, in px. */
  pitch?: number
  /** How high the dots climb. */
  height?: number
  /** The colours that drift along the edge. */
  firstColor?: string
  secondColor?: string
  thirdColor?: string
  fourthColor?: string
  className?: string
}

type Spark = { x: number; y: number; vx: number; vy: number; age: number; color: string }

const SPRING = { type: "spring", stiffness: 420, damping: 30 } as const

function rgb(hex: string) {
  const n = parseInt(hex.replace("#", "").replace(/^(.)(.)(.)$/, "$1$1$2$2$3$3"), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
/** A bumpy value between 0 and 1 that never repeats soon. */
const wobble = (x: number, t: number) => 0.5 + 0.22 * Math.sin(x * 1.7 + t * 2.1) + 0.16 * Math.sin(x * 3.9 - t * 3.3) + 0.12 * Math.sin(x * 7.3 + t * 5.1)

type Look = Required<Pick<VoiceGlowProps, "state" | "pitch" | "height">> & Pick<VoiceGlowProps, "level"> & { colors: string[]; heard: () => number | null }

function Dots(look: Look) {
  const reduce = useStill()
  const sharp = useRef<HTMLCanvasElement>(null)
  const soft = useRef<HTMLCanvasElement>(null)
  const now = useRef(look)
  useEffect(() => {
    now.current = look
  })

  useEffect(() => {
    const el = sharp.current
    const glow = soft.current
    const ctx = el?.getContext("2d")
    const under = glow?.getContext("2d")
    const box = el?.parentElement
    if (!el || !glow || !ctx || !under || !box) return
    let width = 0
    let tall = 0
    let scale = 1
    let frame = 0
    let last = 0
    let time = 0
    let on = 0
    let think = 0
    let loud = 0
    let state = now.current.state
    let pointer: { x: number; y: number } | null = null
    let near = 0
    const at = { x: 0, y: 0 }
    let sparks: Spark[] = []
    let lit: { x: number; y: number; color: string }[] = []

    const size = () => {
      scale = Math.min(2, devicePixelRatio || 1)
      width = el.offsetWidth
      tall = el.offsetHeight
      el.width = width * scale
      el.height = tall * scale
      glow.width = Math.ceil(width / 3)
      glow.height = Math.ceil(tall / 3)
    }

    const draw = (stamp: number) => {
      frame = requestAnimationFrame(draw)
      const dt = Math.min(0.05, (stamp - (last || stamp)) / 1000)
      last = stamp
      const s = now.current
      time += dt * (reduce ? 0.25 : 1)
      const awake = s.state !== "idle"

      // Closing throws every dot at the button in the corner.
      if (state !== s.state) {
        if (s.state === "idle" && !reduce) {
          const goal = { x: width - 44, y: tall - 44 }
          sparks = lit
            .filter(() => Math.random() < 0.3)
            .slice(0, 150)
            .map((p) => {
              const speed = 1.6 + Math.random() * 1.8
              return { ...p, vx: (goal.x - p.x) * speed, vy: (goal.y - p.y) * speed * 0.6 - 30 * Math.random(), age: 0 }
            })
          on = 0
        }
        state = s.state
      }
      const given = s.heard() ?? (typeof s.level === "function" ? s.level() : s.level)
      const made = Math.max(0, Math.sin(time * 0.9 - 1.2) * 0.5 + 0.5) * (0.45 + 0.55 * Math.abs(Math.sin(time * 6.1 + Math.sin(time * 2.3) * 2)))
      const goal = reduce ? 0.35 : Math.min(1, Math.max(0, given ?? made))
      loud += (goal - loud) * Math.min(1, dt * (goal > loud ? 14 : 5))
      on += ((awake ? 1 : 0) - on) * Math.min(1, dt * 7)
      think += ((s.state === "thinking" ? 1 : 0) - think) * Math.min(1, dt * 6)
      near += ((pointer && awake ? 1 : 0) - near) * Math.min(1, dt * 8)
      if (pointer) {
        at.x += (pointer.x - at.x) * Math.min(1, dt * 12)
        at.y += (pointer.y - at.y) * Math.min(1, dt * 12)
      }

      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      ctx.clearRect(0, 0, width, tall)
      const dark = getComputedStyle(el).getPropertyValue("--dark").trim() === "1"
      const palette = s.colors.map(rgb)
      const step = s.pitch
      const mark = step * 0.62
      const cols = Math.floor(width / step)
      const left = (width - cols * step) / 2
      const reach = Math.min(tall * 0.62, width * 0.16) * s.height
      const trip = (time * 0.42) % 1.5
      lit = []

      if (on > 0.01) {
        for (let c = 0; c < cols; c++) {
          const x = left + (c + 0.5) * step
          const u = (x / width) * 2 - 1
          // Listening is a hill in the middle, as high as the voice. Thinking is a wave that runs along.
          const hill = Math.exp(-((u / (0.36 + loud * 0.2)) ** 2)) * (0.3 + loud * 0.85) + 0.09 * Math.max(0, 1 - Math.abs(u) ** 3)
          const from = (u + 1) / 2 - (trip - 0.25)
          const wave = 0.72 * Math.exp(-((from / (from > 0 ? 0.09 : 0.3)) ** 2)) + 0.1
          const corner = think * 0.9 * wave * Math.max(0, Math.abs(u) - 0.86) * 7
          const high = reach * on * ((hill * (1 - think) + wave * think) * (0.55 + 0.75 * wobble(u * 4, time)) + corner)
          const rows = Math.ceil(high / step)
          const hue = (((u * 0.62 + 0.62 - time * 0.09) % 1) + 1) % 1
          const k = hue * palette.length
          const a = palette[Math.floor(k) % palette.length]
          const b = palette[(Math.floor(k) + 1) % palette.length]
          const f = k % 1
          for (let r = 0; r < rows; r++) {
            const y = tall - (r + 0.6) * step
            const up = ((r + 0.5) * step) / Math.max(step, high)
            // The top is ragged: a dot stays only if its own number is under the height there.
            const grain = Math.abs(Math.sin(c * 12.9898 + r * 78.233) * 43758.5453) % 1
            const flick = 0.5 + 0.5 * Math.sin(time * 7 + grain * 40)
            if (up > 0.45 && grain * 0.75 + flick * 0.25 < (up - 0.45) * 1.7) continue
            // White hot in the body, pure colour at the rim.
            const hot = Math.max(0, 1 - Math.abs(up - 0.28) * 2.1) * Math.min(1, high / (reach * 0.42))
            const mixed = [0, 1, 2].map((i) => {
              const base = a[i] + (b[i] - a[i]) * f
              return Math.round(dark ? base + (255 - base) * hot * 0.82 : base * (0.94 - hot * 0.14))
            })
            const color = `rgb(${mixed.join(",")})`
            let px = x
            let py = y
            // Loose dots at the rim climb towards the pointer.
            const dx = at.x - x
            const pull = near * Math.exp(-((dx / 70) ** 2)) * (up > 0.55 ? 1 : 0) * (grain > 0.35 ? 1 : 0)
            if (pull > 0.05) {
              const lift = pull * (0.25 + grain * 0.7)
              px += dx * lift * 0.8
              py += (Math.max(at.y, tall * 0.25) - y) * lift
            }
            ctx.globalAlpha = Math.min(1, on * (0.55 + 0.45 * flick + hot))
            ctx.fillStyle = color
            ctx.fillRect(px - mark / 2, py - mark / 2, mark, mark)
            lit.push({ x: px, y: py, color })
          }
        }
      }
      ctx.lineCap = "round"
      ctx.lineWidth = 1.4
      sparks = sparks.filter((p) => p.age < 0.5)
      for (const p of sparks) {
        p.age += dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        ctx.globalAlpha = Math.max(0, 1 - p.age / 0.5)
        ctx.strokeStyle = p.color
        ctx.beginPath()
        ctx.moveTo(p.x, p.y)
        ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      under.clearRect(0, 0, glow.width, glow.height)
      under.drawImage(el, 0, 0, glow.width, glow.height)
    }

    size()
    const watch = new ResizeObserver(size)
    watch.observe(el)
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      last = 0
      if (entry.isIntersecting) frame = requestAnimationFrame(draw)
    })
    seen.observe(el)
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return
      const r = el.getBoundingClientRect()
      const p = { x: ((e.clientX - r.left) / r.width) * width, y: ((e.clientY - r.top) / r.height) * tall }
      if (!pointer) Object.assign(at, p)
      pointer = p
    }
    const leave = () => (pointer = null)
    box.addEventListener("pointermove", move)
    box.addEventListener("pointerleave", leave)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      seen.disconnect()
      box.removeEventListener("pointermove", move)
      box.removeEventListener("pointerleave", leave)
    }
  }, [reduce])

  return (
    <>
      <canvas ref={soft} aria-hidden className="pointer-events-none absolute inset-0 size-full opacity-60 blur-[12px] saturate-150 dark:opacity-80" />
      <canvas ref={sharp} aria-hidden className="pointer-events-none absolute inset-0 size-full [--dark:0] dark:[--dark:1]" />
    </>
  )
}

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/**
 * A prompt you can talk to. Its bottom edge is made of dots of light that rise with the voice, lean
 * towards the pointer, run along as a wave while it thinks, and fly into the button when you stop.
 */
export function VoiceGlow({
  state: stateProp,
  onStateChange,
  level,
  microphone = false,
  onMicrophoneError,
  transcript = "",
  onSubmit,
  placeholder = "Ask me anything…",
  listeningLabel = "Listening…",
  thinkingLabel = "Thinking…",
  pitch = 6,
  height = 1,
  firstColor = "#ff2f92",
  secondColor = "#ff8a1f",
  thirdColor = "#19d3a2",
  fourthColor = "#4c6fff",
  className,
}: VoiceGlowProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const reduce = useStill()
  const [own, setOwn] = useState<VoiceGlowState>("idle")
  const [muted, setMuted] = useState(false)
  const [text, setText] = useState("")
  const state = stateProp ?? own
  const awake = state !== "idle"
  const change = (next: VoiceGlowState) => {
    setOwn(next)
    onStateChange?.(next)
  }

  const heard = useRef<() => number | null>(() => null)
  const failed = useRef(onMicrophoneError)
  useEffect(() => {
    failed.current = onMicrophoneError
  })
  const listens = microphone && state === "listening" && !muted
  useEffect(() => {
    if (!listens) return
    let stream: MediaStream | undefined
    let audio: AudioContext | undefined
    let over = false
    navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((s) => {
        stream = s
        if (over) return s.getTracks().forEach((t) => t.stop())
        audio = new AudioContext()
        const meter = audio.createAnalyser()
        meter.fftSize = 512
        audio.createMediaStreamSource(s).connect(meter)
        const wave = new Float32Array(meter.fftSize)
        heard.current = () => {
          meter.getFloatTimeDomainData(wave)
          return Math.min(1, Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length) * 7)
        }
      })
      .catch((e) => failed.current?.(e))
    return () => {
      over = true
      heard.current = () => null
      stream?.getTracks().forEach((t) => t.stop())
      void audio?.close()
    }
  }, [listens])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    onSubmit?.(text.trim())
    setText("")
  }
  const words = transcript.split(" ").filter(Boolean)
  const round = "grid size-[2.9em] cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
  const swap = { initial: { opacity: 0, filter: "blur(5px)" }, animate: { opacity: 1, filter: "blur(0px)" }, exit: { opacity: 0, filter: "blur(5px)" }, transition: { duration: reduce ? 0 : 0.22 } }
  const typed = !awake && !!text.trim()

  return (
    <form onSubmit={submit} className={cn("relative isolate flex min-h-[9.5em] w-full flex-col overflow-hidden rounded-[1.9em] bg-card p-[1.15em] text-[14px] text-foreground shadow-[inset_0_0_0_1px_var(--border)] [--key:color-mix(in_oklab,var(--foreground)_10%,var(--card))]", className)}>
      <Dots state={state} pitch={pitch} height={height} level={muted ? 0 : level} colors={[firstColor, secondColor, thirdColor, fourthColor]} heard={() => (muted ? 0 : heard.current())} />
      <div className="relative min-h-[3em] flex-1 px-[.35em] pt-[.2em] text-[1.2em] leading-[1.45]">
        <AnimatePresence mode="popLayout" initial={false}>
          {!awake ? (
            <motion.input key="type" {...swap} value={text} onChange={(e) => setText(e.target.value)} aria-label={placeholder} placeholder={placeholder} className="w-full bg-transparent outline-none placeholder:text-muted-foreground" />
          ) : words.length ? (
            <motion.p key="words" {...swap} className="text-pretty">
              {words.map((w, i) => (
                <motion.span key={i} initial={{ opacity: 0, filter: "blur(4px)" }} animate={{ opacity: state === "thinking" ? 0.5 : 1, filter: "blur(0px)" }} transition={{ duration: reduce ? 0 : 0.3 }}>
                  {w}{" "}
                </motion.span>
              ))}
            </motion.p>
          ) : (
            <motion.p key={state} {...swap} className="text-muted-foreground">
              {state === "thinking" ? thinkingLabel : listeningLabel}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <div className="relative flex justify-end">
        <svg aria-hidden className="absolute size-0">
          <filter id={id} x="-20%" y="-40%" width="140%" height="180%" colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feColorMatrix in="blur" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 22 -9" />
          </filter>
        </svg>
        {/* The two buttons are one drop that splits. Their icons stay out of the filter. */}
        <div aria-hidden className="absolute inset-y-0 right-0 w-[9em]" style={{ filter: reduce ? undefined : `url(#${id})` }}>
          <span className="absolute right-0 size-[2.9em] rounded-full bg-[var(--key)]" />
          <motion.span className="absolute right-0 size-[2.9em] rounded-full bg-[var(--key)]" initial={false} animate={{ x: awake ? "-3.7em" : "0em" }} transition={reduce ? { duration: 0 } : SPRING} />
        </div>
        <motion.div className="absolute right-0" initial={false} animate={{ x: awake ? "-3.7em" : "0em", opacity: awake ? 1 : 0 }} transition={reduce ? { duration: 0 } : SPRING} inert={!awake}>
          <button type="button" aria-pressed={muted} aria-label={muted ? "Turn the microphone on" : "Mute"} onClick={() => setMuted(!muted)} className={cn(round, "text-muted-foreground transition-colors hover:text-foreground")}>
            {muted ? <MicOff className="size-[1.25em]" /> : <Mic className="size-[1.25em]" />}
          </button>
        </motion.div>
        <motion.button
          type={typed ? "submit" : "button"}
          aria-label={typed ? "Send" : awake ? "Stop" : "Talk"}
          onClick={typed ? undefined : () => change(awake ? "idle" : "listening")}
          whileTap={reduce ? undefined : { scale: 0.92 }}
          className={cn(round, "relative")}
        >
          <AnimatePresence initial={false}>
            <motion.span key={typed ? "send" : awake ? "stop" : "talk"} className="col-start-1 row-start-1" initial={{ opacity: 0, scale: 0.5, filter: "blur(4px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0.5, filter: "blur(4px)" }} transition={{ duration: reduce ? 0 : 0.2 }}>
              {typed ? <ArrowUp className="size-[1.3em]" /> : awake ? <X className="size-[1.3em]" /> : <AudioLines className="size-[1.3em]" />}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </div>
      <span role="status" className="sr-only">
        {state === "listening" ? listeningLabel : state === "thinking" ? thinkingLabel : ""}
      </span>
    </form>
  )
}
