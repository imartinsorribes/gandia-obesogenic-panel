import {
  TriangleAlert,
  Siren,
  Bike,
  Trees,
  Scale,
  Target,
  TrendingDown,
  Footprints,
  Heart,
  Euro,
  Thermometer,
  UtensilsCrossed,
  MapPin,
  Activity,
} from 'lucide-react'
import { fmt, fmt1, fmt2, fmtEuros } from '../lib/format'
import Accordion from './Accordion'

export default function KpiPanel({ kpis, simulation }) {
  const g = kpis?.global
  const grad = kpis?.gradient

  return (
    <>
      {/* Resumen siempre visible */}
      <div className="px-4 py-3 border-b border-ink-700">
        <div className="text-[9px] uppercase tracking-institutional text-ink-400 mb-2">
          Resumen municipal
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Kpi Icon={TriangleAlert} label="Riesgo medio" value={fmt1(g?.riesgo_medio_ponderado)} suffix="/100" />
          <Kpi Icon={Siren} label="Alto riesgo" value={`${fmt(g?.secciones_alto_riesgo)} / ${g?.n_secciones ?? 0}`} />
          <Kpi Icon={Bike} label="Carril bici" value={fmt2(g?.carril_bici_total_km)} suffix="km" />
          <Kpi Icon={Trees} label="Verde urbano" value={fmt2(g?.parques_total_ha)} suffix="ha" />
        </div>
      </div>

      {/* Equidad social - clave del briefing, abierto por defecto */}
      {grad && (
        <Accordion title="Equidad social Q1 vs Q4" icon={Scale} defaultOpen>
          <GradientBlock grad={grad} sim={simulation?.sim_gradient} delta={simulation?.delta_gradient} />
        </Accordion>
      )}

      {/* Impacto simulado - aparece tras simular */}
      {simulation && (
        <Accordion
          title="Impacto simulado"
          icon={Target}
          defaultOpen
          badge={simulation.policy_impacts.length}
        >
          <SimulationImpact sim={simulation} />
        </Accordion>
      )}

      {/* Detalle por sección - solo si hay simulación */}
      {simulation?.section_changes?.length > 0 && (
        <Accordion title="Variación por sección" icon={MapPin} badge={simulation.section_changes.length}>
          <SectionChanges changes={simulation.section_changes} />
        </Accordion>
      )}

      {/* Métricas detalladas adicionales */}
      <Accordion title="Indicadores detallados" icon={Activity}>
        <div className="px-4 grid grid-cols-2 gap-2 text-[11px]">
          <DetailRow label="Población total" value={fmt(g?.poblacion_total)} />
          <DetailRow label="Nº secciones" value={fmt(g?.n_secciones)} />
          <DetailRow label="Fast food total" value={fmt(g?.fastfood_total)} />
          <DetailRow label="FF cerca colegios" value={fmt(g?.ff_cerca_colegio_total)} alert={g?.ff_cerca_colegio_total > 0} />
        </div>
      </Accordion>
    </>
  )
}

function Kpi({ Icon, label, value, suffix }) {
  return (
    <div className="border border-ink-700 rounded-sm px-2.5 py-1.5">
      <div className="flex items-center gap-1 text-[9px] uppercase tracking-institutional text-ink-400">
        {Icon && <Icon className="w-3 h-3" strokeWidth={1.7} />}
        {label}
      </div>
      <div className="tabular text-[15px] font-semibold text-ink-100 mt-0.5">
        {value}
        {suffix ? <span className="text-[10px] text-ink-400 ml-1 font-normal">{suffix}</span> : null}
      </div>
    </div>
  )
}

function DetailRow({ label, value, alert }) {
  return (
    <div className="flex items-baseline justify-between border-b border-ink-700/40 py-1">
      <span className="text-ink-400">{label}</span>
      <span className={`tabular ${alert ? 'text-risk-high' : 'text-ink-100'}`}>{value}</span>
    </div>
  )
}

function GradientBlock({ grad, sim, delta }) {
  const q1 = sim?.risk_q1 ?? grad.risk_q1
  const q4 = sim?.risk_q4 ?? grad.risk_q4
  const brecha = q1 - q4
  return (
    <div className="px-4 space-y-2">
      <div className="text-[10px] text-ink-400 leading-relaxed">
        Diferencia de riesgo entre el cuartil más pobre (Q1) y el más rico (Q4). Una buena política
        debe <strong className="text-ink-200">reducir la brecha</strong>.
      </div>
      <Track label="Q1 · renta baja" value={q1} color="#c25b3a" base={sim ? grad.risk_q1 : null} />
      <Track label="Q4 · renta alta" value={q4} color="#3aa674" base={sim ? grad.risk_q4 : null} />
      <div className="flex items-baseline justify-between pt-2 border-t border-ink-700/60 text-[11px]">
        <span className="text-ink-300">Brecha Q1−Q4</span>
        <span className="tabular text-ink-100 font-semibold">
          {fmt1(brecha)} pts
          {delta && (
            <span
              className={`ml-2 text-[10px] ${
                delta.brecha_delta < 0
                  ? 'text-risk-low'
                  : delta.brecha_delta > 0
                  ? 'text-risk-high'
                  : 'text-ink-400'
              }`}
            >
              ({delta.brecha_delta > 0 ? '+' : ''}
              {fmt2(delta.brecha_delta)})
            </span>
          )}
        </span>
      </div>
    </div>
  )
}

