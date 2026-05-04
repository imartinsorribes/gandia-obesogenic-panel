# Gandia Obesogenic Panel

> Panel predictivo de salud urbana del Ajuntament de Gandia. Diagnostica el
> entorno obesogénico por barrio, propone intervenciones urbanísticas
> georreferenciadas y proyecta el impacto sanitario, económico y de equidad
> a 3, 5, 10 y 20 años.

**🏆 1er premio · Hackaton Campus Salud Gandia 2026** (30 horas, 4 personas).

---

## El problema

La obesidad y las enfermedades cardiometabólicas no las decide el individuo:
las decide el entorno. La OMS y centros como ISGlobal Barcelona llevan una
década demostrando que **rediseñar el entorno urbano** (movilidad activa,
verde, alimentación) es más coste-efectivo que las campañas de educación
nutricional.

El Ajuntament de Gandia tenía los datos pero no una herramienta para:

1. Saber **dónde están los barrios más expuestos**.
2. Simular **qué pasaría** si se construye un carril bici, se planta una zona
   verde o se restringe fast-food cerca de un colegio.
3. Justificar la inversión con un argumento **económico cuantificable** y un
   argumento de **equidad** medible.

Esta app cubre los tres frentes en una sola pantalla.

---

## Cifras del análisis

- **46 secciones censales** de Gandia (INE 2023, 79 386 habitantes)
- **9 capas geoespaciales** integradas: renta, parques, carriles bici, fast
  food, bares, colegios, arbolado, mobiliario, paradas de bus
- **4 927 segmentos viarios** descargados de OpenStreetMap → grafo NetworkX
  para enrutamiento real (no líneas rectas atravesando manzanas)
- **4 tipos de intervención** (bici, zona verde, arbolado, mobiliario)
  con coste real, tiempo de obra y nivel de evidencia científica
- **5 prioridades configurables** (equilibrado, equidad, coste-eficiencia,
  salud, ambiente) que reordenan el ranking de propuestas
- **Asistente conversacional Gemini** con RAG sobre 4 papers científicos
  (Mueller 2017 PMC, BMJ 2014, Currie 2009 NBER, AAEM) + datos en vivo del
  observatorio
- **3 capas de guardrails** en el chatbot: pre-validación con regex contra
  prompt injection, system prompt reforzado y post-validación de fugas

---

## Cómo se calcula el riesgo

```
risk = 0.45 · risk_food + 0.30 · risk_socio + 0.25 · risk_infra
```

- **risk_food** — densidad de fast_food, ratio pantano alimentario,
  proximidad a colegios (buffer 300 m, Currie et al. 2009)
- **risk_socio** — renta neta media INE invertida (gradiente Whitehead
  & Dahlgren 1991)
- **risk_infra** — protección invertida por parques, carril bici y arbolado
  per cápita

Cada componente se normaliza min-max sobre el universo Gandia.

### Brecha Q1−Q4

Los 46 barrios se segmentan en cuartiles por renta. La métrica clave para
el alcalde no es bajar el riesgo medio, sino **reducir la diferencia de
riesgo entre el cuartil más pobre (Q1) y el más rico (Q4)**. Es el
indicador estándar de equidad sanitaria publicado por la OMS Europa.

---

## Cómo se calcula el impacto de cada propuesta

| Política | Lógica | Constante calibrada |
|---|---|---|
| Carril bici (km) | OMS HEAT: 10 % de la población adopta movilidad activa, −10 % RR mortalidad prematura | `HEAT_ACTIVE_UPTAKE = 0.10`, mediana del rango Mueller 2017 |
| Zona verde (ha) | ISGlobal HUDI Nieuwenhuijsen 2018 | `TEMP_REDUCTION_PER_HA = 0.5 ºC/ha`, mediana Mediterráneo |
| Arbolado (n árboles) | Bowler 2010 + ICAEN | `TREE_TEMP_DROP_PER_100 = 0.15 ºC` |
| Mobiliario (n unidades) | OMS Healthy Cities | `FURNITURE_BENEFIT_EUR_YR = 280`, orientativo |

