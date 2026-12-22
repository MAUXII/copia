"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { PromiseToast, usePromiseToast, type PromiseToastProps, type ToastTask } from "./promise-toast"

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const PAGES = 24

/** Pretend work: counts pages over `ms`, easing out, and stops short when it is going to fail. */
const build =
  (ms: number, fails: () => boolean): ToastTask<void> =>
  async (report) => {
    const stop = fails() ? 0.6 : 1
    for (let i = 1; i <= PAGES * stop; i++) {
      await wait(ms / PAGES)
      report(Math.round(PAGES * (1 - (1 - i / PAGES) ** 2)))
    }
    if (stop < 1) throw new Error("The connection dropped at page 20")
  }

/** One toast that publishes, fails and tries again by itself until you take over. */
export default function Demo(props: Pick<PromiseToastProps, "duration" | "successColor" | "errorColor">) {
  const toaster = usePromiseToast()
  const { show, dismiss } = toaster
  const live = useRef(toaster)
  const runs = useRef(0)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    live.current = toaster
  })

  const publish = useCallback(
    (ms: number, fails: boolean) => {
      let tries = 0
      return show(build(ms, () => fails && ++tries === 1), {
        loading: "Publishing site",
        retrying: "Publishing site",
        count: { total: PAGES, unit: "pages", verb: "Building" },
        success: ["Published", "nova.studio is live"],
        error: (e) => ["Couldn’t publish", (e as Error).message],
        undo: {
          run: () => wait(900),
          loading: ["Reverting", "Putting the last version back"],
          success: ["Reverted", "The last version is live"],
        },
      })
    },
    [show],
  )

  useEffect(() => {
    if (touched) return
    let on = true
    let id: number | null = null
    const play = async () => {
      await wait(350)
      while (on) {
        const last = id
        id = publish(1000, true)
        if (last) dismiss(last)
        await wait(1650) // 600 of work, then a look at the failure
        const toast = live.current.toasts.find((t) => t.id === id)
        if (!on) return
        if (toast) live.current.retry(toast)
        await wait(2050) // 1000 of work, then a look at the result
      }
    }
    play()
    return () => {
      on = false
    }
  }, [touched, publish, dismiss])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <motion.div 
        // The close button would come and go with the cursor while the toast plays by itself.
        className={`relative grid w-[330px] max-w-[66vw] place-items-center ${touched ? "" : "[&_[aria-label=Dismiss]]:hidden"}`}
        style={{ scale: 1.45 }}
      >
        <PromiseToast toaster={toaster} {...props} />
        <AnimatePresence>
          {touched && !toaster.toasts.length && (
            <motion.button
              type="button"
              // Every other run fails once, to show the retry.
              onClick={() => publish(1800, runs.current++ % 2 === 0)}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.12 } }}
              whileTap={{ scale: 0.97 }}
              className="absolute h-11 cursor-pointer rounded-full bg-foreground px-6 text-[15px] font-semibold tracking-[-0.01em] text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80"
            >
              Publish site
            </motion.button>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}
