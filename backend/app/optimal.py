"""Generador de soluciones óptimas precalculadas.

En lugar de dejar al usuario diseñar políticas, el sistema propone un conjunto
reducido (4-5) de intervenciones priorizadas por:
  - Impacto sanitario (ahorro VSL)
  - Equidad (reducción de la brecha Q1-Q4)
  - Coste-eficiencia heurística (€ ahorrados / unidad invertida)

Cada propuesta se presenta como una "tarjeta" lista para aplicar.
"""
from __future__ import annotations

from typing import Dict, List

from .config import CONSTRUCTION_MONTHS, EVIDENCE_LEVEL, GANDIA_ANNUAL_BUDGET_EUR

# Presets de prioridad para el alcalde / pleno municipal
PRIORITY_PRESETS = {
    "equilibrado": {
        "label": "Equilibrado",
        "description": "Todos los criterios pesan por igual.",
        "weights": {"risk": 1.0, "equity": 1.0, "savings": 1.0, "temp": 1.0, "active": 1.0, "walk": 1.0},
    },
    "equidad": {
        "label": "Equidad social",
        "description": "Prioriza barrios Q1 (renta baja) y reducción de la brecha Q1−Q4.",
        "weights": {"risk": 0.6, "equity": 3.0, "savings": 0.4, "temp": 0.5, "active": 0.8, "walk": 0.6},
    },
    "coste_eficiencia": {
        "label": "Coste-eficiencia",
        "description": "Maximiza euros ahorrados por euro invertido. El alcalde quiere defender ROI.",
        "weights": {"risk": 0.5, "equity": 0.5, "savings": 3.0, "temp": 0.3, "active": 0.6, "walk": 0.4},
    },
    "salud": {
        "label": "Salud pública",
        "description": "Mortalidad prematura evitada y movilidad activa por encima de todo.",
        "weights": {"risk": 1.5, "equity": 0.8, "savings": 0.8, "temp": 0.6, "active": 2.5, "walk": 1.2},
    },
    "ambiente": {
        "label": "Sostenibilidad ambiental",
        "description": "Reducción de la isla de calor y caminabilidad. Verde y árboles.",
        "weights": {"risk": 0.5, "equity": 0.6, "savings": 0.4, "temp": 3.0, "active": 0.8, "walk": 1.8},
    },
}
from functools import lru_cache

from .geometry_planner import plan_bike_lane, plan_green_space, plan_trees, plan_street_furniture
from .investment import project as project_investment
from .risk_index import cached_risk_dataframe
from .simulator import apply_policies


def _label_policy(ptype: str) -> str:
    return {
        "add_bike_lane": "Construir carril bici",
        "add_green_space": "Plantar zona verde",
        "add_trees": "Plantar arbolado de sombra",
        "add_street_furniture": "Instalar bancos y fuentes",
    }.get(ptype, ptype)


def _description(ptype: str, magnitude: float) -> str:
    if ptype == "add_bike_lane":
        return f"Tramo nuevo de {magnitude:.1f} km de carril bici segregado, conectando con la red existente."
    if ptype == "add_green_space":
        return f"Nuevo parque urbano de {magnitude:.1f} ha con arbolado y mobiliario público."
    if ptype == "add_trees":
        return f"Plantación de {int(magnitude)} árboles de sombra en el área con menos cobertura vegetal del barrio."
    if ptype == "add_street_furniture":
        return f"Instalación de {int(magnitude)} elementos (bancos y fuentes) que fomentan la caminabilidad y los paseos."
    return ""


def _evidence(ptype: str) -> str:
    return {
        "add_bike_lane": "OMS HEAT · meta-análisis Kelly et al. 2014",
        "add_green_space": "ISGlobal HUDI · Nieuwenhuijsen 2018",
        "add_trees": "ISGlobal · captura CO2, sombra urbana, reducción asma infantil",
        "add_street_furniture": "OMS Healthy Cities · paseo y prevención de fragilidad",
    }.get(ptype, "")


