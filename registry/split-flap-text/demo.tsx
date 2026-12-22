"use client"

import { SplitFlapText, type SplitFlapTextProps } from "./split-flap-text"

const BOARD = ["NOW BOARDING", "GATE 12", "SÃO PAULO", "LAST CALL"]
/** The usual drum plus one accented letter, so São Paulo keeps its tilde. */
const DRUM = " AÃBCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:.-/&!?"

/** A departure board going through its lines. There is nothing to touch, so it never stops. */
export default function Demo({ interval = 2600, ...props }: Pick<SplitFlapTextProps, "interval" | "tileColor" | "textColor">) {
  return (
    <div className="@container grid flex-1 place-items-center p-6">
      <SplitFlapText {...props} words={BOARD} charset={DRUM} interval={interval} className="text-[26px] sm:text-[26px] @md:text-5xl" />
    </div>
  )
}
