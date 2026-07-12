# Stack Tower

One-tap HTML5 arcade game — stack the sliding blocks as high as you can.
Misaligned drops get sliced; perfect drops build combos and regrow the block.

Game 1 of the passive-income portfolio (see the master plan in
`C:\Users\PRADI\.claude\plans\i-want-app-for-nifty-barto.md`).

## Stack

- [Phaser 3](https://phaser.io/) + [Vite](https://vite.dev/) + TypeScript
- No art or audio assets — colors are generated (HSL cycling) and sounds are
  synthesized with WebAudio. Zero licensing risk, tiny bundle.

## Develop

```sh
npm install
npm run dev      # local dev server, open the printed URL
npm run build    # typecheck + production build into dist/
npm run preview  # serve the production build locally
```

## Roadmap (from the master plan)

1. ✅ Core loop: slide → tap → slice/perfect → combo → game over
2. Polish pass after real playtesting (speed curve, tolerances)
3. Daily challenge mode (seeded run per day)
4. Deploy to Cloudflare Pages + itch.io
5. GameDistribution SDK integration → submit for ad revenue share
