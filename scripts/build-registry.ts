import { execSync } from "node:child_process"
import { existsSync, rmSync, writeFileSync } from "node:fs"
import { buildDemosModule, buildRegistryJson } from "../lib/tooling/build-registry"
import { buildOriginalsModule, fetchOriginals } from "../lib/tooling/originals"
import type { Meta } from "../lib/schema"

const json = buildRegistryJson()
writeFileSync("registry.json", JSON.stringify(json, null, 2) + "\n")
writeFileSync("lib/demos.ts", buildDemosModule())
console.log(`✓ registry.json + lib/demos.ts (${json.items.length} components)`)

// Copia Original pieces live in their own site; ORIGINAL_URL says where. Without it, the library holds the free pieces only.
async function writeOriginals() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local")
  const origin = (process.env.ORIGINAL_URL ?? "").replace(/\/$/, "")
  let pieces: Meta[] = []
  if (origin) {
    try {
      pieces = await fetchOriginals(origin, json.items.map((item) => item.name))
    } catch (error) {
      // A deploy stops here, so the site online keeps its pages. Your own computer goes on without them.
      if (process.env.VERCEL) throw error
      console.warn(`! Copia Original left out: ${error instanceof Error ? error.message : error}`)
    }
  }
  writeFileSync("lib/originals.ts", buildOriginalsModule(pieces, origin))
  console.log(`✓ lib/originals.ts (${pieces.length} pieces)`)
}

// Start clean, so removed components do not stay installable.
rmSync("public/r", { recursive: true, force: true })
execSync("npx shadcn build --output public/r", { stdio: "inherit" })
writeOriginals().catch((error) => {
  console.error(error)
  process.exit(1)
})
