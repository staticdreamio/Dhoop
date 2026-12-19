# Try Dhoop in 90 seconds

1. Open [the lunch walk](https://parth171106.github.io/Dhoop/#walk=9-8-48-2-sunny). The orange line passes the park. The dark line follows the shorter route. Select either walk to highlight it.
2. Pick **0 min** to see the shortest walk alone. Then choose **1 min**. Only four seconds of extra walking add almost three minutes of estimated sunlight. Choose **2 min** and compare again.
3. Press **Play the day** or move the slider from 08:00 to 17:00. Watch the coloured shadows move. Zoom or drag the map and use **Fit map** to return to the route. Tap a landmark to change the destination. **Copy walk link** lets another person open the same comparison.
4. Return to noon and open **Benches**. Choose **Bench 5**. Its next change is at 12:35. Drag to that time and use **Next sunny bench**.
5. Open **How Dhoop works** with the question mark. Inspect the height scenarios, coverage and assumptions. On mobile, expand the bottom panel to change the walk or select a bench.

## Reproduce the AWS computation

Use [Amazon Corretto 21](https://docs.aws.amazon.com/corretto/latest/corretto-21-ug/downloads-list.html) with Python 3.11+ and run the following commands from the repository.

```sh
java -version
python tools/check.py
```

This compiles the Java engine, checks its geometry, runs all three height scenarios on the bundled map and compares each result with the shipped data. For the routing tests, run `npm ci` followed by `npm test` using Node.js 22.14 or newer.

The browser uses the same clock and edge indices as the Java output. Changing a detour budget recomputes the optimum locally, so the walkthrough requires no paid account or live map API.