function Track({ label, value, color, base }) {
  const pct = Math.max(0, Math.min(100, value || 0))
  return (
    <div className="text-[10px]">
      <div className="flex items-baseline justify-between mb-0.5">
        <span className="text-ink-300">{label}</span>
        <span className="tabular text-ink-100">
          {fmt1(value)}
          {base != null && <span className="text-ink-500 ml-1">(era {fmt1(base)})</span>}
        </span>
      </div>
      <div className="h-1.5 rounded-sm bg-ink-700 overflow-hidden">
        <div className="h-full" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  )
}

function SimulationImpact({ sim }) {
  const h = sim.health_impact_total
  const dRisk = sim.delta_kpis?.riesgo_medio_ponderado
  return (
    <div className="px-4 space-y-1.5">
      <ImpactRow
        Icon={TrendingDown}
        label="Variación riesgo medio"
        value={`${dRisk > 0 ? '+' : ''}${fmt2(dRisk)} pts`}
        tone={dRisk < 0 ? 'good' : dRisk > 0 ? 'warn' : null}
      />
      {h.active_population_increase > 0 && (
        <ImpactRow
          Icon={Footprints}
          label="Población mov. activa"
          value={`+${fmt1(h.active_population_increase)} pers.`}
          tone="good"
        />
      )}
      {h.premature_deaths_avoided > 0 && (
        <ImpactRow
          Icon={Heart}
          label="Muertes prematuras evitadas"
          value={`${fmt2(h.premature_deaths_avoided)} / año`}
          tone="good"
        />
      )}
      {h.vsl_savings_eur > 0 && (
        <ImpactRow
          Icon={Euro}
          label="Ahorro sanitario (VSL)"
          value={fmtEuros(h.vsl_savings_eur)}
          tone="good"
          highlight
        />
      )}
      {h.temperature_drop_c > 0 && (
        <ImpactRow
          Icon={Thermometer}
          label="Reducción de temperatura"
          value={`−${fmt2(h.temperature_drop_c)} °C`}
          tone="good"
        />
      )}
      {h.walkability_boost > 0 && (
        <ImpactRow
          Icon={Footprints}
          label="Mejora caminabilidad"
          value={`+${fmt2(h.walkability_boost)} pts`}
          tone="good"
        />
      )}
      {h.fast_food_removed > 0 && (
        <ImpactRow
          Icon={UtensilsCrossed}
          label="Fast food retirado"
          value={fmt(h.fast_food_removed)}
          tone="good"
        />
      )}
    </div>
  )
}

function ImpactRow({ Icon, label, value, tone, highlight }) {
  const cls = tone === 'good' ? 'text-risk-low' : tone === 'warn' ? 'text-risk-high' : 'text-ink-100'
  return (
    <div
      className={`flex items-baseline justify-between text-[11px] ${
        highlight ? 'pt-1.5 mt-1.5 border-t border-ink-700/60' : ''
      }`}
    >
      <span className="flex items-center gap-1.5 text-ink-300">
        {Icon && <Icon className="w-3 h-3" strokeWidth={1.7} />}
        {label}
      </span>
      <span className={`tabular ${cls} ${highlight ? 'text-[14px] font-semibold' : ''}`}>
        {value}
      </span>
    </div>
  )
}

function SectionChanges({ changes }) {
  return (
    <div className="px-4">
      <ul className="border border-ink-700 rounded-sm divide-y divide-ink-700/60">
        {changes.slice(0, 8).map((c) => (
          <li key={c.seccion_id} className="px-2 py-1.5 flex items-center justify-between text-[10.5px] gap-2">
            <span className="text-ink-200 truncate flex-1">{c.label || c.seccion_id}</span>
            <span className="tabular text-ink-400 text-[10px]">
              {fmt1(c.risk_before)} → {fmt1(c.risk_after)}
            </span>
            <span
              className={`tabular w-12 text-right ${
                c.delta < 0 ? 'text-risk-low' : c.delta > 0 ? 'text-risk-high' : 'text-ink-300'
              }`}
            >
              {c.delta > 0 ? '+' : ''}
              {fmt1(c.delta)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
