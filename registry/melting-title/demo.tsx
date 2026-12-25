import { MeltingTitle, type MeltingTitleProps } from "./melting-title"

/** The drop wanders until you point at it. Press to make it splash. */
export default function Demo({ textColor, dropColor, ...props }: Pick<MeltingTitleProps, "still" | "size" | "melt" | "speed" | "splash" | "textColor" | "dropColor">) {
  return (
    <MeltingTitle
      {...props}
      textColor={textColor === "#000000" ? undefined : textColor}
      dropColor={dropColor === "#000000" ? undefined : dropColor}
      text={"Good ideas\nstart out runny"}
      className="grid min-h-80 flex-1 place-items-center [@media(min-height:520px)]:pb-16"
      textClassName="font-[Iowan_Old_Style,Palatino_Linotype,Palatino,Book_Antiqua,Georgia,serif] text-[clamp(44px,min(14.4vw,24svh),190px)] leading-[1.04] tracking-[-.025em]"
    />
  )
}
