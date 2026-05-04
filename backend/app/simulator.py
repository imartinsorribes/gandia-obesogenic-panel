"""Simulador What-If: aplica políticas urbanísticas y recalcula impacto.

Implementa:
  - HEAT (OMS): impacto en mortalidad y ahorro económico al construir carril bici.
  - HUDI (ISGlobal): impacto en temperatura, caminabilidad y reducción de riesgo
    al añadir zona verde.
  - Restricción de fast-food cerca de colegios.
  - Gradiente social: si la política se aplica en Q1, se mide reducción de la brecha.
"""
from __future__ import annotations

from copy import deepcopy
from typing import Dict, List, Optional

import pandas as pd

from .config import (
    BASELINE_PREMATURE_MORTALITY,
    FURNITURE_BENEFIT_EUR_YR,
    FURNITURE_WALK_BOOST_PER_UNIT,
    HEAT_ACTIVE_UPTAKE,
    HEAT_RR_REDUCTION,
    TEMP_REDUCTION_PER_HA,
    TREE_CO2_BENEFIT_EUR_YR,
    TREE_TEMP_DROP_PER_100,
    VSL_EUR,
    WALKABILITY_BOOST_PER_HA,
)
from .risk_index import cached_risk_dataframe, gradient_kpis, global_kpis


# -- modelos de entrada ----------------------------------------------------

POLICY_TYPES = {
    "add_bike_lane",
    "add_green_space",
    "restrict_fast_food",
    "add_trees",
    "add_street_furniture",
}


def apply_policies(policies: List[dict]) -> Dict:
    """Recalcula KPIs aplicando una lista de políticas.

    Cada política: {type, seccion_id, magnitude}
      - add_bike_lane: magnitude = km añadidos
      - add_green_space: magnitude = hectáreas añadidas
      - restrict_fast_food: magnitude = nº de locales fast_food removidos cerca de colegios
    """
    base = cached_risk_dataframe().copy()
    sim = base.copy()

    impacts: List[Dict] = []
    health_impact_total = {
        "active_population_increase": 0.0,
        "premature_deaths_avoided": 0.0,
        "vsl_savings_eur": 0.0,
        "temperature_drop_c": 0.0,
        "walkability_boost": 0.0,
        "fast_food_removed": 0,
    }

    for policy in policies:
        ptype = policy.get("type")
        seccion_id = str(policy.get("seccion_id"))
        magnitude = float(policy.get("magnitude", 0))
        if ptype not in POLICY_TYPES or magnitude <= 0:
            continue

        row_idx = sim.index[sim["seccion_id"] == seccion_id]
        if len(row_idx) == 0:
            continue
        i = row_idx[0]
        row = sim.loc[i]
        pob = float(row.get("poblacion") or 0)

        impact = {"seccion_id": seccion_id, "type": ptype, "magnitude": magnitude}

        if ptype == "add_bike_lane":
            added_m = magnitude * 1000.0
            new_bici_m = float(row["carril_bici_m"]) + added_m
            sim.at[i, "carril_bici_m"] = new_bici_m
            sim.at[i, "bici_m_pc"] = new_bici_m / pob if pob else 0
            # HEAT
            active_new = pob * HEAT_ACTIVE_UPTAKE
            deaths_avoided = active_new * BASELINE_PREMATURE_MORTALITY * HEAT_RR_REDUCTION
            saving = deaths_avoided * VSL_EUR
            impact.update({
                "active_population_increase": round(active_new, 1),
                "premature_deaths_avoided": round(deaths_avoided, 4),
                "vsl_savings_eur": round(saving, 0),
            })
            health_impact_total["active_population_increase"] += active_new
            health_impact_total["premature_deaths_avoided"] += deaths_avoided
            health_impact_total["vsl_savings_eur"] += saving

        elif ptype == "add_green_space":
            added_ha = magnitude
            added_m2 = added_ha * 10_000
            new_parq = float(row["parque_m2"]) + added_m2
            sim.at[i, "parque_m2"] = new_parq
            sim.at[i, "parque_m2_pc"] = new_parq / pob if pob else 0
            temp_drop = added_ha * TEMP_REDUCTION_PER_HA
            walk_boost = added_ha * WALKABILITY_BOOST_PER_HA
            impact.update({
                "temperature_drop_c": round(temp_drop, 2),
                "walkability_boost": round(walk_boost, 2),
                "added_m2": added_m2,
            })
            health_impact_total["temperature_drop_c"] += temp_drop
            health_impact_total["walkability_boost"] += walk_boost

        elif ptype == "add_trees":
            n_trees = int(magnitude)
            sim.at[i, "n_arboles"] = float(row["n_arboles"]) + n_trees
            sim.at[i, "arboles_pc"] = (sim.at[i, "n_arboles"] / pob) if pob else 0
            temp_drop = (n_trees / 100) * TREE_TEMP_DROP_PER_100
            walk_boost = (n_trees / 100) * 1.2
            annual_benefit = n_trees * TREE_CO2_BENEFIT_EUR_YR
            impact.update({
                "trees_planted": n_trees,
                "temperature_drop_c": round(temp_drop, 3),
                "walkability_boost": round(walk_boost, 2),
                "annual_co2_benefit_eur": round(annual_benefit, 0),
            })
            health_impact_total["temperature_drop_c"] += temp_drop
            health_impact_total["walkability_boost"] += walk_boost
            health_impact_total["vsl_savings_eur"] += annual_benefit  # se reutiliza este campo

        elif ptype == "add_street_furniture":
            n_units = int(magnitude)
            walk_boost = n_units * FURNITURE_WALK_BOOST_PER_UNIT
            annual_benefit = n_units * FURNITURE_BENEFIT_EUR_YR
            impact.update({
                "furniture_units": n_units,
                "walkability_boost": round(walk_boost, 2),
                "annual_wellbeing_benefit_eur": round(annual_benefit, 0),
            })
            health_impact_total["walkability_boost"] += walk_boost
            health_impact_total["vsl_savings_eur"] += annual_benefit

        elif ptype == "restrict_fast_food":
            removed = int(min(magnitude, row["ff_cerca_colegio"]))
            sim.at[i, "ff_cerca_colegio"] = max(0, float(row["ff_cerca_colegio"]) - removed)
            sim.at[i, "n_fastfood"] = max(0, float(row["n_fastfood"]) - removed)
            sim.at[i, "n_unhealthy"] = max(0, float(row["n_unhealthy"]) - removed)
            area_ha = float(row["area_m2"]) / 10_000 if row["area_m2"] else 0
            sim.at[i, "densidad_fastfood"] = (sim.at[i, "n_fastfood"] / area_ha) if area_ha else 0
            impact["fast_food_removed"] = removed
            health_impact_total["fast_food_removed"] += removed

        impacts.append(impact)

    # Recalcular índice (solo escalando los componentes simulados sin re-normalizar global)
    sim_with_score = _recompute_score(sim, base)

    base_kpis = global_kpis(base)
    sim_kpis = global_kpis(sim_with_score)
    base_grad = gradient_kpis(base)
    sim_grad = gradient_kpis(sim_with_score)

    # Lista de barrios afectados con score antes/después
    sec_changes = []
    for i in sim_with_score.index:
        s_before = float(base.at[i, "risk_score"])
        s_after = float(sim_with_score.at[i, "risk_score"])
        if abs(s_before - s_after) >= 0.05:
            sec_changes.append({
                "seccion_id": str(sim_with_score.at[i, "seccion_id"]),
                "label": sim_with_score.at[i, "seccion_label"],
                "risk_before": round(s_before, 1),
                "risk_after": round(s_after, 1),
                "delta": round(s_after - s_before, 1),
                "quartile": str(sim_with_score.at[i, "quartile_socio"]),
            })

    return {
        "base_kpis": base_kpis,
        "sim_kpis": sim_kpis,
        "base_gradient": base_grad,
        "sim_gradient": sim_grad,
        "delta_kpis": _delta(base_kpis, sim_kpis),
        "delta_gradient": {
            "brecha_delta": round(sim_grad["brecha"] - base_grad["brecha"], 2),
            "q1_delta": round(sim_grad["risk_q1"] - base_grad["risk_q1"], 2),
            "q4_delta": round(sim_grad["risk_q4"] - base_grad["risk_q4"], 2),
        },
        "policy_impacts": impacts,
        "health_impact_total": {k: (round(v, 4) if isinstance(v, float) else v)
                                 for k, v in health_impact_total.items()},
        "section_changes": sec_changes,
    }


