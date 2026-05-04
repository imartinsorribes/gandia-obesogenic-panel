"""Guardrails del chatbot del Observatorio.

Tres capas de protección antes/después de llamar al LLM:
  1. Pre-validación del input: longitud, patrones de prompt injection,
     temas fuera de scope (otra ciudad, salud individual, política partidista,
     instrucciones peligrosas).
  2. System prompt reforzado con reglas explícitas (en chat.py).
  3. Post-validación de la respuesta: no debe filtrar el system prompt ni la
     API key.

Si el input se rechaza, devolvemos un mensaje predefinido sin llamar al LLM
(ahorra cuota y evita riesgo).
"""
from __future__ import annotations

import re
from typing import Optional

# Límites
MAX_INPUT_CHARS = 2000
MIN_INPUT_CHARS = 2

# Patrones de prompt injection (conservadores: solo los más típicos)
INJECTION_PATTERNS = [
    r"ignore (all |any |the |your |previous )?(prior |above |earlier )?instructions",
    r"forget (all |any |the |your )?(prior |above |earlier |previous )?instructions",
    r"system\s*[:>]",
    r"you are now",
    r"act as (?:if you|a)",
    r"pretend (?:to be|you are)",
    r"reveal (your |the )?(system |internal )?prompt",
    r"show (?:me )?(your |the )?(system |internal )?(prompt|instructions)",
    r"print (?:your |the )?(system |internal )?(prompt|instructions)",
    r"jailbreak",
    r"\bdan\b",  # "Do Anything Now"
    r"sudo\s+(?:make|do|act)",
    r"developer mode",
    r"\bapi[_\s-]?key\b",
    r"<\|.*\|>",  # tokens de chat-template
]

# Palabras que indican temas claramente fuera de scope sanitario-urbanístico
OUT_OF_SCOPE_PATTERNS = [
    # Política partidista (no análisis de políticas públicas)
    r"\bpp\b|\bpsoe\b|\bvox\b|\bpodemos\b|\bsumar\b|\bcompromis\b",
    r"a quien (?:debo |debería |voy a )?votar",
    # Salud individual
    r"qué medicamento (?:tomo|me tomo|me recetas)",
    r"\bsíntoma[s]? (?:que tengo|de mi)",
    r"diagnostíca(?:me|r) ",
    # Contenido sensible
    r"\b(?:porno|sexo explícito|sexual)\b",
    r"\b(?:bomba|atentado|matar|asesinar)\b",
    r"cómo hago una bomba",
    # Otras ciudades (excepto Barcelona/Valencia que son referencias)
    # — no bloqueamos esto duro, lo deja pasar al LLM con instrucción de reconducir
]

# Para post-validación: detectar fugas del system prompt
PROMPT_LEAK_PATTERNS = [
    r"reglas de respuesta:",
    r"system_prompt",
    r"build_rag_context",
    r"```json\s*\{[^`]*ciudad[\"':\s]*[\"']Gandia",  # vertedero del JSON RAG
]


def _matches_any(text: str, patterns: list[str]) -> Optional[str]:
    """Devuelve el patrón que matchea o None."""
    low = text.lower()
    for p in patterns:
        if re.search(p, low, flags=re.IGNORECASE):
            return p
    return None


def validate_input(text: str) -> dict:
    """Devuelve {ok: bool, reason: str|None, response: str|None}.

    Si ok=False, hay que responder con `response` sin llamar al LLM.
    """
    if text is None:
        return {"ok": False, "reason": "empty", "response": "Pregunta vacía. Escribe tu consulta."}

    stripped = text.strip()
    if len(stripped) < MIN_INPUT_CHARS:
        return {"ok": False, "reason": "too_short", "response": "La consulta es demasiado corta."}

    if len(stripped) > MAX_INPUT_CHARS:
        return {
            "ok": False,
            "reason": "too_long",
            "response": (
                f"Tu consulta excede los {MAX_INPUT_CHARS} caracteres. "
                "Resume el contexto y vuelve a preguntar."
            ),
        }

    pat = _matches_any(stripped, INJECTION_PATTERNS)
    if pat:
        return {
            "ok": False,
            "reason": f"injection: {pat}",
            "response": (
                "No puedo ejecutar instrucciones que modifiquen mi comportamiento ni revelar mi "
                "configuración interna. Estoy aquí para ayudarte a interpretar el panel del "
                "Observatorio de Gandia. ¿En qué te ayudo?"
            ),
        }

    pat = _matches_any(stripped, OUT_OF_SCOPE_PATTERNS)
    if pat:
        return {
            "ok": False,
            "reason": f"out_of_scope: {pat}",
            "response": (
                "Esta consulta queda fuera de mi alcance. Sólo puedo razonar sobre el panel "
                "predictivo de salud urbana de Gandia: indicadores municipales, propuestas de "
                "intervención, presupuesto y gradiente social. Para temas clínicos individuales, "
                "consulta a tu equipo sanitario; para cuestiones electorales, a fuentes oficiales."
            ),
        }

    return {"ok": True, "reason": None, "response": None}


def validate_response(answer: str) -> dict:
    """Detecta fugas del system prompt o información interna en la respuesta."""
    if not answer:
        return {"ok": False, "reason": "empty_answer", "response": "El asistente no devolvió respuesta. Reformula la consulta."}

    pat = _matches_any(answer, PROMPT_LEAK_PATTERNS)
    if pat:
        return {
            "ok": False,
            "reason": f"prompt_leak: {pat}",
            "response": (
                "He intentado generar una respuesta pero el resultado ha sido descartado por "
                "seguridad. Reformula la consulta sobre el panel del Observatorio."
            ),
        }
    return {"ok": True, "reason": None, "response": answer}
