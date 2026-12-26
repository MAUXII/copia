"use client"

import { BookOpen, BriefcaseBusiness, House, Info } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { SplitNav, type SplitNavProps } from "./split-nav"

const items = [
  { id: "home", label: "Home", icon: <House /> },
  { id: "changelog", label: "Changelog", icon: <BookOpen /> },
  { id: "career", label: "Career", icon: <BriefcaseBusiness /> },
  { id: "about", label: "About", icon: <Info /> },
]
const TOUR = ["changelog", "career", "home", "about", "changelog", "home"]

export default function SplitNavDemo(props: Partial<SplitNavProps>) {
  const [page, setPage] = useState("home")
  const hands = useRef(false)
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    const timer = setInterval(() => !hands.current && setPage(TOUR[step++ % TOUR.length]), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div onPointerDown={() => (hands.current = true)} onKeyDown={() => (hands.current = true)} className="grid flex-1 place-items-center p-6">
      <SplitNav items={items} {...props} value={page} onValueChange={setPage} />
    </div>
  )
}