def _recompute_score(sim: pd.DataFrame, base: pd.DataFrame) -> pd.DataFrame:
    """Recalcula el score reaplicando los mismos límites min/max del baseline.

    Esto preserva la comparabilidad: la escala 0–100 se ancla al estado actual,
    y la simulación se proyecta sobre ella.
    """
    out = sim.copy()

    def scale(series, base_series):
        lo, hi = base_series.min(skipna=True), base_series.max(skipna=True)
        if pd.isna(lo) or pd.isna(hi) or hi == lo:
            return series * 0
        return ((series - lo) / (hi - lo)).clip(0, 1)

    risk_food = (
        0.55 * scale(out["densidad_fastfood"], base["densidad_fastfood"])
        + 0.30 * scale(out["ratio_pantano"].fillna(out["ratio_pantano"].median()), base["ratio_pantano"])
        + 0.15 * scale(out["ff_cerca_colegio"], base["ff_cerca_colegio"])
    )
    risk_socio = 1 - scale(out["renta_eur"].fillna(out["renta_eur"].median()), base["renta_eur"])
    protect = (
        0.45 * scale(out["parque_m2_pc"], base["parque_m2_pc"])
        + 0.40 * scale(out["bici_m_pc"], base["bici_m_pc"])
        + 0.15 * scale(out["arboles_pc"], base["arboles_pc"])
    )
    risk_infra = 1 - protect

    risk_raw = 0.45 * risk_food + 0.30 * risk_socio + 0.25 * risk_infra
    out["risk_food"] = (risk_food * 100).round(1)
    out["risk_socio"] = (risk_socio * 100).round(1)
    out["risk_infra"] = (risk_infra * 100).round(1)
    out["risk_score"] = (risk_raw * 100).round(1)
    return out


def _delta(a: Dict, b: Dict) -> Dict[str, float]:
    out = {}
    for k in a:
        if isinstance(a[k], (int, float)) and isinstance(b.get(k), (int, float)):
            out[k] = round(b[k] - a[k], 2)
    return out
