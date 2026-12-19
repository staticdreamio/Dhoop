# Dhoop — A sunnier winter walk

[Live demo](https://staticdreamio.github.io/Dhoop/) · [Source](https://github.com/staticdreamio/Dhoop)

## The problem

Someone crossing Connaught Place on a short winter lunch break can spend most of the walk under covered arcades. A distance estimate alone cannot answer a simple question. How much more sunshine could I get if I had two minutes to spare?

## What we built

Dhoop compares the shortest walk with the one that spends the least time in shade inside a chosen detour limit. Drag the clock to move building shadows, change either landmark, share a walk or tap a bench to see how long it should stay in sunlight.

At noon on 21 December, the shortest walk from Wenger’s to United Coffee House gets 1m 37s of direct sun in the departure model. A route beside the park avoids 3m 20s of shade and takes 1m 22s longer. Together those changes add 4m 42s of sunlight.

Replay both paths and watch the walkers move into and out of the shade. Rechecking the sun as each person passes each point gives a slightly smaller gain of 4m 40s. Flexible start time? Compare departures over the next hour before you leave.

## Beyond Delhi

Choose Church Street in Bengaluru or Fort in Mumbai to try the same comparison on different street layouts. Dhoop covers 49 walking endpoints and 88 mapped benches in total. Open the weather panel to check current conditions and plan a walk today or tomorrow. For each upcoming hour, Dhoop combines the forecast direct sunlight strength with the seconds the chosen path spends outside building shade. Pick a suggestion to replay that departure.

## Where AWS fits

Amazon Corretto 21 runs our Java solar and shadow engine locally. It traces the example day against 2,280 building footprints and records changes in sunlight at 16,380 points across 1,481 walking links. The browser uses those results to find routes and animate both walks, even offline. For other dates a browser worker recalculates the shadows using the same geometry. GitHub Pages serves the hosted demo.

The three neighbourhoods use a clear-sky model of building shadows. A weather forecast describes the surrounding area. Trees, changing access and local cloud shadows remain outside our model. Most building heights are estimated. We show how the comparison changes when those estimates move by 20% in either direction. We checked 210,370 route combinations and 420,740 directed journeys. On small graphs we verified the search by trying every possible simple path.

## Credits

Weather data by [Open-Meteo](https://open-meteo.com/), CC BY 4.0. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), adapted under ODbL 1.0. The solar equations follow [NOAA](https://gml.noaa.gov/grad/solcalc/solareqns.PDF). The project uses React, TypeScript, Vite, Lucide, DM Sans, Manrope, Python, Shapely and NetworkX. [Full credits](../README.md#credits). OpenAI ChatGPT and Codex assisted with ideation, design, implementation, tests, documentation and demo preparation. The walkthrough uses synthesized narration.
