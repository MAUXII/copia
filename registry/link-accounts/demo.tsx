"use client"

import { useEffect, useState } from "react"
import { LinkAccounts, type LinkAccountsProps } from "./link-accounts"

const STEPS = ["Opening a safe line", "Checking that it is you", "Exchanging the keys"]
const from = {
  name: "Tally",
  logo: (
    <svg viewBox="0 0 64 64" className="size-full"><rect width="64" height="64" fill="#151515" /><path d="M20 20v24M28 20v24M36 20v24M44 20v24M15 40 49 24" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" /></svg>
  ),
}
const to = {
  name: "Fjord Bank",
  logo: (
    <svg viewBox="0 0 64 64" className="size-full"><rect width="64" height="64" fill="#1f5eff" /><path d="M10 42 24 22l9 12 6-8 15 16Z" fill="#fff" /><path d="M10 47c6-4 8 3 14 0s8 3 14 0 8 3 16 0" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" /></svg>
  ),
}

export default function LinkAccountsDemo(props: Partial<LinkAccountsProps>) {
  const [step, setStep] = useState(0)
  useEffect(() => {
    const timer = setTimeout(() => setStep(step === STEPS.length ? 0 : step + 1), [1700, 1500, 1700, 2600][step])
    return () => clearTimeout(timer)
  }, [step])
  return (
    <div className="relative grid min-h-80 flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-3">
      <LinkAccounts from={from} to={to} steps={STEPS} step={step} details={[{ label: "Account", value: "Everyday, 4021" }, { label: "Can see", value: "Balance only" }]} onDone={() => setStep(0)} {...props} />
    </div>
  )
}
