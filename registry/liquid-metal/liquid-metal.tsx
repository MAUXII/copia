"use client"

/* Rebuilt from Metal by Jakub Antalik (https://libraries.dev/metal, MIT). The material in `metal()` is adapted from the
   liquidMetal shader of Paper Shaders (https://github.com/paper-design/shaders), Copyright (c) Paper Design, Inc.,
   licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Its notice: "Powered by
   Paper Shaders: https://shaders.paper.design". Changes: only the stripe
   material is kept, as one function; shapes, ring, bend, halo and pour around it are new. */
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type LiquidMetalProps = {
  /** What the metal runs around: one button, chip or icon, without a background of its own. */
  children: ReactNode
  /** Look of the metal. Your own `tintColor` wins over it. */
  preset?: "chrome" | "silver" | "gold"
  /** Width of the ring, in px. */
  thickness?: number
  /** Lets the metal run in and fill the whole shape. */
  poured?: boolean
  /** Light around the ring, 0 to 2. */
  glow?: number
  /** How far the ring leans to the pointer, 0 to 2. */
  bend?: number
  /** How fast the metal flows. */
  speed?: number
  /** Elements close by that catch its light. They need `position: relative`. */
  neighbours?: RefObject<HTMLElement | null>[]
  /** Colour burned into the metal. The preset's own when left out. */
  tintColor?: string
  /** What is inside the ring. The theme's muted surface when left out. */
  faceColor?: string
  className?: string
}

export type LiquidMetalTextProps = {
  children: string
  preset?: LiquidMetalProps["preset"]
  speed?: number
  tintColor?: string
  className?: string
}

const PRESETS = {
  chrome: { color: "#8fd0ff", dark: 0.16, light: 0.5, shift: 0.85, repeat: 2, soft: 0.09 },
  silver: { color: "#ffffff", dark: 0.4, light: 0.25, shift: 0.25, repeat: 1.6, soft: 0.05 },
  gold: { color: "#ffcb57", dark: 0.8, light: 0.72, shift: 0.3, repeat: 1.6, soft: 0.05 },
}
/** Room around the shape for the halo and the bend, in px. */
const PAD = 34

const VERTEX = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size,box;uniform float dpr,time,radius,thick,pour,halo,dark,shift,repeat,soft,zoom,letters,wander;
uniform vec4 tint;uniform vec3 cursor;uniform sampler2D mask;
out vec4 color;
const float PI=3.14159265;
vec3 permute(vec3 x){return mod(((x*34.)+1.)*x,289.);}
float snoise(vec2 v){
  const vec4 C=vec4(.211324865405187,.366025403784439,-.577350269189626,.024390243902439);
  vec2 i=floor(v+dot(v,C.yy)),x0=v-i+dot(i,C.xx),i1=x0.x>x0.y?vec2(1,0):vec2(0,1);
  vec4 x12=x0.xyxy+C.xxzz;x12.xy-=i1;i=mod(i,289.);
  vec3 p=permute(permute(i.y+vec3(0,i1.y,1))+i.x+vec3(0,i1.x,1));
  vec3 m=max(.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.);m*=m;m*=m;
  vec3 x=2.*fract(p*C.www)-1.,h=abs(x)-.5,a0=x-floor(x+.5);
  m*=1.79284291400159-.85373472095314*(a0*a0+h*h);
  vec3 g;g.x=a0.x*x0.x+h.x*x0.y;g.yz=a0.yz*x12.xz+h.yz*x12.yw;return 130.*dot(m,g);}
