# The Connaught Place extract

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The adapted databases [map.json](map.json) and [city.json](../public/city.json) are offered under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The database includes height assumptions, derived pedestrian connectivity, landmark anchors and visibility estimates.

## Origin

The source is the [OpenStreetMap API bounding box](https://api.openstreetmap.org/api/0.6/map?bbox=77.2121,28.6259,77.2270,28.6394), retrieved 19 December 2026. The checked-in geometry is the reproducible input. The API changes as contributors edit the map. Contributor metadata, private accounts and the original XML are excluded.

| File | SHA-256 |
| --- | --- |
| Original API response | `cd9d11ecb214e9f8b6c7000117f9062ed6fd13cd8dd77a8331c3d791b91c1edf` |
| map.json | `d99341cbe060c390534ee10dc71e0490a4f03b7140d6977851bde4ec4edf56e4` |
| public/city.json | `67c52f6ad7d1b94d125c014c9e0926851603e52b75fbcbfe51533477d9dfe9da` |

## Processing

* Local metre coordinates run east and south of 28.63281 N, 77.219708 E. The projection uses 97,800 m per longitude degree and 110,800 m per latitude degree across this small area. The scene includes extra buildings outside the walking area for low winter sun.
* The extractor preserves holes in building outlines. One height is tagged directly. For 116 footprints it multiplies mapped levels by 3.4 m. For the other 368 it assumes three levels, or one for small structures such as sheds. Uniform extrusions omit roof shapes and setbacks.
* The walking graph uses connected footways, paths, steps, pedestrian streets and mapped colonnades. It excludes restricted ways tagged private or no, underground passages and ordinary vehicle roads. Detected covered links remain shaded. The largest component inside a 445 m radius is pruned of dead ends without landmarks. Fifteen public landmark anchors snap to nearby vertices. This is an exploratory model. Access, gates, crossings and opening hours require on-site checks.
* Benches come from mapped points or the midpoint of a mapped bench line within 340 m. Local bench numbers refer only to this snapshot. Their visibility is evaluated at ground level.
* Trees, road widths and colours are for orientation. Trees, local haze, weather, awnings and terrain are outside the sunlight calculation. At low sun angles a distant off-map tower could affect the result.

The `replay` object contains the minute-of-day origin, minute-by-minute sun vectors and an array of transitions for each sample on each link. Samples are ordered from the link's first vertex to its second. A transition toggles sunlight at the specified minute offset, starting in shade. The extra data covers walks finishing after the last selectable departure.

## Regeneration

Rebuilding shadows needs only the bundled map, Python 3.11+ and a JDK 21. Run `python tools/prepare.py` from the repository root. The generator writes the default and two height scenarios to a static JSON asset. Its `lower` and `higher` objects store differences in shaded metres by edge ID. Omitted edges have the baseline value.

To inspect a newer extract, save the linked XML as `.work/connaught.osm`. In a separate virtual environment install `shapely==2.1.2` and `networkx==3.6.1`, then run `python tools/extract.py .work/connaught.osm`. This overwrites map.json. Check the snapped landmarks, level counts, defaults, assertions and credits before rebuilding against changed geography.
