# Try Dhoop in 90 seconds

1. Open [the lunch walk](https://staticdreamio.github.io/Dhoop/#walk=9-8-48-2-sunny). The orange line passes the park. The dark line follows the shorter route. Select either walk to highlight it.
2. Pick **0 min** to see the shortest walk alone. Then choose **1 min**. Four extra seconds buy 2m 59s more sunlight by avoiding shaded arcades. Choose **2 min** and open the gain breakdown. The 4m 42s difference is 3m 20s less shade plus 1m 22s of extra walking. Both comparisons use the shortest walk as their baseline.
3. Select **Replay both walks** and scrub the two timelines. Each walker stops accumulating sunlight on arrival. The moving shadows trim the estimated gain by two seconds. Use **Planner** to go back.
4. Set the clock to 08:00 and open replay again. In **When should I leave?**, compare the next hour and try 08:45. The proposed walk gets an extra 51 seconds of direct sun compared with 08:00.
5. In the planner, press **Play the day** or move the slider. Zoom or drag the map and use **Fit map** to return to the route. Tap a landmark to change the destination. A walk link lets another person open the same comparison.
6. Return to noon and open **Benches**. Choose **Bench 5**. Its next change is at 12:35. Drag to that time and use **Next sunny bench**.
7. Open **How Dhoop works** with the question mark. Inspect the height scenarios, coverage and assumptions. On mobile, expand the bottom panel to change the walk or select a bench.

## Choose an area and a real forecast

1. Select **Church Street · Bengaluru** beside the logo, then **Show all landmarks**. Try the metro or a bookshop. Switch to **Fort · Mumbai** to see how the long morning shadows change a walk near Cross Maidan.
2. Open the weather control. Check the area and report time, then compare hourly forecast strength with the time your chosen walk stays out of building shade. Select an hour. The map recalculates shadows on the chosen date. A link to the walk keeps that date and time.
3. Compare **Today**, **Tomorrow** and **Winter demo**. Weather only appears online. The standalone file includes all maps and works without a forecast.

## Reproduce the AWS computation

Use [Amazon Corretto 21](https://docs.aws.amazon.com/corretto/latest/corretto-21-ug/downloads-list.html) with Python 3.11+ and run the following commands from the repository.

```sh
java -version
python tools/check.py
```

This compiles the Java engine, checks its geometry, runs the minute-by-minute visibility calculation and all three height scenarios on the bundled map, and compares each result with the shipped data. With Node.js 22.14 or newer, `npm ci` followed by `npm test` checks 210,370 planner comparisons and 420,740 journeys in both directions.

The browser uses the same clock and edge indices as the Java output. Changing a detour budget recomputes the optimum locally, so the walkthrough requires no paid account or live map API.
