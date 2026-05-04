import { useEffect, useState } from 'react'
import { Wallet, Wand2 } from 'lucide-react'
import { fmtEuros } from '../lib/format'

const PRESETS = [
  { id: 'conservador', value: 1_000_000, label: 'Conservador', hint: 'Partida fija histórica' },
  { id: 'realista', value: 2_000_000, label: 'Realista', hint: 'Voluntad política' },
  { id: 'ambicioso', value: 4_000_000, label: 'Ambicioso', hint: 'Con fondos UE / Mitma' },
]

export default function BudgetSelector({ budget, onChange, onAutoFit }) {
  const [draft, setDraft] = useState(String(Math.round(budget / 1000)))

  useEffect(() => {
    setDraft(String(Math.round(budget / 1000)))
  }, [budget])

  const apply = () => {
    const n = parseInt(draft, 10)
    if (!isNaN(n) && n > 0) onChange(n * 1000)
  }

  return (
    <div className="px-3 py-2 border border-ink-700 rounded-sm bg-ink-900/40 space-y-2">
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-institutional text-ink-300">
        <Wallet className="w-3 h-3" strokeWidth={1.7} />
        Presupuesto anual disponible
      </div>
      <div className="flex gap-1">
        {PRESETS.map((p) => {
          const on = budget === p.value
          return (
            <button
              key={p.id}
              onClick={() => onChange(p.value)}
              className={`flex-1 px-1.5 py-1 rounded-sm text-[10px] uppercase tracking-institutional transition-colors border ${
                on
                  ? 'border-accent/60 bg-accent/15 text-ink-100'
                  : 'border-ink-700 text-ink-300 hover:border-ink-500'
              }`}
              title={p.hint}
            >
              {p.label}
              <div className="tabular text-[9px] mt-0.5 text-ink-400 normal-case">
                {fmtEuros(p.value)}
              </div>
            </button>
          )
        })}
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] text-ink-400">Personalizado:</span>
        <input
          type="number"
          step="100"
          min="0"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={apply}
          onKeyDown={(e) => e.key === 'Enter' && apply()}
          className="flex-1 bg-ink-800 border border-ink-700 rounded-sm px-2 py-0.5 text-[11px] text-ink-100 tabular focus:outline-none focus:border-accent"
        />
        <span className="text-[10px] text-ink-400">k €/año</span>
      </div>
      {onAutoFit && (
        <button
          onClick={onAutoFit}
          className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-sm text-[10.5px] uppercase tracking-institutional border border-accent/40 bg-accent/10 text-accent-soft hover:bg-accent/20"
        >
          <Wand2 className="w-3 h-3" strokeWidth={1.8} />
          Aplicar el plan óptimo que entra en {fmtEuros(budget)}
        </button>
      )}
    </div>
  )
}
