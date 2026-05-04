import { useEffect, useState } from 'react'
import {
  Bike,
  Trees,
  Sparkles,
  Play,
  CheckCircle2,
  Heart,
  Euro,
  Thermometer,
  Footprints,
  Scale,
  TrendingDown,
  ArrowRight,
  Loader2,
  TreePine,
  Armchair,
  Layers3,
  RotateCcw,
  Clock,
  Wallet,
} from 'lucide-react'
import { fmt1, fmt2, fmtEuros } from '../lib/format'
import { api } from '../api/client'
import BudgetSelector from './BudgetSelector'
import PriorityWeights from './PriorityWeights'

const EVIDENCE_LABELS = {
  alta: { label: 'Evidencia alta', color: 'text-risk-low', dot: '#3aa674' },
  media: { label: 'Evidencia media', color: 'text-risk-mid', dot: '#d4a13a' },
  orientativa: { label: 'Orientativa', color: 'text-risk-high', dot: '#c25b3a' },
}

const ICON_BY_TYPE = {
  add_bike_lane: Bike,
  add_green_space: Trees,
  add_trees: TreePine,
  add_street_furniture: Armchair,
}

export default function Simulator({
  onApply,
  onApplyAll,
  onReset,
  applied,
  running,
  onSelect,
  budget: budgetProp,
  onBudgetChange,
}) {
  const [proposals, setProposals] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [internalBudget, setInternalBudget] = useState(2_000_000)
  const [priority, setPriority] = useState('equilibrado')
  const budget = budgetProp ?? internalBudget
  const setBudget = onBudgetChange ?? setInternalBudget

  useEffect(() => {
    let cancel = false
    setLoading(true)
    api
      .optimalSolutions(10, budget, priority)
      .then((d) => {
        if (cancel) return
        setProposals(d.proposals)
      })
      .catch((e) => setError(e.message))
      .finally(() => {
        if (!cancel) setLoading(false)
      })
    return () => {
      cancel = true
    }
  }, [budget, priority])

  const autoFitBudget = async () => {
    if (!proposals) return
    try {
      const r = await api.fitBudget(budget, 12, priority)
      onApplyAll && onApplyAll(r.selected)
    } catch (e) {
      setError(e.message)
    }
  }

  const isApplied = (id) => applied.some((a) => a.id === id)
  const allApplied = proposals && applied.length === proposals.length

  return (
    <div className="px-4 py-3 space-y-3">
      <Intro count={applied.length} total={proposals?.length} />

      <PriorityWeights value={priority} onChange={setPriority} />

      <BudgetSelector
        budget={budget}
        onChange={setBudget}
        onAutoFit={proposals && proposals.length > 0 ? autoFitBudget : null}
      />

      {/* Acciones globales */}
      {proposals && proposals.length > 0 && (
        <div className="flex gap-2">
          <button
            onClick={() => onApplyAll && onApplyAll(proposals)}
            disabled={running || allApplied}
            className={`flex-1 flex items-center justify-center gap-1.5 text-[10.5px] py-1.5 rounded-sm uppercase tracking-institutional border transition-colors ${
              allApplied || running
                ? 'border-ink-700 text-ink-500 cursor-not-allowed'
                : 'border-accent/40 bg-accent/15 text-ink-100 hover:bg-accent/25'
            }`}
          >
            <Layers3 className="w-3 h-3" strokeWidth={1.8} />
            Aplicar todas (sin presupuesto)
          </button>
          <button
            onClick={() => onReset && onReset()}
            disabled={running || applied.length === 0}
            className={`flex items-center justify-center gap-1.5 text-[10.5px] py-1.5 px-3 rounded-sm uppercase tracking-institutional border transition-colors ${
              applied.length === 0 || running
                ? 'border-ink-700 text-ink-500 cursor-not-allowed'
                : 'border-ink-700 text-ink-300 hover:bg-ink-700/40'
            }`}
            title="Reiniciar plan"
          >
            <RotateCcw className="w-3 h-3" strokeWidth={1.8} />
          </button>
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-[11px] text-ink-300 px-2 py-3">
          <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.7} />
          Analizando soluciones óptimas para Gandia…
        </div>
      )}
      {error && (
        <div className="text-[11px] text-risk-high border border-risk-high/30 bg-risk-high/10 rounded-sm px-2 py-1.5">
          {error}
        </div>
      )}
      {proposals && proposals.length === 0 && (
        <div className="text-[11px] text-ink-300 border border-ink-700 border-dashed rounded-sm px-2.5 py-2">
          No se han encontrado intervenciones priorizables con los criterios actuales.
        </div>
      )}
      {proposals?.map((p) => (
        <Proposal
          key={p.id}
          p={p}
          applied={isApplied(p.id)}
          running={running}
          onApply={onApply}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}

function Intro({ count, total }) {
  return (
    <div className="text-[10.5px] text-ink-300 leading-relaxed">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1 text-accent-soft">
          <Sparkles className="w-3 h-3" strokeWidth={1.7} />
          <span className="uppercase tracking-institutional text-[9px]">Soluciones priorizadas</span>
        </span>
        {total ? (
          <span className="text-[10px] uppercase tracking-institutional text-ink-400">
            <span className="tabular text-ink-100">{count}</span> / {total} aplicadas
          </span>
        ) : null}
      </div>
      <p className="mt-1 text-ink-300">
        Activa las propuestas que quieras combinar. El sistema recalcula el impacto agregado del{' '}
        <strong className="text-ink-100">plan óptimo</strong> y lo proyecta en el panel y el mapa.
      </p>
    </div>
  )
}

function Proposal({ p, applied, running, onApply, onSelect }) {
  const Icon = ICON_BY_TYPE[p.type] || Bike
  const sc = p.section_change || {}

  return (
    <article
      className={`border rounded-sm transition-all ${
        applied
          ? 'border-risk-low/50 bg-risk-low/5'
          : 'border-ink-700 bg-ink-900/40 hover:border-accent/40'
      }`}
    >
      <header className="flex items-start gap-2.5 px-3 pt-2.5">
        <div
          className={`w-7 h-7 rounded-sm flex items-center justify-center shrink-0 ${
            applied ? 'bg-risk-low/20 text-risk-low' : 'bg-accent/15 text-accent-soft'
          }`}
        >
          {applied ? (
            <CheckCircle2 className="w-4 h-4" strokeWidth={1.8} />
          ) : (
            <Icon className="w-4 h-4" strokeWidth={1.7} />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[12px] font-medium text-ink-100">{p.policy_label}</div>
          <button
            onClick={() => onSelect && onSelect(p.seccion_id)}
            className="text-[10.5px] text-ink-400 hover:text-accent-soft transition-colors flex items-center gap-1 mt-0.5"
          >
            {p.seccion_label}
            <ArrowRight className="w-2.5 h-2.5" strokeWidth={1.8} />
          </button>
        </div>
        <div className="flex flex-col items-end gap-0.5">
          <span
            className={`text-[9px] uppercase tracking-institutional px-1.5 py-0.5 rounded-sm ${
              p.quartile === 'Q1'
                ? 'bg-risk-high/20 text-risk-high'
                : 'bg-ink-700 text-ink-300'
            }`}
          >
            {p.quartile}
          </span>
          {p.evidence_level && (
            <EvidenceBadge level={p.evidence_level} />
          )}
        </div>
      </header>

      <p className="px-3 mt-1.5 text-[10.5px] text-ink-400 leading-relaxed">{p.description}</p>

      <div className="px-3 mt-2 grid grid-cols-2 gap-1.5">
        <ImpactPill
          Icon={TrendingDown}
          label="Riesgo barrio"
          value={`${fmt1(sc.risk_before || p.current_risk)} → ${fmt1(sc.risk_after || 0)}`}
          color="text-risk-low"
        />
        <ImpactPill
          Icon={Heart}
          label="Mov. activa"
          value={`+${fmt1(p.expected_active_population || 0)} pers.`}
          color="text-risk-low"
        />
        {p.expected_temp_drop > 0 && (
          <ImpactPill
            Icon={Thermometer}
            label="Temp. local"
            value={`−${fmt2(p.expected_temp_drop)} °C`}
            color="text-risk-low"
          />
        )}
        {p.expected_delta_brecha != null && (
          <ImpactPill
            Icon={Scale}
            label="Δ brecha Q1−Q4"
            value={`${p.expected_delta_brecha > 0 ? '+' : ''}${fmt2(p.expected_delta_brecha)}`}
            color={p.expected_delta_brecha < 0 ? 'text-risk-low' : 'text-ink-300'}
          />
        )}
      </div>

      {p.investment && <InvestmentBlock inv={p.investment} p={p} />}

      <div className="px-3 mt-2 text-[9.5px] text-ink-500 italic">{p.evidence}</div>

      <footer className="px-3 py-2.5 mt-1 border-t border-ink-700/60">
        <button
          onClick={() => onApply(p)}
          disabled={running}
          className={`w-full flex items-center justify-center gap-1.5 text-[11px] py-1.5 rounded-sm uppercase tracking-institutional transition-colors ${
            applied
              ? 'bg-risk-low/15 border border-risk-low/40 text-risk-low hover:bg-risk-low/25'
              : 'bg-accent text-ink-950 hover:bg-accent-soft disabled:bg-ink-700 disabled:text-ink-500'
          }`}
        >
          {applied ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} />
              Aplicada · pulsa para retirar
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" strokeWidth={2} />
              Añadir al plan
            </>
          )}
        </button>
      </footer>
    </article>
  )
}

function EvidenceBadge({ level }) {
  const meta = EVIDENCE_LABELS[level] || EVIDENCE_LABELS.media
  return (
    <span
      className={`text-[9px] uppercase tracking-institutional flex items-center gap-1 ${meta.color}`}
      title={
        level === 'alta'
          ? 'Respaldado por meta-análisis OMS / ISGlobal con € publicado'
          : level === 'media'
          ? 'Rangos publicados, € adaptado al contexto local'
          : 'Estimación razonable, € deducido sin paper específico'
      }
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: meta.dot }} />
      {meta.label}
    </span>
  )
}

function InvestmentBlock({ inv, p }) {
  const h3 = inv.horizons?.y3
  const h10 = inv.horizons?.y10
  return (
    <div className="px-3 mt-2 border-t border-ink-700/60 pt-2">
      <div className="text-[9px] uppercase tracking-institutional text-ink-400 mb-1">
        Mandato 3 años · presupuesto · obra
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[10.5px]">
        <Row label="Coste obra" value={fmtEuros(inv.cost_eur)} />
        <Row
          label="% presup. anual"
          value={p?.budget_pct_annual != null ? `${p.budget_pct_annual}%` : '—'}
          alert={p?.fits_in_budget === false}
        />
        <Row label="Tiempo obra" value={p?.construction_months != null ? `${p.construction_months} meses` : '—'} />
        <Row label="Beneficio anual" value={`${fmtEuros(inv.annual_benefit_eur)}/año`} />
        <Row label="VAN 3 años" value={fmtEuros(h3?.npv_eur || 0)} />
        <Row
          label="Ratio C/B 3a"
          value={h3?.cb_ratio != null ? `${h3.cb_ratio}x` : '—'}
          alert={h3?.cb_ratio != null && h3.cb_ratio < 1}
        />
        <Row label="Payback" value={inv.payback_years != null ? `${inv.payback_years} años` : '> horizonte'} />
        <Row label="VAN 10 años" value={fmtEuros(h10?.npv_eur || 0)} />
      </div>
    </div>
  )
}

function Row({ label, value, alert }) {
  return (
    <div className="flex items-baseline justify-between">
      <span className="text-ink-400">{label}</span>
      <span className={`tabular ${alert ? 'text-risk-high' : 'text-ink-100'}`}>{value}</span>
    </div>
  )
}

function ImpactPill({ Icon, label, value, color }) {
  return (
    <div className="border border-ink-700/70 rounded-sm px-1.5 py-1">
      <div className="flex items-center gap-1 text-[9px] uppercase tracking-institutional text-ink-400">
        <Icon className="w-2.5 h-2.5" strokeWidth={1.7} />
        {label}
      </div>
      <div className={`tabular text-[11px] font-medium mt-0.5 ${color || 'text-ink-100'}`}>{value}</div>
    </div>
  )
}
