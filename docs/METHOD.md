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

## The sky

[SunEngine.java](../tools/SunEngine.java) uses the [NOAA fractional-year equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF) with Indian Standard Time and the centre of Connaught Place. It computes equation of time, declination and hour angle, then an east, south, up vector every five minutes from 08:00 through 17:00 on 21 December 2026. At solar noon the model puts the sun roughly 38° above the southern horizon.

A pedestrian link is divided into equal intervals no longer than 1.25 m. For each midpoint, a ray points toward the sun. To find a block that can intercept that ray, the engine indexes the bounds of each swept footprint in a 20 m grid. It tests walls only up to the height of the roof. Even-odd polygon filling keeps courtyards open. For example, a 10 m wall under a 45° sun casts a 10 m shadow on flat ground.

Amazon Corretto 21 executes the Java engine. Independent clock snapshots run in parallel and are serialized in time order. Each baseline run covers 895 links and 78 benches at 109 times. The browser projects the same buildings along the same sun vectors. The route solver reads the calculated link costs directly. No tile service, location permission or cloud account is needed.

## The route

[route.ts](../src/route.ts) first runs Dijkstra from the destination. Those distances provide the length of the shortest walk and a lower bound on how far any partial walk still needs to go.

1. Store a candidate at a junction as the shaded length, total length and previous candidate. Search in order of shaded length, breaking ties by total length. All arithmetic in the queue is in integer millimetres.
2. Discard an arrival if its length plus the shortest remaining distance would exceed the cap. Also discard a candidate when another arrival at that junction is at least as good on both measures. Both tests are safe because the remaining suffix costs the same from that junction in a fixed snapshot.
3. Stop at the first feasible destination popped from the queue, or retain the shortest walk when shade cannot be improved. Traversing a cycle adds length and never removes shade. The reverse journey uses the same path in reverse.

The selected time is a stationary snapshot. A real walker sees the sun move, may pause at crossings, and may travel at a different pace. Times are rounded to the nearest second for comparison. That display precision does not imply field accuracy.

## Sensitivity and checks

The model repeats the full calculation with all estimated heights multiplied by 0.8, then 1.2. It measures the **same two paths** in each scenario. For the default noon example, the displayed additional sunlight is 291 seconds with shorter buildings, 282 seconds at baseline, and 278 seconds with taller buildings. This is a sensitivity check. It cannot establish confidence bounds or validate unmapped obstacles.

The Java suite checks solar direction, a 45° wall, an open courtyard, covered walkways and 40,000 rays against an independent rectangle intersection calculation. The route suite compares 600 small constrained searches against enumeration of all simple paths. On the actual graph it checks 105 pairs × 109 snapshots × five budgets for connectivity, distance, shade and cycles.

At a two-minute cap, 6,279 of the 11,445 pair/time combinations gained at least one displayed second of sunlight, including 4,299 that gained a minute or more. This weights every pair and time equally. It is a simulation result, with no measured pedestrian demand or field validation.
