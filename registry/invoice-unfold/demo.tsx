"use client"

import { useEffect, useState } from "react"
import { BookOpen, CreditCard, LifeBuoy, Mail, UserRound } from "lucide-react"
import { InvoiceUnfold, type Invoice, type InvoiceUnfoldProps } from "./invoice-unfold"

const INVOICE: Invoice = {
  number: "2026-0418",
  issued: "June 18, 2026",
  due: "June 18, 2026",
  from: { name: "Paper & Pine", lines: ["14 Quarry Lane", "Bergen, Norway"] },
  to: { name: "Ida Solberg", email: "ida@paperpine.test" },
  lines: [
    { label: "Yearly membership", amount: "$249.00", old: true },
    { label: "SUMMER, 30% off", amount: "−$74.70" },
  ],
  total: { label: "Total paid", amount: "$174.30" },
}

const LOGO = (
  <svg viewBox="0 0 40 40" className="size-full">
    <path d="M10 0h10v20H0V10A10 10 0 0 1 10 0Z" fill="#141414" />
    <path d="M20 0h10a10 10 0 0 1 10 10v10H20Z" fill="#ff7a3d" />
    <path d="M0 20h20v20H10A10 10 0 0 1 0 30Z" fill="#2f6bff" />
    <path d="M20 20h20v10a10 10 0 0 1-10 10H20Z" fill="#19b47b" />
    <path d="M20 20a10 10 0 0 1 0-20Z" fill="#ffd23f" />
    <path d="M20 20a10 10 0 0 1 0 20Z" fill="#ff5fa2" />
  </svg>
)

/** Unfolds and folds until you take over. */
export default function Demo(props: Pick<InvoiceUnfoldProps, "duration" | "paperColor" | "inkColor" | "penColor">) {
  const [own, setOwn] = useState(false)
  const [open, setOpen] = useState(false)
  const [plan, setPlan] = useState("Yearly")
  useEffect(() => {
    if (own) return
    const timer = setTimeout(() => setOpen(!open), open ? 4600 : 1000)
    return () => clearTimeout(timer)
  }, [own, open])
  return (
    <div className="relative min-h-80 flex-1 overflow-clip" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <div className="absolute inset-x-3 inset-y-2 [@media(min-height:520px)]:top-4 [@media(min-height:520px)]:bottom-24">
        <InvoiceUnfold
          {...props}
          invoice={INVOICE}
          logo={LOGO}
          open={open}
          onOpenChange={setOpen}
          rows={[
            { label: "Member", icon: <UserRound />, value: "ida" },
            { label: "ida@paperpine.test", icon: <Mail />, value: "Verified" },
            { label: "Plan", icon: <CreditCard />, value: plan, onPress: () => setPlan(plan === "Yearly" ? "Monthly" : "Yearly") },
            { label: "Library updates", icon: <BookOpen />, value: "2 new" },
            { label: "Need help?", icon: <LifeBuoy />, value: "Reply in a day" },
          ]}
        />
      </div>
    </div>
  )
}
