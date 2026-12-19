# Dhoop neighbourhood extracts

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The source maps and derived shadow databases listed below are offered under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The database includes height assumptions, derived pedestrian connectivity, landmark anchors and visibility estimates.

## Origin

These small OpenStreetMap extracts were retrieved on 19 December 2026. Each map uses a local coordinate system in metres, east and south of its centre. The original XML, account metadata and user identifiers are excluded. The [area definitions](../tools/areas.py) include bounding-box centres, projection scales, approximate public landmark anchors and suggested walks.

| Area and original XML | Source | Derived | Buildings | Links | Stops | Benches |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| [Connaught Place](https://api.openstreetmap.org/api/0.6/map?bbox=77.2121,28.6259,77.2270,28.6394) | [map.json](map.json) | [city.json](../public/city.json) | 485 | 895 | 15 | 78 |
| [Church Street](https://api.openstreetmap.org/api/0.6/map?bbox=77.59743,12.96807,77.61117,12.98153) | [church.json](church.json) | [church.json](../public/church.json) | 1,110 | 521 | 20 | 9 |
| [Fort](https://api.openstreetmap.org/api/0.6/map?bbox=72.82472,18.92522,72.83888,18.93868) | [fort.json](fort.json) | [fort.json](../public/fort.json) | 685 | 65 | 14 | 1 |

### File checksums

Upstream data will change over time. The bundled inputs are the ones used in the published comparisons.

| File | SHA-256 |
| --- | --- |
| Original XML · connaught.osm | `cd9d11ecb214e9f8b6c7000117f9062ed6fd13cd8dd77a8331c3d791b91c1edf` |
| Original XML · church.osm | `7a10e7410abef62d10a2bfbd2a9266d6635689fdc17920d51141ccc51290d30a` |
| Original XML · fort.osm | `5eea368c66184fad66d8b6233b240b049db5a80b560f0e3a0c58b6dd2c932865` |
| data/map.json | `d99341cbe060c390534ee10dc71e0490a4f03b7140d6977851bde4ec4edf56e4` |
| data/church.json | `cd0a0a54336bb32a7f8ec19df82d49205f0649cd427333b5233b1ccbac7f9187` |
| data/fort.json | `32d6c52f7a74054d5a69bd0e2c36160b544a3d8e2d449596c5ff5be72c584d64` |
| public/city.json | `67c52f6ad7d1b94d125c014c9e0926851603e52b75fbcbfe51533477d9dfe9da` |
| public/church.json | `824b09980deb13e10e0968ae7eec376cdc3fbb6aba0eb486eb0f2214a7047e8b` |
| public/fort.json | `1f1b94333425e0fb2ae3b2e77b18373c0db9617a7b50cb9df37f8f6355ccf697` |

## Processing

* Each projection uses 110,800 m per latitude degree. Longitude scales are 97,800 m in Delhi, 108,478 m in Bengaluru and 105,298 m in Mumbai. The scene includes extra buildings outside the walking area for low winter sun.
* The extractor preserves holes in building outlines. Thirteen heights are tagged directly. For 394 footprints it multiplies mapped levels by 3.4 m. For the other 1,873 it assumes three levels, or one for small structures such as sheds. Uniform extrusions omit roof shapes and setbacks.
* The walking graph uses connected footways, paths, steps, pedestrian streets and mapped colonnades. It excludes restricted ways tagged private or no, underground passages and ordinary vehicle roads. Detected covered links remain shaded. The largest component inside a 445 m radius is pruned of dead ends without landmarks. Anchors snap to distinct nearby vertices no farther than 35 m from each original point. The two Cross Maidan bends in Fort use descriptive labels for actual turns in the footway. They do not refer to named entrances. The graph excludes unmapped connections, so some pairs have only a single available route. This is an exploratory model. Access, gates, crossings and opening hours require on-site checks.
* Benches come from mapped points or the midpoint of a mapped bench line within 340 m. Local bench numbers refer only to this snapshot. Their visibility is evaluated at ground level.
* Trees, road widths and colours are for orientation. Trees, local haze, weather, awnings and terrain are outside the sunlight calculation. At low sun angles a distant off-map tower could affect the result.

The `replay` object contains the minute-of-day origin, minute-by-minute sun vectors and an array of transitions for each sample on each link. Samples are ordered from the link's first vertex to its second. A transition toggles sunlight at the specified minute offset, starting in shade. The extra data covers walks finishing after the last selectable departure.

## Regeneration

Rebuilding shadows needs only the bundled map, Python 3.11+ and a JDK 21. Run `python tools/prepare.py` from the repository root. The generator writes the default and two height scenarios to a static JSON asset. Its `lower` and `higher` objects store differences in shaded metres by edge ID. Omitted edges have the baseline value.

To inspect a newer extract, save one linked XML file under .work. In a separate virtual environment install `shapely==2.1.2` and `networkx==3.6.1`. The corresponding command below replaces that area's source JSON. Review anchors, connectivity, height counts and credits before rerunning the shadow engine.

```sh
python tools/extract.py .work/connaught.osm delhi
python tools/extract.py .work/church.osm church
python tools/extract.py .work/fort.osm fort
```

The online app fetches current conditions separately from [Open-Meteo](https://open-meteo.com/en/docs). No weather response is stored in the map assets. See [weather and dates](../docs/METHOD.md#weather-and-dates) for the time alignment and ranking method.
