"use client"

// Rebuilt from Image Generation, Dot Field Loader by Yogi Suria (https://uimaxx.ing/#image-gen-loader). No source code was used.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

/** Loads a picture whose pixels can be read. A plain <img> may have cached a copy without the CORS header, so a failure asks the server once more. */
function loadReadable(img: HTMLImageElement, src: string) {
  const { onerror } = img
  img.crossOrigin = "anonymous"
  img.onerror = () => {
    img.onerror = onerror
    fetch(src, { cache: "reload" })
      .then((answer) => (answer.ok ? answer.blob() : Promise.reject()))
      .then((blob) => {
        img.src = URL.createObjectURL(blob)
      })
      .catch(() => onerror?.call(img, "error"))
  }
  img.src = src
}

export type DotFieldImageProps = {
  /** The picture. While it is missing or `loading` is true, waves roll through the dots. */
  src?: string
  alt: string
  loading?: boolean
  /** What is being made. Shimmers above the frame and blows away when the picture is there. */
  label?: string
  /** Distance between dots in px. */
  gap?: number
  /** Waves per second, roughly. */
  speed?: number
  /** Seconds the burst takes. */
  duration?: number
  /** The dots bend away from the pointer. */
  interactive?: boolean
  /** Inner edge of a wave. */
  warmColor?: string
  /** Outer edge of a wave. */
  coolColor?: string
  /** Crest of a wave. Defaults to the theme's foreground. */
  color?: string
  /** Behind the dots. Defaults to the theme's muted grey. */
  background?: string
  onReveal?: () => void
  className?: string
  style?: CSSProperties
}

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"
const FRAGMENT = `precision highp float;
uniform vec2 size,fit,mouse;uniform float gap,time,reveal,touch,has;uniform vec3 ink,warm,cool;uniform sampler2D image;
float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float bell(float d,float w){return exp(-d*d/(w*w));}
// Across a wave: warm inside, bright in the middle, cool outside, with a flat top so the colours touch.
float band(float d,float w){d/=w;return exp(-d*d*d*d);}
vec3 hue(float d,float w){return mix(mix(warm,ink,smoothstep(-.95,-.3,d/w)),cool,smoothstep(.3,.95,d/w));}
// One wave: distance from a drifting middle, bent by noise, minus how far the wave has come.
float wave(vec2 p,float n,float phase){
  vec2 from=(vec2(hash(vec2(n,3.)),hash(vec2(n,9.)))-.5)*.75;
  vec2 d=p-from;
  float bend=noise(d*1.7+vec2(n*5.,time*.22))+.5*noise(d*3.1-vec2(time*.17,n));
  return length(d)*(.72+.62*bend)-phase*1.75+.12;
}
void main(){
  vec2 px=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);
  // Staggered rows
  vec2 step_=vec2(gap,gap*.866);
  float row=floor(px.y/step_.y);
  float shift=mod(row,2.)*.5;
  vec2 mid=vec2((floor(px.x/step_.x-shift)+.5+shift)*step_.x,(row+.5)*step_.y);
  float unit=min(size.x,size.y);
  vec2 away=mid-mouse;
  float push=bell(length(away)/unit,.2)*touch;
  vec2 p=(mid-size*.5)/unit;
  // Zero right under the pointer, so the field bulges and never tears.
  p-=away/unit*push*.75;
  vec3 light=vec3(0);float a=0.;
  float calm=1.-smoothstep(0.,.22,reveal);
  for(int i=0;i<2;i++){
    float t=time*.42+float(i)*.5,n=floor(t)*2.+float(i),f=fract(t);
    float d=wave(p,n,f);
    float w=.17+.15*f;
    float fade=smoothstep(0.,.14,f)*(1.-smoothstep(.78,1.,f))*calm;
    float s=band(d,w)*fade;
    light=mix(light,hue(d,w),s/(a+s+.0001));a=max(a,s);
  }
  a=max(a,push*.35);light=mix(light,ink,push*.4);
  // The burst that brings the picture: a last wave from the middle, with the picture behind it.
  float r=length((px-size*.5)/unit)*(1.+.16*noise((px/unit)*3.));
  float front=reveal*1.7-.18;
  float e=r-front;
  float glow=band(e,.24)*step(.001,reveal)*(1.-smoothstep(.75,1.,reveal));
  light=mix(light,hue(e,.24),glow);a=max(a,glow);
  float behind=smoothstep(.2,.6,-e)*has;
  // Dots of the picture grow until they touch and close up.
  vec3 dotted=texture2D(image,(mid/size-.5)*fit+.5).rgb,sharp=texture2D(image,(px/size-.5)*fit+.5).rgb;
  float inside=(1.-smoothstep(-.3,-.12,e))*has;
  light=mix(light,mix(dotted,sharp,smoothstep(.2,.9,behind)),inside);a=max(a,inside);
  float grow=mix(.2+.29*a,.8,behind);
  float dot_=smoothstep(grow+.07,grow-.07,length(px-mid)/gap);
  float base=.07*(1.-inside);
  float alpha=max(base,a)*dot_;
  // A little light between the dots
  alpha=max(alpha,a*a*.16*(1.-inside));
  vec3 col=mix(ink,light,smoothstep(0.,.09,a));
  gl_FragColor=vec4(col*alpha,alpha);
}`

