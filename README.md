<div align="center">

  <a href="https://www.copiaui.dev"><img src="./.github/readme/logo.svg" alt="Copia" width="88"></a>

  <h1>Copia</h1>

  <p><b>A copying machine for UI components.</b></p>

  <p>
    <a href="https://github.com/MAUXII/copia/actions/workflows/check.yml"><img src="https://github.com/MAUXII/copia/actions/workflows/check.yml/badge.svg?branch=main" alt="Check workflow status"></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-FF4D1C" alt="MIT license"></a>
  </p>

  <p>Point your AI agent at an interface you love. It finds the original, works out how it moves, rebuilds it as one React file and credits the person who made it.</p>

  <p>The ideas belong to the people who made the originals. <b>Every copy names them and links to their work.</b></p>

  <p>
    <a href="https://www.copiaui.dev">Website</a> ·
    <a href="#copy-something-new">Copy something</a> ·
    <a href="#use-a-component">Install</a> ·
    <a href="https://www.copiaui.dev/requests">Request a copy</a> ·
    <a href="#credit-and-removal">Credit and removal</a>
  </p>

  <img src="./.github/readme/machine.webp" alt="Illustration of the machine: a request to copy a component, the five steps the agent follows, and the finished copy with its original creator named" width="840">

</div>

## Six copies, and who made the originals

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://www.copiaui.dev/c/retro-monitor"><picture><source media="(prefers-color-scheme: light)" srcset=".github/readme/retro-monitor-light.webp"><img src=".github/readme/retro-monitor.webp" alt="Retro Monitor, animated preview" width="400"></picture></a>
      <br><b><a href="https://www.copiaui.dev/c/retro-monitor">Retro Monitor</a></b>
      <br>Original by <a href="https://x.com/emilkowalski/status/2130351007544619146"><b>Emil Kowalski</b></a>
      <br>Copia added a power button.
    </td>
    <td width="50%" valign="top">
      <a href="https://www.copiaui.dev/c/typewriter-keyboard"><picture><source media="(prefers-color-scheme: light)" srcset=".github/readme/typewriter-keyboard-light.webp"><img src=".github/readme/typewriter-keyboard.webp" alt="Typewriter Keyboard, animated preview" width="400"></picture></a>
      <br><b><a href="https://www.copiaui.dev/c/typewriter-keyboard">Typewriter Keyboard</a></b>
      <br>Original by <a href="https://x.com/soybonjour/status/2125285106591936993"><b>Soybean</b></a>
      <br>Copia added the paper that takes each letter.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://www.copiaui.dev/c/leather-wallet"><picture><source media="(prefers-color-scheme: light)" srcset=".github/readme/leather-wallet-light.webp"><img src=".github/readme/leather-wallet.webp" alt="Leather Wallet, animated preview" width="400"></picture></a>
      <br><b><a href="https://www.copiaui.dev/c/leather-wallet">Leather Wallet</a></b>
      <br>Original by <a href="https://x.com/iamncdai/status/2117279668240044542"><b>Chánh Đại</b></a>
      <br>Copia added cards you pull out by hand.
    </td>
    <td width="50%" valign="top">
      <a href="https://www.copiaui.dev/c/receipt-printer"><picture><source media="(prefers-color-scheme: light)" srcset=".github/readme/receipt-printer-light.webp"><img src=".github/readme/receipt-printer.webp" alt="Receipt Printer, animated preview" width="400"></picture></a>
      <br><b><a href="https://www.copiaui.dev/c/receipt-printer">Receipt Printer</a></b>
      <br>Original by <a href="https://x.com/RypeArts/status/2130093675137118521"><b>Ryan Putnam</b></a>
      <br>Copia added a choice of dithering, and sound.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://www.copiaui.dev/c/folding-map"><picture><source media="(prefers-color-scheme: light)" srcset=".github/readme/folding-map-light.webp"><img src=".github/readme/folding-map.webp" alt="Folding Map, animated preview" width="400"></picture></a>
      <br><b><a href="https://www.copiaui.dev/c/folding-map">Folding Map</a></b>
      <br>Original by <a href="https://x.com/AdityaSur11/status/2127319220728074315"><b>Adi</b></a>
      <br>Copia added pulling the folded map open by hand.
    </td>
    <td width="50%" valign="top">
      <a href="https://www.copiaui.dev/c/dynamic-island"><picture><source media="(prefers-color-scheme: light)" srcset=".github/readme/dynamic-island-light.webp"><img src=".github/readme/dynamic-island.webp" alt="Dynamic Island, animated preview" width="400"></picture></a>
      <br><b><a href="https://www.copiaui.dev/c/dynamic-island">Dynamic Island</a></b>
      <br>Original by <a href="https://developer.apple.com/design/human-interface-guidelines/live-activities"><b>Apple</b></a>
      <br>Copia added custom content, and every colour as a prop.
    </td>
  </tr>
</table>

The library holds 205 copies like these, plus 53 pieces of Copia's own: 29
small interactions and 24 for AI interfaces. [See them all](https://www.copiaui.dev).

## Copy something new

This repository is the machine: a set of skills that teach Claude Code, Codex,
Cursor or any other agent to copy an interface properly. Clone it and ask:

> Copy the progressive blur from skiper-ui.com and add it to Copia.

The agent follows the [`copy-component`](.agents/skills/copy-component/SKILL.md) skill:

1. **Find** the original and the best versions of it.
2. **Investigate** how it works, with [REA](https://github.com/morluto/rea) when it is available ([how](docs/using-rea.md)).
3. **Rebuild** it as one file, with typed props, light and dark.
4. **Add** at least one thing the original did not have.
5. **Credit** the maker, and write down the technique as a [case study](knowledge/case-studies/).

Open a pull request and the copy joins the site. To use the skills in your own
project, without cloning:

```bash
npx skills add MAUXII/copia
```

No agent at hand? [Request a copy](https://www.copiaui.dev/requests) instead.

## Use a component

You need a React project with Tailwind CSS and
[shadcn/ui](https://ui.shadcn.com) set up.

```bash
npx shadcn@latest add @copia/retro-monitor
```

If the CLI answers `Unknown registry @copia`, install from the URL:

```bash
npx shadcn@latest add https://www.copiaui.dev/r/retro-monitor.json
```

You get one file, and it is yours to edit. You can also copy the code, or a
prompt for your AI editor, from the component's page. More in
[installation](docs/installation.md).

## Credit and removal

Most components here are recreations, and we do not claim to have invented
them. Each component page names the original creator, and each
[case study](knowledge/case-studies/) lists the versions we studied and what we
changed.

Made something you see here? You can ask us to change the credit or take the
component down with a
[removal request](https://github.com/MAUXII/copia/issues/new?template=removal-request.yml).
We answer within a week. The full policy is in
[credits and removal](docs/credits-and-removal.md).

## Develop

```bash
npm install
npm run dev              # http://localhost:3000
npm run new <slug>       # scaffold a component
npm run preview <slug>   # record its preview
npm run check            # validate every component
npm test
```

Start with [contributing](docs/contributing.md) and [`AGENTS.md`](AGENTS.md). Recording
previews has [its own guide](docs/previews.md).

## License

The code is [MIT](LICENSE). Demo images belong to their authors and are
[credited separately](public/demo/NOTICE.md).
