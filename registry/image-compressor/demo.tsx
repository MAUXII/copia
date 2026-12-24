"use client"

import { useState } from "react"
import { ImageCompressor, type ImageCompressorProps } from "./image-compressor"

/** Packs a picture by itself until you press something. Your own files work too: they never leave the page. */
export default function Demo(props: Pick<ImageCompressorProps, "format" | "wrinkles" | "bodyColor" | "knobColor" | "buttonColor" | "heatColor" | "screenColor">) {
  const [own, setOwn] = useState(false)
  return (
    <div
      className="grid min-h-80 flex-1 place-items-center overflow-clip [@media(min-height:520px)]:pt-8 [@media(min-height:520px)]:pb-28"
      onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
      onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}
    >
      <ImageCompressor {...props} sample="/demo/image-compressor/portrait.webp" autoPlay={!own} className="text-[min(1.9vw,5.1px)] max-[700px]:[@media(min-height:520px)]:text-[min(1.9vw,9.5px)] min-[701px]:[@media(min-height:520px)]:text-[min(.98vw,(100vh-144px)/60,12px)]" />
    </div>
  )
}