def _candidate_policies(row) -> List[Dict]:
    """Genera políticas candidatas para una sección concreta."""
    out: List[Dict] = []
    pob = row.get("poblacion") or 0
    if pob < 200:
        return out

    # Carril bici si tiene <800 m de red
    if (row.get("carril_bici_m") or 0) < 800:
        out.append({"type": "add_bike_lane", "magnitude": 2.0})

    # Zona verde si tiene poco parque o ninguno
    parque_total = row.get("parque_m2") or 0
    parque_pc = row.get("parque_m2_pc") or 0
    if parque_total < 5000 or parque_pc < 5:
        out.append({"type": "add_green_space", "magnitude": 1.5})

    # Arbolado de sombra: < 0,15 árboles por habitante (cobertura baja)
    arb_pc = (row.get("n_arboles") or 0) / pob if pob else 0
    if arb_pc < 0.15:
        out.append({"type": "add_trees", "magnitude": 60})

    # Bancos / fuentes: < 0,02 elementos por habitante (déficit caminabilidad)
    bf_pc = (row.get("n_bancos") or 0) / pob if pob else 0
    if bf_pc < 0.02:
        out.append({"type": "add_street_furniture", "magnitude": 12})

    return out


@lru_cache(maxsize=4)
def _cached_proposals(top_k: int) -> tuple:
    """Cachea las propuestas calculadas (geometrías + simulaciones)
    independientemente del presupuesto. El % presupuesto se aplica en
    `compute_optimal_solutions` sin recalcular geometrías."""
    return tuple(_compute_proposals_raw(top_k))


