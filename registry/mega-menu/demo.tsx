"use client"

import { Asterisk } from "lucide-react"
import { useEffect, useState } from "react"
import { MegaMenu, type MegaMenuItem, type MegaMenuProps } from "./mega-menu"

const items = (accent?: string): MegaMenuItem[] => [
  {
    label: "Products",
    columns: [
      { title: "Platform", links: [{ label: "Overview", description: "See the full platform" }, { label: "Analytics", description: "Track and measure" }, { label: "Integrations", description: "Connect your tools" }] },
      { title: "Features", links: [{ label: "Automation", description: "Streamline workflows" }, { label: "Reporting", description: "Generate insights" }, { label: "Agents", description: "Build your own" }] },
      { title: "Infrastructure", tinted: true, links: [{ label: "Cloud", description: "Managed hosting" }, { label: "Security", description: "Enterprise grade" }] },
    ],
  },
  {
    label: "Solutions",
    columns: [
      { title: "By use case", links: [{ label: "SaaS", description: "Sell online at scale" }, { label: "Commerce", description: "Subscriptions" }, { label: "Marketplaces", description: "Many vendors" }, { label: "Creators", description: "Earn from your work" }] },
      { title: "By industry", links: [{ label: "Healthcare", description: "Private by default" }, { label: "Finance", description: "Audited services" }, { label: "Education", description: "Learning tools" }, { label: "Retail", description: "Shops and stock" }] },
      { title: "By size", links: [{ label: "Startups", description: "Launch faster" }, { label: "Enterprise", description: "Scale with care" }] },
      { title: "Quick links", tinted: true, links: [{ label: "Stories" }, { label: "Partners" }, { label: "Services" }, { label: "Migrations" }, { label: "Compare" }] },
    ],
  },
  {
    label: "Company",
    columns: [
      { title: "Company", links: [{ label: "About us", description: "Mission and team" }, { label: "Careers", description: "Join the team" }, { label: "Blog", description: "News and updates" }] },
      { title: "Help", links: [{ label: "Documentation" }, { label: "Help center" }, { label: "Contact" }, { label: "Status" }, { label: "Legal" }] },
      {
        tinted: true,
        content: (
          <div className="text-[10px] @3xl:text-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="https://image.tmdb.org/t/p/w1280/z830hvnEW6E7KyMSLRKm4HvJRhN.jpg" alt="A woman on a stage in blue light" className="aspect-[16/9] w-full rounded-sm object-cover" />
            <p className="mt-2 font-medium @3xl:mt-3">Join us at the ’27 conf</p>
            <p className="text-muted-foreground">Tickets on sale now</p>
            <a href="#" className="mt-2 inline-block rounded-sm px-2 py-1 font-medium text-white @3xl:mt-3 @3xl:px-3 @3xl:py-1.5" style={{ background: accent }}>
              Learn more
            </a>
          </div>
        ),
      },
    ],
  },
  { label: "Pricing" },
]

/** Which menu opens by itself, and for how long (ms). */
const TOUR = [[0, 1300], [1, 1250], [2, 1450], [0, 1200], [-1, 900]] as const

export default function Demo({ accentColor = "#5b2df5", ...props }: Pick<MegaMenuProps, "accentColor" | "veilColor">) {
  const [open, setOpen] = useState(-1)
  const [touring, setTouring] = useState(true)

  useEffect(() => {
    if (!touring || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let step = 0
    let timer = setTimeout(function next() {
      const [index, ms] = TOUR[step]
      setOpen(index)
      step = (step + 1) % TOUR.length
      timer = setTimeout(next, ms)
    }, 500)
    return () => clearTimeout(timer)
  }, [touring])

  return (
    <div className="relative min-h-svh flex-1 overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="https://image.tmdb.org/t/p/original/sl9kwxR8z8IMMJ8EjI55aamPajR.jpg" alt="" className="absolute inset-0 size-full object-cover" />
      {/* Room at the top for the viewer's own buttons on wide screens. */}
      <div className="relative mx-auto max-w-6xl px-3 pt-3 min-[640px]:px-6 min-[640px]:pt-16" onPointerDown={() => setTouring(false)} onKeyDown={() => setTouring(false)}>
        <MegaMenu
          accentColor={accentColor}
          {...props}
          open={open}
          onOpenChange={(index) => {
            // Only a menu picked by hand ends the tour, not a pointer that passes by.
            if (touring && index < 0) return
            setTouring(false)
            setOpen(index)
          }}
          items={items(accentColor)}
          logo={<Asterisk aria-label="Home" className="size-5 @3xl:size-7" strokeWidth={3} style={{ color: accentColor }} />}
          actions={
            <>
              <a href="#" className="rounded-sm border border-border px-2 py-1 text-[11px] font-medium @3xl:px-3.5 @3xl:py-2 @3xl:text-sm">
                Log in
              </a>
              <a href="#" className="rounded-sm px-2 py-1 text-[11px] font-medium text-white @3xl:px-3.5 @3xl:py-2 @3xl:text-sm" style={{ background: accentColor }}>
                Get started
              </a>
            </>
          }
        />
      </div>
    </div>
  )
}
