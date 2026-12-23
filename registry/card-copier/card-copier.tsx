"use client"

// Rebuilt from the toy photocopier by Justyna (https://x.com/justyna_framer/status/2114005000619995191).
import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react"
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type AnimationPlaybackControls, type MotionValue, type ValueAnimationTransition } from "motion/react"
import { cn } from "@/lib/utils"

export type CardCopierLabels = { idle: string; drop: string; ready: string; copying: string; take: string; taken: string; failed: string }

export type CardCopierProps = {
  /** The text on the card. This is what lands on the clipboard. */
  value: string
  /** Small heading on the card. */
  label?: string
  /** Width of the machine in px. */
  width?: number
  /** Words on the dot display. Long ones scroll. A-Z, 0-9 and . - ! ? only. */
  labels?: Partial<CardCopierLabels>
  bodyColor?: string
  buttonColor?: string
  /** Dots of the display. */
  displayColor?: string
  /** The scanner's light. */
  lightColor?: string
  paperColor?: string
  inkColor?: string
  /** Called after the copy has been taken and the text is on the clipboard. */
  onCopy?: (value: string) => void
  className?: string
}

const WORDS: CardCopierLabels = {
  idle: "PLACE ORIGINAL",
  drop: "DROP",
  ready: "READY",
  copying: "COPYING",
  take: "TAKE COPY",
  taken: "COPIED",
  failed: "PAPER JAM",
}

// 5x7 dot font, one byte per column, lowest bit on top.
const FONT: Record<string, string> = {
  A: "7e1111117e", B: "7f49494936", C: "3e41414122", D: "7f4141221c", E: "7f49494941", F: "7f09090901", G: "3e4149497a",
  H: "7f0808087f", I: "00417f4100", J: "2040413f01", K: "7f08142241", L: "7f40404040", M: "7f020c027f", N: "7f0408107f",
  O: "3e4141413e", P: "7f09090906", Q: "3e4151215e", R: "7f09192946", S: "4649494931", T: "01017f0101", U: "3f4040403f",
  V: "1f2040201f", W: "3f4038403f", X: "6314081463", Y: "0708700807", Z: "6151494543", 0: "3e5149453e", 1: "00427f4000",
  2: "4261514946", 3: "2141454b31", 4: "1814127f10", 5: "2745454539", 6: "3c4a494930", 7: "0171090503", 8: "3649494936",
  9: "064949291e", ".": "0060600000", "-": "0808080808", "!": "00005f0000", "?": "0201510906", " ": "0000000000",
}
const COLUMNS = 58 // dots across the display
const ROWS = 11

/** Every lit dot of a word, as [column, row]. */
function dots(text: string) {
  const lit: [number, number][] = []
  let column = 0
  for (const letter of text.toUpperCase()) {
    const glyph = FONT[letter] ?? FONT[" "]
    for (let c = 0; c < 5; c++) {
      const bits = parseInt(glyph.slice(c * 2, c * 2 + 2), 16)
      for (let r = 0; r < 7; r++) if (bits & (1 << r)) lit.push([column + c, r])
    }
    column += 6
  }
  return { lit, width: column - 1 }
}

function DotDisplay({ text, color, still }: { text: string; color: string; still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = canvas.current
    const g = el?.getContext("2d")
    if (!el || !g) return
    const word = dots(text)
    const long = word.width > COLUMNS - 4
    const cell = 6
    el.width = COLUMNS * cell
    el.height = ROWS * cell
    const start = performance.now()
    let shown = NaN
    let frame = 0
    const draw = (now: number) => {
      if (long && !still) frame = requestAnimationFrame(draw)
      // Scrolls a whole dot at a time, like the real thing.
      const step = long && !still ? Math.floor((now - start) / 42) : 0
      if (step === shown) return
      shown = step
      const loop = word.width + 14
      const from = long ? 4 - (step % loop) : Math.round((COLUMNS - word.width) / 2)
      g.clearRect(0, 0, el.width, el.height)
      g.fillStyle = color
      g.globalAlpha = 0.09
      for (let x = 0; x < COLUMNS; x++) for (let y = 0; y < ROWS; y++) g.fillRect(x * cell + 1.4, y * cell + 1.4, 3.2, 3.2)
      g.globalAlpha = 1
      g.shadowColor = color
      g.shadowBlur = 7
      g.beginPath()
      for (const offset of long ? [from, from + loop] : [from])
        for (const [x, y] of word.lit) {
          const at = x + offset
          if (at >= 0 && at < COLUMNS) g.rect(at * cell + 0.8, (y + 2) * cell + 0.8, 4.4, 4.4)
        }
      g.fill()
      g.shadowBlur = 0
    }
    draw(start)
    return () => cancelAnimationFrame(frame)
  }, [text, color, still])
  return <canvas ref={canvas} aria-hidden className="block w-full" />
}

