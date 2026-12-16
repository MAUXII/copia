# Installing components

Copia components follow shadcn/ui conventions: React, Tailwind CSS and theme
CSS variables. Your project needs shadcn set up (`npx shadcn@latest init`).

## With the shadcn CLI

```bash
npx shadcn@latest add @copia/<slug>
```

The CLI finds `@copia` through the shadcn registry directory. If it answers
`Unknown registry @copia` (the namespace is not in the directory yet, or your
CLI is older), add the namespace to your `components.json` once:

```json
{
  "registries": {
    "@copia": "https://www.copiaui.dev/r/{name}.json"
  }
}
```

Or skip the namespace and install from the URL:

```bash
npx shadcn@latest add https://www.copiaui.dev/r/<slug>.json
```

The CLI copies one file into your components folder and installs its npm
dependencies (`motion`, `lucide-react` when used).

## By hand

Open the component page, copy the **Code** tab into a file, and install the
packages listed under its dependencies.

## With your AI editor

Every component page has a **Prompt** tab. Paste it into Claude Code, Codex
or Cursor: it installs the component and adapts it to your theme. The
official shadcn MCP server can also install `@copia` items directly.
