"""Generador de geometrías reales para las intervenciones propuestas.

Calcula el trazado más razonable a partir de la red existente:

  plan_bike_lane(seccion_id):
    - Busca el colegio o POI prioritario dentro del barrio sin bici cerca
    - Encuentra el extremo más próximo de la red de carril bici existente
    - Devuelve una LineString colegio→endpoint que rellena el "hueco"

  plan_green_space(seccion_id, ha):
    - Construye una rejilla de muestras dentro del barrio
    - Calcula la distancia de cada muestra al parque más cercano
    - Coloca la nueva zona verde en el punto con mayor déficit
    - Devuelve un Polygon circular del tamaño solicitado

Las geometrías se devuelven en EPSG:4326 (lng,lat) — listas para Leaflet.
"""
from __future__ import annotations

import math
from typing import Dict, Optional

import geopandas as gpd
import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import nearest_points

from .config import CRS_METRIC, CRS_WGS84
from .data_loader import load_layers, to_metric
from .street_graph import shortest_path_metric


# === Bike lane =============================================================

def plan_bike_lane(seccion_id: str) -> Optional[Dict]:
    layers = load_layers()
    secciones = layers.get("secciones")
    if secciones is None:
        return None
    row = secciones[secciones["seccion_id"].astype(str) == str(seccion_id)]
    if row.empty:
        return None

    sec_geom = row.iloc[0].geometry
    sec_m = gpd.GeoSeries([sec_geom], crs=CRS_WGS84).to_crs(CRS_METRIC).iloc[0]

    bici = layers.get("carriles_bici")
    bici_m = to_metric(bici) if bici is not None else None
    cole = layers.get("colegios")
    cole_m = to_metric(cole) if cole is not None else None
    par = layers.get("paradas_bus")
    par_m = to_metric(par) if par is not None else None
    parq = layers.get("parques")
    parq_m = to_metric(parq) if parq is not None else None

    # POIs prioritarios DENTRO del barrio: colegios > paradas bus > parques
    candidates: list[Point] = []
    for src in [cole_m, par_m, parq_m]:
        if src is None or src.empty:
            continue
        within = src[src.within(sec_m)]
        for g in within.geometry:
            if g.geom_type == "Point":
                candidates.append(g)
            else:
                candidates.append(g.centroid)

    if not candidates:
        # Si no hay POIs, usar centroide del barrio
        candidates = [sec_m.centroid]

    # Endpoint más cercano de la red de bici existente (puede estar fuera del barrio)
    if bici_m is None or bici_m.empty:
        return None
    bici_union = bici_m.unary_union

    # Para cada POI, calcular el punto más cercano de la red de bici
    best = None
    for poi in candidates:
        nearest_on_net, _ = nearest_points(bici_union, poi)
        dist = poi.distance(nearest_on_net)
        # Saltamos si el POI ya está pegado a la red (<40 m)
        if dist < 40:
            continue
        score = dist  # priorizamos los huecos más grandes
        if best is None or score > best["score"]:
            best = {
                "score": score,
                "poi": poi,
                "endpoint": nearest_on_net,
                "dist_m": dist,
            }

    if best is None:
        # Todos los POIs ya están conectados → usar el POI más céntrico
        center = sec_m.centroid
        nearest_on_net, _ = nearest_points(bici_union, center)
        best = {
            "score": 0,
            "poi": center,
            "endpoint": nearest_on_net,
            "dist_m": center.distance(nearest_on_net),
        }

    # Trazado por calles reales con NetworkX shortest path
    path_m = shortest_path_metric(best["poi"], best["endpoint"])
    if path_m and len(path_m) >= 2:
        segment_m = LineString(path_m)
    else:
        # Fallback Manhattan si no hay grafo disponible
        coords_m = _manhattan_path(best["poi"], best["endpoint"])
        segment_m = LineString(coords_m)

    segment_wgs = (
        gpd.GeoSeries([segment_m], crs=CRS_METRIC).to_crs(CRS_WGS84).iloc[0]
    )

    return {
        "type": "LineString",
        "coordinates": [list(c) for c in segment_wgs.coords],
        "length_m": round(segment_m.length, 0),
        "rationale": f"Conecta un POI sin acceso (a {best['dist_m']:.0f} m de la red) con el carril bici existente, siguiendo el trazado viario más corto.",
    }


