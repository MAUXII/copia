"use client"

// Rebuilt from the image compressor by Gabriel Obholz (https://x.com/gabriell_lab/status/2111073963719684163). Only the video was used.
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion } from "motion/react"
import { Download, RotateCcw, Shrink } from "lucide-react"
import { cn } from "@/lib/utils"

export type ImageCompressorProps = {
  /** A picture that lies beside the machine, ready to be dragged in. */
  sample?: string
  /** Where the knob stands at the start, 5 to 95. Lower is smaller. */
  defaultQuality?: number
  /** File type that comes out. */
  format?: "webp" | "jpeg"
  /** Longest side of the result, in pixels. */
  maxSize?: number
  /** How much the bag wrinkles, 0 to 2. */
  wrinkles?: number
  /** Called when the bag is sealed, with the smaller file. */
  onCompress?: (file: File, before: number) => void
  /** Called when a file cannot be read as a picture. */
  onError?: (file: File | null) => void
  /** Plays the whole thing once by itself, for a tour or a demo. */
  autoPlay?: boolean
  bodyColor?: string
  knobColor?: string
  buttonColor?: string
  /** The light in the slot while it seals. */
  heatColor?: string
  screenColor?: string
  className?: string
}

type Step = "empty" | "bagged" | "squeezing" | "done"
type Loaded = { name: string; size: number }