def _compute_proposals_raw(top_k: int) -> List[Dict]:
    df = cached_risk_dataframe()

    # Filtrar barrios prioritarios: cuartil pobre, Q2 o cualquier riesgo alto
    target = df[
        (df["risk_score"] >= 40) | (df["quartile_socio"].isin(["Q1", "Q2"]))
    ].copy()
    if target.empty:
        target = df.sort_values("risk_score", ascending=False).head(15)

    proposals: List[Dict] = []
    for _, row in target.iterrows():
        sid = str(row["seccion_id"])
        for cand in _candidate_policies(row):
            sim = apply_policies([{**cand, "seccion_id": sid}])
            health = sim["health_impact_total"]
            delta_risk = sim["delta_kpis"].get("riesgo_medio_ponderado", 0)
            delta_brecha = sim["delta_gradient"].get("brecha_delta", 0)

            # Score compuesto: cuanto más negativo el delta de riesgo y de brecha, mejor.
            # Equidad pesa más para barrios Q1.
            equity_weight = 1.5 if row["quartile_socio"] == "Q1" else 1.0
            score = (
                -delta_risk * 1.0
                + max(0, -delta_brecha) * equity_weight
                + (health.get("vsl_savings_eur", 0) / 1_000_000) * 0.3
            )

            investment = project_investment(
                cand["type"],
                cand["magnitude"],
                health.get("vsl_savings_eur", 0),
            )
            # Geometría real de la intervención (conecta con la red existente)
            try:
                if cand["type"] == "add_bike_lane":
                    intervention_geom = plan_bike_lane(sid)
                elif cand["type"] == "add_green_space":
                    intervention_geom = plan_green_space(sid, cand["magnitude"])
                elif cand["type"] == "add_trees":
                    intervention_geom = plan_trees(sid, int(cand["magnitude"]))
                elif cand["type"] == "add_street_furniture":
                    intervention_geom = plan_street_furniture(sid, int(cand["magnitude"]))
                else:
                    intervention_geom = None
            except Exception:
                intervention_geom = None
            construction_months = CONSTRUCTION_MONTHS.get(cand["type"], 6)
            cost = investment.get("cost_eur", 0)
            proposals.append({
                "id": f"{cand['type']}-{sid}",
                "type": cand["type"],
                "magnitude": cand["magnitude"],
                "seccion_id": sid,
                "seccion_label": row["seccion_label"],
                "quartile": row["quartile_socio"],
                "policy_label": _label_policy(cand["type"]),
                "description": _description(cand["type"], cand["magnitude"]),
                "evidence": _evidence(cand["type"]),
                "current_risk": float(row["risk_score"]),
                "expected_delta_risk_global": delta_risk,
                "expected_delta_brecha": delta_brecha,
                "expected_savings_eur": health.get("vsl_savings_eur", 0),
                "expected_temp_drop": health.get("temperature_drop_c", 0),
                "expected_walkability": health.get("walkability_boost", 0),
                "expected_active_population": health.get("active_population_increase", 0),
                "section_change": next(
                    (c for c in sim["section_changes"] if c["seccion_id"] == sid),
                    None,
                ),
                "investment": investment,
                "intervention_geometry": intervention_geom,
                "construction_months": construction_months,
                "evidence_level": EVIDENCE_LEVEL.get(cand["type"], "media"),
                "score": round(score, 3),
            })

    # Ordenar por score y diversificar: aseguramos al menos una propuesta de
    # cada tipo cuando exista, y máximo dos por sección (de tipos distintos).
    proposals.sort(key=lambda x: x["score"], reverse=True)

    by_type: Dict[str, List[Dict]] = {}
    for p in proposals:
        by_type.setdefault(p["type"], []).append(p)

    diversified: List[Dict] = []
    seen_section_type = set()
    section_count: Dict[str, int] = {}

    # Ronda 1: el mejor de cada tipo
    for ptype, items in by_type.items():
        if items:
            best = items[0]
            diversified.append(best)
            seen_section_type.add((best["seccion_id"], best["type"]))
            section_count[best["seccion_id"]] = section_count.get(best["seccion_id"], 0) + 1

    # Ronda 2: rellenar hasta top_k respetando hasta 3 max por sección y 1 por (sec, tipo)
    for p in proposals:
        if len(diversified) >= top_k:
            break
        key = (p["seccion_id"], p["type"])
        if key in seen_section_type:
            continue
        if section_count.get(p["seccion_id"], 0) >= 3:
            continue
        diversified.append(p)
        seen_section_type.add(key)
        section_count[p["seccion_id"]] = section_count.get(p["seccion_id"], 0) + 1

    diversified.sort(key=lambda x: x["score"], reverse=True)
    return diversified[:top_k]


def _normalize_proposals(proposals: List[Dict]) -> List[Dict]:
    """Normaliza min-max cada métrica para que los pesos sean comparables."""
    metrics = {
        "risk": [-(p.get("expected_delta_risk_global") or 0) for p in proposals],   # negativo = mejor; invertimos
        "equity": [-(p.get("expected_delta_brecha") or 0) for p in proposals],
        "savings": [(p.get("expected_savings_eur") or 0) for p in proposals],
        "temp": [(p.get("expected_temp_drop") or 0) for p in proposals],
        "active": [(p.get("expected_active_population") or 0) for p in proposals],
        "walk": [(p.get("expected_walkability") or 0) for p in proposals],
    }
    norm = {}
    for k, vals in metrics.items():
        lo, hi = min(vals), max(vals)
        if hi == lo:
            norm[k] = [0.5] * len(vals)
        else:
            norm[k] = [(v - lo) / (hi - lo) for v in vals]
    return norm


def _score_with_weights(p_idx: int, normalized: Dict[str, List[float]], weights: Dict[str, float], proposals: List[Dict]) -> float:
    score = 0.0
    total_w = sum(abs(v) for v in weights.values()) or 1.0
    for k, w in weights.items():
        if k in normalized:
            score += w * normalized[k][p_idx]
    # Bonus de equidad: si el barrio es Q1, multiplicar por el peso equity adicional
    if proposals[p_idx].get("quartile") == "Q1":
        score *= 1.0 + 0.5 * weights.get("equity", 1.0) / max(total_w, 1)
    return score


