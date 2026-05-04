"""Cálculo del Índice de Riesgo Obesogénico por sección censal.

El índice es 0–100 (0 saludable, 100 alto riesgo) y agrega:
  - Determinantes comerciales: densidad de fast_food, ratio fast_food / oferta saludable
  - Vulnerabilidad socio-económica: renta neta media (invertida)
  - Infraestructura protectora: parques (m² por hab), carril bici (m por hab), arbolado
  - Pantano alimentario en proximidad a colegios (300 m)

Se calcula una sola vez al arrancar y se cachea.
"""
from __future__ import annotations

from functools import lru_cache
from typing import Dict, List

import geopandas as gpd
import numpy as np
import pandas as pd
from shapely.geometry import Point

from .config import CRS_METRIC, SCHOOL_BUFFER_M
from .data_loader import get_layer, load_layers, to_metric


# --- helpers de normalización ---------------------------------------------

def _minmax(series: pd.Series) -> pd.Series:
    s = series.astype(float)
    lo, hi = s.min(skipna=True), s.max(skipna=True)
    if pd.isna(lo) or pd.isna(hi) or hi == lo:
        return pd.Series(np.zeros(len(s)), index=s.index)
    return (s - lo) / (hi - lo)


def _safe_fill(series: pd.Series, fill: float) -> pd.Series:
    return series.fillna(fill)


# --- categorización del POI fast_food / saludable -------------------------

FASTFOOD_AMENITIES = {"fast_food"}
UNHEALTHY_AMENITIES = {"fast_food", "bar", "pub", "nightclub"}
HEALTHY_AMENITIES = {"marketplace"}
HEALTHY_SHOP = {"greengrocer", "farm", "health_food", "supermarket"}


