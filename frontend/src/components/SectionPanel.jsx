import {
  TriangleAlert,
  Users,
  Euro,
  UtensilsCrossed,
  GraduationCap,
  Trees,
  Bike,
  Leaf,
  CalendarDays,
  TrendingUp,
  Flame,
} from 'lucide-react'
import { fmt, fmt1, fmt2, fmtPct, riskColor, riskLabel } from '../lib/format'
import Accordion from './Accordion'

export default function SectionPanel({ feature, sortedList, onSelect }) {
  if (!feature) return <NoSelection sortedList={sortedList} onSelect={onSelect} />
  return <SelectedSection feature={feature} />
}

function NoSelection({ sortedList, onSelect }) {
  const top = (sortedList || []).slice(0, 10)
  return (
    <>
      <div className="px-4 py-3">
        <p className="text-[11.5px] text-ink-300 leading-relaxed">
          Pulsa una sección sobre el mapa o elige una del ranking para ver su perfil de salud
          urbana y simular políticas.
        </p>
      </div>
      <Accordion title="Top 10 secciones por riesgo" icon={Flame} defaultOpen>
        <ul className="px-3 border border-ink-700 rounded-sm divide-y divide-ink-700/70 mx-3">
          {top.map((it) => (
            <li key={it.seccion_id}>
              <button
                onClick={() => onSelect(it.seccion_id)}
                className="w-full px-2 py-1.5 flex items-center gap-2 hover:bg-ink-700/40 text-[11px]"
              >
                <span
                  className="w-2 h-2 rounded-sm shrink-0"
                  style={{ background: riskColor(it.risk_score) }}
                />
                <span className="text-ink-200 truncate text-left flex-1">
                  {it.seccion_label || it.seccion_id}
                </span>
                <span className="tabular text-ink-100 ml-2">{fmt1(it.risk_score)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Accordion>
    </>
  )
}

function SelectedSection({ feature }) {
  const p = feature.properties
  return (
    <>
      {/* Cabecera siempre visible */}
      <div className="px-4 py-3 border-b border-ink-700">
        <div className="text-[9px] uppercase tracking-institutional text-ink-400">
          Sección {p.seccion_id}
        </div>
        <div className="text-[14px] font-medium text-ink-100 mt-0.5">{p.seccion_label || '—'}</div>

        <div className="mt-3 flex items-end gap-3">
          <div>
            <div className="text-[9px] uppercase tracking-institutional text-ink-400">
              Riesgo obesogénico
            </div>
            <div
              className="tabular text-[28px] font-semibold leading-none"
              style={{ color: riskColor(p.risk_score) }}
            >
              {fmt1(p.risk_score)}
              <span className="text-[10px] text-ink-400 ml-1 font-normal">/ 100</span>
            </div>
          </div>
          <div className="flex-1 pb-1">
            <div className="text-right text-[9.5px] uppercase tracking-institutional text-ink-300 mb-1">
              {p.quartile_socio} · {riskLabel(p.risk_score)}
            </div>
            <div className="h-1.5 rounded-sm bg-ink-700 overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${Math.max(0, Math.min(100, p.risk_score || 0))}%`,
                  background: riskColor(p.risk_score),
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Datos del barrio (abierto por defecto) */}
      <Accordion title="Datos del barrio" icon={Users} defaultOpen>
        <div className="px-4 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
          <Row Icon={Users} label="Población" value={fmt(p.poblacion)} />
          <Row Icon={Euro} label="Renta media" value={`${fmt(p.renta_eur)} €`} />
          <Row Icon={CalendarDays} label="Edad media" value={fmt1(p.edad_media)} />
          <Row Icon={CalendarDays} label="> 65 años" value={fmtPct(p.pct_mayor65)} />
          <Row Icon={CalendarDays} label="< 18 años" value={fmtPct(p.pct_menor18)} />
          <Row Icon={Users} label="Densidad" value={`${fmt(p.densidad_hab_km2)} h/km²`} />
        </div>
      </Accordion>

      {/* Sub-índices del riesgo */}
      <Accordion title="Sub-índices del riesgo" icon={TriangleAlert} defaultOpen>
        <div className="px-4 space-y-2">
          <SubScore
            Icon={UtensilsCrossed}
            label="Ambiente alimentario"
            value={p.risk_food}
            hint="Densidad fast food, ratio pantano, cercanía a colegios"
          />
          <SubScore
            Icon={Euro}
            label="Vulnerabilidad social"
            value={p.risk_socio}
            hint="Renta neta media INE invertida"
          />
          <SubScore
            Icon={Trees}
            label="Entorno protector (invertido)"
            value={p.risk_infra}
            hint="Parques, carril bici y arbolado per cápita"
          />
        </div>
      </Accordion>

      {/* Determinantes (cerrado por defecto) */}
      <Accordion title="Determinantes contables" icon={TrendingUp}>
        <div className="px-4 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
          <Row Icon={UtensilsCrossed} label="Fast food" value={fmt(p.n_fastfood)} />
          <Row
            Icon={GraduationCap}
            label="FF cerca colegio"
            value={fmt(p.ff_cerca_colegio)}
            alert={p.ff_cerca_colegio > 0}
          />
          <Row Icon={UtensilsCrossed} label="Bares/Pubs" value={fmt(p.n_unhealthy)} />
          <Row Icon={Trees} label="Marketplace/sano" value={fmt(p.n_healthy)} />
          <Row
            Icon={TrendingUp}
            label="Ratio pantano"
            value={fmt2(p.ratio_pantano)}
            alert={p.ratio_pantano > 1}
          />
          <Row Icon={Trees} label="Parques" value={`${fmt(p.parque_m2)} m²`} />
          <Row Icon={Bike} label="Carril bici" value={`${fmt1(p.carril_bici_m / 1000)} km`} />
          <Row Icon={Leaf} label="Arbolado" value={fmt(p.n_arboles)} />
        </div>
      </Accordion>
    </>
  )
}

function SubScore({ Icon, label, value, hint }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-0.5">
        <span className="flex items-center gap-1.5 text-[10.5px] text-ink-300">
          <Icon className="w-3 h-3" strokeWidth={1.7} />
          {label}
        </span>
        <span className="tabular text-[12px] font-medium text-ink-100">{fmt1(value)}</span>
      </div>
      <div className="h-1 rounded-sm bg-ink-700 overflow-hidden">
        <div
          className="h-full"
          style={{
            width: `${Math.max(0, Math.min(100, value || 0))}%`,
            background: riskColor(value),
          }}
        />
      </div>
      {hint && <div className="text-[9.5px] text-ink-400 mt-0.5">{hint}</div>}
    </div>
  )
}

function Row({ Icon, label, value, alert }) {
  return (
    <div className="flex items-baseline justify-between border-b border-ink-700/40 py-1">
      <span className="flex items-center gap-1 text-ink-400 text-[10.5px]">
        {Icon && <Icon className="w-3 h-3" strokeWidth={1.7} />}
        {label}
      </span>
      <span className={`tabular ${alert ? 'text-risk-high' : 'text-ink-100'}`}>{value}</span>
    </div>
  )
}