def _manhattan_path(start: Point, end: Point):
    """Genera un trazado tipo Manhattan con dos codos siguiendo
    direcciones ortogonales — simula un trazado por calles reales."""
    sx, sy = start.x, start.y
    ex, ey = end.x, end.y
    dx = ex - sx
    dy = ey - sy
    # Dos codos: 40% horizontal, después vertical, después resto horizontal
    p1 = (sx + dx * 0.4, sy)
    p2 = (sx + dx * 0.4, ey)
    return [(sx, sy), p1, p2, (ex, ey)]


# === Green space ===========================================================

def plan_green_space(seccion_id: str, ha: float) -> Optional[Dict]:
    layers = load_layers()
    secciones = layers.get("secciones")
    if secciones is None:
        return None
    row = secciones[secciones["seccion_id"].astype(str) == str(seccion_id)]
    if row.empty:
        return None

    sec_geom = row.iloc[0].geometry
    sec_m = gpd.GeoSeries([sec_geom], crs=CRS_WGS84).to_crs(CRS_METRIC).iloc[0]

    parq = layers.get("parques")
    parq_m = to_metric(parq) if parq is not None and not parq.empty else None

    # Rejilla de muestreo dentro del barrio (~30x30)
    minx, miny, maxx, maxy = sec_m.bounds
    nx = ny = 30
    xs = np.linspace(minx, maxx, nx)
    ys = np.linspace(miny, maxy, ny)
    samples = []
    for x in xs:
        for y in ys:
            p = Point(x, y)
            if sec_m.contains(p):
                samples.append(p)
    if not samples:
        samples = [sec_m.centroid]

    # Distancia al parque más cercano
    if parq_m is not None and not parq_m.empty:
        parq_union = parq_m.unary_union
        best_pt = max(samples, key=lambda p: p.distance(parq_union))
        deficit_m = best_pt.distance(parq_union)
    else:
        best_pt = sec_m.centroid
        deficit_m = float("inf")

    # Construir el círculo de las hectáreas pedidas (área = ha*10000)
    m2 = ha * 10000
    radius_m = math.sqrt(m2 / math.pi)
    new_park = best_pt.buffer(radius_m, resolution=24)

    # Recortar al barrio para que no se desborde
    new_park_clip = new_park.intersection(sec_m)
    if new_park_clip.is_empty or new_park_clip.area < m2 * 0.4:
        # Si se queda muy pequeño porque está pegado al borde, usar el original
        new_park_clip = new_park

    new_park_wgs = (
        gpd.GeoSeries([new_park_clip], crs=CRS_METRIC).to_crs(CRS_WGS84).iloc[0]
    )

    geom = new_park_wgs.__geo_interface__
    rationale = (
        f"Punto con mayor déficit verde: a {deficit_m:.0f} m del parque más cercano."
        if deficit_m != float("inf")
        else "Sin parques previos en el barrio. Ubicación céntrica."
    )
    return {
        **geom,
        "deficit_m": round(deficit_m, 0) if deficit_m != float("inf") else None,
        "rationale": rationale,
    }


# === Trees =================================================================

