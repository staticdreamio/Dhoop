"""Regenerate a neighbourhood extract from the OSM API bounds in data/README.md.

Regeneration is optional. The reviewed, anonymous data extract is bundled.
"""
import json
import math
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import networkx as nx
from shapely.geometry import LineString, Polygon, box
from shapely.ops import polygonize
from areas import AREAS

ROOT = Path(__file__).resolve().parents[1]
EXTENT = box(-690, -680, 690, 680)
WALK = {"footway", "path", "pedestrian", "steps"}
WIDTH = {
    "primary": 11, "secondary": 9, "secondary_link": 7, "tertiary": 8,
    "living_street": 5, "service": 4, "unclassified": 5, "residential": 6,
}
# Approximate public landmark anchors in local metres. Snap to the closest
# connected walking vertex and show the resulting point, never a fictitious link.
ANCHORS = [
    ("Rajiv Chowk Gate 1", -93, -103), ("Rajiv Chowk Gate 3", 102, -92),
    ("Rajiv Chowk Gate 6", -46, 135), ("Rajiv Chowk Gate 7", -133, 52),
    ("Central Park", 20, -24), ("Palika Park", -78, 226),
    ("PVR Plaza", -1, -253), ("Odeon Cinema", 135, -167),
    ("United Coffee House", 163, 48), ("Wenger’s", -160, -63),
    ("India Post", -177, 9), ("Khadi India", -290, 190),
    ("PVR Rivoli", -330, 201), ("F Block", 107, 134),
    ("G Block", -290, -11), ("M Block", 295, 17),
]
LABELS = [
    ("Central Park", -18, 0), ("Palika Park", -80, 237),
    ("A Block", -192, -5), ("B Block", -92, -160), ("C Block", 61, -178),
    ("D Block", 159, -105), ("E Block", 190, 15), ("F Block", 89, 168),
    ("G Block", -268, -13), ("H Block", -102, -246), ("K Block", 93, -249),
    ("L Block", 211, -178), ("M Block", 270, 16), ("N Block", 155, 228),
]


def tags(elem):
    return {tag.get("k"): tag.get("v") for tag in elem.findall("tag")}


def refs(way):
    return [n.get("ref") for n in way.findall("nd")]


def xy(node, area):
    # Local tangent plane, short distances only.
    lat, lon = area["center"]
    return [round((float(node.get("lon")) - lon) * area["east"], 2),
            round((lat - float(node.get("lat"))) * 110800, 2)]


def pieces(shape, kind):
    if shape.is_empty:
        return
    if shape.geom_type == kind:
        yield shape
    elif hasattr(shape, "geoms"):
        for geom in shape.geoms:
            yield from pieces(geom, kind)


def coords(line):
    return [[round(x, 2), round(y, 2)] for x, y in line.coords]


def rings(poly):
    return [coords(line) for line in [poly.exterior, *poly.interiors]]


def positive(s):
    try:
        n = float(s.removesuffix("m").strip())
        return n if 0 < n < 200 else None
    except ValueError:
        return None


