# Keycap Studio

Compare mechanical keycap profiles in 3D and as 2D cross-sections, in your browser.

**[Open Keycap Studio](https://hellosamblack.github.io/Keycap-Studio/)**

![Cherry, OEM, SA and MT3 keycaps side by side in 3D, next to a table of their measurements](docs/rows.png)

## What it does

- Compares up to 5 of 24 profiles at once, including Cherry, OEM, SA, MT3, KSA and DSA.
- Shows them as full rows, single keys, a side overlay or 2D sections. Keys `1` to `4` switch views.
- Lists heights, angles, dish depth, top width and wall thickness for each row, as differences from the first profile.
- Marks a measurement on the keycap when you hover over it in the table. Click a table row to turn on its heatmap.
- Sorts and filters all the profiles by any spec when you choose what to compare.
- Tilts the board to match your keyboard's typing angle.

![Hovering over MT3's dish depth marks the measurement on the keycap](docs/hover.png)

## How accurate is it?

Treat the numbers as a guide, not as manufacturing data. The keycaps are modelled from published charts and drawings where I could find them, and estimated where I couldn't. AI wrote most of this, including the research.

- **≈** marks a profile whose key dimensions aren't confirmed.
- Hover over a value in the table to see where it came from.
- [researchFindings.md](researchFindings.md) has the sources and open questions.

If you have calipers and a set that looks wrong here, please [open an issue](https://github.com/hellosamblack/Keycap-Studio/issues) with your measurements.

## Run it locally

You need [Node.js](https://nodejs.org/).

```sh
npm install --legacy-peer-deps
npm run dev
```

Then open http://localhost:3000. Plain `npm install` fails on a dependency version conflict.

`npm test` checks that the measurements match the 3D models and sections. The profile data is in `src/data/profiles.ts`.

## License

[MIT](LICENSE)
