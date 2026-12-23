"use client"

import { useEffect, useState } from "react"
import { CalendarDays, CreditCard, MessageCircle, type LucideIcon } from "lucide-react"
import { NotificationStack, type NotificationStackProps, type StackNotification } from "./notification-stack"

const tile = (Icon: LucideIcon, light: string, main: string, deep: string) => (
  <span
    className="grid size-12 place-items-center rounded-2xl"
    style={{ color: "#fff", background: `radial-gradient(80% 80% at 20% 8%, ${light} 0, transparent 70%), radial-gradient(80% 80% at 90% 100%, ${deep} 0, transparent 72%), ${main}` }}
  >
    <Icon aria-hidden className="size-6" strokeWidth={2.2} />
  </span>
)

const NOTIFICATIONS: StackNotification[] = [
  { id: "message", app: "Messages", title: "Maya Chen", body: "Dinner on Friday? I found a place", icon: tile(MessageCircle, "#a8f59a", "#34c759", "#0a9d5c") },
  { id: "calendar", app: "Calendar", title: "Design review", body: "Starts in ten minutes, room 4B", icon: tile(CalendarDays, "#ffb59a", "#ff5a4f", "#f0246e") },
  { id: "wallet", app: "Wallet", title: "Paid $4.50", body: "Blue Door Coffee, just now", icon: tile(CreditCard, "#8be8ff", "#2f8fff", "#5636ff") },
]

/** Fans out and gathers by itself until you press; after that hover, tap, swipe and the keyboard are yours. */
export default function Demo({ stagger, cardColor }: Pick<NotificationStackProps, "stagger" | "cardColor">) {
  const [open, setOpen] = useState(false)
  const [touched, setTouched] = useState(false)
  const [round, setRound] = useState(0)
  const [left, setLeft] = useState(NOTIFICATIONS.length)

  useEffect(() => {
    if (touched) return
    const timer = setTimeout(() => setOpen(!open), open ? 1250 : 800)
    return () => clearTimeout(timer)
  }, [open, touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  // Everything thrown away: deal a fresh pile.
  useEffect(() => {
    if (left > 0) return
    const timer = setTimeout(() => {
      setRound((n) => n + 1)
      setLeft(NOTIFICATIONS.length)
    }, 1200)
    return () => clearTimeout(timer)
  }, [left])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <NotificationStack
        key={round}
        notifications={NOTIFICATIONS}
        open={touched ? undefined : open}
        stagger={stagger}
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        cardColor={cardColor?.toLowerCase() === "#262626" ? undefined : cardColor}
        onDismiss={() => setLeft((n) => n - 1)}
      />
    </div>
  )
}
