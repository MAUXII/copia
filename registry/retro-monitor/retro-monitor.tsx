"use client"

// Rebuilt from a retro monitor onboarding by Emil Kowalski (https://x.com/emilkowalski/status/2130351007544619146).

import { useEffect, useRef, useState, type CSSProperties } from "react"
import { cn } from "@/lib/utils"

export type RetroMonitorProps = {
  /** What is on the screen. Leave out to let the monitor keep its own. */
  value?: string
  /** What is on the screen at first when uncontrolled. */
  defaultValue?: string
  /** Called on every letter typed or erased. */
  onValueChange?: (value: string) => void
  /** Colours of phosphor to choose from, one dot each. An empty list hides the dots. */
  phosphors?: string[]
  /** The phosphor in use, any colour. Leave out to let the dots decide. */
  color?: string
  /** Called when a dot is picked. */
  onColorChange?: (color: string) => void
  /** Whether it is switched on. Leave out to let the button decide. */
  on?: boolean
  /** Called when the power button is pressed. */
  onPowerChange?: (on: boolean) => void
  /** Plastic of the case. */
  caseColor?: string
  /** The tube with nothing on it. */
  glassColor?: string
  /** Longest text it takes. */
  maxLength?: number
  /** Typeface of the letters. A heavy slab reads best once it is cut into lines. */
  fontFamily?: string
  /** What a screen reader calls the text field. */
  label?: string
  /** Extra classes. It fills the width it is given. */
  className?: string
}

const PHOSPHORS = ["#3fa9f5", "#3ddc84", "#ffa726", "#ff62d0", "#d9dee4"]

/** Shape of the case, from the clip: 960 x 870, so 1 unit is half its width. */
const TALL = 0.906
/** The drawing leaves this much room around the case for its shadow. */
const ROOM = 0.12
/** Texture of the tube, in the proportions of the glass. */
const TEX = { w: 768, h: 648 }

const VERTEX = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0, 1); }`

/** The tube remembers: what was lit fades out instead of vanishing. */
const AFTERGLOW = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color;
uniform sampler2D text, last;
uniform float keep;
void main() {
  float now = texture(text, vec2(uv.x, 1. - uv.y)).r, old = texture(last, uv).r;
  // It drops to half at once and then lingers, so old letters never compete with new ones.
  color = vec4(max(now, min(old, .5) * keep - .004), now, 0, 1);
}`

