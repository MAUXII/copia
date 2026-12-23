"use client"

import { useEffect, useRef, useState, type PointerEvent } from "react"
import { Check, Copy, Download, Pencil } from "lucide-react"
import { cn } from "@/lib/utils"
import { BotAvatar, botShapes, type BotAvatarProps, type BotShape, type BotState } from "./bot-avatar"

const STATES: { state: BotState; label: string }[] = [
  { state: "idle", label: "Idle" },
  { state: "working", label: "Working" },
  { state: "waiting", label: "Waiting" },
  { state: "blocked", label: "Blocked" },
  { state: "thinking", label: "Thinking" },
  { state: "done", label: "Done" },
]

/** What plays until somebody takes over, with how long each part lasts. */
const SHOW: [BotState, number][] = [
  ["thinking", 1100],
  ["done", 4600],
  ["working", 4200],
  ["waiting", 3000],
  ["blocked", 2600],
  ["idle", 2600],
]

const COLORS = ["#1084fe", "#9159fe", "#ff309b", "#ff6700", "#ff9800", "#00c972", "#00bca6", "#ff263c"]
const shapeColor = (shape: BotShape) => COLORS[botShapes.indexOf(shape) % COLORS.length]

type Point = [number, number]

/** A closed curve through the points of a drawing, a little calmer than the hand. */
function toPath(points: Point[]) {
  let calm = points
  for (let round = 0; round < 3; round++) {
    calm = calm.map(([x, y], i) => {
      const [ax, ay] = calm[(i - 1 + calm.length) % calm.length]
      const [bx, by] = calm[(i + 1) % calm.length]
      return [(ax + 2 * x + bx) / 4, (ay + 2 * y + by) / 4]
    })
  }
  const middle = (i: number) => {
    const [ax, ay] = calm[i % calm.length]
    const [bx, by] = calm[(i + 1) % calm.length]
    return `${((ax + bx) / 2).toFixed(1)} ${((ay + by) / 2).toFixed(1)}`
  }
  return `M${middle(calm.length - 1)}${calm.map(([x, y], i) => `Q${x.toFixed(1)} ${y.toFixed(1)} ${middle(i)}`).join("")}Z`
}

function DrawPad({ onDone }: { onDone: (path: string) => void }) {
  const points = useRef<Point[]>([])
  const [line, setLine] = useState("")
  const [small, setSmall] = useState(false)

  const at = (event: PointerEvent): Point => {
    const box = event.currentTarget.getBoundingClientRect()
    return [((event.clientX - box.left) / box.width) * 200, ((event.clientY - box.top) / box.height) * 200]
  }
  const finish = () => {
    const drawn = points.current
    points.current = []
    setLine("")
    if (!drawn.length) return
    const xs = drawn.map((p) => p[0])
    const ys = drawn.map((p) => p[1])
    if (drawn.length < 8 || Math.max(...xs) - Math.min(...xs) < 24 || Math.max(...ys) - Math.min(...ys) < 24) setSmall(true)
    else onDone(toPath(drawn))
  }

  return (
    <svg
      viewBox="0 0 200 200"
      role="img"
      aria-label="Drawing area for a bot body"
      className="size-full cursor-crosshair touch-none overflow-visible"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        points.current = [at(event)]
        setSmall(false)
      }}
      onPointerMove={(event) => {
        const last = points.current.at(-1)
        if (!last) return
        const next = at(event)
        if (Math.hypot(next[0] - last[0], next[1] - last[1]) < 4) return
        points.current.push(next)
        setLine(`M${points.current.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}`)
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      <rect width="200" height="200" fill="transparent" />
      {line ? (
        <path d={line} className="fill-foreground/10 stroke-foreground" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <text x="100" y="104" textAnchor="middle" className="pointer-events-none fill-muted-foreground text-[13px]">
          {small ? "Draw it bigger" : "Draw a closed shape"}
        </text>
      )}
    </svg>
  )
}

type Face = { x: number; y: number }

/** What to ask any AI chat for. It answers with one line that the box below takes. */
const promptFor = (idea: string) => `Design the body of a small bot avatar: ${idea.trim() || "a coffee mug"}.

The body is ONE flat silhouette in one colour. The app adds two eyes, the colour and all the motion, so do not draw a face, details or shading.

Rules
- Canvas 0 0 100 100, y pointing down. Fill it: keep the shape inside 6..94 and at least 70 units on its long side.
- One SVG path string. Use only M L H V C S Q T A Z. Close every subpath. Under 1500 characters.
- Nonzero fill. Draw every outline clockwise. Draw a hole (a mug handle, a ring) counter-clockwise. Overlap parts by a few units so they merge.
- Soft and chunky, like a toy: round every corner, no part thinner than 8 units, no sharp points. Use 1 to 5 simple parts.
- It must be easy to name at 28 px from its outline alone. Choose the view that shows that outline best and exaggerate the one part that gives it away.
- The part that holds the face is the biggest one: a calm, solid area at least 45 wide and 40 tall, without holes.
- "face" is the middle of that area, where the space between the eyes goes.

Check that the face is on solid fill and that the outline reads as the object. Then answer with only this JSON on one line, with no code fence:
{"name":"Mug","path":"M... Z","face":{"x":42,"y":52}}`

