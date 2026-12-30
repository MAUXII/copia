import { GuideNav } from "@/components/site/guides/guide-nav"
import { getGuideGroups, getStudies } from "@/lib/guides"

export default function GuidesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] px-4 pt-14 md:grid-cols-[15rem_minmax(0,1fr)] md:gap-10 md:px-8">
      <GuideNav groups={getGuideGroups()} studies={getStudies().map(({ href, title }) => ({ href, title }))} />
      {children}
    </div>
  )
}
