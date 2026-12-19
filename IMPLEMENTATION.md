# Dhoop implementation plan

Build a complete winter lunchtime walk in Connaught Place, Delhi. The question to answer in one interaction is how much direct sun a walker can gain within two extra minutes. Use an independent repository and a static, free demo.

1. Extract the walkable network, building footprints, green space, roads and landmarks from OpenStreetMap. Check connectivity, source attribution and the extent of missing height data. Use disclosed estimates for gaps.
2. Use Amazon Corretto 21 to compute the winter sun position and project the silhouettes of buildings at successive times in Indian Standard Time. Measure shaded walking distance and look for connected walks that minimize it within the chosen time budget. Check solar direction, shadow lengths and the optimizer against independent cases.
3. Build a tactile city map with extruded blocks and moving shadows, clear endpoints, a draggable clock, comparative routes and a way to explore sunny stops. Bundle all assets for local use. Keep the supported area and clear-sky assumptions visible.
4. Check real route pairs and time changes, viewport sizes, keyboard controls, reproducibility, load time, attribution and the production bundle. Include source, a walkthrough, a submission draft and a local demo recording if feasible.
5. Publish the checked work to a separate public parth171106/Dhoop repository and a free GitHub Pages site. Confirm access signed out. Leave the final contest entry and video upload to the entrant.

If imagery or external services fail, the bundled geometry and precomputed results must still work. Avoid depending on a live provider, API keys, paid services or graphics acceleration.

## Additional maps and current conditions

1. Check pedestrian connectivity on small OpenStreetMap extracts and retain separate networks for Church Street and Fort. Generate the winter examples with Corretto and check every route fits its replay window.
2. Run a second implementation of the ray tests in a browser worker for the chosen calendar day. Compare all three example outputs against Java.
3. Fetch only area-level weather from Open-Meteo. Rank whole-hour departures by forecast beam strength and the simulated time out of building shade. Keep planning available when the provider is offline.
4. Verify desktop, phone and offline behaviour, update examples and publish the checked build.
