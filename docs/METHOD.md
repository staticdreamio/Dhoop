# What the route comparison measures

**The question** is how little time you can spend in building shade while getting somewhere on foot. The unit of cost is shaded metres. At a constant 1.25 m/s, two extra minutes permit at most 150 extra metres. A longer loop in full sun would inflate a simple sunlight total. Minimizing shade with a shorter-distance tie break rules that out.

## Check the noon example

At 1.25 m/s, divide total metres by 1.25 to get walking seconds. Subtract shaded metres from total metres, then divide by 1.25 to get direct-sun seconds. Each row is the actual sequence of links chosen from Wenger’s to United Coffee House at noon, with sunlight held at departure.

| Detour limit | Walk (m) | Shade (m) | Sun (m) | Walk (s) | Sun (s) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 min | 535.654 | 414.181 | 121.473 | 428.5232 | 97.1784 |
| 1 min | 540.632 | 195.541 | 345.091 | 432.5056 | 276.0728 |
| 2 min | 638.608 | 164.584 | 474.024 | 510.8864 | 379.2192 |

The two-minute alternative adds 102.954 m and avoids 249.597 m of shade. Together those changes add 352.551 m of sunlight, or **282.0408 s**. This is about 4m 42s. The actual detour is 82.3632 s, within the 120 s limit.

We round walking and sunlight times to the nearest second and use the difference for displayed shade. For the shortest walk that gives 429 − 97 = 332 seconds. Rounding the raw shade independently would give 331 seconds, leaving a one-second gap. Whole-second changes use the displayed values. The extra decimal places above make the arithmetic reproducible and say nothing about measurement accuracy.

If you are **already taking the one-minute option**, moving to the two-minute option adds 1m 18s of walking and saves another 25s of shade. The additional sunlight between those two rows is 1m 43s. The 4m 42s gain always refers to the original shortest walk.

## Weather and dates

The **Winter demo** loads Corretto’s saved 21 December 2026 visibility data for the selected map. Other dates run the same ray tests in [a browser worker](../src/sun.ts). The Java and browser paths are compared at every saved minute, every walking sample, all bench checks and both height variations across all three maps. No solar angle is reused from a different day.

