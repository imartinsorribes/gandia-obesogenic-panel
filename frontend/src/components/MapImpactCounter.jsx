import { useEffect, useState } from 'react'
import {
  Sparkles,
  TrendingDown,
  Euro,
  Thermometer,
  Footprints,
  Scale,
  Heart,
  Wallet,
  Clock,
  Users,
  TriangleAlert,
} from 'lucide-react'
import { fmt, fmt1, fmt2, fmtEuros } from '../lib/format'

/**
 * Contador flotante en la parte superior del mapa con la mejora agregada
 * de las intervenciones aplicadas. Diseñado para presentación: cifras
 * grandes, KPIs ROTUNDOS (población beneficiada, mejor barrio, cambios
 * de categoría) que se mueven visiblemente al aplicar el plan.
 */
export default function MapImpactCounter({
  simulation,
  count,
  applied = [],
  budget = 4_000_000,
  secciones,
}) {
  if (!simulation) return null

  const dRisk = simulation.delta_kpis?.riesgo_medio_ponderado ?? 0
  const dBrecha = simulation.delta_gradient?.brecha_delta ?? 0
  const h = simulation.health_impact_total ?? {}

  const sectionChanges = simulation.section_changes ?? []
  const sectionsImproved = sectionChanges.filter((s) => s.delta < 0)
  const sectionsImprovedCount = sectionsImproved.length
  const bestImprovement = sectionsImproved.reduce(
    (best, s) => (s.delta < (best?.delta ?? 0) ? s : best),
    null
  )

  // Población beneficiada: suma de población de los barrios intervenidos
  const populationBenefited = computePopulationBenefited(secciones, applied)

  // Cambios de categoría (de Alto a Moderado etc.)
  const categoryChanges = countCategoryChanges(sectionChanges)

  const totalCost = applied.reduce((s, p) => s + (p.investment?.cost_eur || 0), 0)
  const budgetPct = budget > 0 ? (totalCost / budget) * 100 : 0
  const totalMonths = applied.reduce(
    (m, p) => Math.max(m, p.construction_months || 0),
    0
  )
  const overBudget = budgetPct > 100

  return (
    <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[500] pointer-events-none">
      <div className="bg-ink-900/95 backdrop-blur-md border border-accent/40 rounded-sm shadow-2xl pointer-events-auto animate-impact-in">
        <div className="px-3.5 py-2 border-b border-accent/30 flex items-center gap-3">
          <Sparkles className="w-3.5 h-3.5 text-accent-soft" strokeWidth={1.7} />
          <div className="flex-1 leading-tight">
            <div className="text-[9px] uppercase tracking-institutional text-accent-soft">
              Plan municipal · mandato 3 años
            </div>
            <div className="text-[11px] text-ink-200 font-medium">
              {count} {count === 1 ? 'intervención aplicada' : 'intervenciones aplicadas'}
              {sectionsImprovedCount > 0
                ? ` · ${sectionsImprovedCount} ${sectionsImprovedCount === 1 ? 'barrio mejora' : 'barrios mejoran'}`
                : ''}
            </div>
          </div>
          <BudgetMeter pct={budgetPct} cost={totalCost} budget={budget} overBudget={overBudget} />
          <div className="border-l border-ink-700 pl-3 flex items-center gap-1.5 text-[10px] text-ink-300">
            <Clock className="w-3 h-3" strokeWidth={1.7} />
            <span className="tabular text-ink-100">{totalMonths} m</span>
            <span className="text-ink-400">obra</span>
          </div>
        </div>

        {/* === KPIs ROTUNDOS - los que sí se mueven en presentación === */}
        <div className="grid grid-cols-3 divide-x divide-ink-700/60 bg-ink-900/60">
          <BigCell
            Icon={Users}
            label="Población beneficiada"
            value={populationBenefited}
            format={(v) => fmt(Math.round(v))}
            unit="hab."
            tone="good"
          />
          <BigCell
            Icon={TrendingDown}
            label={
              bestImprovement
                ? `Mejor barrio · ${bestImprovement.label?.split('·')?.[1]?.trim() || ''}`
                : 'Mejor barrio'
            }
            value={bestImprovement?.delta ?? 0}
            format={(v) => `${fmt1(v)}`}
            unit="pts"
            tone="good"
          />
          <BigCell
            Icon={TriangleAlert}
            label="Cambios de categoría"
            value={categoryChanges}
            format={(v) => fmt(Math.round(v))}
            unit="barrios"
            tone={categoryChanges > 0 ? 'good' : 'neutral'}
          />
        </div>

        {/* === KPIs secundarios === */}
        <div className="grid grid-cols-5 divide-x divide-ink-700/60">
          <Cell
            Icon={Scale}
            label="Brecha Q1−Q4"
            value={dBrecha}
            format={(v) => `${v < 0 ? '' : '+'}${fmt2(v)}`}
            unit="pts"
            improving={dBrecha < 0}
          />
          <Cell
            Icon={Euro}
            label="Ahorro sanitario"
            value={h.vsl_savings_eur || 0}
            format={(v) => fmtEuros(v)}
            unit="/año"
            improving={(h.vsl_savings_eur || 0) > 0}
            tooltip="Coste evitado al sistema sanitario y a la sociedad por muertes prematuras prevenidas, valoradas con el Valor Estadístico de la Vida UE (3,9 M €). Incluye también captura de CO2 (árboles) y bienestar (mobiliario)."
          />
          <Cell
            Icon={Thermometer}
            label="Temperatura"
            value={h.temperature_drop_c || 0}
            format={(v) => `−${fmt2(v)}`}
            unit="°C"
            improving={(h.temperature_drop_c || 0) > 0}
          />
          <Cell
            Icon={Footprints}
            label="Mov. activa"
            value={h.active_population_increase || 0}
            format={(v) => `+${fmt(Math.round(v))}`}
            unit="pers."
            improving={(h.active_population_increase || 0) > 0}
          />
          <Cell
            Icon={Heart}
            label="Vidas / año"
            value={h.premature_deaths_avoided || 0}
            format={(v) => fmt2(v)}
            improving={(h.premature_deaths_avoided || 0) > 0}
          />
        </div>
      </div>
    </div>
  )
}