const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.55' numOctaves='3' seed='4'/><feDiffuseLighting lighting-color='#fff' surfaceScale='.45'><feDistantLight azimuth='50' elevation='74'/></feDiffuseLighting></filter><rect width='160' height='160' filter='url(#n)'/></svg>",
)}")`
const TONER = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='220' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.03 .05' numOctaves='5' seed='9'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1.5 0 0 0 -.55'/></filter><rect width='220' height='120' filter='url(#n)'/></svg>",
)}")`

// Layout in em. The machine is 25em wide, so 1em is width / 25.
const EM = 25
const CARD = { w: 14.6, h: 5.4 }
const HOME = { x: 5.2, y: -5.1, r: -1.4 } // resting above the machine
const GLASS = { x: 2.15, y: 1.85, r: 0 } // squared into the corner of the glass
const SHUT = 0
const UP = 101 // degrees the lid opens

type Step = "idle" | "open" | "ready" | "copying" | "take" | "taken" | "failed"

/**
 * A toy photocopier. Drag the card onto the glass, press the red button and take the copy: the text is on
 * your clipboard. Or just press the button and it does the whole round by itself.
 */
export function CardCopier({
  value,
  label = "Email",
  width = 250,
  labels,
  bodyColor = "#232325",
  buttonColor = "#e8432c",
  displayColor = "#ff4a26",
  lightColor = "#ff5b3d",
  paperColor = "#e9e8e2",
  inkColor = "#2b2b2b",
  onCopy,
  className,
}: CardCopierProps) {
  const reduce = !!useReducedMotion()
  const words = { ...WORDS, ...labels }
  const [step, setStep] = useState<Step>("idle")
  const em = width / EM

  const cardX = useMotionValue(HOME.x * em)
  const cardY = useMotionValue(HOME.y * em)
  const cardTurn = useMotionValue(HOME.r)
  const cardFlip = useMotionValue(0) // 180 is face down
  const cardLift = useMotionValue(1) // 0 lies on the glass
  const lid = useMotionValue(SHUT)
  const scan = useMotionValue(-0.1) // the light, 0 to 1 across the glass
  const lamp = useMotionValue(0)
  const feed = useMotionValue(0) // how far the copy is out
  const copyX = useMotionValue(0)
  const copyY = useMotionValue(0)
  const copyTurn = useMotionValue(0.9)
  const copyFade = useMotionValue(1)
  const [onTop, setOnTop] = useState(true) // the card is above the lid
  const [grabbed, setGrabbed] = useState<"card" | "copy" | null>(null)

  const run = useRef(0) // a new round cancels the one before
  const live = useRef(new Set<AnimationPlaybackControls>())
  const at = useRef<Step>("idle")
  const show = useCallback((next: Step) => {
    at.current = next
    setStep(next)
  }, [])

  const to = useCallback(
    (mv: MotionValue<number>, target: number, options: ValueAnimationTransition<number>) => {
      if (reduce) {
        mv.set(target)
        return Promise.resolve()
      }
      const control = animate(mv, target, options)
      live.current.add(control)
      return control.then(() => void live.current.delete(control))
    },
    [reduce],
  )
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
  useEffect(() => {
    const all = live.current
    const rounds = run
    return () => {
      rounds.current++
      all.forEach((control) => control.stop())
    }
  }, [])

  const SPRING = { type: "spring", stiffness: 260, damping: 26 } as const
  const openLid = () => to(lid, UP, { type: "spring", stiffness: 150, damping: 17 })
  const shutLid = () => to(lid, SHUT, { duration: 0.42, ease: [0.5, 0, 0.9, 0.6] })

  const home = async () => {
    setOnTop(true)
    await Promise.all([
      to(cardFlip, 0, { duration: 0.4, ease: "easeInOut" }),
      to(cardLift, 1, SPRING),
      to(cardX, HOME.x * em, SPRING),
      to(cardY, HOME.y * em, SPRING),
      to(cardTurn, HOME.r, SPRING),
    ])
  }

  const load = async (mine: number) => {
    show("ready")
    void to(cardX, GLASS.x * em, SPRING)
    void to(cardY, GLASS.y * em, SPRING)
    void to(cardTurn, GLASS.r, SPRING)
    void to(cardLift, 0, SPRING)
    await to(cardFlip, 180, { duration: 0.42, ease: "easeInOut" })
    if (mine === run.current) setOnTop(false)
  }

  const scanCopy = async (mine: number) => {
    show("copying")
    feed.set(0)
    copyX.set(0)
    copyY.set(0)
    copyTurn.set(0.9)
    copyFade.set(1)
    scan.set(-0.04)
    void to(lamp, 1, { duration: 0.18 })
    await to(scan, 1.02, { duration: 1.35, ease: [0.45, 0.05, 0.55, 0.95] })
    if (mine !== run.current) return
    void to(lamp, 0, { duration: 0.3 })
    // Out in two pushes: the rollers grip, slip, and let go.
    await to(feed, 0.55, { duration: 0.5, ease: "easeOut" })
    if (mine !== run.current) return
    void shutLid()
    await to(feed, 1, { duration: 0.42, ease: [0.3, 0, 0.2, 1] })
    if (mine === run.current) show("take")
  }

  /** The red button: loads the card if needed, then copies. */
  const start = async () => {
    if (at.current === "take") return void take()
    if (at.current === "copying" || at.current === "taken") return
    const mine = ++run.current
    if (at.current !== "ready") {
      show("open")
      await Promise.all([openLid(), wait(reduce ? 0 : 160)])
      if (mine !== run.current) return
      await load(mine)
      await wait(reduce ? 0 : 160)
    }
    if (mine === run.current) await scanCopy(mine)
  }

  const take = async () => {
    if (at.current !== "take") return
    const mine = ++run.current
    let ok = true
    try {
      await navigator.clipboard.writeText(value)
      onCopy?.(value)
    } catch {
      ok = false
    }
    show(ok ? "taken" : "failed")
    void to(copyTurn, 5, SPRING)
    void to(copyY, copyY.get() + 1.6 * em, SPRING)
    await wait(reduce ? 900 : 700)
    if (mine !== run.current) return
    void to(copyFade, 0, { duration: 0.35 })
    await openLid()
    if (mine !== run.current) return
    await home()
    if (mine !== run.current) return
    await shutLid()
    feed.set(0)
    if (mine === run.current) show("idle")
  }

  const release = () => {
    setGrabbed(null)
    const mine = ++run.current
    const x = cardX.get() / em
    const y = cardY.get() / em
    // Most of the card over the glass counts as a drop.
    if (y > -2 && y < 7 && x > -6 && x < 17) void load(mine)
    else {
      show("idle")
      void home().then(() => mine === run.current && void shutLid())
    }
  }

  const onKey = (action: () => void) => (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return
    e.preventDefault()
    action()
  }

  const light = useTransform(scan, (s) => `${s * 100}%`)
  const ghost = useTransform(lamp, [0, 1], [0, 0.6])
  // Where the light is behind the card, the print shows through, mirrored.
  const through = useMotionValue("none")
  useMotionValueEvent(scan, "change", (s) => {
    const p = ((s * 21.4 - 0.45) / CARD.w) * 100
    through.set(`linear-gradient(90deg, transparent ${p - 34}%, #000 ${p - 6}%, #000 ${p + 5}%, transparent ${p + 22}%)`)
  })
  const warm = useTransform(scan, (s) => {
    const p = ((s * 21.4 - 0.45) / CARD.w) * 100
    return `linear-gradient(90deg, transparent ${p - 42}%, color-mix(in oklab, ${lightColor} 26%, transparent) ${p - 14}%, color-mix(in oklab, ${lightColor}, #fff 45%) ${p}%, transparent ${p + 16}%)`
  })
  const cardShadow = useTransform(cardLift, (l) => `0 ${0.1 + l * 0.35}em ${0.2 + l * 0.9}em rgb(0 0 0 / ${0.5 - l * 0.28})`)
  const feedY = useTransform(feed, (f) => `${(f - 1) * 8}em`)
  const lidLight = useTransform(lid, [0, 60, UP], [0, 0.55, 0])
  const padShade = useTransform(lid, [60, UP], [0.55, 0])

  const paper: CSSProperties = { background: `${GRAIN}, ${paperColor}`, backgroundBlendMode: "multiply", color: inkColor }
  const print = (
    <>
      <span className="absolute top-[1.05em] left-[1.75em] text-[.62em] leading-none font-semibold tracking-[.12em] uppercase">{label}</span>
      <span className="absolute top-[2.45em] right-[.7em] left-[1em] truncate font-mono text-[1.06em] leading-[1.4] font-medium tracking-[-.02em]">{value}</span>
    </>
  )
  const busy = step === "copying" || step === "taken"
  const hidden = "[backface-visibility:hidden]"

  return (
    <div
      role="group"
      aria-label={`Copy ${label}: ${value}`}
      className={cn("relative select-none", className)}
      style={{ width, fontSize: em, height: `${23.4}em`, "--body": bodyColor, "--key": buttonColor, "--dots": displayColor, "--light": lightColor } as CSSProperties}
    >
      {/* Tray */}
      <div className="absolute top-[13em] left-[2.25em] h-[9.9em] w-[20.5em] rounded-b-[.95em] bg-[linear-gradient(color-mix(in_oklab,var(--body),#000_45%)_12%,color-mix(in_oklab,var(--body),#000_14%)_60%)] shadow-[0_.8em_1.6em_rgb(0_0_0/.22),inset_0_-.9em_0_color-mix(in_oklab,var(--body),#fff_3%),inset_0_-.96em_0_rgb(0_0_0/.5),inset_0_0_0_1px_rgb(255_255_255/.05)]">
        <div className="absolute inset-x-[.55em] top-0 bottom-[1.05em] rounded-b-[.5em] shadow-[inset_0_0_0_1px_rgb(0_0_0/.35),inset_0_1em_1.4em_rgb(0_0_0/.45)]" />
      </div>

      {/* The copy, pushed out from under the machine */}
      <motion.div className="absolute top-[15.05em] left-[3.7em]" style={{ y: feedY, visibility: step === "idle" || step === "open" || step === "ready" ? "hidden" : "visible", zIndex: grabbed === "copy" || step === "taken" ? 6 : 0 }}>
        <motion.div
          drag={step === "take"}
          dragMomentum={false}
          onDragStart={() => setGrabbed("copy")}
          onDragEnd={() => {
            setGrabbed(null)
            void take()
          }}
          onTap={() => void take()}
          className={cn("relative h-[6.6em] w-[16.6em]", step === "take" && "cursor-grab touch-none active:cursor-grabbing")}
          style={{ x: copyX, y: copyY, rotate: copyTurn, opacity: copyFade }}
        >
          <div className="absolute inset-0 shadow-[0_.25em_.8em_rgb(0_0_0/.4)]" style={{ background: `${TONER} 0 0 / cover, #1d1d1d`, backgroundBlendMode: "soft-light" }} />
          <div className="absolute top-[.55em] left-[.95em]" style={{ ...paper, width: `${CARD.w}em`, height: `${CARD.h}em`, filter: "contrast(1.12) grayscale(.6)" }}>
            {print}
          </div>
        </motion.div>
      </motion.div>

      {/* Machine */}
      <div className="absolute inset-x-0 top-0 h-[14.7em] rounded-[1.7em] bg-[linear-gradient(color-mix(in_oklab,var(--body),#fff_5%),var(--body)_40%,color-mix(in_oklab,var(--body),#000_12%)_90%)] shadow-[0_1em_2em_rgb(0_0_0/.26),0_.15em_.3em_rgb(0_0_0/.3),inset_0_1px_0_rgb(255_255_255/.12),inset_0_-1em_.2em_-.1em_rgb(0_0_0/.42)]">
        <div className="absolute inset-x-[3.9em] bottom-[.32em] h-[.34em] rounded-full bg-black/80 shadow-[0_1px_0_rgb(255_255_255/.06)]" />

        {/* Glass */}
        <div className="absolute top-[.75em] right-[1.05em] left-[1.05em] h-[8.65em] overflow-hidden rounded-[.7em] bg-[linear-gradient(115deg,#0d1011,#050708_45%,#10161a_62%,#040606_66%)] shadow-[0_0_0_.22em_rgb(0_0_0/.55),0_1px_0_.24em_rgb(255_255_255/.07)]">
          <div className="absolute inset-x-[1em] top-[.3em] h-[.28em] opacity-50 [background:repeating-linear-gradient(90deg,var(--light)_0_1px,transparent_1px_.72em)]" />
          <div className="absolute inset-y-[1em] left-[.3em] w-[.28em] opacity-50 [background:repeating-linear-gradient(var(--light)_0_1px,transparent_1px_.72em)]" />
          <motion.div className="absolute inset-y-0 w-0" style={{ left: light, opacity: lamp }}>
            <div className="absolute inset-y-0 -left-[4em] w-[8em] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--light)_55%,transparent),transparent)]" />
            <div className="absolute inset-y-0 -left-[.17em] w-[.34em] bg-[color-mix(in_oklab,var(--light),#fff_70%)] shadow-[0_0_.5em_.12em_var(--light),0_0_1.6em_.3em_var(--light)]" />
          </motion.div>
          <div className="absolute inset-0 bg-[linear-gradient(105deg,transparent_58%,rgb(255_255_255/.05)_59%_66%,transparent_67%_70%,rgb(255_255_255/.035)_71%_73%,transparent_74%)]" />
        </div>

        {/* Display and button */}
        <div className="absolute bottom-[1.75em] left-[1.35em] w-[10em] overflow-hidden rounded-[.5em] bg-[color-mix(in_oklab,var(--dots)_4%,black)] px-[.35em] py-[.2em] shadow-[inset_0_.1em_.4em_#000,0_1px_0_rgb(255_255_255/.09)]">
          <DotDisplay text={words[step === "open" ? "drop" : step]} color={displayColor} still={reduce} />
        </div>
        <span aria-hidden className="absolute right-[4.9em] bottom-[2.35em] leading-none">
          <span className="block text-[.55em] tracking-[.2em] text-white/35">START</span>
        </span>
        <motion.button
          type="button"
          onClick={() => void start()}
          aria-disabled={busy || undefined}
          aria-label={step === "take" ? "Take the copy" : `Copy ${label}`}
          whileTap={{ scale: 0.93, y: 1 }}
          className={cn(
            "absolute right-[1.6em] bottom-[1.55em] z-[4] grid size-[2.35em] cursor-pointer place-items-center rounded-full outline-offset-3 outline-ring focus-visible:outline-2",
            "bg-[radial-gradient(circle_at_38%_28%,color-mix(in_oklab,var(--key),#fff_34%),var(--key)_46%,color-mix(in_oklab,var(--key),#000_26%))]",
            "shadow-[0_0_0_.16em_color-mix(in_oklab,var(--body),black_70%),0_0_0_.2em_rgb(255_255_255/.1),0_.25em_.5em_rgb(0_0_0/.5),inset_0_-.12em_.2em_rgb(0_0_0/.25)]",
            // Breathes while it waits for you.
            step === "ready" && "motion-safe:animate-pulse",
          )}
        >
          <span aria-hidden className="size-[.5em] rotate-45 border border-black/45" />
        </motion.button>
      </div>

      {/* Original. Under the lid once it lies on the glass. */}
      <motion.div
        role="button"
        tabIndex={step === "idle" ? 0 : -1}
        aria-label={`Card, ${label}: ${value}. Put it on the glass`}
        drag={step === "idle" || step === "open" || step === "ready"}
        dragMomentum={false}
        onDragStart={() => {
          run.current++
          live.current.forEach((control) => control.stop())
          setGrabbed("card")
          setOnTop(true)
          show("open")
          void openLid()
          void to(cardFlip, 0, { duration: 0.25 })
          void to(cardLift, 1, SPRING)
          void to(cardTurn, HOME.r, SPRING)
        }}
        onDragEnd={release}
        onKeyDown={onKey(() => {
          const mine = ++run.current
          show("open")
          void openLid().then(() => {
            if (mine === run.current) void load(mine)
          })
        })}
        className={cn(
          "absolute top-0 left-0 touch-none rounded-[.1em] outline-offset-3 outline-ring focus-visible:outline-2",
          busy || step === "take" ? "" : "cursor-grab active:cursor-grabbing",
        )}
        style={{ x: cardX, y: cardY, rotate: cardTurn, width: `${CARD.w}em`, height: `${CARD.h}em`, zIndex: onTop ? 5 : 1, perspective: width * 3 }}
      >
        <motion.div className="absolute inset-0 [transform-style:preserve-3d]" style={{ rotateX: cardFlip }}>
          <motion.div className={cn("absolute inset-0", hidden)} style={{ ...paper, boxShadow: cardShadow }}>
            {print}
          </motion.div>
          <motion.div className={cn("absolute inset-0 [transform:rotateX(180deg)]", hidden)} style={{ ...paper, boxShadow: cardShadow }}>
            <motion.div className="absolute inset-0 mix-blend-multiply" style={{ background: warm, opacity: lamp }} />
            {/* A trace of the print, then all of it where the light is */}
            <div className="absolute inset-0 -scale-x-100 opacity-5">{print}</div>
            <motion.div className="absolute inset-0 blur-[.03em]" style={{ opacity: ghost, maskImage: through }}>
              <div className="absolute inset-0 -scale-x-100">{print}</div>
            </motion.div>
          </motion.div>
        </motion.div>
      </motion.div>

      {/* Lid */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-[10.3em]" style={{ perspective: width * 3.3, perspectiveOrigin: "50% 60%" }}>
        <motion.div className="absolute inset-x-[.45em] top-[.12em] bottom-0 origin-top [transform-style:preserve-3d]" style={{ rotateX: lid }}>
          <div className={cn("absolute inset-0 overflow-hidden rounded-t-[1.35em] rounded-b-[.8em] bg-[linear-gradient(170deg,color-mix(in_oklab,var(--body),#fff_9%),var(--body)_70%)] shadow-[inset_0_0_0_1px_rgb(255_255_255/.05),inset_0_1px_0_rgb(255_255_255/.1),0_.1em_.25em_rgb(0_0_0/.5)]", hidden)}>
            <div className="absolute bottom-0 left-1/2 h-[.3em] w-[3.4em] -translate-x-1/2 rounded-t-[.2em] bg-black/60" />
            <motion.div className="absolute inset-0 bg-black" style={{ opacity: lidLight }} />
          </div>
          <div className={cn("absolute inset-0 rounded-t-[1.35em] rounded-b-[.8em] bg-[color-mix(in_oklab,var(--body),#000_20%)] [transform:rotateX(180deg)]", hidden)}>
            <div className="absolute inset-[.42em] rounded-[.6em] bg-[linear-gradient(#f0eee8,#bdbcb6)]" style={{ backgroundImage: `linear-gradient(rgb(240 238 232 / .2), rgb(150 149 144 / .5)), ${GRAIN}` }} />
            <motion.div className="absolute inset-0 rounded-[inherit] bg-black" style={{ opacity: padShade }} />
          </div>
        </motion.div>
        {["left-[5em]", "right-[5em]"].map((side) => (
          <div key={side} className={cn("absolute top-0 h-[.36em] w-[2.6em] rounded-[.12em] bg-[color-mix(in_oklab,var(--body),black_66%)] shadow-[0_1px_0_rgb(255_255_255/.07)]", side)} />
        ))}
      </div>

      <span role="status" className="sr-only">
        {step === "taken" ? `${label} copied` : step === "failed" ? "Could not copy" : step === "take" ? "Copy ready" : ""}
      </span>
    </div>
  )
}
