# Dhoop

**How much winter sun can you get for two extra minutes of walking?**

[Open the live map](https://staticdreamio.github.io/Dhoop/) · [Replay both walks](https://staticdreamio.github.io/Dhoop/#walk=9-8-48-2-sunny-replay) · [Download offline](https://staticdreamio.github.io/Dhoop/Dhoop-offline.zip) · [Walkthrough](docs/DEMO.md) · [How it works](docs/METHOD.md)

![Two walking routes around Central Park in Connaught Place, New Delhi](docs/desktop.jpg)

Choose a neighbourhood, set a walking budget and see where the sun reaches the pavement. Dhoop combines a building shadow model with [Open-Meteo](https://open-meteo.com/) weather forecasts. It can also tell you when a sunny bench is about to fall into shade.

## Three walks to try

| Map | Example walk | Winter demo | Landmarks | Benches |
| --- | --- | --- | ---: | ---: |
| [Connaught Place, New Delhi](https://staticdreamio.github.io/Dhoop/#walk=9-8-48-2-sunny) | Wenger’s to United Coffee House | 12:00 IST | 15 | 78 |
| [Church Street, Bengaluru](https://staticdreamio.github.io/Dhoop/?area=church#walk=1-16-48-2-sunny) | MG Road Boulevard to Opera Circle | 12:00 IST | 20 | 9 |
| [Fort, Mumbai](https://staticdreamio.github.io/Dhoop/?area=fort#walk=12-2-0-2-sunny) | Cross Maidan NW bend to Bhikha Behram Well | 08:00 IST | 14 | 1 |

Use the neighbourhood menu beside the logo to switch maps. **Show all landmarks** zooms out to the available endpoints. For closely spaced markers, use the Start and Destination menus. The three networks are separate.

[See Bengaluru](docs/bengaluru.jpg) · [See Mumbai](docs/mumbai.jpg) · [See Mumbai on a phone](docs/mumbai-mobile.jpg)

## When should I leave?

Open the **weather button** or tap the date below the clock. Check the current temperature, cloud cover, precipitation, sunrise and sunset for the selected area. The report includes its model time in IST. The online app checks for updates every 15 minutes while visible. Refresh also works on demand.

**Plan now** uses the current five-minute slot during 08:00–17:00 IST. Outside those hours you can plan for the next morning. Pick a bar to try that departure, or use the suggested hour. Dhoop ranks future hours by forecast direct sunlight strength multiplied by time out of building shade on the selected walk. It recalculates the route and moving shadows for each departure. [Read the calculation](docs/METHOD.md#weather-and-dates).

![Current conditions, forecast sunlight strength and a departure recommendation](docs/weather.jpg)

[See the forecast on a phone](docs/weather-mobile.jpg)

The weather is a regional model estimate. The route’s sun and shade counters describe what would be possible in clear skies. The suggestions use the forecast to compare times without inventing a street-level cloud measurement. The clock and shared walk link pin the date and departure, so a weather refresh will not move a walk you are inspecting.

For a repeatable comparison the map opens on **21 December 2026**. Choose **Today** or **Tomorrow** to recompute the shadows. The offline edition contains all three maps, the example day and the calendar calculation. It makes no weather requests.

## [Try Wenger’s to United Coffee House at noon](https://staticdreamio.github.io/Dhoop/#walk=9-8-48-2-sunny)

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

If you can leave later, [try the same walk at 08:00](https://staticdreamio.github.io/Dhoop/#walk=9-8-0-2-sunny-replay). The next hour's departure options include 08:45, with 6m 17s of estimated sun compared with 5m 26s at 08:00. Each departure gets its own route and replay under the same detour limit.

## What runs where

* **Amazon Corretto 21** runs [our Java shadow engine](tools/SunEngine.java) locally. It calculates the winter sun vector, tests rays against extruded footprints and samples paths at intervals of at most 1.25 m. Across the three maps it computes 161,429 walking link measurements and 9,592 bench checks per height scenario. A browser worker uses the same geometry for other dates.
* **TypeScript** solves a distance-constrained route search in the browser. It minimizes shaded metres, chooses the shorter walk on ties and prunes partial routes that cannot reach the destination in time. [Read the algorithm and test results](docs/METHOD.md).
* **React and Canvas** draw the city, project the same sun vectors, update comparisons and preserve a walk in a shareable URL. GitHub Pages serves static files. No API key, live tile service, geolocation or sign-in is required. Weather requests send only the selected map centre and forecast settings. Like other network requests, they expose the requester’s IP address to the provider.

## Run locally

Use Node.js 22.14+ and npm. The checked-in [area data](public/) includes the output of the Corretto runs.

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

This prototype covers three small neighbourhoods, with departures from 08:00 to 17:00 IST. It uses clear skies and a constant pace of 1.25 m/s. It includes building shade and mapped covered arcades. It omits weather, tree shade, terrain, queues and unmapped obstructions. Only 13 of 2,280 buildings have directly tagged heights. The rest use floor counts or assumptions. Check access and crossings on the ground. The estimates have not been field validated.

## Credits

* Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [adapted databases](data/README.md) are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
* Weather data by [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Dhoop rounds hourly values and combines them with walking times. The demo uses the [non-commercial API](https://open-meteo.com/en/terms).
* Sun geometry follows [NOAA solar equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF). The engine runs on [Amazon Corretto](https://aws.amazon.com/corretto/).
* The interface uses React, Lucide, DM Sans and Manrope. [Bundled licence notices](public/NOTICE.txt). Build tools include Vite and TypeScript. Optional map preparation uses Python, Shapely and NetworkX.
* OpenAI ChatGPT and Codex assisted with ideation, design, code, testing, documentation and demo preparation. See the [Winter Hacks write-up](docs/SUBMISSION.md).
