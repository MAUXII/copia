"use client"

import { useEffect, useRef, useState } from "react"
import { FileUpload, type FileUploadHandle, type FileUploadProps } from "./file-upload"

/** A real picture made on the spot: soft light over a deep colour. */
function picture(name: string, base: string, lights: [x: number, y: number, color: string][]) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 480
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 480, 480)
  for (const [x, y, color] of lights) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 330)
    glow.addColorStop(0, color)
    glow.addColorStop(1, `${color}00`)
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 480, 480)
  }
  return new Promise<File>((resolve) => canvas.toBlob((blob) => resolve(new File([blob!], name, { type: "image/png" }))))
}

const makeFiles = () =>
  Promise.all([
    picture("sunrise.png", "#ff6a3d", [[130, 60, "#ffd76a"], [420, 430, "#d5268a"], [40, 460, "#7a2cff"]]),
    new File([new Uint8Array(2_480_000)], "contract.pdf", { type: "application/pdf" }),
  ])

type DemoProps = Pick<FileUploadProps, "multiple" | "uploadDelay" | "simulateFailure" | "color" | "fillColor" | "successColor" | "errorColor">

/** Drops one file after another until you press; then the zone is yours. */
export default function Demo({ uploadDelay = 1200, color, fillColor, ...props }: DemoProps) {
  const zone = useRef<FileUploadHandle>(null)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    let alive = true
    makeFiles().then((files) => {
      const play = (i: number) => {
        zone.current?.add([files[i % files.length]])
        timer = setTimeout(() => {
          zone.current?.clear()
          timer = setTimeout(() => play(i + 1), 320)
        }, uploadDelay + 850)
      }
      if (alive) timer = setTimeout(() => play(0), 350)
    })
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [touched, uploadDelay])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel", "dragenter"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  // The viewer always passes the pickers' values; an untouched default means "follow the theme".
  const own = (value: string | undefined, untouched: string) => (value?.toLowerCase() === untouched ? undefined : value)

  return (
    <div className="grid flex-1 place-items-center p-6">
      <FileUpload
        ref={zone}
        uploadDelay={uploadDelay}
        color={own(color, "#262626")}
        fillColor={own(fillColor, "#fafafa")}
        {...props}
      />
    </div>
  )
}
