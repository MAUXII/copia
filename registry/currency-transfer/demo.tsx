"use client"

import { motion } from "motion/react"
import { useEffect, useState } from "react"
import { CurrencyTransfer, type CurrencyTransferProps, type TransferStatus } from "./currency-transfer"

/** The pickers' starting colours. Leaving one untouched keeps its light and dark pair. */
const DEFAULTS = { accentColor: "#18181b", accentTextColor: "#ffffff", successColor: "#007a55", errorColor: "#e7000b" }
type Colours = Pick<CurrencyTransferProps, keyof typeof DEFAULTS>

/** Sends money again and again, failing every other time, until you press, type or scroll. Retry works. */
export default function Demo({ showSteps, ...props }: Colours & Pick<CurrencyTransferProps, "showSteps">) {
  const [status, setStatus] = useState<TransferStatus>("completed")
  const [round, setRound] = useState(-1)
  const [looping, setLooping] = useState(true)

  useEffect(() => {
    const stop = (e: Event) => {
      if (e.isTrusted) setLooping(false)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) window.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      for (const type of events) window.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  // The transfer itself always ends; only starting another one is up to the loop.
  useEffect(() => {
    if (status !== "processing") return
    const fails = round % 2 === 1
    const timer = window.setTimeout(() => setStatus(fails ? "failed" : "completed"), fails ? 2900 : 3000)
    return () => window.clearTimeout(timer)
  }, [status, round])

  useEffect(() => {
    if (status === "processing" || !looping) return
    const timer = window.setTimeout(() => {
      setRound((r) => r + 1)
      setStatus("processing")
    }, round < 0 ? 700 : 1400)
    return () => window.clearTimeout(timer)
  }, [status, looping, round])

  const colours: Colours = {}
  for (const key of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) {
    if (props[key]?.toLowerCase() !== DEFAULTS[key]) colours[key] = props[key]
  }

  return (
    <div className="grid flex-1 place-items-center p-6">
      {/* A motion element, so Motion knows its scale and the tick travels straight. */}
      <motion.div className="max-w-full" style={{ scale: 1.1 }}>
        <CurrencyTransfer
          {...colours}
          showSteps={showSteps}
          from={{ amount: 500, currency: "USD", bank: "Northbank", last4: "4589" }}
          to={{
            amount: 460,
            currency: "EUR",
            bank: "Banco Alto",
            last4: "7823",
            name: "Lena Fischer",
            avatar: "/demo/currency-transfer/lena.webp",
          }}
          status={status}
          onRetry={() => {
            setRound(0)
            setStatus("processing")
          }}
        />
      </motion.div>
    </div>
  )
}