Todas las constantes son editables en `backend/app/config.py` y cada
propuesta lleva una **etiqueta de evidencia** (alta / media / orientativa)
visible en la UI: el técnico municipal sabe exactamente qué cifras
defender ante un comité científico y cuáles ante un pleno.

### Cálculo económico

Cada propuesta proyecta a **3, 5, 10 y 20 años**:

- Coste de obra (€)
- Beneficio anual recurrente (VSL × muertes evitadas + CO2 + bienestar)
- Payback (años)
- VAN con tasa de descuento social UE 3 %
- Ratio coste-beneficio
- % del presupuesto anual del Ajuntament que consume

El presupuesto es **editable en la UI** (presets Conservador 1 M €,
Realista 2 M €, Ambicioso 4 M € o cifra libre). Hay un endpoint
`/api/fit_budget` que devuelve el subset óptimo que cabe en X €,
maximizando el score con un greedy ordenado por eficiencia score/coste.

---

## Geometrías reales sobre el mapa

Cuando se aplica una propuesta, la app dibuja qué se construye y dónde:

- **Carril bici**: shortest path real sobre el grafo viario de Gandia
  (NetworkX). Conecta el POI sin acceso (colegio, parada bus) con el
  endpoint más cercano de la red ciclista existente. Resultado: una
  polilínea de 50+ vértices que sigue calles, no diagonales.
- **Zona verde**: polígono circular ubicado en el **centroide del
  déficit verde** (punto del barrio más alejado de cualquier parque
  existente, calculado por muestreo en rejilla 30×30).
- **Arbolado / mobiliario**: cluster de N puntos en el área con mayor
  déficit, con animación de plantación al aplicar.

Las secciones intervenidas se animan con borde azul pulsante; las no
intervenidas se atenúan para focalizar la atención.

---

## Stack

- **Backend**: FastAPI + GeoPandas + Shapely + NetworkX. Cache LRU de
  geometrías (primera carga 13 s, llamadas posteriores 95 ms).
- **Frontend**: React + Vite + react-leaflet + TailwindCSS + Recharts +
  lucide-react. Modo oscuro institucional, layout 3-6-3 responsive,
  sidebars colapsables con `invalidateSize` automático.
- **Asistente**: Gemini 2.5 Flash con fallback automático a 1.5 Flash si
  cuota agotada. RAG sobre KPIs en vivo, propuestas precalculadas, costes,
  evidencia científica.
- **Datos**: INE 2023, Catastro, OpenStreetMap (Overpass API),
  Generalitat Valenciana.

---

## Estructura

```
app/
├── backend/
│   ├── app/
│   │   ├── main.py                FastAPI endpoints
│   │   ├── data_loader.py         carga y recorta capas al término municipal
│   │   ├── risk_index.py          cálculo del Índice de Riesgo Obesogénico
│   │   ├── simulator.py           apply_policies (HEAT, HUDI, equidad)
│   │   ├── optimal.py             generador de propuestas + optimizador greedy
│   │   ├── geometry_planner.py    plan_bike_lane, plan_green_space, plan_trees
│   │   ├── street_graph.py        grafo NetworkX + shortest_path
│   │   ├── investment.py          NPV, payback, ratio C/B
│   │   ├── chat.py                chatbot multi-proveedor (Gemini/Anthropic/OpenAI)
│   │   ├── guardrails.py          validate_input + validate_response
│   │   └── config.py              constantes editables
│   ├── data/                      9 geojson + red viaria + CSV demografía
│   ├── scripts/
│   │   └── download_streets.py    Overpass → calles_gandia.geojson
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── App.jsx
    │   ├── components/            Header, Map, Simulator, Chatbot,
    │   │                          BudgetSelector, PriorityWeights,
    │   │                          AppliedOverlay, MapImpactCounter, etc.
    │   ├── api/client.js
    │   └── lib/format.js
    └── package.json
```

