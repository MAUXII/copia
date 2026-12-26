"use client"

import { useEffect, useState } from "react"
import { AiView, type AiViewProps, type Reader } from "./ai-view"

const PAGE = `# Send your first letter

You need a key and an address. Both are in your [settings](#settings). A letter takes about **two seconds** to leave.

## Before you begin

- Make a key that can only send
- Confirm the address you write from
- Read [the limits](#limits) once

## Limits

| Plan | Letters a day | Files |
| --- | --- | --- |
| Free | 100 | 5 MB |
| Studio | 10,000 | 25 MB |

\`\`\`bash
post /letters --to mei@harbor.example
\`\`\``

export default function AiViewDemo(props: Partial<AiViewProps>) {
  const [own, setOwn] = useState(false)
  const [reader, setReader] = useState<Reader>("human")
  useEffect(() => {
    if (own) return
    const timer = setTimeout(() => setReader(reader === "human" ? "machine" : "human"), 2700)
    return () => clearTimeout(timer)
  }, [own, reader])
  return (
    <div className="relative flex min-h-80 flex-1 justify-center overflow-hidden px-6 py-6 [@media(min-height:520px)]:items-center" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <AiView markdown={PAGE} {...props} value={reader} onValueChange={setReader} className="max-w-[560px]" />
    </div>
  )
}
