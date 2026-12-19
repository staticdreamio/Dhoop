# Dhoop

**How much winter sun can you get for two extra minutes of walking?**

[Open the live map](https://parth171106.github.io/Dhoop/) · [Replay both walks](https://parth171106.github.io/Dhoop/#walk=9-8-48-2-sunny-replay) · [Download offline](https://parth171106.github.io/Dhoop/Dhoop-offline.zip) · [Walkthrough](docs/DEMO.md) · [How it works](docs/METHOD.md)

![Two walking routes around Central Park in Connaught Place, New Delhi](docs/desktop.jpg)

Crossing Connaught Place on a winter lunch break, you can take a covered arcade or follow the edge of Central Park. Dhoop makes that choice visible. Change the time, choose two of 15 landmarks, then decide how long you can spare. The map also shows which of 78 benches should still be in sunlight when you sit down.

## [Try Wenger’s to United Coffee House at noon](https://parth171106.github.io/Dhoop/#walk=9-8-48-2-sunny)

The detour limit is the maximum extra time you are willing to walk. Each row compares a different path with the same start and destination. All changes are relative to the shortest walk.

| Detour limit | Total walk | In sun | In shade | Extra walking | Less shade | More sun |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0 min | 7m 09s | 1m 37s | 5m 32s | — | — | — |
| 1 min | 7m 13s | 4m 36s | 2m 37s | 4s | 2m 55s | **2m 59s** |
| 2 min | 8m 31s | 6m 19s | 2m 12s | 1m 22s | 3m 20s | **4m 42s** |

**Where do the extra 4m 42s come from?** Changing paths trades 3m 20s of shade for sunshine. Add 1m 22s of extra walking and the gain is 4m 42s. You can also subtract the sun columns directly, 6m 19s − 1m 37s = 4m 42s.

The one-minute option is just 4.978 m longer, but it cuts the distance in covered arcades from about 378 m to 152 m. A small change in distance can mean a large change in exposure.

These are **departure-time estimates**. We round total walk and sunlight to whole seconds, then subtract to get shade so each row adds up. [Check the raw distances and calculations](docs/METHOD.md#check-the-noon-example).

Open the question mark to see what happens when estimated buildings get 20% shorter or taller. In **Benches**, pick **Bench 5** at noon and move the clock to 12:35.

[Mobile planner](docs/mobile.jpg) · [Mobile replay](docs/replay-mobile.jpg) · [Bench map](docs/benches.jpg)

## What happens as the sun moves?

![Two walkers crossing Connaught Place with synchronized sun and shade timelines](docs/replay.jpg)

The planner chooses paths using shadows at the departure time. **Replay both walks** follows those paths side by side, checking the light at the time each walker passes each point. At noon, sunlight on the longer walk drops by one second and sunlight on the shorter walk rises by one second. The replay gain is **6m 18s − 1m 38s = 4m 40s**.

If you can leave later, [try the same walk at 08:00](https://parth171106.github.io/Dhoop/#walk=9-8-0-2-sunny-replay). The next hour's departure options include 08:45, with 6m 17s of estimated sun compared with 5m 26s at 08:00. Each departure gets its own route and replay under the same detour limit.

## What runs where

* **Amazon Corretto 21** runs [our Java shadow engine](tools/SunEngine.java) locally. It calculates the winter sun vector, tests rays against extruded footprints and samples paths at intervals of at most 1.25 m. It computes 97,555 link measurements and 8,502 bench checks per height scenario.
* **TypeScript** solves a distance-constrained route search in the browser. It minimizes shaded metres, chooses the shorter walk on ties and prunes partial routes that cannot reach the destination in time. [Read the algorithm and test results](docs/METHOD.md).
* **React and Canvas** draw the city, project the same sun vectors, update comparisons and preserve a walk in a shareable URL. GitHub Pages serves static files. No API key, live tile service, geolocation or sign-in is required.

## Run locally

Use Node.js 22.14+ and npm. The checked-in [city data](public/city.json) includes the output of the Corretto runs.

```sh
npm ci
npm run dev
```

The development server prints its loopback address. Run `npm run build` for production and `npm run preview` to serve that output. After building, `python tools/offline.py` makes **build/Dhoop.html**, which embeds the city, JavaScript, CSS and fonts in one portable file.

## Verify the computation

Use Python 3.11+ and [Amazon Corretto 21](https://docs.aws.amazon.com/corretto/latest/corretto-21-ug/downloads-list.html) on PATH or set JAVA_HOME.

```sh
python tools/check.py
npm test
```

The checks reproduce all three height scenarios, compare 40,000 test rays with an independent geometry calculation and check every landmark pair, time and budget. The solver also competes against an exhaustive search on small graphs. To regenerate the shipped data, run `python tools/prepare.py`. [Data provenance and optional OSM extraction](data/README.md).

## Limits

This prototype covers Connaught Place, New Delhi on **21 December 2026**, with departures from 08:00 to 17:00 IST. It uses clear skies and a constant pace of 1.25 m/s. It includes building shade and mapped covered arcades. It omits weather, tree shade, terrain, queues and unmapped obstructions. Only one of 485 buildings has a directly tagged height. The rest use floor counts or assumptions. Check access and crossings on the ground. The estimates have not been field validated.

## Credits

* Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Both [adapted databases](data/README.md) are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
* Sun geometry follows [NOAA solar equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF). The engine runs on [Amazon Corretto](https://aws.amazon.com/corretto/).
* The interface uses React, Lucide, DM Sans and Manrope. [Bundled licence notices](public/NOTICE.txt). Build tools include Vite and TypeScript. Optional map preparation uses Python, Shapely and NetworkX.
* OpenAI ChatGPT and Codex assisted with ideation, design, code, testing, documentation and demo preparation. See the [Winter Hacks write-up](docs/SUBMISSION.md).