---

## Instalación

### Backend

```bash
cd app/backend
python -m venv .venv
.venv\Scripts\activate            # Windows PowerShell
# source .venv/bin/activate       # macOS / Linux
pip install -r requirements.txt
cp .env.example .env              # y rellena tu API key de Gemini
python run.py                     # http://localhost:8000
```

La primera arrancada construye el grafo viario y precalcula las
geometrías de propuestas (~13 s). Luego cada llamada va a 95 ms.

### Frontend

```bash
cd app/frontend
npm install
npm run dev                       # http://localhost:5173
```

Vite proxa `/api → localhost:8000`, sin necesidad de configurar CORS.

### API key del chatbot

Edita `app/backend/.env`:

```
GOOGLE_API_KEY=tu_key_de_aistudio.google.com
```

Soporta también `ANTHROPIC_API_KEY` y `OPENAI_API_KEY`. Si la cuota
de Gemini se agota en un modelo, el sistema cae automáticamente a
`gemini-1.5-flash` y luego a `gemini-1.5-flash-8b`.

### Acceso desde otros PCs en la red

Tanto Vite como uvicorn escuchan en `0.0.0.0`. Encuentra tu IP local
con `ipconfig` (Windows) o `ifconfig` (UNIX) y abre desde otro
ordenador `http://TU_IP:5173`.

---

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Liveness |
| GET | `/api/secciones` | GeoJSON con `risk_score` embebido |
| GET | `/api/secciones/list` | Ranking JSON plano |
| GET | `/api/kpis` | KPIs municipales y gradiente social |
| GET | `/api/layer/{key}` | Capa cruda (parques, carriles_bici, fastfood_solo, bares, colegios, paradas_bus, bancos_fuentes, arboles, comercios_300m, calles) |
| GET | `/api/optimal_solutions` | Propuestas precalculadas (acepta `top_k`, `budget_eur`, `priority`) |
| GET | `/api/fit_budget` | Subset óptimo que cabe en `budget_eur` |
| POST | `/api/simulate` | Aplica un conjunto de políticas y devuelve impacto agregado |
| POST | `/api/chat` | Asistente conversacional con RAG y guardrails |

---

## Metodología y referencias

- **HEAT** Health Economic Assessment Tool — OMS Europa
- **HUDI** Healthy Urban Design Index — Nieuwenhuijsen, ISGlobal 2018
- **VSL** Valor Estadístico de la Vida — recomendación UE DG MOVE 2019
  (3,9 M €)
- **Gradiente social en salud** — Whitehead & Dahlgren 1991
- **Movilidad activa y mortalidad** — Mueller et al. 2017
  ([PMC4773008](https://pmc.ncbi.nlm.nih.gov/articles/PMC4773008/))
- **IMC y modo de transporte** — BMJ 2014
  ([doi:10.1136/bmj.g4887](https://www.bmj.com/content/349/bmj.g4887))
- **Fast food cerca de colegios** — Currie et al. 2009 NBER WP 14721
- **Pobreza y obesidad** — Annals of Agricultural and Environmental Medicine
- **Pantano alimentario** — Cooksey-Stowers et al. 2017

---

## Equipo

Proyecto desarrollado en 30 horas durante el Hackaton Campus Salud
Gandia 2026 por un equipo de 4 estudiantes de la Universitat de
València.

- **Iñaki Martín Sorribes** — [GitHub](https://github.com/imartinsorribes) · [LinkedIn](https://www.linkedin.com/in/inaki-martin-sorribes/)
- **Hugo Frasquet García**
- **Miguel Royo Segarra**
- **Iker Cuadros Ruiz**

---

## Licencia

MIT — ver `LICENSE`. Copyright © 2026 Iñaki Martín Sorribes, Hugo
Frasque García, Miguel Royo Segarra, Iker Cuadros Ruiz.