const MONITOR = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color;
uniform sampler2D tube;
uniform vec3 plastic, glass, ink;
uniform vec2 span;
uniform float time, beam, wide, high, press, seed, pixel;
const float ROWS = 52.;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
/** The glass swells a little on every side. */
float pane(vec2 p) {
  vec2 b = vec2(.752 + .026 * (1. - p.y * p.y * 2.3), .63 + .024 * (1. - p.x * p.x * 1.7));
  return box(p, b, .15);
}
vec2 slope(vec2 p, vec2 b, float r) {
  vec2 e = vec2(.004, 0);
  return normalize(vec2(box(p + e.xy, b, r) - box(p - e.xy, b, r), box(p + e.yx, b, r) - box(p - e.yx, b, r)) + 1e-5);
}
/** Light on the phosphor at a point of the glass, before the picture is squeezed by the power switch. */
float lit(vec2 g) {
  g.x /= max(wide, .001); g.y /= max(high, .001);
  if (abs(g.x) > 1. || abs(g.y) > 1.) return 0.;
  return texture(tube, g * .5 + .5).r;
}
void main() {
  vec2 p = (uv - .5) * span + vec2(0, -.03);
  vec3 L = normalize(vec3(-.42, .8, .72));
  vec2 half_ = vec2(1, ${TALL});
  float d = box(p, half_, .215);
  float aa = pixel;
  vec3 c = vec3(0);
  float a = 0.;

  // What it stands on: a tight contact shadow and a wide soft one.
  float under = box(p - vec2(0, -.035), half_ - vec2(.03, .02), .2);
  a = .34 * smoothstep(.1, -.05, under) + .16 * smoothstep(.22, -.1, box(p - vec2(0, -.07), half_ - .06, .2));

  float shell = smoothstep(aa, -aa, d);
  if (shell > 0.) {
    vec2 hole = vec2(.81, .708);
    float r = box(p - vec2(0, .0), hole, .085);
    float g = pane(p);
    // Height of the case as a slope: rolled outer edge, flat face, a lip, then walls down to the glass.
    vec3 n = vec3(0, 0, 1);
    float edge = clamp(1. + d / .085, 0., 1.);
    n.xy += slope(p, half_, .215) * edge * edge * 1.5;
    vec2 in_ = slope(p, hole, .085);
    float lip = smoothstep(.03, 0., r) * smoothstep(-.014, .004, r);
    n.xy -= in_ * lip * .55;
    float wall = smoothstep(.004, -.012, r);
    n.xy = mix(n.xy, -in_ * 1.25, wall);
    n.xy += (vec2(noise(p * 210.), noise(p * 210. + 40.)) - .5) * .05;
    n = normalize(n);
    float light = dot(n, L);
    float shade = .5 + .62 * max(light, 0.) - .22 * max(-light, 0.);
    // The top catches the room, the foot falls off, as in the clip.
    shade *= mix(.86, 1.07, smoothstep(-.95, .95, p.y));
    // Deep in the well it gets dark, most of all under the top and left lips.
    float depth = clamp(-r / .05, 0., 1.) * wall;
    float shadow = wall * smoothstep(-.16, .02, box(p - vec2(.05, -.075), hole, .1)) ;
    shade *= 1. - depth * .16 - shadow * .4;
    shade *= 1. - .5 * smoothstep(.022, .0, g) * wall;
    vec3 skin = plastic * (1. + (noise(p * 3.) - .5) * .03 + (noise(p * 34.) - .5) * .02);
    c = skin * shade;
    // Shadows on beige go brown, not grey.
    c = mix(c, c * vec3(1.03, .97, .86), clamp(1. - shade, 0., 1.));
    float gloss = pow(max(dot(reflect(-L, n), vec3(0, 0, 1)), 0.), 24.);
    c += gloss * .1;
    c *= 1. - .3 * smoothstep(-.02, 0., d) * smoothstep(.1, -.9, p.y);

    // Power button and its light, in the lower lip.
    vec2 b = p - vec2(.735, -.812);
    float well = box(b, vec2(.079, .04), .022);
    float key = box(b, vec2(.068, .03) - press * .002, .016);
    c *= 1. - .62 * smoothstep(aa, -aa, well);
    c += .1 * smoothstep(.012, 0., abs(well)) * smoothstep(0., -.05, b.y);
    float kn = clamp(1. + key / .016, 0., 1.);
    vec3 km = normalize(vec3(slope(b, vec2(.068, .03), .016) * kn * 1.1, 1));
    vec3 face = plastic * (.42 + .62 * max(dot(km, L), 0.)) * (1. - press * .2);
    float mark = min(abs(length(b) - .0135) + step(abs(b.x), .0065) * step(0., b.y), max(abs(b.x) - .0005, abs(b.y - .0115) - .007));
    face *= 1. - .55 * smoothstep(.0034, .0012, mark);
    c = mix(c, face, smoothstep(aa, -aa, key));
    vec2 q = p - vec2(.6, -.812);
    c = mix(c, c * .35, smoothstep(.021, .017, length(q)));
    c = mix(c, mix(plastic * .25, ink * 1.1 + .12, beam) + .3 * smoothstep(.01, 0., length(q - vec2(-.004, .005))), smoothstep(.015 + aa, .015 - aa, length(q)));
    c += ink * beam * .2 * exp(-length(q) * 38.);

    // Light of the picture on the walls of the well.
    vec2 near = clamp(p / vec2(.78, .656), -.92, .92);
    float spill = textureLod(tube, near * .5 + .5, 6.).r * .8 + textureLod(tube, near * .4 + .5, 7.5).r * .5;
    c += ink * plastic * spill * beam * wall * .5;

    float in_glass = smoothstep(aa, -aa, g);
    if (in_glass > 0.) {
      vec2 s = p / vec2(.778, .654);
      float bulge = dot(s, s);
      vec3 k = glass;
      // Light from the window, upper left, dying toward the far corner.
      k *= .62 + .95 * smoothstep(1.7, 0., length(s - vec2(-.45, .75)));
      vec2 t = s * (.965 + .045 * bulge);
      float row = (t.y * .5 + .5) * ROWS / max(high, .02) * max(high, .02);
      float line = floor(row), part = fract(row);
      k *= 1. - .13 * smoothstep(.3, .5, abs(part - .5));
      k += glass * .12 * smoothstep(.12, 0., abs(fract(p.y * .5 - time * .06) - .5) - .02);

      vec2 at = vec2(t.x, ((line + .5) / ROWS) * 2. - 1.);
      // Now and then a row is out of step.
      float slip = hash(vec2(line, seed));
      at.x += (hash(vec2(line, seed + 3.)) - .5) * .012 * step(.6, slip);
      float bar = smoothstep(.43, .29, abs(part - .5));
      float on = lit(at);
      float streak = 0.;
      float tail = step(.86, slip) * (.05 + .16 * hash(vec2(line, seed + 9.)));
      for (int i = 1; i <= 10; i++) streak = max(streak, lit(at + vec2(tail * float(i) * .1, 0)) * (1. - float(i) * .095));
      streak *= step(.001, tail) * smoothstep(.3, .1, abs(part - .5)) * .42;
      vec2 u = vec2(t.x / max(wide, .001), t.y / max(high, .001)) * .5 + .5;
      float halo = 0.;
      if (abs(t.x) < wide * 1.1 && abs(t.y) < high * 1.1) {
        for (int i = 0; i < 16; i++) {
          float o = float(i) * 2.399963, w = sqrt((float(i) + .5) / 16.);
          halo += textureLod(tube, u + vec2(cos(o), sin(o)) * w * .028, 3.).r * .6 + textureLod(tube, u + vec2(cos(o), sin(o)) * w * .085, 5.).r * .4;
        }
        halo /= 16.;
      }
      // The gun sweeps from the light side to the deep side of the phosphor.
      float across = smoothstep(-.7, .75, t.x);
      vec3 hue = mix(mix(ink, vec3(dot(ink, vec3(.3, .5, .2))) + .3, .2), ink * ink * .32 + ink * .68, across);
      float hum = 1. + .025 * sin(time * 9.) + .03 * (hash(vec2(floor(time * 24.), 1.)) - .5);
      vec3 glow = hue * (max(on * bar, streak) * .9 + halo * .46) * hum;
      glow += (hue * .5 + .5) * pow(on * bar, 3.) * .05;
      // Switched off, the picture falls into a line, then into a dot.
      float squeeze = (1. - high) * step(high, .999);
      glow += (ink * .5 + .6) * squeeze * exp(-pow(t.y / (.012 + high * .5), 2.)) * exp(-pow(t.x / (wide * .72 + .012), 4.)) * 1.5;
      k += glow * beam;

      // The curve of the glass: darker toward the rim, with two soft reflections.
      float rim = smoothstep(-.085, 0., g);
      k *= 1. - .62 * rim;
      float window = box(mat2(1, .06, -.05, 1) * (s - vec2(-.5, .62)) + vec2(0, .1 * s.x * s.x), vec2(.3, .17), .05);
      k += .035 * smoothstep(.09, -.04, window) * (1. - .5 * step(abs(s.x + .5), .012));
      k += .1 * smoothstep(.03, .008, abs(g + .032)) * smoothstep(.1, .95, dot(normalize(s + 1e-4), normalize(vec2(-.55, 1)))) ;
      k += .05 * smoothstep(.025, .006, abs(g + .026)) * smoothstep(.55, 1., dot(normalize(s + 1e-4), normalize(vec2(.6, -1))));
      c = mix(c, k, in_glass);
    }
  }
  c += (hash(gl_FragCoord.xy) - .5) * .012 * shell;
  a = mix(a, 1., shell);
  color = vec4(clamp(c, 0., 1.) * shell, a);
}`

type RGB = [number, number, number]

function rgb(color: string): RGB {
  const c = document.createElement("canvas").getContext("2d")
  if (!c) return [0.5, 0.5, 0.5]
  c.fillStyle = color
  c.fillRect(0, 0, 1, 1)
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data
  return [r / 255, g / 255, b / 255]
}

/** Sets the words as large as they fit, on one to four lines. Returns where the caret goes. */
function typeset(c: CanvasRenderingContext2D, text: string, caret: number | null, fontFamily: string) {
  const { w, h } = TEX
  c.fillStyle = "#000"
  c.fillRect(0, 0, w, h)
  c.font = `italic 700 100px ${fontFamily}`
  const measure = (s: string) => c.measureText(s).width
  const words = text.match(/\S+\s*|\s+/g) ?? [""]
  let best = { size: 0, lines: [""] }
  for (let count = 1; count <= Math.min(4, words.length); count++) {
    // Narrowest width that holds the words on this many lines.
    let lines: string[] = []
    let limit = Math.max(...words.map((x) => measure(x.trimEnd())), measure(text) / count)
    for (let i = 0; i < 40; i++, limit *= 1.05) {
      lines = [""]
      for (const word of words) {
        const last = lines[lines.length - 1]
        if (last && measure((last + word).trimEnd()) > limit) lines.push(word)
        else lines[lines.length - 1] += word
      }
      if (lines.length <= count) break
    }
    const width = Math.max(1, ...lines.map((x) => measure(x)))
    const size = Math.min((w * 0.8 * 100) / width, (h * 0.78) / lines.length / 1.02, h * 0.5)
    if (size > best.size) best = { size, lines }
  }
  const { size, lines } = best
  c.font = `italic 700 ${size}px ${fontFamily}`
  c.textBaseline = "alphabetic"
  c.fillStyle = "#fff"
  const step = size * 1.02
  const top = h / 2 - (step * lines.length) / 2 + size * 0.83
  let from = 0
  lines.forEach((line, i) => {
    const shown = line.trimEnd()
    const x = (w - measure(caret === null ? shown : line)) / 2
    const y = top + i * step
    c.fillText(line, x, y)
    const last = i === lines.length - 1
    if (caret !== null && caret >= from && (last ? caret <= from + line.length : caret < from + line.length)) {
      const at = Math.min(w * 0.93, x + measure(line.slice(0, caret - from)) + size * 0.04)
      const tall = text ? size : h * 0.26
      c.fillRect(at, y - tall * 0.78, Math.max(6, tall * 0.045), tall * 0.98)
    }
    from += line.length
  })
}

type Screen = {
  text: (text: string, caret: number | null, fontFamily: string) => void
  look: (plastic: string, glass: string, ink: string) => void
  power: (on: boolean) => void
  press: (down: boolean) => void
  stop: () => void
}

function start(canvas: HTMLCanvasElement, box: HTMLElement, still: boolean): Screen | null {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false })
  const paper = document.createElement("canvas")
  paper.width = TEX.w
  paper.height = TEX.h
  const c = paper.getContext("2d")
  if (!gl || !c) return null
  const program = (fragment: string) => {
    const made = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)
      if (!shader) return null
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(made, shader)
    }
    gl.bindAttribLocation(made, 0, "p")
    gl.linkProgram(made)
    return gl.getProgramParameter(made, gl.LINK_STATUS) ? made : null
  }
  const glow = program(AFTERGLOW)
  const draw = program(MONITOR)
  if (!glow || !draw) return null
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const texture = (mips: boolean) => {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TEX.w, TEX.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  const words = texture(false)
  const tubes = [0, 1].map(() => {
    const t = texture(true)
    const frame = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
    return { t, frame }
  })
  const uniform = (p: WebGLProgram, name: string) => gl.getUniformLocation(p, name)

  let [plastic, glass, ink]: RGB[] = [[0.8, 0.78, 0.7], [0.12, 0.12, 0.12], [0.3, 0.7, 1]]
  let shown: RGB | null = null
  let [raf, last, flip, seed, reseed, visible] = [0, 0, 0, 1, 0, true]
  let [on, turned, down, pressed, w, h] = [true, -1e4, 0, 0, 0, 0]

  const frame = (now: number) => {
    raf = 0
    if (!w) return
    const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0.016
    last = now
    // The rows settle for a while, then a few others slip.
    if (now > reseed) {
      seed = (seed * 7.13 + 1.7) % 97
      reseed = now + 700 + ((seed * 311) % 1900)
    }
    shown = shown ? (shown.map((v, i) => v + (ink[i] - v) * (still ? 1 : 1 - Math.exp(-dt * 16))) as RGB) : ink
    pressed += (down - pressed) * (1 - Math.exp(-dt * 38))
    const t = Math.max(0, (now - turned) / 1000)
    const ease = (from: number, to: number) => {
      const k = Math.min(1, Math.max(0, (t - from) / (to - from)))
      return k * k * (3 - 2 * k)
    }
    // Off: picture to line in 0.13 s, line to dot in 0.16 s, and the dot lingers. On: the other way round.
    const high = on ? 0.004 + 0.996 * ease(0.16, 0.34) : 1 - 0.996 * ease(0, 0.13)
    const wide = on ? 0.02 + 0.98 * ease(0, 0.18) : 1 - 0.985 * ease(0.11, 0.27)
    const beam = on ? ease(0, 0.08) * (1 + 0.6 * ease(0.16, 0.3) * (1 - ease(0.34, 0.95))) : 1 - ease(0.26, 0.75)

    const old = tubes[flip]
    const next = tubes[(flip = 1 - flip)]
    gl.useProgram(glow)
    gl.bindFramebuffer(gl.FRAMEBUFFER, next.frame)
    gl.viewport(0, 0, TEX.w, TEX.h)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, words)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, old.t)
    gl.uniform1i(uniform(glow, "text"), 0)
    gl.uniform1i(uniform(glow, "last"), 1)
    gl.uniform1f(uniform(glow, "keep"), Math.exp(-dt * 8))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindTexture(gl.TEXTURE_2D, next.t)
    gl.generateMipmap(gl.TEXTURE_2D)

    gl.useProgram(draw)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, w, h)
    gl.uniform1i(uniform(draw, "tube"), 1)
    gl.uniform3f(uniform(draw, "plastic"), ...plastic)
    gl.uniform3f(uniform(draw, "glass"), ...glass)
    gl.uniform3f(uniform(draw, "ink"), ...shown)
    gl.uniform2f(uniform(draw, "span"), 2 + ROOM * 2, 2 * TALL + ROOM * 2)
    const values = { time: still ? 0 : (now / 1000) % 600, beam, wide, high, press: pressed, seed, pixel: (2 + ROOM * 2) / w }
    for (const [name, v] of Object.entries(values)) gl.uniform1f(uniform(draw, name), v)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    // A picture is always a little alive. Switched off, or with less motion, it can rest.
    const busy = t < 1 || Math.abs(down - pressed) > 0.01 || shown.some((v, i) => Math.abs(v - ink[i]) > 0.004) || now < wokenUntil
    if (visible && (busy || (on && !still))) raf = requestAnimationFrame(frame)
    else last = 0
  }
  let wokenUntil = 0
  const wake = () => {
    wokenUntil = performance.now() + 900
    if (!raf) raf = requestAnimationFrame(frame)
  }
  const size = new ResizeObserver(() => {
    const k = Math.min(2.5, devicePixelRatio || 1)
    const r = canvas.clientWidth
    if (!r) return
    canvas.width = w = Math.round(r * k)
    canvas.height = h = Math.round(canvas.clientHeight * k)
    wake()
  })
  size.observe(box)
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) wake()
  })
  seen.observe(box)

  return {
    text(text, caret, fontFamily) {
      typeset(c, text, caret, fontFamily)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, words)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paper)
      reseed = 0
      wake()
    },
    look(p, g, i) {
      ;[plastic, glass, ink] = [rgb(p), rgb(g), rgb(i)]
      wake()
    },
    power(next) {
      if (next === on) return
      on = next
      turned = still ? -1e4 : performance.now()
      wake()
    },
    press(next) {
      down = next ? 1 : 0
      wake()
    },
    stop() {
      cancelAnimationFrame(raf)
      size.disconnect()
      seen.disconnect()
      for (const t of [words, ...tubes.map((x) => x.t)]) gl.deleteTexture(t)
      for (const t of tubes) gl.deleteFramebuffer(t.frame)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(glow)
      gl.deleteProgram(draw)
    },
  }
}

const place = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` })

