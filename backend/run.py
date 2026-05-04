"""Lanzador conveniente del backend.

Uso: python run.py
Escucha en 0.0.0.0 → accesible desde otros PCs de la misma red.
"""
import uvicorn

if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=False)
