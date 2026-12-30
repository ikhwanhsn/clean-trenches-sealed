# Clean Trenches brand

![Brand sheet](docs/brand/brand-sheet.png)

## Idea

Clean Trenches shows who bought first, and launches tokens where everyone pays one price. The brand is that idea drawn once: **a level**. A fair launch is a flat line; an unfair one is a spike in the first block. Every page is built around making that difference visible in real data.

The brand is called "Level". It looks like what it is, a data product for people who trade: warm black, bone type, hairlines, one geometric mark. Colour belongs to the data and to nothing else.

**The mark** is a coin with one level slot cut into it from the right. One price, the same for everyone, and the slot is open so you can see in.

## Logo

| File | Use |
|---|---|
| `web/public/brand/lockup-on-dark.svg` | Primary horizontal lockup, bone on warm black |
| `web/public/brand/lockup.svg` | Ink, on bone or white |
| `web/public/brand/lockup-stacked.svg`, `lockup-stacked-on-dark.svg` | Narrow spaces |
| `web/public/brand/mark.svg`, `mark-on-dark.svg`, `mark-mono-white.svg`, `mark-mono-black.svg` | Mark only |
| `web/public/brand/mark-animated.svg`, `mark-animated-on-dark.svg` | The mark drawing itself, plays once |
| `web/public/brand/app-icon.svg` | App icon (512 px warm-black tile, bone mark) |
| `web/public/brand/avatar.svg`, `avatar-light.svg` | Square avatar for X, Telegram and the token; safe inside a circle crop |
| `web/public/favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` | Favicon |
| `web/public/og-sealed.png` | Social card, 1200 × 630 |
| `web/public/badge.svg` | Embeddable "Launched on Clean Trenches" badge, 28 px high |

Construction: a 64-unit grid. The coin is a circle of radius 28 around the centre. The slot is 9 units high, starts 2 units left of the centre and runs out through the right edge. The shape does not change. The wordmark is "Clean Trenches" in Mona Sans at width 118 and weight 640, tracked −0.025 em and converted to outlines; in the lockup its em is 0.72 of the mark's height and it stands half an em from the mark, centred on its cap height.

Rules:
- One colour: bone on warm black, ink on bone or white. Never two colours, never a colour from the A to F scale.
- Clear space on every side: the height of the slot (9 units of 64).
- Minimum size: 16 px for the mark, 120 px wide for the horizontal lockup.
- Do not rotate, outline, add gradients or shadows. The slot always opens to the right.

The geometry has one source, `web/src/brand/paths.ts`. The SVG and PNG files in `web/public` are generated from it.

## Colour

| Name | Hex | Role |
|---|---|---|
| Warm black | `#0b0b0a` | The page |
| Panel | `#111110`, `#171715`, `#1f1f1c` | Where data sits; raised, hovered and selected states; tracks |
| Hairline | bone at 9%, 17% and 34% | Dividers and borders, always 1 px |
| Bone | `#f4f1ea` | Type, the logo, the one main action |
| Bone, second | `#b4b0a6` | Supporting text |
| Bone, third | `#918d82` | Labels. The dimmest colour allowed for text |
| Ink | `#0b0b0a` | Text on bone and on a grade colour |

The A to F scale is the only colour in the product:

| Grade | Hex | Also means |
|---|---|---|
| A | `#4bde97` | Up, bought, confirmed, the minimum is reached |
| B | `#a5e06c` | The way back out: refunds are open |
| C | `#efd25b` | Needs your attention |
| D | `#ff9f4a` | Caution: early wallets, test money, missing data |
| F | `#ff6166` | Down, sold, failed, bought in the first blocks |

A colour is used only where it says something about data or a state, so it always means the same thing. There is no blue, no brand accent, no colour gradient, no glow and no glass. The scale's yellow is not Binance's amber (`#F0B90B`), and the pages never use the BNB or Binance logos. Clean Trenches is independent and says so in the footer.

All text meets WCAG AA on the ground it stands on: bone third on warm black is 6.0 : 1, on the lightest panel 5.0 : 1; ink on every grade colour is above 6.8 : 1.

## Type

| Family | Use | Source |
|---|---|---|
| Mona Sans (variable) | Everything you read. Text at weight 450, labels 520 to 580, headlines 560 tracked −0.035 em. The wide cut is for the landing page's headlines (width up to 116) and the wordmark (width 118) | `@fontsource-variable/mona-sans`, SIL OFL 1.1 |
| Geist Mono (variable, weight 500) | Everything you count: prices, amounts, percentages, addresses, times, block numbers. Tabular figures | `@fontsource-variable/geist-mono`, SIL OFL 1.1 |

Both are self-hosted through the build, cut down to the characters we use; no font CDN is called. Our cut of Mona Sans is named CT Sans in the files and the CSS, because its licence reserves the name "Mona" for the original. Nothing is set in capitals. The app loads the weight-only file of Mona Sans to stay as light as before; the landing page carries the wide cut.

Scale in the app: 11.5 to 12.5 (labels, small print), 13.5 (tables), 14.5 (text), 20 to 24 (figures), page titles from 28 to 44. The landing page's headlines run up to about 84.

## Parts

- **Panel**: the lightest ground, one hairline, a 12 px corner, a quiet title row. Holds data.
- **Callout**: a panel with a 2 px bar on its left in the colour of what it says: green for done or reached, yellow for a fee or something to do, orange for caution, red for a prohibition or a failure.
- **The notice** for "no outside audit, not on mainnet" (or "test money" in the sealed app) is one line at the top of every page and a callout in the footer. It is a notice about real money, written as one.
- **Buttons** are pills: bone for the one main action of a screen, a hairline for the rest. Buy is the scale's green and sell its red, only on the trade panel.
- **Grade**: the letter on its colour, in ink. An outline when there is too little data to judge.
- **State chip**: a dot from the scale and the word.
- **Icons** are line glyphs on a 16 grid, 1.6 units thick with round ends (`components/Icon.tsx`). No emoji, no icon font.
- **The level gauge** is the product's own chart: the pool as one track, the minimum as a mark on it, deposits as segments, and at launch one level line with the single price everyone gets.
- **The launch map** on a token page: every early buyer is one bar in the order they bought, as tall as their share of the supply, filled by what they still hold. A fair launch is low and even.

## Motion

The pages are alive through their data, not through decoration.

- A number runs to its **new** value; the first value is shown at once.
- A changed value is marked for under a second: green when it rose, red when it fell.
- Bars and gauges grow to their size from a fixed edge; panels rise in once; a live state has a small pulsing dot.
- Only transform, opacity and colour are animated, so it holds 60 frames a second on a mid-range phone.
- Nothing a person needs waits for an animation: data, buttons, forms and transaction state are usable from the first paint.
- With `prefers-reduced-motion` (or `?motion=off`) everything is in its final state and nothing moves.

## Voice

Say what happens, in the order it happens, with the number. Short and literal, no slogans, no promises about money. The app and the landing page are in English.

| We write | We do not write |
|---|---|
| Everyone in the pool pays the same price. | The crowd is the bundler. |
| If the minimum isn't reached, everybody gets their BNB back. | Revolutionizing fair launches |
| 1% of the pool, only if the launch succeeds. | The safest launchpad in crypto |
| No outside auditor has reviewed the contracts, and they are not on mainnet. | Coming soon! |
| 49 wallets took 65.55% of the supply in 1.35 seconds. | Bundlers are ruining the trenches |