// === Helpers ============================================================

function computePopulationBenefited(secciones, applied) {
  if (!secciones || !applied?.length) return 0
  const ids = new Set(applied.map((p) => p.seccion_id))
  let total = 0
  for (const f of secciones.features ?? []) {
    if (ids.has(f.properties.seccion_id)) {
      total += f.properties.poblacion ?? 0
    }
  }
  return total
}

function countCategoryChanges(changes) {
  // Cambios cruzando umbrales: 80, 65, 50, 30
  const thresholds = [80, 65, 50, 30]
  return changes.filter((c) => {
    for (const t of thresholds) {
      if ((c.risk_before >= t && c.risk_after < t) || (c.risk_before < t && c.risk_after >= t)) {
        return true
      }
    }
    return false
  }).length
}

function BigCell({ Icon, label, value, format, unit, tone }) {
  const display = useAnimatedNumber(value)
  const colorClass =
    tone === 'good' ? 'text-risk-low' : tone === 'warn' ? 'text-risk-high' : 'text-ink-100'
  return (
    <div className="px-3.5 py-2.5 flex flex-col items-start min-w-[150px]">
      <div className="flex items-center gap-1 text-[9px] uppercase tracking-institutional text-ink-400">
        <Icon className="w-3 h-3" strokeWidth={1.7} />
        <span className="truncate">{label}</span>
      </div>
      <div className={`tabular text-[22px] font-semibold mt-0.5 leading-none ${colorClass}`}>
        {format(display)}
        {unit ? <span className="text-[10px] text-ink-400 ml-1.5 font-normal">{unit}</span> : null}
      </div>
    </div>
  )
}

function BudgetMeter({ pct, cost, budget, overBudget }) {
  const clamped = Math.min(100, Math.max(0, pct))
  const barColor = overBudget ? '#c25b3a' : pct > 75 ? '#d4a13a' : '#3aa674'
  return (
    <div className="border-l border-ink-700 pl-3 min-w-[150px]">
      <div className="flex items-baseline gap-1.5 mb-0.5">
        <Wallet className="w-3 h-3 text-ink-400" strokeWidth={1.7} />
        <span className="text-[9px] uppercase tracking-institutional text-ink-400">Presupuesto</span>
        <span
          className={`tabular text-[10px] ml-auto ${
            overBudget ? 'text-risk-high font-semibold' : 'text-ink-100'
          }`}
        >
          {pct.toFixed(0)}%
        </span>
      </div>
      <div className="h-1.5 bg-ink-700 rounded-sm overflow-hidden">
        <div
          className="h-full transition-all"
          style={{ width: `${clamped}%`, background: barColor }}
        />
      </div>
      <div className="text-[9.5px] tabular text-ink-300 mt-0.5">
        {fmtEuros(cost)} <span className="text-ink-500">de {fmtEuros(budget)}/año</span>
      </div>
    </div>
  )
}

function Cell({ Icon, label, value, format, unit, improving, tooltip }) {
  const display = useAnimatedNumber(value)
  const colorClass = improving
    ? 'text-risk-low'
    : value === 0
    ? 'text-ink-300'
    : 'text-risk-high'
  return (
    <div
      className="px-3 py-2 flex flex-col items-start min-w-[110px]"
      title={tooltip}
    >
      <div className="flex items-center gap-1 text-[9px] uppercase tracking-institutional text-ink-400">
        <Icon className="w-2.5 h-2.5" strokeWidth={1.7} />
        {label}
      </div>
      <div className={`tabular text-[14px] font-semibold mt-0.5 leading-none ${colorClass}`}>
        {format(display)}
        {unit ? <span className="text-[9px] text-ink-400 ml-1 font-normal">{unit}</span> : null}
      </div>
    </div>
  )
}

function useAnimatedNumber(target) {
  const [v, setV] = useState(target)
  useEffect(() => {
    const start = v
    const end = target
    if (start === end) return
    const t0 = performance.now()
    const duration = 700
    let raf
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / duration)
      const eased = 1 - Math.pow(1 - k, 3)
      setV(start + (end - start) * eased)
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])
  return v
}
