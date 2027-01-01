"use client"

/* eslint-disable @next/next/no-img-element */
import { LayoutGrid, Presentation, SquareKanban, TableProperties } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { ViewPicker, type ViewPickerProps } from "./view-picker"

const views = [
  { id: "list", label: "List", icon: <TableProperties /> },
  { id: "grid", label: "Grid", icon: <LayoutGrid /> },
  { id: "kanban", label: "Kanban", icon: <SquareKanban /> },
  { id: "canvas", label: "Canvas", icon: <Presentation /> },
]
const TOUR = [["canvas"], ["kanban", "canvas"], ["grid", "kanban", "canvas"], ["list", "grid", "kanban", "canvas"], ["list", "kanban", "canvas"], ["kanban", "canvas"]]

export default function ViewPickerDemo(props: Partial<ViewPickerProps>) {
  const [shown, setShown] = useState(TOUR[1])
  const [view, setView] = useState("canvas")
  const hands = useRef(false)
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 1
    const timer = setInterval(() => !hands.current && setShown(TOUR[++step % TOUR.length]), 850)
    return () => clearInterval(timer)
  }, [])
  return (
    <div onPointerDownCapture={() => (hands.current = true)} onKeyDownCapture={() => (hands.current = true)} className="grid flex-1 place-items-center p-5">
      <div className="relative flex h-[min(420px,calc(100svh-40px))] w-full max-w-[560px] items-end justify-end overflow-hidden rounded-3xl p-[clamp(20px,7%,44px)]">
        <img src="https://image.tmdb.org/t/p/w1280/uUVQCwBsWdQDMssXv1TRvYKnXgS.jpg" alt="" className="absolute inset-0 size-full object-cover" />
        <ViewPicker views={views} defaultOpen onAdd={() => {}} {...props} shown={shown} onShownChange={setShown} value={view} onValueChange={setView} />
      </div>
    </div>
  )
}