/** A beige monitor you type into. The letters glow, bend with the glass and linger when erased. */
export function RetroMonitor({
  value,
  defaultValue = "",
  onValueChange,
  phosphors = PHOSPHORS,
  color,
  onColorChange,
  on,
  onPowerChange,
  caseColor = "#cdc7ae",
  glassColor = "#262626",
  maxLength = 28,
  fontFamily = 'Rockwell, "Roboto Slab", Georgia, serif',
  label = "Type on the screen",
  className,
}: RetroMonitorProps) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const screen = useRef<Screen | null>(null)
  const [ownText, setOwnText] = useState(defaultValue)
  const [ownColor, setOwnColor] = useState(phosphors[0] ?? PHOSPHORS[0])
  const [ownOn, setOwnOn] = useState(true)
  const [caret, setCaret] = useState<number | null>(null)
  const [blink, setBlink] = useState(true)
  const [plain, setPlain] = useState(false)
  const text = value ?? ownText
  const ink = color ?? ownColor
  const power = on ?? ownOn

  useEffect(() => {
    if (!canvas.current || !root.current) return
    screen.current = start(canvas.current, root.current, matchMedia("(prefers-reduced-motion: reduce)").matches)
    if (!screen.current) queueMicrotask(() => setPlain(true))
    return () => {
      screen.current?.stop()
      screen.current = null
    }
  }, [])
  useEffect(() => screen.current?.look(caseColor, glassColor, ink), [caseColor, glassColor, ink])
  useEffect(() => screen.current?.power(power), [power])
  useEffect(() => {
    const cursor = caret !== null && blink ? Math.min(caret, text.length) : null
    screen.current?.text(text, cursor, fontFamily)
  }, [text, caret, blink, fontFamily])

  // The caret blinks, and stays lit while you type.
  const typing = caret !== null
  useEffect(() => {
    if (!typing) return
    const timer = setInterval(() => setBlink((b) => !b), 530)
    return () => clearInterval(timer)
  }, [typing, text, caret])

  const follow = () => {
    setBlink(true)
    setCaret(input.current?.selectionStart ?? text.length)
  }
  const type = (next: string) => {
    setOwnText(next)
    onValueChange?.(next)
  }
  const pick = (next: string) => {
    setOwnColor(next)
    onColorChange?.(next)
  }
  const toggle = () => {
    setOwnOn(!power)
    onPowerChange?.(!power)
    if (power) input.current?.blur()
  }

  return (
    <div className={cn("flex w-full flex-col items-center gap-2.5 select-none", className)}>
      {phosphors.length > 0 && (
        <div role="radiogroup" aria-label="Phosphor" className="flex">
          {phosphors.map((dot, i) => {
            const active = dot.toLowerCase() === ink.toLowerCase()
            return (
              <button
                key={dot}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={`Phosphor ${i + 1}`}
                tabIndex={active || (i === 0 && !phosphors.some((p) => p.toLowerCase() === ink.toLowerCase())) ? 0 : -1}
                onKeyDown={(e) => {
                  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
                  if (!by) return
                  e.preventDefault()
                  const next = (i + by + phosphors.length) % phosphors.length
                  pick(phosphors[next])
                  const dots = e.currentTarget.parentElement?.children
                  ;(dots?.[next] as HTMLElement | undefined)?.focus()
                }}
                onClick={() => pick(dot)}
                className="group grid size-6 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-foreground"
              >
                <span
                  className="size-3 rounded-full transition-[scale,box-shadow] duration-200 group-hover:scale-115 group-active:scale-90"
                  style={{ backgroundColor: dot, boxShadow: active ? `0 0 0 2px var(--background), 0 0 0 3.5px color-mix(in srgb, ${dot} 65%, transparent)` : "0 0 0 0 transparent" }}
                />
              </button>
            )
          })}
        </div>
      )}
      {/* The whole case takes the press: anywhere but the button puts you on the screen. */}
      <div ref={root} onClick={(e) => e.target === root.current && input.current?.focus()} className="relative w-full" style={{ aspectRatio: `1 / ${TALL}` }}>
        <canvas
          ref={canvas}
          aria-hidden
          className="pointer-events-none absolute max-w-none"
          style={plain ? { inset: 0, width: "100%", height: "100%", borderRadius: "11%", backgroundColor: caseColor } : { ...place((-ROOM / 2) * 100, (-ROOM / (2 * TALL)) * 100, (1 + ROOM) * 100, (1 + ROOM / TALL) * 100), translate: "0 0" }}
        />
        <input
          ref={input}
          aria-label={label}
          value={text}
          maxLength={maxLength}
          disabled={!power}
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          onChange={(e) => {
            type(e.target.value)
            setCaret(e.target.selectionStart ?? e.target.value.length)
            setBlink(true)
          }}
          onFocus={follow}
          onSelect={follow}
          onBlur={() => setCaret(null)}
          className={cn("absolute cursor-text rounded-[16%/20%] border-0 text-center outline-none", plain ? "text-2xl font-bold italic" : "text-transparent caret-transparent opacity-0 selection:bg-transparent")}
          style={{ ...place(11, 13.5, 78, 72), ...(plain ? { backgroundColor: glassColor, color: ink, fontFamily } : null) }}
        />
        <button
          type="button"
          aria-label="Power"
          aria-pressed={power}
          onClick={toggle}
          onPointerDown={() => screen.current?.press(true)}
          onPointerUp={() => screen.current?.press(false)}
          onPointerLeave={() => screen.current?.press(false)}
          onKeyDown={(e) => (e.key === " " || e.key === "Enter") && screen.current?.press(true)}
          onKeyUp={() => screen.current?.press(false)}
          onBlur={() => screen.current?.press(false)}
          className="absolute cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-foreground"
          style={place(81, 88.5, 12, 11)}
        />
      </div>
    </div>
  )
}