The online edition requests [Open-Meteo forecast data](https://open-meteo.com/en/docs) for the map centre. This is model output for a grid cell near that point. The city is determined by the switcher. Dhoop never asks for device coordinates. Weather can update independently from the walk.

* Current temperature, cloud cover and precipitation come with the model timestamp in Indian Standard Time. The app checks every 15 minutes while visible and when the tab becomes active again. Cached reports stay in tab memory only. A failed refresh or a reading over 45 minutes old is flagged and no longer drives suggestions. Manual refresh is available. The offline HTML skips the network entirely.
* The chart uses the remaining full hours between 08:00 and 17:00, or tomorrow’s window if none remain. Forecast dates follow IST, even on a device abroad. For a 10:00 departure the chart pairs cloud cover at 10:00 with the mean direct normal irradiance and precipitation probability for 10:00–11:00, which the API timestamps at 11:00. No missing readings are converted to zeros.
* At each candidate start time Dhoop recomputes the chosen route under the current detour budget, then replays it through the changing shadows. Every supported walk fits within one hour. Ranking uses **mean direct normal irradiance (W/m²) × replay seconds in the open ÷ 3,600**. This gives a comparison in Wh/m² on a plane perpendicular to the sunlight, assuming constant beam strength for the hour. It does not estimate energy received by a person. Ties prefer lower precipitation probability, less cloud, then an earlier start. No positive score means no top pick. If calculating the route fails, the chart labels its forecast-only ranking.
* The sunlight durations in the planner and replay remain geometric clear-sky values. The chart in **Replay** still compares the next hour of walking in five-minute steps based on unshaded time alone. The weather chart compares whole-hour start times using a forecast.

## The sky

[SunEngine.java](../tools/SunEngine.java) uses the [NOAA fractional-year equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF) with Indian Standard Time and the centre of the selected area. It computes equation of time, declination and hour angle, then an east, south, up vector every five minutes from 08:00 through 17:00 on 21 December 2026. At solar noon the model puts the sun roughly 38° above the southern horizon.

A pedestrian link is divided into equal intervals no longer than 1.25 m. For each midpoint, a ray points toward the sun. To find a block that can intercept that ray, the engine indexes the bounds of each swept footprint in a 20 m grid. It tests walls only up to the height of the roof. Even-odd polygon filling keeps courtyards open. For example, a 10 m wall under a 45° sun casts a 10 m shadow on flat ground.

Amazon Corretto 21 executes the Java engine. Independent clock snapshots run in parallel and are serialized in time order. In Connaught Place the baseline run covers 895 links and 78 benches at 109 times. Bengaluru adds 521 links and 9 benches. Mumbai adds 65 links and 1 bench. The browser projects the same buildings along the same sun vectors. The route solver reads the calculated link costs directly. No tile service, location permission or cloud account is needed.

## The route

[route.ts](../src/route.ts) first runs Dijkstra from the destination. Those distances provide the length of the shortest walk and a lower bound on how far any partial walk still needs to go.

1. Store a candidate at a junction as the shaded length, total length and previous candidate. Search in order of shaded length, breaking ties by total length. All arithmetic in the queue is in integer millimetres.
2. Discard an arrival if its length plus the shortest remaining distance would exceed the cap. Also discard a candidate when another arrival at that junction is at least as good on both measures. Both tests are safe because the remaining suffix costs the same from that junction in a fixed snapshot.
3. Stop at the first feasible destination popped from the queue, or retain the shortest walk when shade cannot be improved. Traversing a cycle adds length and never removes shade. The reverse journey uses the same path in reverse.

The route search uses the shadows at departure. The replay checks the selected paths with changing shadows. Neither accounts for pauses at crossings or changes in pace.

## As the walkers move

The [replay](https://staticdreamio.github.io/Dhoop/#walk=9-8-48-2-sunny-replay) keeps both paths fixed. For each of Delhi’s 8,342 sampling points, the Java engine computes sunlight visibility every minute from 08:00 through 17:20. The last 20 minutes cover journeys starting at 17:00. The longest tested Delhi walk takes 16m 59s. Bengaluru has a 25-minute extension for walks up to 22m 04s. Mumbai uses 20 extra minutes for walks up to 11m 33s. Storing only transitions reduces 4,679,862 visibility states to 12,681 changes. Each sample starts shaded, and a change at minute zero means it starts in sunlight.

[journey.ts](../src/journey.ts) divides the distance already walked plus half the next sample interval by 1.25 m/s. It takes the visibility at the nearest minute to that passing time and adds the interval's duration to the appropriate total. A reverse walk visits samples in reverse order, so it may get a different amount of sun. Walkers stop accumulating sunlight at their own arrivals.

At noon the replay estimates **6m 18s in sun versus 1m 38s**, a gain of **4m 40s**. That is two seconds less than the departure estimate because the shade moves. The height sensitivity panel still applies to the departure snapshot.

For each possible departure in the next hour, the app repeats the original search and replays the proposed walk. It compares up to 13 departures five minutes apart, ending at 17:00. The chart ranks these proposals by total sunlight, then by shorter duration and earlier departure. It does not search every possible path under a changing sky.

## Sensitivity and checks

The model repeats the full calculation with all estimated heights multiplied by 0.8, then 1.2. It measures the **same two paths** in each scenario. For the default noon example, the displayed additional sunlight is 291 seconds with shorter buildings, 282 seconds at baseline, and 278 seconds with taller buildings. This is a sensitivity check. It cannot establish confidence bounds or validate unmapped obstacles.

The Java suite checks solar direction, a 45° wall, an open courtyard, covered walkways and 40,000 rays against an independent rectangle intersection calculation. The route suite compares 600 small constrained searches against enumeration of all simple paths. Across the three maps it checks 386 unordered pairs × 109 snapshots × five budgets for a total of 210,370 planner comparisons. Both travel directions give 420,740 tested journeys.

In Delhi at a two-minute cap, 6,279 of the 11,445 pair/time combinations gained at least one displayed second of sunlight, including 4,299 that gained a minute or more. This weights every pair and time equally. It is a simulation result, with no measured pedestrian demand or field validation.
