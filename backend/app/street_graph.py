"""Grafo viario de Gandia para enrutamiento real de carriles bici.

Construye un grafo NetworkX a partir de la red de calles descargada
(`calles_gandia.geojson`). Los nodos son intersecciones (en EPSG:25830,
metros), las aristas tramos de calle con peso = distancia. El shortest
path devuelve un trazado que sigue calles reales en lugar de cortar
manzanas en diagonal.
"""
from __future__ import annotations

from functools import lru_cache
from typing import List, Optional, Tuple

import geopandas as gpd
import networkx as nx
from shapely.geometry import LineString, Point
from shapely.ops import nearest_points

from .data_loader import load_layers, to_metric


GRID_M = 1.0  # snapping de coordenadas a 1 m para conectar tramos compartidos


def _key(x: float, y: float) -> Tuple[int, int]:
    return (round(x / GRID_M), round(y / GRID_M))


@lru_cache(maxsize=1)
def build_graph() -> Optional[Tuple[nx.Graph, gpd.GeoSeries]]:
    layers = load_layers()
    calles = layers.get("calles")
    if calles is None or calles.empty:
        return None

    calles_m = to_metric(calles)
    G = nx.Graph()
    geom_series = calles_m.geometry

    for line in geom_series:
        if line is None or line.is_empty:
            continue
        parts = list(line.geoms) if line.geom_type == "MultiLineString" else [line]
        for part in parts:
            coords = list(part.coords)
            for (x1, y1), (x2, y2) in zip(coords[:-1], coords[1:]):
                a = _key(x1, y1)
                b = _key(x2, y2)
                if a == b:
                    continue
                d = ((x1 - x2) ** 2 + (y1 - y2) ** 2) ** 0.5
                if G.has_edge(a, b):
                    if G[a][b]["weight"] > d:
                        G[a][b]["weight"] = d
                else:
                    G.add_edge(a, b, weight=d)
                if "xy" not in G.nodes[a]:
                    G.nodes[a]["xy"] = (x1, y1)
                if "xy" not in G.nodes[b]:
                    G.nodes[b]["xy"] = (x2, y2)

    if G.number_of_nodes() == 0:
        return None
    largest = max(nx.connected_components(G), key=len)
    H = G.subgraph(largest).copy()
    return H, geom_series


def _snap_to_graph(graph: nx.Graph, geom_series: gpd.GeoSeries, p: Point):
    union = geom_series.unary_union
    snap_point, _ = nearest_points(union, p)
    sx, sy = snap_point.x, snap_point.y
    best_node = None
    best_d = float("inf")
    for node, data in graph.nodes(data=True):
        nx_, ny_ = data["xy"]
        d = (nx_ - sx) ** 2 + (ny_ - sy) ** 2
        if d < best_d:
            best_d = d
            best_node = node
    return best_node, snap_point


def shortest_path_metric(p_start_m: Point, p_end_m: Point) -> Optional[List[Tuple[float, float]]]:
    """Devuelve coords (x, y) en métrico siguiendo calles reales.
    None si no hay grafo o no hay ruta."""
    bundle = build_graph()
    if bundle is None:
        return None
    G, geom_series = bundle

    n_start, snap_start = _snap_to_graph(G, geom_series, p_start_m)
    n_end, snap_end = _snap_to_graph(G, geom_series, p_end_m)
    if n_start is None or n_end is None or n_start == n_end:
        return None
    try:
        path = nx.shortest_path(G, n_start, n_end, weight="weight")
    except nx.NetworkXNoPath:
        return None

    coords: List[Tuple[float, float]] = []
    coords.append((p_start_m.x, p_start_m.y))
    coords.append((snap_start.x, snap_start.y))
    for node in path:
        coords.append(G.nodes[node]["xy"])
    coords.append((snap_end.x, snap_end.y))
    coords.append((p_end_m.x, p_end_m.y))
    return coords
