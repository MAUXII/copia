"use client"

import { useEffect, useState } from "react"
import { FollowAvatar, type FollowAvatarProps } from "./follow-avatar"

const mesh = (light: string, main: string, deep: string, turn = "12% 10%") =>
  `radial-gradient(70% 70% at ${turn}, ${light} 0, transparent 70%), radial-gradient(75% 75% at 88% 96%, ${deep} 0, transparent 72%), ${main}`

const FACES = [
  mesh("#8be8ff", "#2f8fff", "#5636ff"),
  mesh("#ffe0ae", "#ff8765", "#ff3d88", "80% 6%"),
  mesh("#f4ff8a", "#86e53a", "#1cb46a"),
]

/** Follows and unfollows by itself until you press the button. */
export default function Demo({
  buttonColor,
  buttonTextColor,
}: Pick<FollowAvatarProps, "buttonColor" | "buttonTextColor">) {
  const [following, setFollowing] = useState(false)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const toggle = (next: boolean) => {
      setFollowing(next)
      timer = setTimeout(() => toggle(!next), next ? 2400 : 1900)
    }
    timer = setTimeout(() => toggle(true), 900)
    return () => clearTimeout(timer)
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <div className="scale-[1.2]">
        <FollowAvatar
          name="Lena Ortiz"
          handle="@lena.draws"
          avatar={mesh("#ffcfee", "#b877ff", "#ff4b97", "62% 100%")}
          viewer={mesh("#fff07a", "#ffa21f", "#ff482c")}
          faces={FACES}
          followers={1298}
          // The viewer always passes the picker's value; its untouched default means "follow the theme".
          buttonColor={buttonColor?.toLowerCase() === "#fafafa" ? undefined : buttonColor}
          buttonTextColor={buttonTextColor?.toLowerCase() === "#0b0b0c" ? undefined : buttonTextColor}
          following={following}
          onFollowingChange={setFollowing}
        />
      </div>
    </div>
  )
}
