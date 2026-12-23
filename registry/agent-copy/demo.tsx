"use client"

import { useEffect, useState } from "react"
import { AgentCopy, type AgentCopyAgent, type AgentCopyProps } from "./agent-copy"

const AGENTS: AgentCopyAgent[] = [
  {
    id: "claude",
    name: "Claude",
    color: "#e4483f",
    value: "Read AGENTS.md, then add the agent-copy component to this project.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="#d2623f" strokeWidth="2.1" strokeLinecap="round">
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} transform={`rotate(${i * 30 + 8} 12 12)`} d={i % 2 ? "M12 9.4V2.6" : "M12 9.4V1.4"} />
        ))}
      </svg>
    ),
  },
  {
    id: "cursor",
    name: "Cursor",
    color: "#4b5159",
    value: "@registry add agent-copy and use it on the docs page.",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 1.2 21.6 6.6 12 12 2.4 6.6z" opacity=".78" />
        <path d="M2 7.7 11.5 13v10L2 17.5z" />
        <path d="M22 7.7 12.5 13v10l9.500-5.500z" opacity=".92" />
      </svg>
    ),
  },
  {
    id: "codex",
    name: "Codex",
    color: "#5a35ee",
    value: "Install agent-copy from the registry and wire it to the README.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
        {[0, 60, 120].map((turn) => (
          <rect key={turn} transform={`rotate(${turn} 12 12)`} x="6.6" y="2" width="10.800" height="20" rx="5.400" />
        ))}
      </svg>
    ),
  },
]

/** Inks one agent after another until you point at one. */
export default function Demo(props: Pick<AgentCopyProps, "size" | "spread" | "roughness" | "color" | "textColor" | "copiedColor">) {
  const { color, textColor, ...rest } = props
  const [turn, setTurn] = useState(-1)
  useEffect(() => {
    const timer = setInterval(() => setTurn((n) => n + 1), 1250)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="grid flex-1 place-items-center p-6">
      <AgentCopy
        agents={AGENTS}
        {...rest}
        highlight={turn < 0 ? null : AGENTS[turn % 3].id}
        size={rest.size ?? 84}
        // The viewer always passes the picker's value; its untouched default means "follow the theme".
        color={color?.toLowerCase() === "#262626" ? undefined : color}
        textColor={textColor?.toLowerCase() === "#fafafa" ? undefined : textColor}
      />
    </div>
  )
}