def compute_optimal_solutions(
    top_k: int = 5,
    budget_eur: float | None = None,
    priority: str | None = None,
    weights: Dict[str, float] | None = None,
) -> List[Dict]:
    """Wrapper que aplica budget_pct y reordena por prioridad escogida."""
    base = list(_cached_proposals(top_k * 3))  # tomamos margen para reordenar
    effective_budget = budget_eur if budget_eur and budget_eur > 0 else GANDIA_ANNUAL_BUDGET_EUR

    # Resolver pesos
    if priority and priority in PRIORITY_PRESETS:
        w = PRIORITY_PRESETS[priority]["weights"]
    elif weights:
        w = weights
    else:
        w = None  # mantener score original

    # Si hay pesos, recalcular score
    if w:
        as_list = [dict(p) for p in base]
        norm = _normalize_proposals(as_list)
        for i, p in enumerate(as_list):
            p["score"] = round(_score_with_weights(i, norm, w, as_list), 4)
        as_list.sort(key=lambda x: x["score"], reverse=True)
        base = as_list

    # Diversificación final: garantizamos al menos 1 propuesta de cada tipo
    # disponible (bici, verde, árboles, mobiliario) antes de rellenar.
    by_type: Dict[str, List[Dict]] = {}
    for p in base:
        by_type.setdefault(p["type"], []).append(p)

    diversified: List[Dict] = []
    seen_section_type = set()
    sec_count: Dict[str, int] = {}

    # Ronda 1: el mejor de cada tipo
    for ptype, items in by_type.items():
        if items:
            best = items[0]
            diversified.append(best)
            seen_section_type.add((best["seccion_id"], best["type"]))
            sec_count[best["seccion_id"]] = 1

    # Ronda 2: rellenar respetando max 2 por sección y 1 por (sec, tipo)
    for p in base:
        if len(diversified) >= top_k:
            break
        key = (p["seccion_id"], p["type"])
        if key in seen_section_type:
            continue
        if sec_count.get(p["seccion_id"], 0) >= 2:
            continue
        diversified.append(p)
        seen_section_type.add(key)
        sec_count[p["seccion_id"]] = sec_count.get(p["seccion_id"], 0) + 1

    diversified.sort(key=lambda x: x.get("score", 0), reverse=True)
    base = diversified[:top_k]

    out = []
    for p in base:
        p2 = dict(p)
        cost = p2.get("investment", {}).get("cost_eur", 0)
        p2["budget_pct_annual"] = round(100 * cost / effective_budget, 1) if effective_budget else None
        p2["fits_in_budget"] = cost <= effective_budget
        out.append(p2)
    return out


def fit_to_budget(proposals: List[Dict], budget_eur: float) -> Dict:
    """Selecciona el subconjunto de propuestas que maximiza el score sin
    superar el presupuesto. Greedy ordenado por score/coste (eficiencia)."""
    if not proposals:
        return {"selected": [], "rejected": [], "total_cost": 0, "budget": budget_eur, "remaining": budget_eur}

    sortable = []
    for p in proposals:
        cost = p.get("investment", {}).get("cost_eur", 0) or 0
        score = p.get("score", 0)
        eff = score / cost if cost > 0 else score
        sortable.append((eff, cost, p))
    sortable.sort(key=lambda x: x[0], reverse=True)

    selected = []
    rejected = []
    spent = 0.0
    for _, cost, p in sortable:
        if spent + cost <= budget_eur:
            selected.append(p)
            spent += cost
        else:
            rejected.append({
                **{k: v for k, v in p.items() if k != "intervention_geometry"},
                "_reason": f"Excede presupuesto restante (queda {budget_eur - spent:.0f} €)",
            })
    return {
        "selected": selected,
        "rejected": rejected,
        "total_cost": spent,
        "budget": budget_eur,
        "remaining": budget_eur - spent,
    }
