# Dhoop — A sunnier winter walk

[Live demo](https://parth171106.github.io/Dhoop/) · [Source](https://github.com/parth171106/Dhoop)

## The problem

Someone crossing Connaught Place on a short winter lunch break can spend most of the walk under covered arcades. A distance estimate alone cannot answer a simple question. How much more sunshine could I get if I had two minutes to spare?

## What we built

Dhoop compares the shortest walk with the one that spends the least time in shade inside a chosen detour limit. Drag the clock to move building shadows, change either landmark, share a walk or tap a bench to see how long it should stay in sunlight.

At noon on 21 December, our model gives the shortest walk from Wenger’s to United Coffee House only 1 minute 37 seconds of direct sunlight. The alternative gets 6 minutes 19 seconds for 82 additional seconds of walking.

## Where AWS fits

Amazon Corretto 21 runs our Java solar and shadow engine locally. It traces rays against 485 building footprints and computes shade for 895 walking links and 78 benches at 109 times. The browser uses those results to find routes and render a miniature of the neighbourhood. The hosted demo runs on GitHub Pages.

This is a clear-sky model for one neighbourhood and one winter day. Most building heights are estimated. We show how the comparison changes when those estimates move by 20% in either direction. We checked 57,225 route combinations and compared the search with exhaustive solutions on small graphs.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), adapted under ODbL 1.0. The solar equations follow [NOAA](https://gml.noaa.gov/grad/solcalc/solareqns.PDF). The project uses React, TypeScript, Vite, Lucide, DM Sans, Manrope, Python, Shapely and NetworkX. [Full credits](../README.md#credits). OpenAI ChatGPT and Codex assisted with ideation, design, implementation, tests, documentation and demo preparation. The walkthrough uses synthesized narration.
