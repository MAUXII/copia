"use client"

import { useEffect, useRef, useState } from "react"
import { Coffee, PiggyBank, Plane } from "lucide-react"
import { LeatherWallet, type LeatherWalletProps, type WalletCard } from "./leather-wallet"

const CARDS: WalletCard[] = [
  {
    id: "savings",
    name: "Savings",
    digits: "0209",
    balance: "$48,210.00",
    color: "#00573f",
    icon: <PiggyBank />,
    activity: [
      { label: "Rent from the attic room", amount: "+$640.00" },
      { label: "Interest", amount: "+$92.14" },
      { label: "New roof", amount: "−$3,800.00" },
    ],
  },
  {
    id: "travel",
    name: "Travel",
    digits: "1945",
    balance: "$6,120.50",
    color: "#0a7bd0",
    icon: <Plane />,
    activity: [
      { label: "Night train to Lisbon", amount: "−$118.00" },
      { label: "Casa Azul, 2 nights", amount: "−$204.50" },
      { label: "Top up", amount: "+$500.00" },
    ],
  },
  {
    id: "everyday",
    name: "Everyday",
    digits: "9999",
    balance: "$1,284.75",
    color: "#f64a00",
    icon: <Coffee />,
    activity: [
      { label: "Corner bakery", amount: "−$7.20" },
      { label: "Phone plan", amount: "−$19.00" },
      { label: "Lena, for the cinema", amount: "+$12.50" },
    ],
  },
]

const BRAND = (
  <>
    <svg viewBox="0 0 24 24" className="size-[1.25em]" fill="currentColor">
      <path d="M3 4h6v7h6V4h6v16h-6v-4H9v4H3z" />
    </svg>
    Holm
  </>
)

/** Takes the cards out one by one until you take over. */
export default function Demo(props: Pick<LeatherWalletProps, "peek" | "grain" | "leatherColor" | "stitchColor" | "textColor">) {
  const box = useRef<HTMLDivElement>(null)
  const [own, setOwn] = useState(false)
  const [card, setCard] = useState<string | null>(null)
  useEffect(() => {
    if (own) return
    const timers: ReturnType<typeof setTimeout>[] = []
    const log = () => box.current?.querySelector("[data-card=savings]")?.parentElement?.querySelector<HTMLButtonElement>("[data-activity][aria-pressed=false]")?.click()
    const play = () => {
      const plan: [number, () => void][] = [
        [1300, () => setCard("savings")],
        [2300, log],
        [4500, () => setCard(null)],
        [5400, () => setCard("travel")],
        [7600, () => setCard("everyday")],
        [9800, () => setCard(null)],
        [10600, play],
      ]
      plan.forEach(([ms, act]) => timers.push(setTimeout(act, ms)))
    }
    play()
    return () => timers.forEach(clearTimeout)
  }, [own])
  return (
    <div ref={box} className="relative min-h-80 flex-1 overflow-clip" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <div className="absolute inset-x-4 inset-y-3 min-[700px]:inset-y-8 [@media(min-height:520px)]:bottom-24">
        <LeatherWallet {...props} cards={CARDS} brand={BRAND} value={card} onValueChange={setCard} />
      </div>
    </div>
  )
}
