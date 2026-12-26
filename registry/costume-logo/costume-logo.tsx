"use client"

import { animate, AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react"
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type Costume = "ghost" | "witch" | "devil" | "spider" | "santa" | "chef" | "pirate" | "king" | "astronaut" | "cat"

export type CostumeLogoProps = {
  /** Your logo as one closed SVG outline, in a box of 100 x 100. */
  path?: string
  /** Name for screen readers. */
  label: string
  /** Costumes it wears, in this order. */
  costumes?: Costume[]
  /** Costume to show from outside. Null shows the logo. */
  value?: Costume | null
  onValueChange?: (costume: Costume | null) => void
  href?: string
  size?: number
  /** Colour of the logo and of the body. Without it, the text colour. */
  color?: string
  className?: string
}

export const COSTUMES: Costume[] = ["ghost", "witch", "chef", "devil", "pirate", "cat", "king", "spider", "astronaut", "santa"]
const TRIANGLE = "M50 12 C53 12 55 13.5 56.5 16 L93 80 C96 86 93 90 87 90 L13 90 C7 90 4 86 7 80 L43.5 16 C45 13.5 47 12 50 12 Z"
const BOX = "M36 34 L64 34 C73 34 78 39 78 48 L78 76 C78 85 73 90 64 90 L36 90 C27 90 22 85 22 76 L22 48 C22 39 27 34 36 34 Z"
const POINTS = 140
type Point = [number, number]

/** The same number of points on any outline, clockwise from the top, so two outlines can turn into each other. */
function trace(d: string): Point[] {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path")
  path.setAttribute("d", d)
  const length = path.getTotalLength()
  const points = Array.from({ length: POINTS }, (_, i): Point => {
    const p = path.getPointAtLength((i / POINTS) * length)
    return [p.x, p.y]
  })
  const area = points.reduce((sum, [x, y], i) => {
    const [u, v] = points[(i + 1) % POINTS]
    return sum + x * v - u * y
  }, 0)
  if (area < 0) points.reverse()
  let top = 0
  points.forEach(([x, y], i) => {
    if (y + Math.abs(x - 50) * 0.2 < points[top][1] + Math.abs(points[top][0] - 50) * 0.2) top = i
  })
  return [...points.slice(top), ...points.slice(0, top)]
}
const write = (points: Point[]) => `M${points.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}Z`

type Look = { body?: string; back?: ReactNode; front?: ReactNode; eyes?: [number, number, number]; float?: boolean; hang?: boolean }
const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const

const LOOKS: Record<Costume, Look> = {
  ghost: { body: "M50 16 C69 16 79 30 79 48 L79 88 C75 94 71 94 67 88 C63 82 60 82 56 88 C52 94 48 94 44 88 C40 82 37 82 33 88 C29 94 25 94 21 88 L21 48 C21 30 31 16 50 16 Z", eyes: [39, 61, 44], float: true, front: <ellipse cx="50" cy="60" rx="4" ry="5.5" fill="var(--background)" /> },
  witch: {
    front: (
      <>
        <path d="M31 35 C36 24 40 12 57 3 C62 1 66 5 62 8 C57 11 60 14 62 20 C65 28 67 31 70 35 Z" fill="#6b46e5" />
        <path d="M33 31 C44 35 57 35 68.5 31 L70 36 C58 41 43 41 31 36 Z" fill="#ff8a1f" />
        <rect x="45" y="31.5" width="9" height="8" rx="1.5" stroke="#ffd60a" strokeWidth="2.2" fill="none" />
        <path d="M12 38 C28 32 72 32 88 38 C78 45 22 45 12 38 Z" fill="#6b46e5" />
      </>
    ),
    eyes: [39, 61, 57],
  },
  chef: {
    front: (
      <>
        <path d="M31 40 L30 26 C20 25 18 10 31 9 C35 0 50 0 53 5 C61 0 72 4 71 12 C82 14 79 27 70 27 L69 40 Z" fill="#ffffff" stroke="#111" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M42 28 L42 34 M50 27 L50 34 M58 28 L58 34" stroke="#111" strokeWidth="2" {...line} />
        <path d="M50 68 C46 64 38 65 35 71 C41 75 47 73 50 70 C53 73 59 75 65 71 C62 65 54 64 50 68 Z" fill="var(--background)" />
      </>
    ),
    eyes: [39, 61, 55],
  },
  devil: {
    back: <path d="M76 82 C92 88 96 72 88 64 L83 68 M88 64 L94 68" stroke="#ff3b30" strokeWidth="3.6" {...line} />,
    front: (
      <>
        <path d="M27 38 C20 32 19 22 24 14 C27 24 33 28 39 34 Z M73 38 C80 32 81 22 76 14 C73 24 67 28 61 34 Z" fill="#ff3b30" />
        <path d="M32 47 L43 52 M68 47 L57 52" stroke="var(--background)" strokeWidth="3" {...line} />
        <path d="M41 73 C46 78 54 78 59 73" stroke="var(--background)" strokeWidth="3" {...line} />
      </>
    ),
    eyes: [39, 61, 60],
  },
  pirate: {
    front: (
      <>
        <path d="M21 47 C22 30 34 27 50 27 C66 27 78 30 79 47 C62 41 38 41 21 47 Z" fill="#ff3b30" />
        <path d="M77 43 C86 41 90 46 91 53 C85 53 80 50 77 46 Z" fill="#ff3b30" />
        <circle cx="38" cy="36" r="2.2" fill="#fff" /><circle cx="50" cy="33.5" r="2.2" fill="#fff" /><circle cx="62" cy="36" r="2.2" fill="#fff" />
        <path d="M24 50 L78 66" stroke="var(--background)" strokeWidth="2" {...line} />
        <path d="M53 53 C61 52 69 56 69 62 C68 69 60 71 55 66 C52 62 51 57 53 53 Z" fill="var(--background)" />
        <path d="M40 78 L56 78" stroke="var(--background)" strokeWidth="3" {...line} />
      </>
    ),
    eyes: [38, -1, 60],
  },
  cat: {
    body: "M27 20 C30 20 35 28 39 34 L61 34 C65 28 70 20 73 20 C77 20 78 34 78 48 L78 76 C78 85 73 90 64 90 L36 90 C27 90 22 85 22 76 L22 48 C22 34 23 20 27 20 Z",
    back: <motion.path d="M74 84 C92 86 96 70 87 62 C84 58 88 52 92 55" stroke="currentColor" strokeWidth="6" {...line} style={{ originX: 0, originY: 1 }} animate={{ rotate: [0, 9, 0, -5, 0] }} transition={{ duration: 1.6, repeat: Infinity }} />,
    front: (
      <>
        <path d="M46.5 65 L53.5 65 L50 69 Z" fill="#ff9bb5" stroke="#ff9bb5" strokeWidth="2" strokeLinejoin="round" />
        <path d="M50 69 L50 72 M44 74 C46 77 49 76 50 72 C51 76 54 77 56 74" stroke="var(--background)" strokeWidth="2.2" {...line} />
        <path d="M34 67 L14 63 M34 72 L15 75 M66 67 L86 63 M66 72 L85 75" stroke="var(--muted-foreground)" strokeWidth="1.8" {...line} />
      </>
    ),
    eyes: [38, 62, 55],
  },
  king: {
    front: (
      <>
        <path d="M25 39 L21 13 L36 25 L50 7 L64 25 L79 13 L75 39 Z" fill="#ffc531" stroke="#ffc531" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="50" cy="28" r="4" fill="#ff3b30" /><circle cx="34" cy="31" r="2.6" fill="#0a84ff" /><circle cx="66" cy="31" r="2.6" fill="#0a84ff" />
        <path d="M43 73 C47 76 53 76 57 73" stroke="var(--background)" strokeWidth="3" {...line} />
      </>
    ),
    eyes: [39, 61, 57],
  },
  spider: {
    body: "M50 38 C67 38 76 48 76 63 C76 79 66 88 50 88 C34 88 24 79 24 63 C24 48 33 38 50 38 Z",
    back: (
      <>
        <path d="M50 -60 L50 40" stroke="var(--muted-foreground)" strokeWidth="1.6" />
        <path d="M28 56 L14 44 L9 52 M25 64 L10 60 L4 69 M26 73 L12 75 L8 86 M32 81 L21 88 L20 97 M72 56 L86 44 L91 52 M75 64 L90 60 L96 69 M74 73 L88 75 L92 86 M68 81 L79 88 L80 97" stroke="currentColor" strokeWidth="3.6" {...line} />
      </>
    ),
    front: <><circle cx="35" cy="50" r="2.4" fill="var(--background)" /><circle cx="65" cy="50" r="2.4" fill="var(--background)" /><path d="M46 75 L47.5 80 M54 75 L52.5 80" stroke="var(--background)" strokeWidth="2.6" {...line} /></>,
    eyes: [42, 58, 62],
    hang: true,
  },
  astronaut: {
    back: <path d="M72 28 L80 12" stroke="var(--muted-foreground)" strokeWidth="2.6" {...line} />,
    front: (
      <>
        <circle cx="80.5" cy="11" r="4" fill="#ff3b30" />
        <circle cx="50" cy="58" r="42" fill="#64b5ff" fillOpacity="0.24" stroke="var(--muted-foreground)" strokeWidth="3" />
        <path d="M20 47 C24 36 31 29 40 25" stroke="#fff" strokeOpacity="0.9" strokeWidth="4" {...line} />
        <path d="M27 95 C40 101 60 101 73 95" stroke="#ff8a1f" strokeWidth="5" {...line} />
      </>
    ),
    eyes: [39, 61, 60],
    float: true,
  },
  santa: {
    front: (
      <>
        <path d="M27 36 C30 16 48 4 66 9 C78 12 86 24 86 35 L78 35 C76 30 73 28 70 28 L74 38 Z" fill="#ff3b30" />
        <circle cx="83" cy="37" r="6" fill="#fff" stroke="#d8d8d8" strokeWidth="1" />
        <rect x="19" y="32" width="60" height="11" rx="5.5" fill="#fff" stroke="#d8d8d8" strokeWidth="1" />
        <path d="M22 62 C30 70 40 64 50 64 C60 64 70 70 78 62 C80 82 70 96 50 98 C30 96 20 82 22 62 Z" fill="#fff" stroke="#d8d8d8" strokeWidth="1" />
        <path d="M44 74 C47 77 53 77 56 74" stroke="#111" strokeWidth="2.6" {...line} />
      </>
    ),
    eyes: [39, 61, 54],
  },
}

/** Your logo, until someone comes near. Then it turns into a small character, with another costume every time. */
export function CostumeLogo({ path = TRIANGLE, label, costumes = COSTUMES, value, onValueChange, href, size = 48, color, className }: CostumeLogoProps) {
  const calm = useReducedMotion()
  const [own, setOwn] = useState<Costume | null>(null)
  const worn = value === undefined ? own : value
  const body = useRef<SVGPathElement>(null)
  const root = useRef<HTMLAnchorElement & HTMLButtonElement>(null)
  const eyes = useRef<SVGGElement>(null)
  const now = useRef<Point[] | null>(null)
  const turn = useRef(0)
  const look = worn ? LOOKS[worn] : null
  const outline = look ? (look.body ?? BOX) : path

  const wear = useCallback((next: Costume | null) => {
    setOwn(next)
    onValueChange?.(next)
  }, [onValueChange])
  const nextOne = () => {
    if (!costumes.length) return
    wear(costumes[turn.current % costumes.length])
    turn.current += 1
  }

  useEffect(() => {
    const goal = trace(outline)
    const from = now.current
    const show = (points: Point[]) => {
      now.current = points
      body.current?.setAttribute("d", write(points))
    }
    if (!from || calm) return show(goal)
    const run = animate(0, 1, { type: "spring", stiffness: 330, damping: 21, onUpdate: (t) => show(goal.map(([x, y], i) => [from[i][0] + (x - from[i][0]) * t, from[i][1] + (y - from[i][1]) * t])) })
    return () => run.stop()
  }, [outline, calm])

  // The eyes follow the pointer.
  useEffect(() => {
    if (!worn) return
    const follow = (e: PointerEvent) => {
      const box = root.current?.getBoundingClientRect()
      if (!box) return
      const dx = e.clientX - box.left - box.width / 2
      const dy = e.clientY - box.top - box.height / 2
      const far = Math.max(1, Math.hypot(dx, dy) / 3.2)
      if (eyes.current) eyes.current.style.transform = `translate(${dx / far}px, ${dy / far}px)`
    }
    window.addEventListener("pointermove", follow)
    return () => window.removeEventListener("pointermove", follow)
  }, [worn])

  const Tag = href ? motion.a : motion.button
  const pop = { initial: { opacity: 0, scale: 0.6, y: -10 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 0.7, y: -8, transition: { duration: 0.12 } }, transition: { type: "spring", stiffness: 420, damping: 20, delay: 0.05 } } as const
  return (
    <MotionConfig reducedMotion="user">
      <Tag
        ref={root}
        href={href}
        type={href ? undefined : "button"}
        aria-label={label}
        onPointerEnter={(e: React.PointerEvent) => e.pointerType !== "touch" && nextOne()}
        onPointerLeave={(e: React.PointerEvent) => e.pointerType !== "touch" && wear(null)}
        onFocus={(e: React.FocusEvent) => e.target.matches(":focus-visible") && nextOne()}
        onBlur={() => wear(null)}
        onClick={href ? undefined : nextOne}
        whileTap={{ scale: 0.94 }}
        className={cn("inline-grid shrink-0 place-items-center rounded-xl text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring", className)}
        style={{ width: size, height: size, color }}
      >
        <svg viewBox="0 0 100 100" className="size-full overflow-visible" aria-hidden>
          <motion.g
            animate={worn && !calm ? (look?.hang ? { y: [0, -9, 0], rotate: 0 } : look?.float ? { y: [0, -5, 0], rotate: 0 } : { rotate: [0, -2.5, 0, 2.5, 0], y: 0 }) : { y: 0, rotate: 0 }}
            transition={worn ? { duration: 1.8, repeat: Infinity, ease: "easeInOut", delay: 0.3 } : { type: "spring", stiffness: 300, damping: 24 }}
            style={{ transformBox: "view-box", transformOrigin: "50px 90px" }}
          >
            <AnimatePresence>
              {worn && look?.back && <motion.g key={worn} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.08 } }} transition={{ duration: 0.18, delay: 0.08 }}>{look.back}</motion.g>}
            </AnimatePresence>
            <path ref={body} d={path} fill="currentColor" />
            <AnimatePresence>
              {worn && look && (
                <motion.g key={worn} initial="initial" animate="animate" exit="exit">
                  <g ref={eyes} style={{ transition: "transform 120ms ease-out" }}>
                    {(look.eyes ?? [39, 61, 58]).slice(0, 2).map((x, i) => x > 0 && (
                      <motion.ellipse key={i} cx={x} cy={look.eyes?.[2] ?? 58} rx="3.8" ry="5.2" fill="var(--background)" style={{ transformBox: "fill-box", transformOrigin: "center" }} initial={{ scaleY: 0 }} animate={{ scaleY: [0, 1, 1, 0.08, 1, 1] }} exit={{ scaleY: 0, transition: { duration: 0.08 } }} transition={{ duration: 2.6, times: [0, 0.08, 0.6, 0.64, 0.69, 1], repeat: calm ? 0 : Infinity, repeatDelay: 0 }} />
                    ))}
                  </g>
                  <motion.g variants={{ initial: pop.initial, animate: pop.animate, exit: pop.exit }} transition={pop.transition} style={{ transformBox: "view-box", transformOrigin: "50px 40px" }}>{look.front}</motion.g>
                </motion.g>
              )}
            </AnimatePresence>
          </motion.g>
        </svg>
      </Tag>
    </MotionConfig>
  )
}