/** The outline of a simple SVG shape as path data. */
function shapePath(el: Element): string {
  const n = (name: string) => parseFloat(el.getAttribute(name) ?? "") || 0
  const oval = (cx: number, cy: number, rx: number, ry: number) =>
    `M${cx - rx} ${cy}A${rx} ${ry} 0 1 1 ${cx + rx} ${cy}A${rx} ${ry} 0 1 1 ${cx - rx} ${cy}Z`
  switch (el.tagName.toLowerCase()) {
    case "path":
      return el.getAttribute("d") ?? ""
    case "circle":
      return oval(n("cx"), n("cy"), n("r"), n("r"))
    case "ellipse":
      return oval(n("cx"), n("cy"), n("rx"), n("ry"))
    case "polygon":
      return `M${el.getAttribute("points") ?? ""}Z`
    case "rect": {
      const [x, y, w, h] = [n("x"), n("y"), n("width"), n("height")]
      const c = Math.min(n("rx") || n("ry"), w / 2, h / 2)
      return `M${x + c} ${y}H${x + w - c}A${c} ${c} 0 0 1 ${x + w} ${y + c}V${y + h - c}A${c} ${c} 0 0 1 ${x + w - c} ${y + h}H${x + c}A${c} ${c} 0 0 1 ${x} ${y + h - c}V${y + c}A${c} ${c} 0 0 1 ${x + c} ${y}Z`
    }
    default:
      return ""
  }
}

/** Reads an AI answer, an SVG file or plain path data. */
function readBody(text: string): { path: string; face?: Face } | null {
  let path = text.trim()
  let face: Face | undefined
  const json = path.slice(path.indexOf("{"), path.lastIndexOf("}") + 1)
  if (path.includes("<svg")) {
    const file = new DOMParser().parseFromString(path.slice(path.indexOf("<svg"), path.lastIndexOf("</svg>") + 6), "image/svg+xml")
    const shapes = [...file.querySelectorAll("path, circle, ellipse, polygon, rect")].filter(
      (el) => !el.closest("defs, clipPath, mask") && el.getAttribute("fill") !== "none",
    )
    path = shapes.map(shapePath).join("")
  } else if (json) {
    try {
      const data = JSON.parse(json)
      path = data.path ?? data.body?.path ?? ""
      const at = data.face ?? data.eyes
      if (Number.isFinite(at?.x) && Number.isFinite(at?.y)) face = { x: at.x, y: at.y }
    } catch {
      return null
    }
  }
  if (typeof path !== "string" || !/^\s*m[\s\d.,+\-emlhvcsqtaz]+$/i.test(path)) return null
  const probe = document.createElementNS("http://www.w3.org/2000/svg", "path")
  probe.setAttribute("d", path)
  return probe.getTotalLength() > 0 ? { path, face } : null
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1600)
    return () => clearTimeout(timer)
  }, [copied])
  const Icon = copied ? Check : Copy
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false))}
      className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-foreground px-3 text-[13px] font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Icon aria-hidden className="size-3.5" />
      {copied ? "Copied" : label}
    </button>
  )
}

const FIELD =
  "w-full rounded-xl bg-muted px-3 text-[13px] text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"

function ImportPanel({ onDone }: { onDone: (body: { path: string; face?: Face }) => void }) {
  const [idea, setIdea] = useState("")
  const [bad, setBad] = useState(false)
  const read = (text: string) => {
    const body = readBody(text)
    if (body) onDone(body)
    else setBad(text.trim() !== "")
  }
  return (
    <div className="flex w-full max-w-sm flex-col gap-5 text-[13px]">
      <div className="flex flex-col gap-2">
        <label htmlFor="bot-idea" className="font-medium">
          1. Say what it is and send the prompt to any AI chat
        </label>
        <div className="flex gap-2">
          <input id="bot-idea" value={idea} onChange={(event) => setIdea(event.target.value)} placeholder="a coffee mug" className={cn(FIELD, "h-9")} />
          <CopyButton text={promptFor(idea)} label="Copy prompt" />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="bot-answer" className="font-medium">
          2. Paste the answer, or an SVG of your own
        </label>
        <textarea
          id="bot-answer"
          rows={3}
          spellCheck={false}
          onChange={(event) => read(event.target.value)}
          aria-invalid={bad}
          aria-describedby="bot-note"
          placeholder={'{"path":"M22 20H62…","face":{"x":42,"y":52}}'}
          className={cn(FIELD, "resize-none py-2 font-mono text-xs")}
        />
        <div className="flex items-center justify-between gap-3 text-muted-foreground">
          <p id="bot-note" role="status">
            {bad ? "No shape in there. Paste the whole answer." : "The bot appears as soon as it reads a shape."}
          </p>
          <label className="shrink-0 cursor-pointer rounded-md font-medium text-foreground underline-offset-4 focus-within:outline-2 focus-within:outline-ring hover:underline">
            Open SVG
            <input type="file" accept=".svg,image/svg+xml" className="sr-only" onChange={(event) => event.target.files?.[0]?.text().then(read)} />
          </label>
        </div>
      </div>
    </div>
  )
}

