from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"

# Rutas de capas
LAYER_PATHS = {
    "secciones": DATA_DIR / "fondo_RENTA.geojson",
    "parques": DATA_DIR / "parques_gandia.geojson",
    "carriles_bici": DATA_DIR / "carriles_bici.geojson",
    "fastfood": DATA_DIR / "fastfood_bares_etc.geojson",
    "colegios": DATA_DIR / "colegios.geojson",
    "comercios_300m": DATA_DIR / "conteo_influencia_comercios_300m.geojson",
    "arboles": DATA_DIR / "arboles_individual.geojson",
    "bancos_fuentes": DATA_DIR / "bancos_fuentes.geojson",
    "paradas_bus": DATA_DIR / "paradas_buses.geojson",
    "calles": DATA_DIR / "calles_gandia.geojson",
}

# CRS de trabajo: el geográfico para leaflet, el proyectado para áreas/distancias en metros
CRS_WGS84 = "EPSG:4326"
CRS_METRIC = "EPSG:25830"  # ETRS89 / UTM 30N — adecuado para Valencia

# Constantes epidemiológicas y económicas (literatura OMS HEAT / ISGlobal HUDI)
# Calibradas a la MEDIANA del rango publicado en lugar del extremo conservador.
HEAT_RR_REDUCTION = 0.10           # reducción del 10% en riesgo relativo de mortalidad prematura
HEAT_ACTIVE_UPTAKE = 0.10          # 10% adopción nueva movilidad activa (rango 5-15%, ciudades mediterráneas)
BASELINE_PREMATURE_MORTALITY = 0.0028  # tasa baseline aprox. de mortalidad prematura (30-69 años) por persona/año
VSL_EUR = 3_900_000                 # Valor Estadístico de la Vida estándar UE (€)

# Verdor — temperaturas y caminabilidad (HUDI / Nieuwenhuijsen 2018; Bowler 2010)
TEMP_REDUCTION_PER_HA = 0.5         # ºC/ha (mediana clima mediterráneo, rango 0,2-1,5)
WALKABILITY_BOOST_PER_HA = 2.5      # puntos de caminabilidad por hectárea adicional

# Buffer "comida rápida cerca de colegios" (m)
SCHOOL_BUFFER_M = 300

# Beneficios estimados intervenciones secundarias
TREE_CO2_BENEFIT_EUR_YR = 70       # captura CO2 + sombra + reducción asma (€/árbol/año, ISGlobal)
TREE_TEMP_DROP_PER_100 = 0.15      # ºC/100 árboles (mediana Bowler 2010, rango 0,05-2)
FURNITURE_WALK_BOOST_PER_UNIT = 0.7 # puntos de caminabilidad por elemento
FURNITURE_BENEFIT_EUR_YR = 280     # bienestar / promoción de paseo / prevención frailty

# === Presupuesto municipal anual de Gandia para urbanismo/movilidad =======
# Cifra por defecto = escenario "ambicioso" con cofinanciación europea.
# El técnico puede pasar otro presupuesto vía query param ?budget_eur=...
# Presets sugeridos:
#   - Conservador: 1 000 000 € (partida fija histórica de movilidad)
#   - Realista:    2 000 000 € (con voluntad política, sin fondos extra)
#   - Ambicioso:   4 000 000 € (con Next Generation / EDUSI / Mitma)
GANDIA_ANNUAL_BUDGET_EUR = 4_000_000

BUDGET_PRESETS = {
    "conservador": 1_000_000,
    "realista": 2_000_000,
    "ambicioso": 4_000_000,
}

# === Tiempos estimados de ejecución de obra (meses) =======================
CONSTRUCTION_MONTHS = {
    "add_bike_lane": 8,           # carril bici segregado por km, incluye proyecto + obra
    "add_green_space": 14,        # parque urbano: proyecto + plantación + maduración inicial
    "add_trees": 2,               # plantación de arbolado urbano (en periodo adecuado)
    "add_street_furniture": 2,    # mobiliario menor: bancos, fuentes
    "restrict_fast_food": 6,      # ordenanza municipal (tramitación administrativa)
}

# === Nivel de evidencia científica detrás de cada cálculo =================
# alta: respaldado por meta-análisis OMS / ISGlobal con € publicado
# media: rangos publicados pero adaptados a Gandia
# orientativa: estimación razonable agregando varios beneficios sin paper
#              que cite el € exacto. A explicitar si la propuesta llega al pleno.
EVIDENCE_LEVEL = {
    "add_bike_lane": "alta",          # OMS HEAT + Kelly 2014
    "add_green_space": "alta",        # ISGlobal HUDI + Nieuwenhuijsen 2018
    "add_trees": "media",             # Bowler 2010 (T°), CO2 ICAEN; € agregado conservador
    "add_street_furniture": "orientativa",  # OMS Healthy Cities cualitativo, € deducido
    "restrict_fast_food": "alta",     # Currie 2009 NBER + Cooksey-Stowers 2017
}

