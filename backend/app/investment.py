"""Cálculo de inversión a años vista (VAN, payback, ratio coste-beneficio).

Convenciones (modificables en config.py si el cliente lo pide):
  - Coste construcción carril bici segregado: 250 000 €/km (rango medio España, MITMA 2022)
  - Coste creación zona verde con arbolado: 150 000 €/ha (incluye 5 años de mantenimiento)
  - Tasa de descuento social: 3 % (recomendación UE para evaluación de proyectos públicos)
"""
from __future__ import annotations

from typing import Dict, Optional


# Costes unitarios estimados (€)
COST_BIKE_LANE_PER_KM = 250_000
COST_GREEN_PER_HA = 150_000
COST_TREE_PER_UNIT = 350           # plantación + tutor + 3 años de mantenimiento
COST_STREET_FURNITURE_PER_UNIT = 1_000  # banco / fuente / mobiliario menor

# Tasa de descuento social UE
DISCOUNT_RATE = 0.03

# Horizontes temporales evaluados (incluye corto plazo 3 años para mandatos)
HORIZONS_YEARS = (3, 5, 10, 20)


def estimate_cost(policy_type: str, magnitude: float) -> float:
    if policy_type == "add_bike_lane":
        return magnitude * COST_BIKE_LANE_PER_KM
    if policy_type == "add_green_space":
        return magnitude * COST_GREEN_PER_HA
    if policy_type == "add_trees":
        return magnitude * COST_TREE_PER_UNIT
    if policy_type == "add_street_furniture":
        return magnitude * COST_STREET_FURNITURE_PER_UNIT
    return 0.0


def npv(annual_benefit: float, years: int, rate: float = DISCOUNT_RATE) -> float:
    """Valor Actual Neto del flujo de beneficios anuales."""
    if annual_benefit == 0:
        return 0.0
    return sum(annual_benefit / ((1 + rate) ** t) for t in range(1, years + 1))


def project(policy_type: str, magnitude: float, annual_benefit_eur: float) -> Dict:
    cost = estimate_cost(policy_type, magnitude)
    horizons = {}
    for y in HORIZONS_YEARS:
        npv_y = npv(annual_benefit_eur, y)
        horizons[f"y{y}"] = {
            "npv_eur": round(npv_y, 0),
            "net_eur": round(npv_y - cost, 0),
            "cb_ratio": round(npv_y / cost, 2) if cost > 0 else None,
        }
    payback = (cost / annual_benefit_eur) if annual_benefit_eur > 0 else None
    return {
        "cost_eur": round(cost, 0),
        "annual_benefit_eur": round(annual_benefit_eur, 0),
        "discount_rate": DISCOUNT_RATE,
        "payback_years": round(payback, 1) if payback is not None and payback < 100 else None,
        "horizons": horizons,
    }
