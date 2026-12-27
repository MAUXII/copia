"use client"

import { useEffect, useMemo, useState } from "react"
import { FaceCrowd, type FaceCrowdProps } from "./face-crowd"

const photos = ["greta", "noor", "ravi", "lena", "maya", "portrait-ines", "portrait-mei", "portrait-ravi", "blue-portrait", "red-portrait", "avatar", "red-hair", "turtleneck", "pop-portrait", "noir-portrait", "crimson-contemplation"]
const names = ["Greta Lind", "Noor Haddad", "Ravi Menon", "Lena Voss", "Maya Ortiz", "Ines Prado", "Mei Tanaka", "Arjun Rao", "Bea Holm", "Theo Marsh", "Kofi Mensah", "Orla Quinn", "Sam Reyes", "Dita Blum", "Vera Noir", "Ruben Sá", "Ada Moss", "Jon Pike", "Lia Costa", "Tom Vale", "Uma Shah", "Pia Berg", "Caio Reis", "Finn Oak", "Zoe Lam", "Hugo Dias", "Nia Ford", "Eli Stone"]
const tints = ["#ff8a5c", "#7a5cff", "#1f9d6b", "#e0457b", "#2f6fdd", "#c98a1b"]

export default function FaceCrowdDemo(props: Partial<FaceCrowdProps>) {
  const everybody = useMemo(
    () =>
      Array.from({ length: 38 }, (_, i) => {
        // One in six has no photo, and nobody stands twice next to himself.
        const face = i % 6 === 4 ? undefined : photos[((i - Math.floor((i + 1) / 6)) * 5) % photos.length]
        return { id: String(i), name: names[(i * 3) % names.length], src: face && `/demo/face-crowd/${face}.webp`, color: tints[Math.floor(i / 6) % tints.length] }
      }),
    [],
  )
  const [count, setCount] = useState(1)
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const timer = setTimeout(() => setCount(everybody.length))
      return () => clearTimeout(timer)
    }
    if (count >= everybody.length) return
    // Slow at first, then the word gets around.
    const timer = setTimeout(() => setCount((n) => n + 1), Math.max(70, 420 / (1 + count * 0.22)))
    return () => clearTimeout(timer)
  }, [count, everybody])
  return (
    <div className="grid flex-1 place-items-center p-6">
      <div className="aspect-square w-[min(520px,100%,calc(100svh-48px))]">
        <FaceCrowd {...props} people={everybody.slice(0, count)} />
      </div>
    </div>
  )
}