vec2 turn(vec2 v,float a){return mat2(cos(a),sin(a),-sin(a),cos(a))*v;}
float stripe(float c1,float c2,float s,vec3 w,float blur,float bump,float t){
  float c=mix(c2,c1,smoothstep(0.,2.*blur,s)),b=w.x;
  c=mix(c,c2,smoothstep(b,b+2.*blur,s));
  b=w.x+.4*(1.-bump)*w.y;c=mix(c,c1,smoothstep(b,b+2.*blur,s));
  b=w.x+.5*(1.-bump)*w.y;c=mix(c,c2,smoothstep(b,b+2.*blur,s));
  b=w.x+w.y;c=mix(c,c1,smoothstep(b,b+2.*blur,s));
  c=mix(c,mix(c1,c2,smoothstep(0.,1.,(s-w.x-w.y)/w.z)),smoothstep(b,b+.5*blur,s));
  return mix(c,1.-min(1.,(1.-c)/max(t,.0001)),tint.a);}
vec3 metal(vec2 uv,float edge){
  float t=.3*(time+2.8),cycle=repeat*mix(2.,1.,letters);
  vec2 q=uv-.5;float ang=-20.*PI/180.;
  q=vec2(q.x*cos(ang)-q.y*sin(ang),q.x*sin(ang)+q.y*cos(ang))+.5;
  float up=q.x-q.y,down=q.x+q.y;
  vec3 c1=vec3(.98,.98,1.),c2=vec3(.1,.1,.1+.1*smoothstep(.7,1.3,down));
  float y=clamp(uv.y,.001,1.);
  vec2 g=uv-.5;float dist=length(g+vec2(0,.2*up));
  float dir=turn(g,(.25-.2*up)*PI).x;
  float bump=(1.-pow(1.8*dist,1.2))*pow(y,.3);
  float n1=.12/cycle*(1.-.4*bump),n2=.07/cycle*(1.+.4*bump);
  float noise=snoise(uv-t);
  edge+=(1.-edge)*.1*noise;
  float e=smoothstep(0.,1.,edge);
  dir+=up;dir-=2.*noise*up*e*(1.-e);dir+=.005*(1.-e);
  bump*=clamp(pow(y,.1),.3,1.);
  dir*=(.1+(1.1-edge)*bump)*(.4+.6*(1.-smoothstep(.5,1.,edge)));
  dir+=.18*smoothstep(.1,.2,y)*(1.-smoothstep(.2,.4,y))+.03*smoothstep(.1,.2,1.-y)*(1.-smoothstep(.2,.4,1.-y));
  dir*=(.5+.5*y*y)*cycle;dir-=t;
  float spread=clamp(1.-bump,0.,1.);
  float red=spread+.03*bump*noise+5.*smoothstep(-.1,.2,y)*(1.-smoothstep(.1,.5,y))*smoothstep(.4,.6,bump)*(1.-smoothstep(.4,1.,bump))-up;
  float blue=1.3*spread+smoothstep(0.,.4,y)*(1.-smoothstep(.1,.8,y))*smoothstep(.4,.6,bump)*(1.-smoothstep(.4,.8,bump))-.2*edge;
  red*=shift/20.;blue*=shift/20.;
  float blur=mix(soft/15.,.05*soft+.12*e,letters);
  vec3 w=vec3(cycle*n1,cycle*n2-.02*smoothstep(0.,1.,edge+bump),1.-n1-n2);
  float r=fract(dir+red),gr=fract(dir),b=fract(dir-blue);
  return vec3(stripe(c1.r,c2.r,r,w,blur+fwidth(r),bump,tint.r),stripe(c1.g,c2.g,gr,w,blur+fwidth(gr),bump,tint.g),stripe(c1.b,c2.b,b,w,blur+fwidth(b),bump,tint.b));}
