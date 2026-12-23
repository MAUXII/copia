"use client"

import { useEffect, useRef, useState } from "react"
import { AppWindow, Clapperboard, Code2, FileText, Image as Photo, Layers, Music, Settings2, Trash2 } from "lucide-react"
import { StorageScan, type StorageItem, type StorageScanProps } from "./storage-scan"

const ITEMS: StorageItem[] = [
  { id: "apps", label: "Apps", size: 52.6, color: "#3b8cff", icon: <AppWindow />, note: "Two of them have not been opened this year.", paths: ["/Applications/Figma", "/Applications/Xcode", "~/Applications/Browser Apps"] },
  { id: "developer", label: "Developer", size: 36.3, color: "#30d158", icon: <Code2 />, note: "Old simulators take 17.2 GB.", paths: ["~/Code/copia/node_modules", "~/Code/notes/.next/cache", "~/Library/Developer"] },
  { id: "photos", label: "Photos", size: 58.6, color: "#f0318f", icon: <Photo />, note: "12,480 photos and 310 videos.", paths: ["~/Pictures/Library", "~/Pictures/Exports/2026"] },
  { id: "movies", label: "Movies", size: 44.1, color: "#8b5cf6", icon: <Clapperboard />, note: "Screen recordings take 24.6 GB.", paths: ["~/Movies/Screen recordings", "~/Movies/Trip, first cut"] },
  { id: "documents", label: "Documents", size: 41.7, color: "#14c8c4", icon: <FileText />, note: "Mostly PDFs from the last two years.", paths: ["~/Documents/Invoices", "~/Documents/Scans"] },
  { id: "music", label: "Music", size: 12.1, color: "#f5c400", icon: <Music />, note: "Downloads you can stream again.", paths: ["~/Music/Downloads"] },
  { id: "system", label: "System", size: 34.2, color: "#a7adb5", icon: <Settings2 />, note: "Logs, snapshots and swap. The system manages these.", paths: ["/private/var/log", "/private/var/vm"] },
  {
    id: "caches",
    label: "Caches",
    size: 46.8,
    color: "#ff8a1f",
    icon: <Layers />,
    note: "Apps rebuild these when they need them.",
    paths: ["~/Library/Caches/pnpm", "~/Library/Caches/Browser", "~/Library/Caches/Previews"],
    clear: { message: "Caches are using 46.8 GB. Apps rebuild them.", action: "Clear caches", busy: "Clearing caches", leaves: 1.2 },
  },
  {
    id: "trash",
    label: "Trash",
    size: 31.4,
    color: "#ff3b45",
    icon: <Trash2 />,
    note: "Things you have already deleted.",
    paths: ["~/.Trash/Screen recording.mov", "~/.Trash/old-backup.zip"],
    clear: { message: "The Trash is holding 31.4 GB you already deleted.", action: "Empty Trash", busy: "Emptying the Trash" },
  },
]

/** Scans, then clears the caches by itself unless you press something first. */
export default function Demo(props: Pick<StorageScanProps, "scanTime" | "doneColor">) {
  const root = useRef<HTMLDivElement>(null)
  const [scans, setScans] = useState(0)
  const own = useRef(false)

  useEffect(() => {
    const stop = (e: Event) => {
      if (e.isTrusted) own.current = true
    }
    addEventListener("pointerdown", stop, true)
    addEventListener("keydown", stop, true)
    return () => {
      removeEventListener("pointerdown", stop, true)
      removeEventListener("keydown", stop, true)
    }
  }, [])
  useEffect(() => {
    if (scans !== 1) return
    const timer = setTimeout(() => {
      if (!own.current) [...(root.current?.querySelectorAll("button") ?? [])].find((b) => b.textContent === "Clear caches")?.click()
    }, 900)
    return () => clearTimeout(timer)
  }, [scans])

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <StorageScan items={ITEMS} capacity={512} scanTime={2.2} {...props} onScanned={() => setScans((n) => n + 1)} />
    </div>
  )
}
