const nfEs = new Intl.NumberFormat('es-ES')
const nfEs1 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 })
const nfEs2 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })

export const fmt = (n) => (n == null || isNaN(n) ? '—' : nfEs.format(n))
export const fmt1 = (n) => (n == null || isNaN(n) ? '—' : nfEs1.format(n))
export const fmt2 = (n) => (n == null || isNaN(n) ? '—' : nfEs2.format(n))

export const fmtEuros = (n) => {
  if (n == null || isNaN(n)) return '—'
  if (Math.abs(n) >= 1_000_000) return `${nfEs2.format(n / 1_000_000)} M €`
  if (Math.abs(n) >= 1_000) return `${nfEs1.format(n / 1_000)} k €`
  return `${nfEs.format(Math.round(n))} €`
}

export const fmtPct = (n) => (n == null || isNaN(n) ? '—' : `${nfEs1.format(n)}%`)

export const riskColor = (score) => {
  if (score == null || isNaN(score)) return '#3a4558'
  if (score < 30) return '#3aa674'
  if (score < 50) return '#7eaa56'
  if (score < 65) return '#d4a13a'
  if (score < 80) return '#c25b3a'
  return '#7a1f1f'
}

export const riskLabel = (score) => {
  if (score == null) return '—'
  if (score < 30) return 'Bajo'
  if (score < 50) return 'Moderado'
  if (score < 65) return 'Medio-alto'
  if (score < 80) return 'Alto'
  return 'Crítico'
}

// --- Paletas QGIS originales del proyecto ---------------------------------
// Renta neta media (miles €) - paleta divergente RdYlGn (igual que ver_mapa_pro_qgis.py)
export const rentaColor = (rentaMiles) => {
  if (rentaMiles == null || isNaN(rentaMiles)) return '#3a4558'
  if (rentaMiles < 10.591) return '#D7191C'
  if (rentaMiles < 11.12) return '#FDAE61'
  if (rentaMiles < 12.986) return '#FFFFBF'
  if (rentaMiles < 14.609) return '#A6D96A'
  return '#1A9641'
}

export const rentaLabel = (rentaMiles) => {
  if (rentaMiles == null) return '—'
  if (rentaMiles < 10.591) return 'Muy baja'
  if (rentaMiles < 11.12) return 'Baja'
  if (rentaMiles < 12.986) return 'Media'
  if (rentaMiles < 14.609) return 'Alta'
  return 'Muy alta'
}

// Densidad de población - opacidad creciente (overlay negro como en QGIS)
export const densidadOpacity = (densHabKm2) => {
  if (densHabKm2 == null || isNaN(densHabKm2)) return 0
  // Reescalado a hab/km² (los stops originales eran sobre Densidad Shape_Area normalizada)
  if (densHabKm2 < 4_000) return 0.0
  if (densHabKm2 < 16_000) return 0.15
  if (densHabKm2 < 30_000) return 0.3
  if (densHabKm2 < 39_000) return 0.6
  return 0.85
}

// Riesgo escolar 300m - paleta secuencial Reds 9 stops (igual que color_riesgo)
export const riesgoEscolarColor = (totalCome) => {
  const v = totalCome == null ? 0 : totalCome
  if (v <= 1) return '#fff5f0'
  if (v <= 2) return '#fee0d2'
  if (v <= 3) return '#fcbba1'
  if (v <= 4) return '#fc9272'
  if (v <= 5) return '#fb6a4a'
  if (v <= 6) return '#ef3b2c'
  if (v <= 7) return '#cb181d'
  if (v <= 8) return '#a50f15'
  return '#67000d'
}