def _classify_food_pois(gdf: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    g = gdf.copy()
    g["is_fastfood"] = g.get("amenity").fillna("").str.lower().isin(FASTFOOD_AMENITIES)
    g["is_unhealthy"] = g.get("amenity").fillna("").str.lower().isin(UNHEALTHY_AMENITIES)
    shop_col = g.get("shop")
    if shop_col is None:
        shop_col = pd.Series([None] * len(g), index=g.index)
    g["is_healthy"] = (
        g.get("amenity").fillna("").str.lower().isin(HEALTHY_AMENITIES)
        | shop_col.fillna("").str.lower().isin(HEALTHY_SHOP)
    )
    return g


# --- cálculos por sección -------------------------------------------------

def _aggregate_per_seccion() -> pd.DataFrame:
    secciones = get_layer("secciones")
    layers = load_layers()

    sec_m = to_metric(secciones[["seccion_id", "geometry", "poblacion"]].copy())
    sec_m["area_m2"] = sec_m.geometry.area

    out = sec_m[["seccion_id", "poblacion", "area_m2"]].copy()

    # --- fast_food ---------------------------------------------------------
    fast = layers.get("fastfood")
    if fast is not None:
        fast_m = to_metric(_classify_food_pois(fast))
        joined = gpd.sjoin(fast_m, sec_m[["seccion_id", "geometry"]], how="left", predicate="within")
        agg = joined.groupby("seccion_id").agg(
            n_fastfood=("is_fastfood", "sum"),
            n_unhealthy=("is_unhealthy", "sum"),
            n_healthy=("is_healthy", "sum"),
        )
        out = out.merge(agg, on="seccion_id", how="left")
    else:
        out[["n_fastfood", "n_unhealthy", "n_healthy"]] = 0

    out[["n_fastfood", "n_unhealthy", "n_healthy"]] = out[
        ["n_fastfood", "n_unhealthy", "n_healthy"]
    ].fillna(0)

    # --- parques (m² dentro de la sección) --------------------------------
    parques = layers.get("parques")
    if parques is not None:
        par_m = to_metric(parques)
        # intersección por sección
        inter = gpd.overlay(
            par_m[["geometry"]],
            sec_m[["seccion_id", "geometry"]],
            how="intersection",
            keep_geom_type=False,
        )
        inter["area_parque"] = inter.geometry.area
        agg = inter.groupby("seccion_id")["area_parque"].sum().rename("parque_m2")
        out = out.merge(agg, on="seccion_id", how="left")
    out["parque_m2"] = out.get("parque_m2", 0).fillna(0)

    # --- carril bici (longitud en m por sección) --------------------------
    bici = layers.get("carriles_bici")
    if bici is not None:
        bic_m = to_metric(bici[["geometry"]].copy())
        inter = gpd.overlay(bic_m, sec_m[["seccion_id", "geometry"]], how="intersection", keep_geom_type=False)
        inter["m_bici"] = inter.geometry.length
        agg = inter.groupby("seccion_id")["m_bici"].sum().rename("carril_bici_m")
        out = out.merge(agg, on="seccion_id", how="left")
    out["carril_bici_m"] = out.get("carril_bici_m", 0).fillna(0)

    # --- arbolado ---------------------------------------------------------
    arboles = layers.get("arboles")
    if arboles is not None:
        arb_m = to_metric(arboles[["geometry"]].copy())
        joined = gpd.sjoin(arb_m, sec_m[["seccion_id", "geometry"]], how="left", predicate="within")
        agg = joined.groupby("seccion_id").size().rename("n_arboles")
        out = out.merge(agg, on="seccion_id", how="left")
    out["n_arboles"] = out.get("n_arboles", 0).fillna(0)

    # --- bancos / fuentes / mobiliario ----------------------------------
    bancos = layers.get("bancos_fuentes")
    if bancos is not None:
        bf_m = to_metric(bancos[["geometry"]].copy())
        joined = gpd.sjoin(bf_m, sec_m[["seccion_id", "geometry"]], how="left", predicate="within")
        agg = joined.groupby("seccion_id").size().rename("n_bancos")
        out = out.merge(agg, on="seccion_id", how="left")
    out["n_bancos"] = out.get("n_bancos", 0).fillna(0)

    # --- pantano alimentario cerca de colegios (300 m) --------------------
    cole = layers.get("colegios")
    if cole is not None and fast is not None:
        cole_m = to_metric(cole[["geometry"]].copy())
        cole_m["geometry"] = cole_m.buffer(SCHOOL_BUFFER_M)
        ff_only = fast_m[fast_m["is_fastfood"]].copy()
        joined = gpd.sjoin(ff_only, cole_m[["geometry"]], how="inner", predicate="within")
        # Fast-food cerca de colegios → asignar a sección donde está el fast-food
        agg = (
            gpd.sjoin(joined.drop(columns="index_right"), sec_m[["seccion_id", "geometry"]], how="left", predicate="within")
            .groupby("seccion_id").size().rename("ff_cerca_colegio")
        )
        out = out.merge(agg, on="seccion_id", how="left")
    out["ff_cerca_colegio"] = out.get("ff_cerca_colegio", 0).fillna(0)

    # densidades / per cápita
    pob = out["poblacion"].replace(0, np.nan)
    area_ha = (out["area_m2"] / 10_000).replace(0, np.nan)
    out["densidad_fastfood"] = (out["n_fastfood"] / area_ha).fillna(0)
    out["ratio_pantano"] = out["n_unhealthy"] / out["n_healthy"].replace(0, np.nan)
    out["ratio_pantano"] = out["ratio_pantano"].fillna(out["n_unhealthy"])  # si no hay healthy, ratio = unhealthy
    out["parque_m2_pc"] = (out["parque_m2"] / pob).fillna(0)
    out["bici_m_pc"] = (out["carril_bici_m"] / pob).fillna(0)
    out["arboles_pc"] = (out["n_arboles"] / pob).fillna(0)
    out["bancos_pc"] = (out["n_bancos"] / pob).fillna(0)

    return out


# --- índice 0–100 ---------------------------------------------------------

def compute_risk_dataframe() -> pd.DataFrame:
    base = _aggregate_per_seccion()
    sec = get_layer("secciones")[
        ["seccion_id", "renta_eur", "edad_media", "pct_mayor65", "pct_menor18", "seccion_label"]
    ]
    df = base.merge(sec, on="seccion_id", how="left")

    # Componentes de riesgo (0=mejor, 1=peor)
    risk_food = (
        0.55 * _minmax(df["densidad_fastfood"])
        + 0.30 * _minmax(_safe_fill(df["ratio_pantano"], df["ratio_pantano"].median()))
        + 0.15 * _minmax(df["ff_cerca_colegio"])
    )

    # Renta: a menor renta, mayor riesgo (invertida)
    risk_socio = 1 - _minmax(_safe_fill(df["renta_eur"], df["renta_eur"].median()))

    # Infraestructura protectora invertida: si hay mucha, menos riesgo
    protect = (
        0.45 * _minmax(df["parque_m2_pc"])
        + 0.40 * _minmax(df["bici_m_pc"])
        + 0.15 * _minmax(df["arboles_pc"])
    )
    risk_infra = 1 - protect

    # Composición ponderada
    risk_raw = 0.45 * risk_food + 0.30 * risk_socio + 0.25 * risk_infra
    df["risk_food"] = (risk_food * 100).round(1)
    df["risk_socio"] = (risk_socio * 100).round(1)
    df["risk_infra"] = (risk_infra * 100).round(1)
    df["risk_score"] = (risk_raw * 100).round(1)

    # Cuartiles socio-económicos para gradiente social
    df["quartile_socio"] = pd.qcut(
        df["renta_eur"].fillna(df["renta_eur"].median()), 4, labels=["Q1", "Q2", "Q3", "Q4"]
    ).astype(str)

    return df


@lru_cache(maxsize=1)
def cached_risk_dataframe() -> pd.DataFrame:
    return compute_risk_dataframe()


def risk_geojson() -> dict:
    """Devuelve las secciones con risk_score embebido como GeoJSON.

    Incluye también los campos originales (renta_miles = Total INE en miles €,
    densidad_hab_m2) para permitir simbologías alternativas sin recálculo.
    """
    sec = get_layer("secciones").copy()
    risk = cached_risk_dataframe()
    sec = sec.merge(risk, on="seccion_id", how="left", suffixes=("", "_r"))

    # Campo "Total" del INE (renta neta media, en miles €)
    sec["renta_miles"] = sec["renta_eur"] / 1000

    # Densidad: hab/km² (más legible que hab/m²)
    sec["densidad_hab_km2"] = (sec["poblacion"] / (sec["area_m2"] / 1_000_000)).round(0)

    keep = [
        "seccion_id", "seccion_label", "poblacion", "renta_eur", "renta_miles",
        "densidad_hab_km2",
        "edad_media", "pct_mayor65", "pct_menor18", "quartile_socio",
        "n_fastfood", "n_unhealthy", "n_healthy", "ff_cerca_colegio",
        "parque_m2", "carril_bici_m", "n_arboles",
        "densidad_fastfood", "ratio_pantano", "parque_m2_pc", "bici_m_pc", "arboles_pc",
        "risk_food", "risk_socio", "risk_infra", "risk_score",
        "geometry",
    ]
    sec = sec[[c for c in keep if c in sec.columns]]
    return _gdf_to_geojson(sec)


def _gdf_to_geojson(gdf: gpd.GeoDataFrame) -> dict:
    # numérico limpio para que el front no reciba NaN
    for col in gdf.columns:
        if col == "geometry":
            continue
        if pd.api.types.is_numeric_dtype(gdf[col]):
            gdf[col] = gdf[col].replace([np.inf, -np.inf], np.nan).astype(object).where(gdf[col].notna(), None)
    return gdf.__geo_interface__


def gradient_kpis(df: pd.DataFrame | None = None) -> Dict[str, float]:
    df = df if df is not None else cached_risk_dataframe()
    g = df.groupby("quartile_socio")["risk_score"].mean()
    q1 = float(g.get("Q1", 0))
    q4 = float(g.get("Q4", 0))
    return {
        "risk_q1": round(q1, 1),
        "risk_q4": round(q4, 1),
        "brecha": round(q1 - q4, 1),
    }


def global_kpis(df: pd.DataFrame | None = None) -> Dict[str, float]:
    df = df if df is not None else cached_risk_dataframe()
    pob = df["poblacion"].fillna(0)
    weighted_risk = float((df["risk_score"] * pob).sum() / pob.sum()) if pob.sum() > 0 else float(df["risk_score"].mean())
    return {
        "riesgo_medio_ponderado": round(weighted_risk, 1),
        "secciones_alto_riesgo": int((df["risk_score"] >= 60).sum()),
        "n_secciones": int(len(df)),
        "poblacion_total": int(pob.sum()),
        "fastfood_total": int(df["n_fastfood"].sum()),
        "ff_cerca_colegio_total": int(df["ff_cerca_colegio"].sum()),
        "carril_bici_total_km": round(float(df["carril_bici_m"].sum()) / 1000, 2),
        "parques_total_ha": round(float(df["parque_m2"].sum()) / 10_000, 2),
    }