// Measured in em, from the slot down.
const SLOT = 15.7
const BAG = { half: 19.6, long: 36 }
const PHOTO = { half: 17.7, top: 6.3, tall: 24 }
const VIEW = { w: 46, h: 40 }
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const size = (bytes: number) => (bytes < 1024 * 1000 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`)

const VERTEX = "attribute vec2 a; varying vec2 v; void main(){ v = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }"
const FRAGMENT = `precision highp float;
varying vec2 v;
uniform vec2 view; uniform vec3 photo; uniform float p, e, show, dark, px, fold;
uniform sampler2D image;
float hash(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
/* Long thin creases: the ridge of a stretched noise, shown only here and there */
float crease(vec2 q, float turn, float seed){
  float c = cos(turn), s = sin(turn); vec2 r = mat2(c, -s, s, c) * q;
  r.x += 1.6 * noise(r * .16 + seed);
  float ridge = 1. - abs(2. * noise(vec2(r.x * .34, r.y * .06) + seed) - 1.);
  return pow(ridge, 38.) * smoothstep(.46, .78, noise(q * .13 + seed * 3.1));
}
float height(vec2 q){ return noise(vec2(q.x*.5 + q.y*.17, q.y*.13)) * 1.1 + .5 * noise(vec2(q.x * .32 - q.y * .3, q.y * .22) + 5.) + .25 * noise(q * .9); }
void main(){
  vec2 at = vec2((v.x - .5) * view.x, (1. - v.y) * view.y);
  float y = at.y, k = p * fold, side = at.x < 0. ? 3. : 11.;
  /* Air leaves: the sides are pulled in below the slot and every edge goes wavy */
  float free = smoothstep(1.5, 13., y);
  float half_ = ${BAG.half} * (1. - p * .235 * free) + k * free * ((noise(vec2(y * .3, side)) - .5) * 2.1 + (noise(vec2(y * .85, side + 4.)) - .5) * 1.1);
  float tall = ${BAG.long}. * (1. - p * .05) + k * ((noise(vec2(at.x * .26, 2.)) - .5) * 2.6 + (noise(vec2(at.x * .8, 7.)) - .5) * 1.1);
  vec2 q = vec2(at.x / half_ * ${BAG.half}, y / tall * ${BAG.long}.);
  q += k * free * (vec2(noise(at * .34), noise(at * .34 + 9.)) - .5) * 1.25;
  float edge = 1.2 * px;
  float inside = smoothstep(0., edge, ${BAG.half} - abs(q.x)) * smoothstep(0., edge + (1. - e) * 3., ${BAG.long}. * e - q.y);
  if (inside <= 0.) { gl_FragColor = vec4(0.); return; }

  float band = .5 + .5 * sin(q.x * .62 - q.y * .7 + 2.4 * noise(q * .09));
  vec4 bag = mix(mix(vec4(vec3(.885,.89,.9), .8), vec4(vec3(.97,.975,.98), .86), band), mix(vec4(1., 1., 1., .085), vec4(1., 1., 1., .19), band), dark);
  /* Thicker along the edges and at the closed end */
  float hem = 1. - smoothstep(0., .7, min(${BAG.half} - abs(q.x), ${BAG.long}. - q.y));
  bag = mix(bag, vec4(vec3(1.), mix(.95, .3, dark)), hem * .55);

  vec2 uv = vec2(q.x / photo.x * .5 + .5, (q.y - photo.y) / photo.z);
  vec2 near = min(uv, 1. - uv) * vec2(photo.x * 2., photo.z);
  float pic = smoothstep(0., edge * 1.4, min(near.x, near.y)) * show;
  vec3 tone = texture2D(image, uv).rgb * mix(.8, .97, smoothstep(0., .5, min(near.x, near.y)));
  tone += (band - .5) * .05;

  float d = .35, h = height(q);
  vec2 slope = vec2(height(q + vec2(d, 0.)) - h, height(q + vec2(0., d)) - h) / d;
  float light = clamp(dot(slope, vec2(-.8, -.6)) * 1.5, -.5, .6) * k;
  float line = 0., low = 0.;
  for (int i = 0; i < 3; i++) { float f = float(i); float t = .5 - f * .62;
    line += crease(q, t, f * 7. + 1.); low += crease(q + vec2(.22, .1), t, f * 7. + 1.); }
  line = min(1., line) * k; low = min(1., low) * k;

  vec4 c = vec4(bag.rgb * bag.a, bag.a);
  c.rgb += light * mix(.1, .16, dark) * c.a;
  c = mix(c, vec4(max(vec3(0.), tone * (1. + light * .62) + max(0., light) * .1), 1.), pic);
  c.rgb *= 1. - low * .34;
  c += line * vec4(vec3(.62), .5) * (1. - c.a * .15);
  gl_FragColor = min(c, 1.) * inside;
}`

/** The bag: one quad, whose shader works out where each pixel was before the air went out. */
function useBag(wrinkles: number) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const state = useRef({ p: 0, e: 0, show: 0, ratio: 1.47, wrinkles })
  const api = useRef<{ draw: () => void; load: (image: TexImageSource) => void } | null>(null)
  useEffect(() => {
    state.current.wrinkles = wrinkles
    api.current?.draw()
  }, [wrinkles])
  useEffect(() => {
    const el = canvas.current
    const gl = el?.getContext("webgl", { premultipliedAlpha: true, preserveDrawingBuffer: true })
    if (!el || !gl) return
    const program = gl.createProgram()!
    for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, code)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.bindAttribLocation(program, 0, "a")
    gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    const u = Object.fromEntries(["view", "photo", "p", "e", "show", "dark", "px", "fold"].map((name) => [name, gl.getUniformLocation(program, name)]))
    let frame = 0
    const paint = () => {
      frame = 0
      const s = state.current
      const em = parseFloat(getComputedStyle(el).fontSize)
      const dense = Math.min(2.5, window.devicePixelRatio || 1)
      const [w, h] = [Math.round(VIEW.w * em * dense), Math.round(VIEW.h * em * dense)]
      if (el.width !== w || el.height !== h) [el.width, el.height] = [w, h]
      gl.viewport(0, 0, w, h)
      // Fit the picture into its place, whatever its shape
      const half = Math.min(PHOTO.half, (PHOTO.tall * s.ratio) / 2)
      const tall = (half * 2) / s.ratio
      const [r, g, b] = (getComputedStyle(el).color.match(/[\d.]+/g) ?? ["0", "0", "0"]).map(Number)
      const bright = getComputedStyle(el).color.startsWith("rgb") ? (r + g + b) / 765 : r > 1 ? r / 100 : r
      gl.uniform2f(u.view, VIEW.w, VIEW.h)
      gl.uniform3f(u.photo, half, PHOTO.top + (PHOTO.tall - tall) / 2, tall)
      gl.uniform1f(u.p, s.p)
      gl.uniform1f(u.e, s.e)
      gl.uniform1f(u.show, s.show)
      gl.uniform1f(u.dark, bright > 0.5 ? 1 : 0)
      gl.uniform1f(u.px, 1 / (em * dense))
      gl.uniform1f(u.fold, s.wrinkles)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    const draw = () => {
      if (!frame) frame = requestAnimationFrame(paint)
    }
    api.current = {
      draw,
      load(image) {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        draw()
      },
    }
    paint()
    const watch = new ResizeObserver(draw)
    watch.observe(el)
    el.addEventListener("transitionend", draw)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      el.removeEventListener("transitionend", draw)
      api.current = null
    }
  }, [])
  return { canvas, state, api }
}

/** Draws a picture on a canvas no larger than `max` and writes it out again. */
function shrink(image: HTMLImageElement, max: number) {
  const scale = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight))
  const el = document.createElement("canvas")
  el.width = Math.max(1, Math.round(image.naturalWidth * scale))
  el.height = Math.max(1, Math.round(image.naturalHeight * scale))
  el.getContext("2d")!.drawImage(image, 0, 0, el.width, el.height)
  return el
}

/** Whether to skip travel. False until mounted, so server and browser draw the same thing first. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/**
 * A small machine that vacuum packs pictures. Drop one in and it comes out in a bag; press, and the air goes
 * out while the file really gets smaller. Turn the knob afterwards and the bag breathes with the new size.
 */
export function ImageCompressor({
  sample,
  defaultQuality = 45,
  format = "webp",
  maxSize = 1600,
  wrinkles = 1,
  onCompress,
  onError,
  autoPlay = false,
  bodyColor = "#dcdbd0",
  knobColor = "#2447b8",
  buttonColor = "#ee5a35",
  heatColor = "#ff7a2f",
  screenColor = "#b9d8d2",
  className,
}: ImageCompressorProps) {
  const reduce = useStill()
  const id = useId().replace(/:/g, "")
  const bag = useBag(wrinkles)
  const { canvas, state, api } = bag
  const [step, setStep] = useState<Step>("empty")
  const [quality, setQuality] = useState(defaultQuality)
  const [turning, setTurning] = useState(false)
  const [over, setOver] = useState(false)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [result, setResult] = useState<File | null>(null)
  const [shown, setShown] = useState(0)
  const [seal, setSeal] = useState(0)
  const [problem, setProblem] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const zone = useRef<HTMLButtonElement>(null)
  const card = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const source = useRef<HTMLCanvasElement | null>(null)
  const runs = useRef<{ stop: () => void }[]>([])
  const job = useRef(0)
  const latest = useRef({ step, quality })
  useEffect(() => {
    latest.current = { step, quality }
  })
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const grow = useMotionValue(1)
  const tilt = useMotionValue(-3)
  const fade = useMotionValue(1)
  const shake = useMotionValue(0)

  const run = useCallback((from: number, to: number, seconds: number, set: (v: number) => void, ease: "linear" | "easeInOut" | "easeOut" | [number, number, number, number] = "easeInOut", done?: () => void) => {
    const go = animate(from, to, { duration: reduce ? 0.01 : seconds, ease, onUpdate: set, onComplete: done })
    runs.current.push(go)
    return go
  }, [reduce])
  const stopAll = () => {
    runs.current.forEach((r) => r.stop())
    runs.current = []
  }
  useEffect(() => stopAll, [])

  const encode = useCallback((q: number, name: string) => {
    return new Promise<File | null>((resolve) => {
      if (!source.current) return resolve(null)
      source.current.toBlob((blob) => resolve(blob && new File([blob], `${name.replace(/\.[^.]+$/, "")}-small.${blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg"}`, { type: blob.type })), `image/${format}`, q / 100)
    })
  }, [format])

  /** Air left in the bag: more is gone the more the file shrank. */
  const squeezeFor = (file: File, before: number) => 0.4 + 0.6 * clamp(1 - file.size / before)

  const feed = useCallback(async (file: Blob, name: string, flying: Promise<unknown> | null) => {
    const turn = ++job.current
    setProblem(false)
    const image = new Image()
    image.src = URL.createObjectURL(file)
    try {
      await image.decode()
    } catch {
      URL.revokeObjectURL(image.src)
      setProblem(true)
      onError?.(file instanceof File ? file : null)
      return false
    }
    if (turn !== job.current) return true
    source.current = shrink(image, maxSize)
    api.current?.load(shrink(image, 1400))
    URL.revokeObjectURL(image.src)
    Object.assign(state.current, { p: 0, e: 0, show: 0, ratio: image.naturalWidth / image.naturalHeight })
    setLoaded({ name, size: file.size })
    setResult(null)
    setShown(file.size)
    setStep("bagged")
    const draw = () => api.current?.draw()
    run(0, 1, 0.75, (v) => {
      state.current.e = v
      draw()
    }, [0.3, 0.1, 0.2, 1])
    if (flying) {
      await flying
      if (turn !== job.current) return true
      state.current.show = 1
      draw()
      fade.set(0)
    } else {
      run(0, 1, 0.4, (v) => {
        state.current.show = v
        draw()
      })
    }
    return true
  }, [api, fade, maxSize, onError, run, state])

  const insert = useCallback(async () => {
    const el = card.current
    const spot = zone.current
    if (!el || !spot || !sample || latest.current.step !== "empty") return
    latest.current.step = "bagged"
    let file: Blob
    try {
      // A plain <img> may have cached a copy without the CORS header: ask once more past the cache.
      file = await (await fetch(sample).catch(() => fetch(sample, { cache: "reload" }))).blob()
    } catch {
      latest.current.step = "empty"
      setProblem(true)
      return onError?.(null)
    }
    const em = parseFloat(getComputedStyle(root.current!).fontSize)
    // Straighten up and land exactly where the bag will show the same picture
    const cx = root.current!.offsetWidth / 2 - (el.offsetLeft + el.offsetWidth / 2)
    const cy = (SLOT + PHOTO.top + PHOTO.tall / 2) * em - (el.offsetTop + el.offsetHeight / 2)
    const spring = reduce ? { duration: 0 } : ({ type: "spring", stiffness: 210, damping: 25 } as const)
    const flying = Promise.all([animate(x, cx, spring), animate(y, cy, spring), animate(tilt, 0, spring), animate(grow, (PHOTO.half * 2 * em) / el.offsetWidth, spring)])
    const ok = await feed(file, sample.split("/").pop() ?? "picture", flying)
    if (!ok) latest.current.step = "empty"
  }, [feed, grow, onError, reduce, sample, tilt, x, y])

  const squeeze = useCallback(async () => {
    if (!loaded || latest.current.step !== "bagged" || !loaded.size) return
    latest.current.step = "squeezing"
    setStep("squeezing")
    const turn = job.current
    const file = await encode(latest.current.quality, loaded.name)
    if (turn !== job.current) return
    // A picture that cannot get smaller is given back as it came
    const best = file && file.size < loaded.size ? file : file ?? new File([], loaded.name)
    const goal = squeezeFor(best, loaded.size)
    if (!reduce) runs.current.push(animate(shake, [0, 1, -1, 0.7, -0.8, 1, -0.6, 0], { duration: 0.22, repeat: 9 }))
    run(state.current.p, goal, 2.3, (v) => {
      state.current.p = v
      api.current?.draw()
      setShown(loaded.size + (best.size - loaded.size) * clamp(v / goal))
    }, [0.5, 0.02, 0.25, 1], () => {
      shake.set(0)
      setResult(best)
      setShown(best.size)
      setStep("done")
      setSeal((n) => n + 1)
      onCompress?.(best, loaded.size)
    })
  }, [api, encode, loaded, onCompress, reduce, run, shake, state])

  // After the bag is sealed the knob still works: the file is written again and the bag follows
  useEffect(() => {
    if (step !== "done" || !loaded) return
    const turn = job.current
    const timer = setTimeout(async () => {
      const file = await encode(quality, loaded.name)
      if (!file || turn !== job.current || latest.current.step !== "done") return
      setResult(file)
      setShown(file.size)
      run(state.current.p, squeezeFor(file, loaded.size), 0.5, (v) => {
        state.current.p = v
        api.current?.draw()
      }, "easeOut")
    }, 90)
    return () => clearTimeout(timer)
  }, [api, encode, loaded, quality, run, state, step])

  const reset = useCallback(() => {
    job.current++
    stopAll()
    shake.set(0)
    latest.current.step = "empty"
    setStep("empty")
    setLoaded(null)
    setResult(null)
    setProblem(false)
    const from = state.current.e
    run(0, 1, 0.3, (v) => {
      state.current.e = from * (1 - v)
      state.current.show = Math.min(state.current.show, 1 - v)
      api.current?.draw()
    }, "easeInOut")
    for (const [value, to] of [[x, 0], [y, 0], [grow, 1], [tilt, -3]] as const) value.set(to)
    animate(fade, [0, 1], { duration: reduce ? 0 : 0.35, delay: reduce ? 0 : 0.2 })
  }, [api, fade, grow, reduce, run, shake, state, tilt, x, y])

  useEffect(() => {
    if (!autoPlay) return
    const wait = { empty: 300, bagged: 550, squeezing: 0, done: 4600 }[step]
    if (!wait) return
    const timer = setTimeout(() => (step === "empty" ? void insert() : step === "bagged" ? void squeeze() : reset()), wait)
    return () => clearTimeout(timer)
  }, [autoPlay, insert, reset, squeeze, step])

  // Dragging the picture that lies beside the machine
  const hold = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null)
  const isOver = () => {
    const a = card.current!.getBoundingClientRect()
    const b = root.current!.getBoundingClientRect()
    const mid = [(a.left + a.right) / 2, (a.top + a.bottom) / 2]
    const em = b.width / root.current!.offsetWidth * parseFloat(getComputedStyle(root.current!).fontSize)
    return Math.abs(mid[0] - (b.left + b.right) / 2) < 23 * em && mid[1] > b.top + 8 * em && mid[1] < b.top + 56 * em
  }
  const drop = (e: PointerEvent) => {
    const h = hold.current
    if (h?.id !== e.pointerId) return
    hold.current = null
    setOver(false)
    if (e.type !== "pointercancel" && (!h.moved || isOver())) return void insert()
    const spring = { type: "spring", stiffness: 260, damping: 24 } as const
    for (const [value, to] of [[x, 0], [y, 0], [tilt, -3], [grow, 1]] as const) animate(value, to, reduce ? { duration: 0 } : spring)
  }
  const pickFile = (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      setProblem(true)
      return onError?.(file)
    }
    stopAll()
    shake.set(0)
    fade.set(0)
    void feed(file, file.name, null).then((ok) => ok || (latest.current.step === "empty" && fade.set(1)))
  }

  // The knob: drag up or right for more, or use the arrow keys
  const knob = useRef<{ id: number; from: number; x: number; y: number } | null>(null)
  const onKnobKey = (e: KeyboardEvent) => {
    const by = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 15, PageDown: -15 }[e.key]
    const to = by ? quality + by : e.key === "Home" ? 5 : e.key === "End" ? 95 : null
    if (to === null) return
    e.preventDefault()
    setQuality(clamp(to, 5, 95))
    setTurning(true)
  }
  useEffect(() => {
    if (!turning || knob.current) return
    const timer = setTimeout(() => setTurning(false), 1100)
    return () => clearTimeout(timer)
  }, [quality, turning])

  const save = () => {
    if (!result) return
    const link = document.createElement("a")
    link.href = URL.createObjectURL(result)
    link.download = result.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 4000)
  }

  const tone = (by: number, base = bodyColor) => `color-mix(in oklab, ${base}, ${by > 0 ? "#fff" : "#14130c"} ${Math.abs(by)}%)`
  const stop = (offset: number, color: string) => <stop offset={offset} style={{ stopColor: color }} />
  const share = loaded && step === "done" ? Math.round((1 - shown / loaded.size) * 100) : 0
  const screen = problem ? ["NOT A PICTURE", "try another"] : turning ? [`QUALITY ${quality}`, quality < 30 ? "tiny file" : quality < 70 ? "balanced" : "best looks"] : step === "empty" ? ["READY", "insert picture"] : step === "bagged" ? [size(shown), "press to pack"] : step === "squeezing" ? [size(shown), "packing"] : [size(shown), share > 0 ? `${share}% smaller` : `${-share}% larger`]
  const main = step === "done" ? "Download" : "Compress"
  return (
    <div
      ref={root}
      className={cn("relative shrink-0 text-[10px] leading-none text-foreground select-none", className)}
      style={{ width: "48.7em", height: "59.4em" }}
      onKeyDown={(e) => e.key === "Escape" && step !== "empty" && reset()}
      onDragOver={(e) => {
        if (![...e.dataTransfer.types].includes("Files")) return
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        pickFile(e.dataTransfer.files)
      }}
    >
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => {
        pickFile(e.target.files)
        e.target.value = ""
      }} />
      <motion.button
        ref={zone}
        type="button"
        disabled={step !== "empty"}
        onClick={() => input.current?.click()}
        initial={false}
        animate={step === "empty" ? { opacity: 1, filter: "blur(0px)" } : { opacity: 0, filter: reduce ? "blur(0px)" : "blur(8px)" }}
        transition={{ duration: 0.25, delay: step === "empty" && !reduce ? 0.2 : 0 }}
        className="group absolute top-[20.5em] left-1/2 grid h-[32em] w-[42em] -translate-x-1/2 cursor-pointer place-content-center gap-[.6em] rounded-[2em] text-center outline-offset-0 outline-ring focus-visible:outline-2 disabled:pointer-events-none"
      >
        <span aria-hidden className={cn("absolute inset-0 bg-[radial-gradient(currentColor_.09em,transparent_.13em)] [mask-image:radial-gradient(closest-side,#000,transparent)] bg-[length:1.6em_1.6em] transition-opacity duration-200 group-hover:opacity-60", over ? "opacity-90" : "opacity-30")} />
        <span className="relative text-[max(1.75em,12.5px)] font-medium">{over ? "Let go" : "Drop your image here"}</span>
        <span className="relative text-[max(1.45em,11px)] text-muted-foreground">or click to choose a file</span>
      </motion.button>

      <motion.div className="absolute inset-x-0 top-0" style={{ x: shake }}>
        <svg aria-hidden viewBox="0 0 584 232" className="block h-[19.33em] w-[48.67em] overflow-visible [filter:drop-shadow(0_1.3em_1.2em_rgb(0_0_0/.2))]">
          <defs>
            <linearGradient id={`${id}deck`} x2="0" y2="1">{stop(0, tone(12))}{stop(1, tone(-5))}</linearGradient>
            <linearGradient id={`${id}pad`} x2=".25" y2="1">{stop(0, tone(-3))}{stop(0.5, tone(16))}{stop(1, tone(2))}</linearGradient>
            <linearGradient id={`${id}front`} x2="0" y2="1">{stop(0, tone(-3))}{stop(0.12, tone(-13))}{stop(0.75, tone(-24))}{stop(1, tone(-44))}</linearGradient>
            <linearGradient id={`${id}ends`}>{stop(0, "rgb(0 0 0 / .32)")}{stop(0.03, "transparent")}{stop(0.97, "transparent")}{stop(1, "rgb(0 0 0 / .32)")}</linearGradient>
            <linearGradient id={`${id}steel`} x2="1" y2=".5">{stop(0, "#8f9192")}{stop(0.35, "#c3c5c5")}{stop(0.6, "#a4a6a7")}{stop(1, "#c9cbcb")}</linearGradient>
            <linearGradient id={`${id}glass`} x2="1" y2=".4">{stop(0, "#30383a")}{stop(0.58, "#454f51")}{stop(0.585, "#2b3234")}{stop(1, "#1d2324")}</linearGradient>
            <filter id={`${id}brush`} x="0" y="0" width="1" height="1">
              <feTurbulence type="fractalNoise" baseFrequency=".012 .9" numOctaves="2" seed="4" />
              <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.5 -.62" />
              <feComposite in2="SourceGraphic" operator="in" />
            </filter>
          </defs>
          <path d="M22 1H562Q572 1 574 11L584 146Q584 152 578 152H6Q0 152 0 146L10 11Q12 1 22 1Z" fill={`url(#${id}deck)`} />
          <path d="M0 144Q292 152 584 144V214Q584 230 568 230H16Q0 230 0 214Z" fill={`url(#${id}front)`} />
          <path d="M0 144Q292 152 584 144V214Q584 230 568 230H16Q0 230 0 214Z" fill={`url(#${id}ends)`} />
          <path d="M1 146Q292 153 583 146" fill="none" strokeWidth="2.4" style={{ stroke: tone(38) }} />
          <path d="M0 190H584" strokeWidth="1.3" style={{ stroke: tone(-58) }} />
          <path d="M0 191.6H584" strokeWidth="1" style={{ stroke: tone(18) }} opacity=".6" />
          <path d="M18 97H566L573 138Q574 145 566 145H16Q9 145 10 138Z" fill={`url(#${id}pad)`} strokeWidth="1.3" style={{ stroke: tone(-34) }} />
          {["M27 7H113Q119 7 119 13L117 84Q117 90 111 90H20Q13 90 14 83L20 13Q21 7 27 7Z", "M134 7H555Q560 7 561 12L562 21Q562 26 557 26H133Q128 26 128 21V13Q128 7 134 7Z", "M131 31H557Q563 31 564 37L568 83Q569 90 562 90H130Q124 90 124 84V37Q125 31 131 31Z"].map((d) => (
            <g key={d}>
              <path d={d} fill={`url(#${id}steel)`} stroke="rgb(0 0 0 / .42)" strokeWidth="1.5" />
              <path d={d} fill="#fff" filter={`url(#${id}brush)`} opacity=".5" />
              <path d={d} fill="none" stroke="rgb(255 255 255 / .55)" strokeWidth=".8" transform="translate(0 1.2)" />
            </g>
          ))}
          <rect x="150" y="38" width="176" height="42" rx="4" fill={`url(#${id}glass)`} stroke="#1a1d1e" strokeWidth="2" />
          <path d="M150 82H326" stroke="#fff" strokeOpacity=".5" />
          <rect x="37" y="177" width="510" height="27" rx="13" fill="none" strokeWidth="1.6" style={{ stroke: tone(-55) }} />
          <rect x="46" y="183" width="492" height="13" rx="6.5" fill="#0d0e0e" />
          <rect x="54" y="187.5" width="476" height="4.5" rx="2.2" fill="#6d7374" />
          <rect x="54" y="187.5" width="476" height="1.4" rx=".7" fill="#c6cccc" />
        </svg>
        {/* The hot wire that closes the bag */}
        {seal > 0 && step === "done" && !reduce && (
          <motion.span
            key={seal}
            aria-hidden
            className="absolute top-[15.2em] left-[4.4em] h-[1em] w-[13em] rounded-full blur-[.18em]"
            style={{ background: `linear-gradient(90deg, transparent, ${heatColor}, #fff3d8, ${heatColor}, transparent)` }}
            initial={{ x: "-1em", opacity: 0 }}
            animate={{ x: "28em", opacity: [0, 1, 1, 0] }}
            transition={{ duration: 0.75, ease: "easeInOut" }}
          />
        )}
        <span role="status" aria-label={screen.join(", ")} className="absolute top-[3.2em] left-[13.4em] flex h-[3.4em] w-[13.4em] flex-col justify-center gap-[.3em] overflow-clip font-mono leading-none" style={{ color: screenColor }}>
          <span className={cn("leading-none font-semibold whitespace-nowrap tabular-nums [text-shadow:0_0_.6em_currentColor]", problem ? "text-[1.3em]" : "text-[1.45em]")}>{screen[0]}</span>
          <span className="text-[.92em] whitespace-nowrap opacity-75">{screen[1]}</span>
        </span>
        <div
          role="slider"
          tabIndex={0}
          aria-label="Quality"
          aria-valuemin={5}
          aria-valuemax={95}
          aria-valuenow={quality}
          onKeyDown={onKnobKey}
          onPointerDown={(e) => {
            if (e.button) return
            e.currentTarget.setPointerCapture(e.pointerId)
            knob.current = { id: e.pointerId, from: quality, x: e.clientX, y: e.clientY }
            setTurning(true)
          }}
          onPointerMove={(e) => {
            const k = knob.current
            if (k?.id === e.pointerId) setQuality(Math.round(clamp(k.from + (e.clientX - k.x + k.y - e.clientY) * 0.55, 5, 95)))
          }}
          onLostPointerCapture={() => {
            knob.current = null
            setTurning(false)
          }}
          className="absolute top-[.5em] left-[29.2em] h-[6.6em] w-[7em] cursor-grab touch-none rounded-[1em] outline-offset-2 outline-ring focus-visible:outline-2 active:cursor-grabbing"
          style={{ "--k": knobColor } as CSSProperties}
        >
          <span className="absolute inset-x-[.5em] top-[3.4em] h-[3.4em] rounded-[50%] bg-black/45 blur-[.35em]" />
          <span className="absolute inset-x-[.15em] top-[2.3em] h-[4em] rounded-[.4em_.4em_50%_50%/.3em_.3em_60%_60%] bg-[repeating-linear-gradient(90deg,rgb(0_0_0/.38)_0_.1em,rgb(255_255_255/.1)_.1em_.24em),linear-gradient(90deg,rgb(0_0_0/.6),transparent_25%,rgb(255_255_255/.22)_42%,transparent_60%,rgb(0_0_0/.6)),linear-gradient(var(--k),var(--k))]" />
          <span className="absolute inset-x-[.15em] top-0 grid h-[4.5em] place-items-center">
            <span className="relative size-[6.7em] scale-y-[.67] rounded-full bg-[conic-gradient(from_20deg,rgb(255_255_255/.5),transparent_12%,rgb(0_0_0/.25)_28%,transparent_42%,rgb(255_255_255/.42)_52%,transparent_64%,rgb(0_0_0/.25)_80%,transparent_92%,rgb(255_255_255/.5))] shadow-[inset_0_0_0_.14em_rgb(255_255_255/.22),inset_0_0_0_.42em_rgb(0_0_0/.1)]" style={{ backgroundColor: knobColor }}>
              <span className="absolute inset-0" style={{ transform: `rotate(${(quality - 50) * 3}deg)` }}>
                <span className="absolute top-[.55em] left-1/2 h-[1.7em] w-[.42em] -translate-x-1/2 rounded-full bg-white shadow-[0_0_.3em_rgb(0_0_0/.5)]" />
              </span>
            </span>
          </span>
        </div>
        <button
          type="button"
          aria-label={main}
          disabled={step === "empty" || step === "squeezing"}
          onClick={() => (step === "bagged" ? void squeeze() : save())}
          className="group absolute top-[2.7em] left-[39.1em] h-[3.6em] w-[4.2em] cursor-pointer rounded-full outline-offset-2 outline-ring focus-visible:outline-2 disabled:cursor-default"
        >
          <span className="absolute inset-x-[.2em] top-[1.5em] h-[2em] rounded-[50%] bg-black/40 blur-[.16em]" />
          <span className="absolute inset-x-[.35em] top-[1.1em] h-[2em] rounded-[50%]" style={{ background: tone(-42, buttonColor) }} />
          <span className={cn("absolute inset-x-[.35em] top-[.45em] h-[2.05em] rounded-[50%] shadow-[inset_0_.16em_.1em_rgb(255_255_255/.45)] transition-transform duration-100 group-active:translate-y-[.45em]", step === "squeezing" && "translate-y-[.45em]")} style={{ background: `linear-gradient(${tone(16, buttonColor)}, ${buttonColor})` }} />
        </button>
      </motion.div>

      {sample && (
        <motion.button
          ref={card}
          type="button"
          aria-label="Put the sample picture into the machine"
          disabled={step !== "empty"}
          onPointerDown={(e) => {
            if (e.button || step !== "empty") return
            e.currentTarget.setPointerCapture(e.pointerId)
            hold.current = { id: e.pointerId, x: e.clientX - x.get(), y: e.clientY - y.get(), moved: false }
            animate(grow, 1.05, { duration: 0.15 })
          }}
          onPointerMove={(e) => {
            const h = hold.current
            if (h?.id !== e.pointerId) return
            const [dx, dy] = [e.clientX - h.x, e.clientY - h.y]
            h.moved ||= Math.hypot(dx - x.get(), dy - y.get()) > 4
            if (!h.moved) return
            const speed = dx - x.get()
            x.set(dx)
            y.set(dy)
            tilt.set(tilt.get() + (clamp(speed * 0.6, -12, 12) - 2 - tilt.get()) * 0.2)
            setOver(isOver())
          }}
          onPointerUp={drop}
          onPointerCancel={drop}
          onKeyDown={(e) => {
            if (e.key !== "Enter" && e.key !== " ") return
            e.preventDefault()
            void insert()
          }}
          className="absolute top-[37em] left-[34.5em] w-[14em] cursor-grab touch-none overflow-clip rounded-[1em] shadow-[0_1.4em_2.2em_-.6em_rgb(0_0_0/.45)] outline-offset-4 outline-ring focus-visible:outline-2 active:cursor-grabbing disabled:pointer-events-none min-[480px]:top-[23em] min-[480px]:left-[52em] min-[480px]:w-[18em]"
          style={{ x, y, scale: grow, rotate: tilt, opacity: fade }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={sample} alt="" draggable={false} className="block w-full" />
        </motion.button>
      )}
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute left-1/2 -translate-x-1/2 text-foreground [transition:color_1ms]" style={{ top: `${SLOT}em`, width: `${VIEW.w}em`, height: `${VIEW.h}em` }} />

      <div className="absolute bottom-0 left-1/2 flex -translate-x-1/2 items-center gap-[.8em]">
        <div className="flex items-center rounded-full bg-muted p-[.4em] text-[max(1.4em,12px)]">
          <button
            type="button"
            disabled={step === "empty" || step === "squeezing"}
            onClick={() => (step === "bagged" ? void squeeze() : save())}
            className="flex h-[2.5em] cursor-pointer touch-manipulation items-center gap-[.5em] rounded-full bg-foreground px-[1.1em] font-medium text-background outline-offset-2 outline-ring transition-[opacity,scale] focus-visible:outline-2 active:scale-[.97] disabled:cursor-default disabled:opacity-45"
          >
            {step === "done" ? <Download className="size-[1.1em]" /> : <Shrink className="size-[1.1em]" />}
            {main}
          </button>
          <span className="min-w-[6.6em] px-[1em] text-center whitespace-nowrap font-medium tabular-nums">{step === "empty" ? "Size" : size(shown)}</span>
          <AnimatePresence initial={false}>
            {step === "done" && (
              <motion.button
                type="button"
                aria-label="Start over"
                onClick={reset}
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: "2.5em", opacity: 1 }}
                exit={{ width: 0, opacity: 0 }}
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 32 }}
                className="grid h-[2.5em] cursor-pointer place-items-center overflow-clip rounded-full bg-background outline-offset-2 outline-ring focus-visible:outline-2"
              >
                <RotateCcw className="size-[1.1em]" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
