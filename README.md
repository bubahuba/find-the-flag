# Find the flag!

A standalone puzzle game: each round shows a grid of world flags. Read the clue (color, cross, star, stripes, sea, or continent), tap every flag that fits, then check your score.

## Setup

```bash
npm install
node scripts/generate-icons.mjs
npm run build:data      # builds public/data/flags.json
npm run download:flags    # downloads PNGs into public/flags/
npm run dev
```

`npm run build` runs data + flag download automatically, then bundles the PWA with Vite.

## Data

- Flag images: [FlagCDN](https://flagcdn.com) SVG (`public/flags/*.svg`, same ISO codes as the dataset)
- Attributes merged from [flag-property-json](https://github.com/masons40/flag-property-json), [flagsoftheworld](https://github.com/miqwit/flagsoftheworld), `countries-list`, and `world-countries` (for `has_sea` = sea coast, not landlocked), with manual tweaks for crosses. **Colors** are parsed from each flag SVG (`scripts/flag-colors-from-svg.mjs`), with blue vs light blue split by HSL lightness.

`public/data/flags.json` fields per flag:

- `stateName`, `continent`, `colors[]`, `has_star`, `has_stripes`, `has_sea`, `has_cross`, `has_crescent`, `has_animal`

## Install as PWA

Open the dev server or production build in a supported browser and use **Install** / **Add to Home Screen**. Icons live in `public/app-icons/` (not `/icons/` — that path is reserved on many web servers).