float shape(vec2 q){vec2 d=abs(q)-box*.5+radius;return length(max(d,0.))+min(max(d.x,d.y),0.)-radius;}
void main(){
  vec2 p=vec2(gl_FragCoord.x/dpr,size.y-gl_FragCoord.y/dpr);
  vec2 q=p-size*.5;
  float unit=max(box.x,box.y);
  vec2 uv=q/unit*zoom+.5;
  if(letters>.5){
    vec4 m=texture(mask,p/size);
    vec3 c=metal(uv,m.r);
    // A hairline of light along the top of every letter
    float rim=clamp(m.g-texture(mask,(p-vec2(0,1.1))/size).g,0.,1.);
    c=mix(c,vec3(1),rim*.75*dark);
    // On a white page the bright parts need a dark outline to hold the letter together.
    c*=1.-(1.-dark)*(.12+.62*smoothstep(.45,1.,m.r));
    color=vec4(c*m.g,m.g);return;
  }
  // The outline is pulled to the pointer like something sticky.
  vec2 to=cursor.xy-q;float l=length(to);
  q-=to/max(l,.001)*min(l,9.)*cursor.z*exp(-l*l/900.);
  float d=shape(q);
  float px=.6/dpr;
  float deep=min(box.x,box.y)*.5;
  // Pouring: the inner shore runs to the middle, in waves, from the bottom first.
  float wave=snoise(q/22.+vec2(0,time*.7))*4.*pour*(1.-pour)*4.;
  float shore=thick+(deep+8.)*smoothstep(0.,1.,pour*1.7-(.5-q.y/box.y)*.7)+wave;
  float inside=smoothstep(px,-px,d);
  float ring=inside*smoothstep(-shore-px,-shore+px,d);
  float edge=clamp(1.+d/mix(12.,deep,pour),0.,1.);
  vec3 c=metal(uv,edge*.5);
  // Calm in the middle, so words can be read on it
  c=mix(c,vec3(.955,.96,.97)*mix(vec3(1),tint.rgb,tint.a*.45),pour*.8*smoothstep(thick,thick+9.,-d));
  c=mix(c,vec3(1),.55*smoothstep(1.4,0.,-d)*smoothstep(-.2,.9,-normalize(q).y));
  // A lamp that wanders round the ring
  float a=atan(q.y,q.x);
  float lamp=pow(.5+.5*cos(a-wander),3.)+.45*pow(.5+.5*cos(a+wander*.63+2.),6.);
  float out_=max(d,0.);
  float glow=halo*lamp*(.5*exp(-out_/5.)+.2*exp(-out_/15.))*(1.-inside)*smoothstep(${PAD}.,${PAD - 14}.,out_);
  vec3 light=mix(tint.rgb,vec3(1),.35);
  glow*=mix(.55,1.,dark);
  light=mix(tint.rgb*.72,light,dark);
  float alpha=max(ring,glow);
  color=vec4(mix(light*glow,c,ring),alpha);
}`

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

function rgb(color: string): [number, number, number] {
  const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r / 255, gr / 255, b / 255]
}

type Values = Record<string, number | number[]>

/** A canvas that runs the shader while it is on screen. */
function run(el: HTMLCanvasElement, frameOf: (dt: number, dark: number) => Values | null, onSize: (gl: WebGL2RenderingContext) => void, still: () => boolean) {
  const gl = el.getContext("webgl2", { premultipliedAlpha: true, antialias: false })
  if (!gl) return { wake: () => {}, stop: () => {} }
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
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value)
  const places = new Map<string, WebGLUniformLocation | null>()
  let [frame, last, dark] = [0, 0, 1]
  let visible = true
  const draw = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000 || 0.016)
    last = now
    const values = frameOf(dt, dark)
    if (values) {
      for (const [name, v] of Object.entries({ size: [el.clientWidth, el.clientHeight], dpr: el.width / (el.clientWidth || 1), dark, ...values })) {
        if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name))
        const to = places.get(name)!
        if (typeof v === "number") gl.uniform1f(to, v)
        else gl[`uniform${v.length as 2 | 3 | 4}fv`](to, v)
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    frame = visible && !still() ? requestAnimationFrame(draw) : 0
  }
  const wake = () => {
    if (frame || !visible) return
    last = performance.now()
    frame = requestAnimationFrame(draw)
  }
  // The canvas has a 1 ms colour transition, so a theme switch announces itself.
  const theme = () => {
    const [r, g, b] = rgb(getComputedStyle(el).color)
    dark = r + g + b > 1.5 ? 1 : 0
    wake()
  }
  theme()
  el.addEventListener("transitionend", theme)
  const watch = new ResizeObserver(() => {
    const dpr = Math.min(devicePixelRatio || 1, 2)
    el.width = Math.max(1, Math.round(el.clientWidth * dpr))
    el.height = Math.max(1, Math.round(el.clientHeight * dpr))
    gl.viewport(0, 0, el.width, el.height)
    onSize(gl)
    cancelAnimationFrame(frame)
    draw(performance.now())
  })
  watch.observe(el)
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    wake()
  })
  seen.observe(el)
  const stop = () => {
    cancelAnimationFrame(frame)
    watch.disconnect()
    seen.disconnect()
    el.removeEventListener("transitionend", theme)
    gl.deleteProgram(program)
  }
  return { wake, stop }
}
const looks = (preset: keyof typeof PRESETS, tintColor: string | undefined, dark: number) => {
  const p = PRESETS[preset]
  return { tint: [...rgb(tintColor ?? p.color), dark ? p.dark : p.light], shift: p.shift, repeat: p.repeat, soft: p.soft }
}

/** Words cast in the same metal. The real text stays underneath, so it can be read aloud and selected. */
export function LiquidMetalText({ children, preset = "chrome", speed = 1, tintColor, className }: LiquidMetalTextProps) {
  const reduce = useStill()
  const root = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const latest = useRef({ preset, speed, tintColor, reduce })
  const wake = useRef(() => {})
  useEffect(() => {
    latest.current = { preset, speed, tintColor, reduce }
    wake.current()
  })
  useEffect(() => {
    const el = canvas.current!
    let clock = 0
    const paint = (gl: WebGL2RenderingContext) => {
      const box = el.getBoundingClientRect()
      const zoom = box.width / el.clientWidth || 1
      const css = getComputedStyle(root.current!)
      const c = Object.assign(document.createElement("canvas"), { width: el.width, height: el.height })
      const g = c.getContext("2d", { willReadFrequently: true })!
      g.scale(el.width / el.clientWidth, el.height / el.clientHeight)
      g.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`
      g.letterSpacing = css.letterSpacing === "normal" ? "0px" : css.letterSpacing
      const r = document.createRange()
      r.selectNodeContents(root.current!.firstChild!)
      const q = r.getBoundingClientRect()
      g.fillText(root.current!.firstChild!.textContent!, (q.left - box.left) / zoom, (q.top - box.top) / zoom + g.measureText("x").fontBoundingBoxAscent)
      const { width: w, height: h } = c
      const image = g.getImageData(0, 0, w, h)
      // How close each point is to the outline: two sweeps, good enough for a soft bevel.
      const d = new Float32Array(w * h)
      let most = 1
      const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x])
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = image.data[(y * w + x) * 4 + 3] < 128 ? 0 : Math.min(at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.41, at(x + 1, y - 1) + 1.41)
      for (let y = h - 1; y >= 0; y--)
        for (let x = w - 1; x >= 0; x--) {
          const i = y * w + x
          d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.41, at(x - 1, y + 1) + 1.41)
          most = Math.max(most, d[i])
        }
      const data = new Uint8Array(w * h * 4)
      for (let i = 0; i < w * h; i++) {
        data[i * 4] = 255 * (1 - Math.min(1, d[i] / most)) ** 2
        data[i * 4 + 1] = image.data[i * 4 + 3]
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
    }
    let engine: ReturnType<typeof run> | undefined
    let gone = false
    document.fonts.ready.then(() => {
      if (gone) return
      engine = run(
        el,
        (dt, dark) => {
          const o = latest.current
          clock += o.reduce ? 0 : dt * o.speed
          return { ...looks(o.preset, o.tintColor, dark), time: clock, letters: 1, zoom: 1, box: [el.clientWidth, el.clientHeight * 1.4] }
        },
        paint,
        () => !!latest.current.reduce,
      )
      wake.current = engine.wake
    })
    return () => {
      gone = true
      engine?.stop()
      wake.current = () => {}
    }
  }, [children])
  return (
    <span ref={root} className={cn("relative inline-block whitespace-nowrap text-foreground/15", className)}>
      {children}
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute -inset-[.12em] h-[calc(100%+.24em)] w-[calc(100%+.24em)] text-foreground [transition:color_1ms]" />
    </span>
  )
}

