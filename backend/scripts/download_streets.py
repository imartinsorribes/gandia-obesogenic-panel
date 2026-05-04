"""Descarga la red viaria de Gandia desde Overpass y la guarda como GeoJSON.

Uso: python scripts/download_streets.py
Genera: app/backend/data/calles_gandia.geojson
"""
from __future__ import annotations

import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "calles_gandia.geojson"

# Bbox aproximado de Gandia (incluye urbano). Ajustado generosamente.
BBOX = (38.94, -0.22, 39.00, -0.13)  # (south, west, north, east)

QUERY = f"""
[out:json][timeout:90];
(
  way["highway"~"^(primary|secondary|tertiary|residential|unclassified|living_street|pedestrian|service|cycleway|footway|path)$"]
    ({BBOX[0]},{BBOX[1]},{BBOX[2]},{BBOX[3]});
);
out body;
>;
out skel qt;
"""


def fetch():
    url = "https://overpass-api.de/api/interpreter"
    data = urllib.parse.urlencode({"data": QUERY}).encode()
    print(">>Solicitando Overpass…", flush=True)
    req = urllib.request.Request(url, data=data, headers={"User-Agent": "gandia-panel/1.0"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.loads(resp.read().decode())


def to_geojson(osm):
    nodes = {e["id"]: (e["lon"], e["lat"]) for e in osm["elements"] if e["type"] == "node"}
    features = []
    for e in osm["elements"]:
        if e["type"] != "way":
            continue
        coords = [nodes[n] for n in e.get("nodes", []) if n in nodes]
        if len(coords) < 2:
            continue
        tags = e.get("tags", {})
        features.append({
            "type": "Feature",
            "id": e["id"],
            "properties": {
                "highway": tags.get("highway"),
                "name": tags.get("name"),
                "bicycle": tags.get("bicycle"),
                "oneway": tags.get("oneway"),
                "maxspeed": tags.get("maxspeed"),
            },
            "geometry": {"type": "LineString", "coordinates": [[c[0], c[1]] for c in coords]},
        })
    return {"type": "FeatureCollection", "features": features}


def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    osm = fetch()
    fc = to_geojson(osm)
    print(f">>{len(fc['features'])} segmentos viarios", flush=True)
    OUT.write_text(json.dumps(fc, ensure_ascii=False), encoding="utf-8")
    print(f"OK Guardado en {OUT}", flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"ERROR: {e}", file=sys.stderr)
        sys.exit(1)
