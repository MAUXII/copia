"use client"

import { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

export type DrumPhoto = { src: string; alt: string }

export type PhotoDrumProps = {
  /** Six to twelve work best. */
  photos: DrumPhoto[]
  /** Space between photos, in degrees. */
  gap?: number
  /** Turns a minute while nobody touches it. */
  speed?: number
  /** How far you look from below, in degrees. */
  tilt?: number
  /** How dark the inside is, 0 to 1. */
  shade?: number
  /** Runs with the photo in front. */
  onChange?: (index: number) => void
  className?: string
}

const VERTEX = `varying vec2 v;varying float side;void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.);side=normalize(normalMatrix*normal).z;gl_Position=projectionMatrix*p;}`
const FRAGMENT = `uniform sampler2D map;uniform float ratio,want,shade,on;varying vec2 v;varying float side;
void main(){
  vec2 u=gl_FrontFacing?v:vec2(1.-v.x,v.y);
  // Round corners, cut with a soft edge of one pixel.
  vec2 q=abs(v-.5)*vec2(want,1.);vec2 b=vec2(want,1.)*.5-.055;
  float d=length(max(q-b,0.))-.055;
  float a=1.-smoothstep(-fwidth(d),fwidth(d)*.4,d);
  if(a<.02)discard;
  vec2 c=u-.5;if(ratio>want)c.x*=want/ratio;else c.y*=ratio/want;
  vec3 o=texture2D(map,c+.5).rgb;
  o*=gl_FrontFacing?mix(.72,1.,smoothstep(.1,.85,abs(side))):1.-shade;
  gl_FragColor=vec4(o,a*on);
  #include <colorspace_fragment>
}`

/** Photos on the outside of a drum. Turn it with your hand, let go, and it runs out and stops with a photo in front. */
export function PhotoDrum({ photos, gap = 3.2, speed = 1.6, tilt = 21, shade = 0.55, onChange, className }: PhotoDrumProps) {
  const root = useRef<HTMLDivElement>(null)
  const look = useRef({ speed, tilt, shade })
  const change = useRef(onChange)
  const turn = useRef<(by: number) => void>(() => {})
  const [front, setFront] = useState(0)
  useEffect(() => {
    look.current = { speed, tilt, shade }
    change.current = onChange
  }, [speed, tilt, shade, onChange])

  useEffect(() => {
    const el = root.current
    if (!el) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      return
    }
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    renderer.domElement.className = "absolute inset-0 size-full"
    renderer.domElement.setAttribute("aria-hidden", "true")
    el.prepend(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50)
    const n = photos.length
    const slice = (Math.PI * 2) / n
    const wide = slice - (gap * Math.PI) / 180
    const R = 1.62
    // One part of the drum, bent in the geometry itself, so the pointer can find it too.
    const panel = new THREE.PlaneGeometry(1, 1, 28, 1)
    const p = panel.attributes.position
    const normal = panel.attributes.normal
    const tall = (R * wide) / 1.02
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i) * wide
      p.setXYZ(i, Math.sin(a) * R, p.getY(i) * tall, Math.cos(a) * R)
      normal.setXYZ(i, Math.sin(a), 0, Math.cos(a))
    }
    panel.computeBoundingSphere()
    const drum = new THREE.Group()
    scene.add(drum)
    const loader = new THREE.TextureLoader()
    const maps: THREE.Texture[] = []
    const parts = photos.map((photo, i) => {
      const u = { map: { value: null as THREE.Texture | null }, ratio: { value: 1 }, want: { value: 1.02 }, shade: { value: shade }, on: { value: 0 } }
      const mesh = new THREE.Mesh(panel, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: u, side: THREE.DoubleSide, transparent: true }))
      mesh.rotation.y = i * slice
      mesh.userData.index = i
      drum.add(mesh)
      maps.push(
        loader.load(photo.src, (t) => {
          t.colorSpace = THREE.SRGBColorSpace
          t.anisotropy = 8
          u.map.value = t
          u.ratio.value = t.image.width / t.image.height
          mesh.userData.here = true
        }),
      )
      return { mesh, u, up: 0 }
    })
    const ray = new THREE.Raycaster()
    const mouse = { x: 0, y: 0, over: -1, inside: false }
    let spin = 0
    let v = 0
    let goal: number | null = null
    let hold: { x: number; spin: number; moved: boolean; t: number } | null = null
    let rest = 0
    let lean = 0
    let shown = -1
    let frame = 0
    let last = 0
    let seen = true
    const find = () => {
      ray.setFromCamera(new THREE.Vector2(mouse.x, mouse.y), camera)
      return ray.intersectObjects(drum.children)[0]?.object.userData.index ?? -1
    }
    const size = () => {
      const [w, h] = [el.clientWidth || 1, el.clientHeight || 1]
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const paint = (time: number) => {
      frame = requestAnimationFrame(paint)
      const dt = last ? Math.min(0.04, (time - last) / 1000) : 1 / 60
      last = time
      if (!seen) return
      const { speed, tilt, shade } = look.current
      if (!hold) {
        if (goal !== null) {
          // Spring to the photo that was asked for.
          v += ((goal - spin) * 60 - v * 14) * dt
          if (Math.abs(goal - spin) < 0.001 && Math.abs(v) < 0.01) goal = null
        } else if (Math.abs(v) > 0.55) v *= Math.exp(-dt * 1.5)
        else if (time < rest) {
          // Running out: the nearest photo pulls the drum to the front.
          goal = Math.round((spin + v * 0.25) / slice) * slice
        } else if (!calm && mouse.over < 0) v += ((-speed * Math.PI * 2) / 60 - v) * Math.min(1, dt * 1.6)
        else v *= Math.exp(-dt * 5)
        spin += v * dt
      }
      drum.rotation.y = spin
      lean += ((mouse.inside ? mouse.y * 5 : 0) - lean) * Math.min(1, dt * 4)
      const angle = ((tilt - lean) * Math.PI) / 180
      // The drum always fits, in a wide box and in a tall one.
      const far = Math.max(5.6, 6.9 / camera.aspect)
      camera.position.set(0, -Math.sin(angle) * far, Math.cos(angle) * far)
      camera.lookAt(0, 0, 0)
      mouse.over = mouse.inside && !hold ? find() : -1
      parts.forEach((part, i) => {
        part.up += ((mouse.over === i ? 0.09 : 0) - part.up) * Math.min(1, dt * 10)
        part.mesh.position.y = part.up
        part.u.shade.value = shade
        part.u.on.value += ((part.mesh.userData.here ? 1 : 0) - part.u.on.value) * Math.min(1, dt * 6)
        part.mesh.renderOrder = Math.round(Math.cos(i * slice + spin) * 100)
      })
      const now = ((Math.round(-spin / slice) % n) + n) % n
      if (now !== shown) {
        shown = now
        setFront(now)
        change.current?.(now)
      }
      renderer.render(scene, camera)
    }
    const at = (e: PointerEvent) => {
      const box = el.getBoundingClientRect()
      mouse.x = ((e.clientX - box.left) / box.width) * 2 - 1
      mouse.y = -(((e.clientY - box.top) / box.height) * 2 - 1)
      mouse.inside = e.pointerType === "mouse"
    }
    const down = (e: PointerEvent) => {
      if (e.button) return
      at(e)
      el.setPointerCapture(e.pointerId)
      goal = null
      v = 0
      hold = { x: e.clientX, spin, moved: false, t: performance.now() }
    }
    const move = (e: PointerEvent) => {
      at(e)
      if (!hold) return
      const to = hold.spin + ((e.clientX - hold.x) / el.clientWidth) * 3.4 * Math.max(1, camera.aspect * 0.8)
      const t = performance.now()
      if (Math.abs(e.clientX - hold.x) > 4) hold.moved = true
      if (t > hold.t) v = v * 0.55 + ((to - spin) / ((t - hold.t) / 1000)) * 0.45
      hold.t = t
      spin = to
    }
    const up = () => {
      if (!hold) return
      const { moved, t } = hold
      hold = null
      rest = performance.now() + 4000
      if (performance.now() - t > 90) v = 0
      v = Math.max(-9, Math.min(9, v))
      if (moved) return
      // A press brings that photo to the front, by the short way.
      const i = find()
      if (i < 0) return
      const to = -i * slice
      goal = to + Math.round((spin - to) / (Math.PI * 2)) * Math.PI * 2
    }
    const leave = () => (mouse.inside = false)
    turn.current = (by) => {
      goal = (Math.round((goal ?? spin) / slice) - by) * slice
      rest = performance.now() + 4000
    }
    el.addEventListener("pointerdown", down)
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerup", up)
    el.addEventListener("pointercancel", up)
    el.addEventListener("pointerleave", leave)
    const observer = new ResizeObserver(size)
    observer.observe(el)
    const watch = new IntersectionObserver(([entry]) => (seen = entry.isIntersecting))
    watch.observe(el)
    frame = requestAnimationFrame(paint)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      watch.disconnect()
      el.removeEventListener("pointerdown", down)
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerup", up)
      el.removeEventListener("pointercancel", up)
      el.removeEventListener("pointerleave", leave)
      maps.forEach((m) => m.dispose())
      parts.forEach((part) => part.mesh.material.dispose())
      panel.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- shade is read from look on every frame
  }, [photos, gap])
  return (
    <div
      ref={root}
      role="group"
      aria-roledescription="carousel"
      aria-label={photos[front]?.alt}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return
        e.preventDefault()
        turn.current(e.key === "ArrowRight" ? 1 : -1)
      }}
      className={cn("relative h-full w-full cursor-grab touch-pan-y overflow-hidden rounded-2xl outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing", className)}
    >
      <span aria-live="polite" className="sr-only">{photos[front]?.alt}</span>
    </div>
  )
}