function rgb(color: string): [number, number, number] {
  const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r / 255, gr / 255, b / 255]
}

/**
 * A frame for a picture that is being made. Rainbow-edged waves roll through a field of dots; when the
 * picture is ready one last wave bursts from the middle and leaves it behind, dot by dot.
 */
export function DotFieldImage({
  src,
  alt,
  loading = false,
  label,
  gap = 5,
  speed = 1,
  duration = 1.5,
  interactive = true,
  warmColor = "#f28a3a",
  coolColor = "#3f8cff",
  color,
  background,
  onReveal,
  className,
  style,
}: DotFieldImageProps) {
  const reduce = useReducedMotion()
  const canvas = useRef<HTMLCanvasElement>(null)
  const mouse = useRef({ x: -999, y: -999, on: 0 })
  const wake = useRef<() => void>(() => {})
  const [settled, setSettled] = useState<string | null>(null)
  const latest = useRef({ src, loading, gap, speed, duration, warmColor, coolColor, reduce, onReveal })
  useEffect(() => {
    latest.current = { src, loading, gap, speed, duration, warmColor, coolColor, reduce, onReveal }
    wake.current()
  })

  useEffect(() => {
    const el = canvas.current
    const gl = el?.getContext("webgl", { premultipliedAlpha: true })
    if (!el || !gl) return
    const program = gl.createProgram()!
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const at = gl.getAttribLocation(program, "p")
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
    const u = Object.fromEntries(["size", "fit", "mouse", "gap", "time", "reveal", "touch", "has", "ink", "warm", "cool"].map((n) => [n, gl.getUniformLocation(program, n)]))
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value)

    let gone = false
    let asked: string | undefined // being fetched, or in the texture
    let ready: string | undefined // in the texture
    let ratio = 1
    let reveal = 0
    let touch = 0
    let clock = 0.12
    let frame = 0
    let last = 0
    let visible = true
    let ink = rgb(getComputedStyle(el).color)
    const tints = new Map<string, [number, number, number]>()
    const tint = (c: string) => tints.get(c) ?? tints.set(c, rgb(c)).get(c)!

    const fetchPicture = (from: string) => {
      asked = from
      const img = new Image()
      img.onload = () => {
        if (gone || asked !== from) return
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
        ratio = img.naturalWidth / img.naturalHeight
        ready = from
        start()
      }
      // No access to the pixels: show the picture as it is.
      img.onerror = () => !gone && asked === from && setSettled(from)
      loadReadable(img, from)
    }
    const draw = (now: number) => {
      const o = latest.current
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
      last = now
      clock += dt * (o.reduce ? 0.12 : o.speed)
      const stay = !o.loading && ready !== undefined && ready === o.src
      if (stay) reveal = o.reduce ? 1 : Math.min(1, reveal + dt / o.duration)
      else {
        reveal = o.reduce ? 0 : Math.max(0, reveal - dt / (o.duration * 0.5))
        // The old picture leaves before the next one is loaded into the texture.
        if (reveal === 0 && o.src && asked !== o.src) fetchPicture(o.src)
      }
      touch += (mouse.current.on - touch) * (1 - Math.exp(-7 * dt))
      const dpr = el.width / el.offsetWidth
      const box = el.width / el.height
      gl.uniform2f(u.size, el.width, el.height)
      gl.uniform2f(u.fit, ratio > box ? box / ratio : 1, ratio > box ? 1 : ratio / box)
      gl.uniform2f(u.mouse, mouse.current.x * dpr, mouse.current.y * dpr)
      gl.uniform1f(u.gap, Math.max(2, o.gap) * dpr)
      gl.uniform1f(u.time, clock)
      gl.uniform1f(u.reveal, reveal < 0.5 ? 2 * reveal * reveal : 1 - (2 - 2 * reveal) ** 2 / 2)
      gl.uniform1f(u.touch, touch)
      gl.uniform1f(u.has, ready ? 1 : 0)
      gl.uniform3fv(u.ink, ink)
      gl.uniform3fv(u.warm, tint(o.warmColor))
      gl.uniform3fv(u.cool, tint(o.coolColor))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      if (stay && reveal === 1) {
        frame = 0
        setSettled(ready!)
        o.onReveal?.()
        return
      }
      frame = visible ? requestAnimationFrame(draw) : 0
    }
    const start = () => {
      const o = latest.current
      if (frame || !visible || (reveal === 1 && !o.loading && ready === o.src)) return
      last = performance.now()
      setSettled(null)
      frame = requestAnimationFrame(draw)
    }
    wake.current = start
    const size = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      el.width = Math.max(1, Math.round(el.offsetWidth * dpr))
      el.height = Math.max(1, Math.round(el.offsetHeight * dpr))
      gl.viewport(0, 0, el.width, el.height)
      start()
    })
    size.observe(el)
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      start()
    })
    seen.observe(el)
    // The canvas has a 1 ms colour transition, so a theme switch announces itself.
    const theme = () => {
      ink = rgb(getComputedStyle(el).color)
      start()
    }
    el.addEventListener("transitionend", theme)
    return () => {
      gone = true
      cancelAnimationFrame(frame)
      size.disconnect()
      seen.disconnect()
      el.removeEventListener("transitionend", theme)
      gl.deleteProgram(program)
      wake.current = () => {}
    }
  }, [])

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const zoom = box.width / e.currentTarget.offsetWidth || 1
    mouse.current = { x: (e.clientX - box.left) / zoom, y: (e.clientY - box.top) / zoom, on: interactive ? 1 : 0 }
  }
  const done = settled !== null && settled === src && !loading
  return (
    <figure className={cn("relative isolate m-0 size-72", className)} style={style}>
      <div
        aria-busy={!done}
        onPointerMove={move}
        onPointerLeave={() => (mouse.current.on = 0)}
        className="relative size-full overflow-hidden rounded-[22px] bg-muted"
        style={{ backgroundColor: background }}
      >
        {src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={done ? alt : ""} className={cn("absolute inset-0 size-full object-cover", !done && "invisible")} />
        )}
        <canvas ref={canvas} aria-hidden className={cn("pointer-events-none absolute inset-0 size-full text-foreground [transition:color_1ms]", done && "invisible")} style={{ color }} />
      </div>
      {label && (
        <figcaption aria-hidden className={cn("absolute inset-x-1 bottom-full mb-2 truncate text-xs transition-[opacity,filter,translate] duration-700", done && "translate-x-2 opacity-0 blur-sm")}>
          <span className="bg-[linear-gradient(100deg,var(--muted-foreground)_40%,var(--foreground)_50%,var(--muted-foreground)_60%)] bg-[length:250%_100%] bg-clip-text text-transparent motion-safe:[animation:dot-field-shimmer_2.2s_linear_infinite]">{label}</span>
          <style>{"@keyframes dot-field-shimmer{from{background-position:100% 0}to{background-position:-50% 0}}"}</style>
        </figcaption>
      )}
      <span role="status" className="sr-only">
        {done ? alt : `Making ${label ?? "the picture"}`}
      </span>
    </figure>
  )
}