/** Goes through its states by itself. Press the bot, pick a state or a body, draw one or import one. */
export default function Demo({
  color,
  eyeColor,
  ribbonColor,
  interactive = true,
  ...props
}: Pick<BotAvatarProps, "color" | "eyeColor" | "ribbons" | "ribbonColor" | "gaze" | "eyeSize" | "eyeGap" | "speed" | "interactive">) {
  const [step, setStep] = useState(0)
  const [picked, setPicked] = useState<BotState | null>(null)
  const [body, setBody] = useState<{ shape: BotShape; path?: string; face?: Face; color?: string }>({ shape: "ball" })
  const [tool, setTool] = useState<"draw" | "paste" | null>(null)
  const state = picked ?? SHOW[step][0]

  useEffect(() => {
    if (picked) return
    const timer = setTimeout(() => setStep((step + 1) % SHOW.length), SHOW[step][1])
    return () => clearTimeout(timer)
  }, [step, picked])

  // The untouched controls follow the theme.
  const own = color && color.toLowerCase() !== "#fafafa" ? color : body.color
  const ribbon = ribbonColor && ribbonColor.toLowerCase() !== "#7c5cff" ? ribbonColor : undefined
  const ink = eyeColor && eyeColor.toLowerCase() !== "#0a0a0a" ? eyeColor : undefined

  const wear = (made: { path: string; face?: Face }) => {
    setBody((now) => ({ ...now, face: undefined, ...made }))
    setTool(null)
    setPicked("idle")
  }
  const toolClass = (on: boolean) =>
    cn(
      "flex h-10 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring [@media(max-height:480px)]:h-8 [@media(max-height:480px)]:px-2",
      on && "bg-muted text-foreground",
    )
  const word = "[@media(max-height:480px)]:sr-only"

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-7 p-4 sm:gap-10 [@media(max-height:480px)]:gap-4">
      {tool === "paste" ? (
        <div className="flex min-h-56 w-full items-center justify-center">
          <ImportPanel onDone={wear} />
        </div>
      ) : (
        <div className="size-56 [@media(max-height:480px)]:size-36">
          {tool === "draw" ? (
            <DrawPad onDone={(path) => wear({ path })} />
          ) : (
            <BotAvatar
              {...props}
              interactive={interactive}
              state={state}
              shape={body.shape}
              path={body.path}
              face={body.face}
              color={own}
              eyeColor={ink}
              ribbonColor={ribbon}
              size="100%"
            />
          )}
        </div>
      )}

      <div role="group" aria-label="State" className="flex max-w-full flex-wrap justify-center gap-0.5 rounded-2xl bg-muted p-1">
        {STATES.map((item) => (
          <button
            key={item.state}
            type="button"
            aria-pressed={state === item.state}
            onClick={() => {
              setPicked(item.state)
              setTool(null)
            }}
            className={cn(
              "h-7 cursor-pointer rounded-xl px-2 text-xs sm:px-2.5 sm:text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
              state === item.state ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div role="group" aria-label="Body" className="flex max-w-md flex-wrap items-center justify-center gap-x-1.5 gap-y-2 [@media(max-height:480px)]:max-w-none [@media(max-height:480px)]:gap-x-0.5">
        {botShapes.map((shape, i) => (
          <button
            key={shape}
            type="button"
            aria-label={shape}
            aria-pressed={!body.path && body.shape === shape}
            onClick={() => {
              setBody({ shape, color: shapeColor(shape) })
              setTool(null)
            }}
            className={cn(
              "grid size-10 cursor-pointer place-items-center rounded-xl transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring [@media(max-height:480px)]:size-8",
              !body.path && body.shape === shape && "bg-muted",
            )}
          >
            <BotAvatar shape={shape} color={shapeColor(shape)} size="70%" seed={i + 3} label="" />
          </button>
        ))}
        <button type="button" aria-pressed={tool === "draw"} onClick={() => setTool(tool === "draw" ? null : "draw")} className={toolClass(tool === "draw")}>
          <Pencil aria-hidden className="size-3.5" />
          <span className={word}>Draw</span>
        </button>
        <button type="button" aria-pressed={tool === "paste"} onClick={() => setTool(tool === "paste" ? null : "paste")} className={toolClass(tool === "paste")}>
          <Download aria-hidden className="size-3.5" />
          <span className={word}>Import</span>
        </button>
        {body.path && !tool && (
          <CopyButton
            label="Copy code"
            text={`<BotAvatar path="${body.path}"${body.face ? ` face={{ x: ${body.face.x}, y: ${body.face.y} }}` : ""}${own ? ` color="${own}"` : ""} interactive />`}
          />
        )}
      </div>
    </div>
  )
}