def plan_trees(seccion_id: str, n_trees: int) -> Optional[Dict]:
    """Identifica el área del barrio con menos arbolado existente y propone
    plantar `n_trees` ahí, distribuidos como un cluster de puntos."""
    layers = load_layers()
    secciones = layers.get("secciones")
    if secciones is None:
        return None
    row = secciones[secciones["seccion_id"].astype(str) == str(seccion_id)]
    if row.empty:
        return None

    sec_m = gpd.GeoSeries([row.iloc[0].geometry], crs=CRS_WGS84).to_crs(CRS_METRIC).iloc[0]

    arbol = layers.get("arboles")
    arbol_m = to_metric(arbol) if arbol is not None and not arbol.empty else None

    # Rejilla de muestreo y déficit
    minx, miny, maxx, maxy = sec_m.bounds
    nx = ny = 22
    xs = np.linspace(minx, maxx, nx)
    ys = np.linspace(miny, maxy, ny)
    samples = [Point(x, y) for x in xs for y in ys if sec_m.contains(Point(x, y))]
    if not samples:
        samples = [sec_m.centroid]

    if arbol_m is not None and not arbol_m.empty:
        arb_union = arbol_m.unary_union
        # Para velocidad: max distancia al árbol más cercano
        center = max(samples, key=lambda p: p.distance(arb_union))
        deficit_m = center.distance(arb_union)
    else:
        center = sec_m.centroid
        deficit_m = float("inf")

    # Generar n_trees puntos en cluster alrededor del centroide del déficit
    rng = np.random.default_rng(seed=int(hash(seccion_id) & 0xFFFF))
    radius = 60  # metros — cluster compacto
    new_points_m = []
    attempts = 0
    while len(new_points_m) < n_trees and attempts < n_trees * 6:
        attempts += 1
        r = rng.uniform(5, radius)
        a = rng.uniform(0, 2 * math.pi)
        p = Point(center.x + r * math.cos(a), center.y + r * math.sin(a))
        if sec_m.contains(p):
            new_points_m.append(p)

    if not new_points_m:
        new_points_m = [center]

    pts_wgs = gpd.GeoSeries(new_points_m, crs=CRS_METRIC).to_crs(CRS_WGS84)
    return {
        "type": "MultiPoint",
        "coordinates": [[p.x, p.y] for p in pts_wgs],
        "n_points": len(new_points_m),
        "deficit_m": round(deficit_m, 0) if deficit_m != float("inf") else None,
        "rationale": (
            f"Mayor déficit de arbolado: a {deficit_m:.0f} m del árbol más cercano."
            if deficit_m != float("inf")
            else "Barrio sin arbolado previo registrado."
        ),
    }


# === Street furniture (bancos, fuentes) ===================================

def plan_street_furniture(seccion_id: str, n_units: int) -> Optional[Dict]:
    """Coloca mobiliario donde hay déficit de bancos/fuentes existentes."""
    layers = load_layers()
    secciones = layers.get("secciones")
    if secciones is None:
        return None
    row = secciones[secciones["seccion_id"].astype(str) == str(seccion_id)]
    if row.empty:
        return None

    sec_m = gpd.GeoSeries([row.iloc[0].geometry], crs=CRS_WGS84).to_crs(CRS_METRIC).iloc[0]

    bf = layers.get("bancos_fuentes")
    bf_m = to_metric(bf) if bf is not None and not bf.empty else None

    minx, miny, maxx, maxy = sec_m.bounds
    nx = ny = 18
    xs = np.linspace(minx, maxx, nx)
    ys = np.linspace(miny, maxy, ny)
    samples = [Point(x, y) for x in xs for y in ys if sec_m.contains(Point(x, y))]
    if not samples:
        samples = [sec_m.centroid]

    if bf_m is not None and not bf_m.empty:
        bf_union = bf_m.unary_union
        center = max(samples, key=lambda p: p.distance(bf_union))
        deficit_m = center.distance(bf_union)
    else:
        center = sec_m.centroid
        deficit_m = float("inf")

    rng = np.random.default_rng(seed=int(hash(seccion_id + "_furn") & 0xFFFF))
    radius = 90
    new_points_m = []
    attempts = 0
    while len(new_points_m) < n_units and attempts < n_units * 6:
        attempts += 1
        r = rng.uniform(10, radius)
        a = rng.uniform(0, 2 * math.pi)
        p = Point(center.x + r * math.cos(a), center.y + r * math.sin(a))
        if sec_m.contains(p):
            new_points_m.append(p)
    if not new_points_m:
        new_points_m = [center]

    pts_wgs = gpd.GeoSeries(new_points_m, crs=CRS_METRIC).to_crs(CRS_WGS84)
    return {
        "type": "MultiPoint",
        "coordinates": [[p.x, p.y] for p in pts_wgs],
        "n_points": len(new_points_m),
        "deficit_m": round(deficit_m, 0) if deficit_m != float("inf") else None,
        "rationale": (
            f"Mayor déficit de mobiliario: a {deficit_m:.0f} m del banco / fuente más cercano."
            if deficit_m != float("inf")
            else "Barrio sin mobiliario público registrado."
        ),
    }