def extract(filename, name_id="delhi"):
    area = AREAS[name_id]
    osm = ET.parse(filename)
    nodes = {n.get("id"): xy(n, area) for n in osm.findall("node")}
    ways = {w.get("id"): w for w in osm.findall("way")}
    graph = nx.Graph()
    buildings, parks, roads, trees, benches = [], [], [], [], []

    def building(geom, t):
        if t.get("building") in ("no", "construction") or t.get("building:levels") == "0":
            return
        if t.get("location") == "underground" or t.get("layer", "").startswith("-"):
            return
        h = positive(t.get("height", ""))
        levels = positive(t.get("building:levels", ""))
        assumed = 1 if t.get("building") in {"toilets", "shed", "roof"} else 3
        for poly in pieces(geom.buffer(0).intersection(EXTENT), "Polygon"):
            if poly.area >= 6:
                buildings.append({"rings": rings(poly.simplify(.12)),
                                  "h": round(h or (levels or assumed) * 3.4, 2),
                                  "estimated": h is None, "levels": levels})

    # Use relation exteriors once. Keep open courtyards clear.
    used = set()
    for rel in osm.findall("relation"):
        t = tags(rel)
        if "building" not in t:
            continue
        parts = {"outer": [], "inner": []}
        for m in rel.findall("member"):
            key, role = m.get("ref"), m.get("role")
            if role in parts and key in ways:
                parts[role].append(LineString([nodes[n] for n in refs(ways[key])]))
                if role == "outer":
                    used.add(key)
        for poly in polygonize(parts["outer"]):
            for inner in polygonize(parts["inner"]):
                poly = poly.difference(inner)
            building(poly, t)

    def add_point(t, p):
        if t.get("amenity") == "bench" and math.hypot(*p) <= 340:
            benches.append(p)
        if t.get("natural") == "tree" and math.hypot(*p) < 550:
            trees.append(p)

    for n in osm.findall("node"):
        add_point(tags(n), nodes[n.get("id")])
    for key, way in ways.items():
        t, ids = tags(way), refs(way)
        pts = [nodes[i] for i in ids]
        if len(pts) < 2:
            continue
        if t.get("amenity") == "bench":
            mid = LineString(pts).interpolate(.5, normalized=True)
            add_point(t, [round(mid.x, 2), round(mid.y, 2)])
        if len(pts) >= 4 and ids[0] == ids[-1]:
            if "building" in t and key not in used:
                building(Polygon(pts), t)
            if t.get("leisure") in {"park", "garden"} or t.get("landuse") == "grass":
                parks.extend(rings(p) for p in pieces(
                    Polygon(pts).buffer(0).intersection(EXTENT), "Polygon"))
        highway = t.get("highway", "")
        arcade = t.get("covered") == "colonnade"
        walking = highway in WALK or (highway == "corridor" and arcade)
        if not walking and highway not in WIDTH:
            continue
        if (t.get("tunnel") == "yes" or "-" in t.get("level", "") or
                t.get("location") == "underground" or (t.get("indoor") == "yes" and not arcade)):
            continue
        width = WIDTH.get(highway, 2.5 if highway != "pedestrian" else 4)
        kind = "walk" if walking else "major" if width >= 7 else "local"
        for line in pieces(LineString(pts).intersection(EXTENT), "LineString"):
            roads.append({"points": coords(line), "width": width, "kind": kind})
        if (not walking or t.get("area") == "yes" or t.get("access") in {"private", "no"}
                or t.get("foot") in {"private", "no"}):
            continue
        covered = arcade or t.get("covered") == "yes" or t.get("tunnel") == "building_passage"
        for a, b in zip(ids, ids[1:]):
            d = math.dist(nodes[a], nodes[b])
            if d > .01 and max(math.hypot(*nodes[i]) for i in (a, b)) <= 445:
                graph.add_edge(a, b, length=round(d, 3), covered=covered)

    component = max(nx.connected_components(graph), key=len)
    graph = graph.subgraph(component).copy()
    places = []
    for name, x, y in area.get("anchors", ANCHORS):
        key = min(graph, key=lambda n: math.dist(nodes[n], (x, y)))
        distance = math.dist(nodes[key], (x, y))
        print(f"{name:24} {distance:4.1f} m from anchor, vertex {nodes[key]}")
        if distance <= 35 and key not in {v for _, v in places}:
            places.append((name, key))
        elif name_id != "delhi":
            print("Skipped distant or duplicate landmark", name)
    # Remove branches that cannot appear in a simple path between landmarks.
    stops = {key for _, key in places}
    leaves = [key for key in graph if graph.degree(key) == 1 and key not in stops]
    while leaves:
        leaf = leaves.pop()
        neighbor = next(iter(graph[leaf]))
        graph.remove_node(leaf)
        if graph.degree(neighbor) == 1 and neighbor not in stops:
            leaves.append(neighbor)

    index = {key: i for i, key in enumerate(sorted(graph))}
    edges, covered = [], []
    for a, b, values in sorted(graph.edges(data=True)):
        if values["covered"]:
            covered.append(len(edges))
        edges.append([index[a], index[b], values["length"]])
    return dict(center=list(area["center"]), date="2026-12-21", buildings=buildings, roads=roads,
                parks=parks, trees=trees, benches=benches, covered=covered,
                nodes=[nodes[key] for key in index], edges=edges,
                places=[dict(name=name, node=index[key]) for name, key in places],
                labels=[dict(name=name, point=[x, y]) for name, x, y in area.get("labels", LABELS)])


if __name__ == "__main__":
    name_id = sys.argv[2] if len(sys.argv) > 2 else "delhi"
    city = extract(sys.argv[1], name_id)
    print({k: len(v) for k, v in city.items() if isinstance(v, list)})
    out = ROOT / "data" / (AREAS[name_id]["source"] + ".json")
    out.write_bytes((json.dumps(city, separators=(",", ":")) + "\n").encode("utf8"))
