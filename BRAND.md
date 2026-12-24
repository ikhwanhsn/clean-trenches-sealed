# Clean Trenches brand

![Brand sheet](docs/brand/brand-sheet.png)

The live version of this sheet is the `/brand` page of the web app.

## Idea

Clean Trenches is a dig site. The landing page is the board at the site entrance, the app is the site office, and a launch is a trench drawn in cross-section: depositors stand on its floor, all at the same height, because they all pay the same block-0 price.

**The mark is that drawing.** The U is the trench. The T is the level line laid across it: one price for everyone inside.

Everything else follows from real site signage: one yellow, black type set like road signs, safety signs in their standard colours, pictogram people, stencilled numbers. Nothing is decorated. If a shape is on the page, it is a sign, a drawing or a number.

## Logo

| File | Use |
|---|---|
| `web/public/brand/lockup.svg` | Primary horizontal lockup, black on Site Yellow or white |
| `web/public/brand/lockup-on-dark.svg` | On black: yellow mark, white wordmark |
| `web/public/brand/lockup-stacked.svg`, `lockup-stacked-on-dark.svg` | Narrow spaces |
| `web/public/brand/mark.svg`, `mark-on-dark.svg`, `mark-mono-white.svg` | Mark only |
| `web/public/brand/app-icon.svg` | App icon, avatar (512 px yellow tile, black mark) |
| `web/public/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` | Favicon |
| `web/public/og.png` | Social card, 1200 × 630 |
| `web/public/badge.svg` | Embeddable "Launched on Clean Trenches" badge |

Construction: 32-unit grid, the mark fills 28 × 28. Strokes are 7 units, gaps 3.5 units (half a stroke), outer bottom corners have a 7-unit radius. The mark's shape does not change. The wordmark is CLEAN TRENCHES in Overpass Black, capitals, converted to outlines, with a cap height of 20 units, set 12 units from the mark.

Rules:
- One colour: black on yellow or white, yellow on black. The T and the U are never two different colours.
- Clear space on every side: one stroke width (7 units).
- Minimum size: 16 px for the mark, 110 px wide for the horizontal lockup.
- Do not rotate, outline, add gradients or shadows, or change the gap between the T and the trench.

The geometry has one source, `web/src/brand/paths.ts`. `pnpm brand` (in `web/`) regenerates every SVG and PNG in `web/public` from it. `site/src/brand/paths.ts` is a copy.

## Colour

| Name | Hex | Role |
|---|---|---|
| Site Yellow | `#FFE01B` | The landing hero, the app header, anything that is yours or the action of the moment |
| Asphalt | `#141414` | Type, plate borders, the "underground" sections |
| White | `#FFFFFF` | Sign plates and data |
| Concrete | `#E9E7E0` / `#D6D3C8` | Page ground behind plates, dividers |
| Grey | `#5B5950` on light, `#C9C6BC` on black | Secondary text |
| Sign Blue | `#0F5BB5` | Mandatory signs: a step you take, the current state |
| Sign Red | `#D5281E` | Prohibition and danger: bundling, failed, grade F |
| Sign Green | `#12824A` | Safe condition: refunds, minimum reached, confirmed |
| Sign Orange | `#F08A1C` | Grade D only |

The sign colours mean what they mean on a real site (ISO 3864): blue is "you must", red is "you must not" or danger, green is the safe way out, yellow with black is a warning. They are never used as decoration.

Fair Score grades are inspection placards: A `#12824A`, B `#5E9E2E`, C `#FFE01B`, D `#F08A1C`, F `#D5281E`. White letters on A, B and F, black on C and D.

Site Yellow is a lemon yellow on purpose. It is not Binance's amber (`#F0B90B`), it is used as a ground with black type and never as an accent on black, and the page never uses the BNB or Binance logos. Clean Trenches is independent and says so in the footer.

## Type

| Family | Use | Source |
|---|---|---|
| Overpass (variable) | Everything you read. Headlines and labels are Black or ExtraBold capitals, text is Medium | `@fontsource-variable/overpass`, OFL |
| Big Shoulders Stencil (variable, ExtraBold) | Numbers that matter: amounts, timers, percentages, step numbers | `@fontsource-variable/big-shoulders-stencil`, OFL |

Overpass descends from Highway Gothic, the US road-sign alphabet. Both fonts are self-hosted through the build; no font CDN is called. There is no monospace: addresses and tables use Overpass with tabular figures.

Scale: 14 (small print), 16, 18 (text), 22, 28, then headlines from 40 up to about 104 on the landing hero. Stencil numbers run from 30 to 430. Capitals are tracked +0.03em below 20 px and not at all above.

## Signs and plates

- **Plate**: white, 4 px Asphalt border, 10 px radius, a black title bar with yellow capitals. Holds data.
- **Sign**: a coloured plate with a white (or black) keyline 3 px inside its edge, like a road sign. Blue for steps, white with a red ring for prohibitions, green for refunds, yellow for fees and warnings.
- **The warning sign** for "unaudited, not on mainnet" is a yellow triangle with a black exclamation mark beside black-on-yellow text. It appears at the top of every page and in the footer. It is a safety notice about real money, written as one, never as an "under construction" banner.
- **Pictograms** are drawn on a 120-unit circle with flat fills. People are the standing figure in `Pictogram.tsx` / the `#p` symbol. No emoji, no icon font.
- **The trench gauge** is the product's own chart: a trench in cross-section, deposits as blocks along its floor (width is size), a figure on each block, one dashed level line across the tops. Minimum and maximum are marks on the scale below. When a launch succeeds the T bar closes the trench; when it fails the green exit sign takes its place.
- Hazard stripes are not used as decoration.
- Motion is limited to state: the timer, the gauge filling, the drawer sliding in. `prefers-reduced-motion` is respected.

## Voice

Say what happens, in the order it happens, with the number. Write the way a site sign or a foreman would: short, literal, no slogans. English and Bahasa Indonesia carry the same facts in the app; the landing page is English only.

| We write | We do not write |
|---|---|
| Everyone in the trench pays the same price. | The crowd is the bundler. |
| If the minimum isn't reached, everybody gets their BNB back. | Revolutionizing fair launches |
| 1% of the pool, only if the launch succeeds. | The safest launchpad in crypto |
| Caution: the contracts are unaudited and not on mainnet. | Coming soon! |
| 49 wallets took 65.55% of the supply in 1.35 seconds. | Bundlers are ruining the trenches |