/**
 * A ring of liquid metal around a button. A lamp wanders round it, elements close by catch the light, the
 * ring leans to your pointer, and with `poured` the metal runs in and fills the whole button.
 */
export function LiquidMetal({
  children,
  preset = "chrome",
  thickness = 2,
  poured = false,
  glow = 1,
  bend = 1,
  speed = 1,
  neighbours,
  tintColor,
  faceColor,
  className,
}: LiquidMetalProps) {
  const reduce = useStill()
  const root = useRef<HTMLSpanElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const face = useRef<HTMLSpanElement>(null)
  const latest = useRef({ preset, thickness, poured, glow, bend, speed, neighbours, tintColor, reduce })
  const wake = useRef(() => {})
  useEffect(() => {
    latest.current = { preset, thickness, poured, glow, bend, speed, neighbours, tintColor, reduce }
    wake.current()
  })

  useEffect(() => {
    const el = canvas.current!
    let radius = 99
    let clock = 0
    let pour = latest.current.poured ? 1 : 0
    let lamp = -1.9
    let pointer: { x: number; y: number } | null = null
    const lean = { x: 0, y: 0, z: 0, v: 0 }
    const sheens = new Map<HTMLElement, HTMLElement>()

    /** A thin light on the side of a neighbour that faces the ring. */
    const reflect = (dark: number, color: number[]) => {
      const list = (latest.current.neighbours ?? []).flatMap((r) => r.current ?? [])
      for (const [host, sheen] of sheens) {
        if (list.includes(host)) continue
        sheen.remove()
        sheens.delete(host)
      }
      const me = root.current!.getBoundingClientRect()
      for (const host of list) {
        let sheen = sheens.get(host)
        if (!sheen) {
          sheen = document.createElement("span")
          sheen.ariaHidden = "true"
          sheen.style.cssText = "position:absolute;inset:-1px;border-radius:inherit;pointer-events:none;overflow:hidden"
          const line = document.createElement("span")
          line.style.cssText = "position:absolute;inset:0;border-radius:inherit;padding:1.25px;background:var(--line);mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)"
          sheen.append(line)
          host.append(sheen)
          sheens.set(host, sheen)
        }
        const it = host.getBoundingClientRect()
        const [mx, my] = [me.left + me.width / 2, me.top + me.height / 2]
        const [x, y] = [Math.min(it.right, Math.max(it.left, mx)), Math.min(it.bottom, Math.max(it.top, my))]
        const gap = Math.max(0, Math.hypot(Math.max(me.left - it.right, it.left - me.right, 0), Math.max(me.top - it.bottom, it.top - me.bottom, 0)))
        const facing = 0.4 + 0.6 * (0.5 + 0.5 * Math.cos(Math.atan2(y - my, x - mx) - lamp)) ** 2
        const power = Math.max(0, 1 - gap / 90) * facing * Math.min(1.4, latest.current.glow) * (dark ? 1 : 0.8)
        const [r, g, b] = color.map((v) => Math.round((dark ? 0.55 + v * 0.45 : v * 0.6) * 255))
        const at = `${(((x - it.left) / it.width) * 100).toFixed(1)}% ${(((y - it.top) / it.height) * 100).toFixed(1)}%`
        sheen.style.background = `radial-gradient(${it.height * 0.95}px ${it.height * 0.8}px at ${at},rgb(${r} ${g} ${b}/${(power * 0.3).toFixed(3)}),transparent)`
        sheen.style.setProperty("--line", `radial-gradient(${it.height * 1.7}px ${it.height * 1.2}px at ${at},rgb(${r} ${g} ${b}/${(power * 0.95).toFixed(3)}),transparent)`)
      }
    }
    const engine = run(
      el,
      (dt, dark) => {
        const o = latest.current
        const calm = o.reduce ? 0 : 1
        clock += dt * o.speed * calm
        lamp += dt * o.speed * calm * (0.75 + 0.5 * Math.sin(clock * 0.6))
        pour += ((o.poured ? 1 : 0) - pour) * (calm ? 1 - Math.exp(-(o.poured ? 2.6 : 4.5) * dt) : 1)
        if (Math.abs((o.poured ? 1 : 0) - pour) < 0.002) pour = o.poured ? 1 : 0
        const [W, H] = [el.clientWidth - PAD * 2, el.clientHeight - PAD * 2]
        // The lean is a loose spring, so the ring wobbles when it lets go.
        let want = 0
        if (pointer && calm) {
          const far = Math.hypot(Math.max(Math.abs(pointer.x) - W / 2, 0), Math.max(Math.abs(pointer.y) - H / 2, 0))
          want = Math.max(0, 1 - far / 46) * o.bend
          const k = 1 - Math.exp(-16 * dt)
          if (lean.z < 0.03) Object.assign(lean, pointer)
          lean.x += (pointer.x - lean.x) * k
          lean.y += (pointer.y - lean.y) * k
        }
        lean.v += ((want - lean.z) * 240 - lean.v * 11) * dt
        lean.z += lean.v * dt
        const look = looks(o.preset, o.tintColor, dark)
        reflect(dark, look.tint.slice(0, 3))
        return { ...look, time: clock, letters: 0, zoom: 1.25, box: [W, H], radius: Math.min(radius, W / 2, H / 2), thick: o.thickness, pour, halo: o.glow, wander: lamp, cursor: [lean.x, lean.y, lean.z] }
      },
      () => {
        const child = root.current!.lastElementChild
        if (child) radius = parseFloat(getComputedStyle(child).borderTopLeftRadius) || 0
        face.current!.style.borderRadius = `${radius}px`
      },
      () => !!latest.current.reduce,
    )
    wake.current = engine.wake
    const move = (e: globalThis.PointerEvent) => {
      const box = root.current!.getBoundingClientRect()
      const zoom = box.width / root.current!.offsetWidth || 1
      const [x, y] = [(e.clientX - box.left - box.width / 2) / zoom, (e.clientY - box.top - box.height / 2) / zoom]
      pointer = Math.abs(x) < box.width / 2 + 60 && Math.abs(y) < box.height / 2 + 60 ? { x, y } : null
    }
    const gone = () => (pointer = null)
    const ears = new AbortController()
    window.addEventListener("pointermove", move, { passive: true, signal: ears.signal })
    window.addEventListener("pointerup", (e) => e.pointerType !== "mouse" && gone(), { passive: true, signal: ears.signal })
    document.documentElement.addEventListener("pointerleave", gone, { signal: ears.signal })
    return () => {
      engine.stop()
      wake.current = () => {}
      for (const sheen of sheens.values()) sheen.remove()
      ears.abort()
    }
  }, [])

  return (
    <span ref={root} data-poured={poured || undefined} className={cn("group/metal relative isolate inline-flex", className)}>
      <span ref={face} aria-hidden className="absolute inset-px -z-10 rounded-full bg-muted" style={{ background: faceColor }} />
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute -z-10 text-foreground [transition:color_1ms]" style={{ inset: -PAD, width: `calc(100% + ${PAD * 2}px)`, height: `calc(100% + ${PAD * 2}px)` }} />
      {children}
    </span>
  )
}
