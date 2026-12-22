# Find the flag!

A standalone puzzle game: each round shows a grid of world flags. Read the clue (color, cross, crescent, animal, star, stripes, sea, or continent), tap every flag that fits, then check your score.

## Setup

```bash
npm install
npm run dev
```

`npm run build` bundles the PWA with Vite only. Flag data and assets in `public/` are edited directly.

## Data

- Flag images: [FlagCDN](https://flagcdn.com) SVG (`public/flags/*.svg`, same ISO codes as the dataset)
- **`public/data/flags.json` is curated by hand.** Edit it directly when fixing colors or `has_*` traits. There is no build step that regenerates it.

Fields per flag:

- `stateName`, `continent`, `colors[]`, `has_star`, `has_stripes`, `has_sea`, `has_cross`, `has_crescent`, `has_animal`

## Install as PWA

Open the dev server or production build in a supported browser and use **Install** / **Add to Home Screen**. Icons live in `public/app-icons/` (not `/icons/` — that path is reserved on many web servers).