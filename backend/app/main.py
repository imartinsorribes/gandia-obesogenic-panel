"""API FastAPI — Panel Predictivo de Salud Urbana de Gandia."""
from __future__ import annotations

import json
from typing import List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .data_loader import get_layer, load_layers
from .risk_index import (
    cached_risk_dataframe,
    global_kpis,
    gradient_kpis,
    risk_geojson,
)
from .simulator import POLICY_TYPES, apply_policies
from .optimal import compute_optimal_solutions, fit_to_budget, PRIORITY_PRESETS
from .chat import chat_completion
from .config import BUDGET_PRESETS, GANDIA_ANNUAL_BUDGET_EUR


app = FastAPI(
    title="Panel Predictivo Salud Urbana — Gandia",
    description="API geoespacial para análisis del entorno obesogénico y simulación de políticas.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def warm_cache() -> None:
    load_layers()
    cached_risk_dataframe()


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok", "service": "gandia-panel"}


@app.get("/api/secciones")
def secciones() -> dict:
    """GeoJSON de secciones censales con riesgo obesogénico calculado."""
    return risk_geojson()


@app.get("/api/layer/{key}")
def layer(key: str) -> dict:
    """Devuelve cualquier capa registrada como GeoJSON crudo."""
    try:
        gdf = get_layer(key)
    except KeyError:
        raise HTTPException(status_code=404, detail=f"Capa '{key}' no disponible")
    gdf = gdf.copy()
    # Algunas capas OSM traen Timestamps (check_date, etc.) no serializables
    import pandas as pd
    for col in gdf.columns:
        if col == "geometry":
            continue
        if pd.api.types.is_datetime64_any_dtype(gdf[col]):
            gdf[col] = gdf[col].astype(str).where(gdf[col].notna(), None)
    return json.loads(gdf.to_json())


@app.get("/api/kpis")
def kpis() -> dict:
    df = cached_risk_dataframe()
    return {
        "global": global_kpis(df),
        "gradient": gradient_kpis(df),
    }


@app.get("/api/secciones/list")
def secciones_list() -> List[dict]:
    df = cached_risk_dataframe()
    cols = ["seccion_id", "seccion_label", "poblacion", "renta_eur", "risk_score", "quartile_socio"]
    return df[cols].sort_values("risk_score", ascending=False).to_dict(orient="records")


# -- Simulador -----------------------------------------------------------

class Policy(BaseModel):
    type: str = Field(..., description=f"Uno de: {sorted(POLICY_TYPES)}")
    seccion_id: str
    magnitude: float = Field(..., gt=0)


class SimulationRequest(BaseModel):
    policies: List[Policy]


@app.post("/api/simulate")
def simulate(req: SimulationRequest) -> dict:
    invalid = [p for p in req.policies if p.type not in POLICY_TYPES]
    if invalid:
        raise HTTPException(status_code=400, detail=f"Tipos inválidos: {[p.type for p in invalid]}")
    payload = [p.model_dump() for p in req.policies]
    return apply_policies(payload)


@app.get("/api/optimal_solutions")
def optimal_solutions(
    top_k: int = 10,
    budget_eur: float | None = None,
    priority: str | None = None,
) -> dict:
    """Propuestas precalculadas. Acepta:
      - budget_eur: cifra del presupuesto a tener en cuenta para el %
      - priority: preset de prioridad (equilibrado | equidad | coste_eficiencia | salud | ambiente)
    """
    return {
        "proposals": compute_optimal_solutions(
            top_k=top_k, budget_eur=budget_eur, priority=priority
        ),
        "budget_used_eur": budget_eur or GANDIA_ANNUAL_BUDGET_EUR,
        "budget_default_eur": GANDIA_ANNUAL_BUDGET_EUR,
        "budget_presets": BUDGET_PRESETS,
        "priority_used": priority or "default",
        "priority_presets": PRIORITY_PRESETS,
    }


@app.get("/api/fit_budget")
def fit_budget(
    budget_eur: float,
    top_k: int = 8,
    priority: str | None = None,
) -> dict:
    """Subset óptimo que cabe en el presupuesto, ordenado según prioridad."""
    proposals = compute_optimal_solutions(
        top_k=top_k, budget_eur=budget_eur, priority=priority
    )
    fit = fit_to_budget(proposals, budget_eur)
    return {
        "budget_eur": budget_eur,
        "priority": priority or "default",
        "selected": fit["selected"],
        "rejected": fit["rejected"],
        "total_cost_eur": fit["total_cost"],
        "remaining_eur": fit["remaining"],
        "presets": BUDGET_PRESETS,
    }


# -- Chatbot ---------------------------------------------------------------

class ChatMessage(BaseModel):
    role: str = Field(..., description="'user' o 'assistant'")
    content: str


class ChatRequest(BaseModel):
    messages: List[ChatMessage]


@app.post("/api/chat")
def chat(req: ChatRequest) -> dict:
    if not req.messages:
        raise HTTPException(status_code=400, detail="messages vacío")
    try:
        return chat_completion([m.model_dump() for m in req.messages])
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:  # errores de proveedor LLM
        raise HTTPException(status_code=502, detail=f"LLM error: {e}")


@app.get("/")
def root() -> dict:
    return {
        "name": "Panel Predictivo Salud Urbana — Gandia",
        "endpoints": [
            "/api/health",
            "/api/secciones",
            "/api/layer/{key}",
            "/api/kpis",
            "/api/secciones/list",
            "/api/simulate (POST)",
        ],
    }
