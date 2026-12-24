"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowRight, Check } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import { LiquidMetal, LiquidMetalText, type LiquidMetalProps } from "./liquid-metal"

/** An upgrade. The metal is poured by itself until you press. */
export default function Demo({ tintColor, ...props }: Pick<LiquidMetalProps, "preset" | "thickness" | "glow" | "bend" | "speed" | "tintColor" | "faceColor">) {
  const [pro, setPro] = useState(false)
  const [own, setOwn] = useState(false)
  const plans = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (own) return
    const timer = setTimeout(() => setPro(!pro), pro ? 2600 : 3300)
    return () => clearTimeout(timer)
  }, [own, pro])
  const tint = tintColor === "#8fd0ff" ? undefined : tintColor
  return (
    <div className="grid min-h-80 flex-1 place-items-center px-5 text-center [@media(min-height:520px)]:pb-20" onPointerDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setOwn(true)}>
      <div className="grid justify-items-center text-[14px] min-[700px]:text-[18px] min-[1100px]:text-[27px]">
        <h2 className="flex items-baseline gap-[.2em] text-[5.2em] leading-none font-semibold tracking-[-.055em] max-[480px]:text-[5.6em]">
          Fern
          <LiquidMetalText preset={props.preset} speed={props.speed} tintColor={tint}>
            Pro
          </LiquidMetalText>
        </h2>
        <p className="mt-[1.1em] max-w-[24em] text-[1.05em] leading-snug text-balance text-muted-foreground">Boards without a limit, exports without a watermark.</p>
        <div className="mt-[2em] flex items-center gap-[.8em]">
          <button ref={plans} type="button" onClick={() => setPro(false)} className="relative h-[3em] cursor-pointer rounded-full border border-border bg-muted/50 px-[1.35em] font-medium text-muted-foreground outline-offset-4 outline-ring transition-colors hover:text-foreground focus-visible:outline-2">
            {pro ? "Undo" : "Compare plans"}
          </button>
          <LiquidMetal {...props} tintColor={tint} faceColor={props.faceColor === "#000000" ? undefined : props.faceColor} poured={pro} neighbours={[plans]}>
            <button type="button" aria-pressed={pro} onClick={() => setPro(!pro)} className="grid h-[3em] cursor-pointer place-items-center rounded-full px-[1.5em] font-medium text-foreground outline-offset-4 outline-ring transition-colors duration-500 group-data-poured/metal:text-neutral-900 focus-visible:outline-2">
              <AnimatePresence initial={false}>
                <motion.span key={String(pro)} initial={{ opacity: 0, y: "70%", filter: "blur(4px)" }} animate={{ opacity: 1, y: "0%", filter: "blur(0px)" }} exit={{ opacity: 0, y: "-70%", filter: "blur(4px)" }} transition={{ duration: 0.32, ease: "easeOut" }} className="flex items-center gap-[.5em] whitespace-nowrap [grid-area:1/1]">
                  {pro ? "You are Pro" : "Upgrade"}
                  {pro ? <Check className="size-[1.1em]" /> : <ArrowRight className="size-[1.1em]" />}
                </motion.span>
              </AnimatePresence>
            </button>
          </LiquidMetal>
        </div>
      </div>
    </div>
  )
}
