"use client"

import { useEffect, useState } from "react"
import { OriginalStage } from "./original-stage"

/** A piece running across the page, in the theme the reader uses. */
export function OriginalHero({ origin, slug, name }: { origin: string; slug: string; name: string }) {
  const [light, setLight] = useState(false)
  useEffect(() => {
    const root = document.documentElement
    const read = () => setLight(!root.classList.contains("dark"))
    read()
    const observer = new MutationObserver(read)
    observer.observe(root, { attributes: true, attributeFilter: ["class"] })
    return () => observer.disconnect()
  }, [])
  return <OriginalStage origin={origin} slug={slug} name={name} light={light} className="h-[min(78svh,820px)]" />
}
