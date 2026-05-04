"""Carga y normalización de capas geoespaciales.

Cachea los GeoDataFrames en memoria al arrancar la app.
"""
from __future__ import annotations

from functools import lru_cache
from typing import Dict

import geopandas as gpd
import pandas as pd

from .config import CRS_METRIC, CRS_WGS84, LAYER_PATHS


def _to_wgs84(gdf: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    if gdf.crs is None:
        gdf = gdf.set_crs(CRS_WGS84)
    return gdf.to_crs(CRS_WGS84)


def _parse_renta(value) -> float | None:
    """La renta viene como '16.468' (miles con punto decimal europeo)."""
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return None
    s = str(value).strip()
    if not s:
        return None
    try:
        # En estos datasets '16.468' significa 16.468 miles de euros = 16468 €
        return float(s.replace(",", "."))
    except ValueError:
        return None


def _normalize_secciones(gdf: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    gdf = gdf.copy()
    gdf["renta_miles"] = gdf["Total"].apply(_parse_renta)
    gdf["renta_eur"] = gdf["renta_miles"] * 1000
    gdf["poblacion"] = pd.to_numeric(gdf.get("poblacion"), errors="coerce")
    gdf["edad_media"] = pd.to_numeric(gdf.get("edad_media"), errors="coerce")
    gdf["pct_mayor65"] = pd.to_numeric(gdf.get("pct_mayor65"), errors="coerce")
    gdf["pct_menor18"] = pd.to_numeric(gdf.get("pct_menor18"), errors="coerce")
    gdf["seccion_id"] = gdf["CUSEC"].astype(str)
    distrito = gdf["CDIS"].astype(str).str.zfill(2)
    seccion = gdf["CSEC"].astype(str).str.zfill(3)
    gdf["seccion_label"] = "Distrito " + distrito + " · Sección " + seccion
    return _to_wgs84(gdf)


def _filter_parques(gdf: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    """Mantener solo parques reales: leisure=park y área mínima 800 m²
    (descarta rotondas, isletas viales y jardines decorativos pequeños)."""
    g = gdf.copy()
    if "leisure" in g.columns:
        g = g[g["leisure"].fillna("").str.lower().eq("park")]
    # Reproyectar a métrico para medir área correctamente
    g_m = g.to_crs("EPSG:25830")
    g["_area_m2"] = g_m.geometry.area
    g = g[g["_area_m2"] >= 800]
    return g.drop(columns=["_area_m2"]).copy()


def _split_fastfood_bares(gdf: gpd.GeoDataFrame) -> Dict[str, gpd.GeoDataFrame]:
    """Separa la capa OSM en dos sub-capas: solo fast_food y solo bar/pub/nightclub."""
    amenity = gdf.get("amenity")
    if amenity is None:
        return {"fastfood_solo": gdf.iloc[0:0].copy(), "bares": gdf.iloc[0:0].copy()}
    a = amenity.fillna("").str.lower()
    return {
        "fastfood_solo": gdf[a.eq("fast_food")].copy(),
        "bares": gdf[a.isin(["bar", "pub", "nightclub", "cafe", "restaurant"])].copy(),
    }


def _clip_to_municipality(gdf: gpd.GeoDataFrame, boundary) -> gpd.GeoDataFrame:
    """Recorta cualquier capa al polígono del término municipal."""
    if gdf is None or gdf.empty:
        return gdf
    try:
        clipped = gpd.clip(gdf, boundary)
        return clipped
    except Exception:
        return gdf


@lru_cache(maxsize=1)
def load_layers() -> Dict[str, gpd.GeoDataFrame]:
    layers: Dict[str, gpd.GeoDataFrame] = {}
    for key, path in LAYER_PATHS.items():
        if not path.exists():
            continue
        gdf = gpd.read_file(path)
        gdf = _to_wgs84(gdf)
        if key == "secciones":
            gdf = _normalize_secciones(gdf)
        if key == "parques":
            gdf = _filter_parques(gdf)
        layers[key] = gdf

    # Recorte al término municipal: unión de todas las secciones censales
    if "secciones" in layers:
        boundary = layers["secciones"].geometry.unary_union
        # Capas OSM que pueden tener features fuera de Gandia
        for k in ["carriles_bici", "arboles", "bancos_fuentes", "paradas_bus", "parques", "fastfood"]:
            if k in layers:
                layers[k] = _clip_to_municipality(layers[k], boundary)

    # Sub-capas derivadas (después del clip para que ya estén dentro)
    if "fastfood" in layers:
        sub = _split_fastfood_bares(layers["fastfood"])
        layers["fastfood_solo"] = sub["fastfood_solo"]
        layers["bares"] = sub["bares"]
    return layers


def get_layer(key: str) -> gpd.GeoDataFrame:
    layers = load_layers()
    if key not in layers:
        raise KeyError(f"Capa no encontrada: {key}")
    return layers[key]


def to_metric(gdf: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    return gdf.to_crs(CRS_METRIC)
