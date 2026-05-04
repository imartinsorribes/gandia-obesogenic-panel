import { Scale, Euro, Heart, Leaf, Layers3 } from 'lucide-react'

const PRIORITIES = [
  {
    id: 'equilibrado',
    label: 'Equilibrado',
    Icon: Layers3,
    hint: 'Todos los criterios pesan por igual.',
  },
  {
    id: 'equidad',
    label: 'Equidad social',
    Icon: Scale,
    hint: 'Prioriza barrios Q1 (renta baja) y reduce la brecha Q1−Q4.',
  },
  {
    id: 'coste_eficiencia',
    label: 'Coste-eficiencia',
    Icon: Euro,
    hint: 'Maximiza euros ahorrados por euro invertido. Defendible ante el pleno.',
  },
  {
    id: 'salud',
    label: 'Salud pública',
    Icon: Heart,
    hint: 'Prioriza muertes prematuras evitadas y movilidad activa.',
  },
  {
    id: 'ambiente',
    label: 'Sostenibilidad ambiental',
    Icon: Leaf,
    hint: 'Prioriza reducción de temperatura, verde y caminabilidad.',
  },
]

export default function PriorityWeights({ value, onChange }) {
  return (
    <div className="px-3 py-2 border border-ink-700 rounded-sm bg-ink-900/40 space-y-2">
      <div className="text-[10px] uppercase tracking-institutional text-ink-300">
        Optimizar para
      </div>
      <ul className="grid grid-cols-1 gap-1">
        {PRIORITIES.map((p) => {
          const on = (value || 'equilibrado') === p.id
          const Icon = p.Icon
          return (
            <li key={p.id}>
              <button
                onClick={() => onChange(p.id)}
                className={`w-full text-left flex items-start gap-2 px-2 py-1.5 rounded-sm text-[11px] transition-colors border ${
                  on
                    ? 'border-accent/50 bg-accent/10 text-ink-100'
                    : 'border-ink-700 text-ink-300 hover:border-ink-500'
                }`}
                title={p.hint}
              >
                <Icon
                  className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                    on ? 'text-accent-soft' : 'text-ink-400'
                  }`}
                  strokeWidth={1.7}
                />
                <span className="flex-1">
                  <div className="font-medium">{p.label}</div>
                  <div className="text-[9.5px] text-ink-400 mt-0.5 leading-snug">{p.hint}</div>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
