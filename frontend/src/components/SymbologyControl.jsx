import { TriangleAlert, Euro, GraduationCap, Users } from 'lucide-react'

const MODES = [
  {
    id: 'riesgo',
    Icon: TriangleAlert,
    label: 'Riesgo obesogénico',
    hint: 'Índice 0–100 que combina alimentación, renta e infraestructura.',
  },
  {
    id: 'renta',
    Icon: Euro,
    label: 'Renta INE',
    hint: 'Renta neta media. Paleta original de QGIS (rojo = pobre, verde = rico).',
  },
  {
    id: 'escolar',
    Icon: GraduationCap,
    label: 'Riesgo escolar 300 m',
    hint: 'Comercios poco saludables alrededor de cada colegio.',
  },
]

export default function SymbologyControl({ value, onChange, showDensidad, onToggleDensidad }) {
  return (
    <div className="px-3 space-y-2">
      <ul className="space-y-1">
        {MODES.map((m) => {
          const on = value === m.id
          const Icon = m.Icon
          return (
            <li key={m.id}>
              <button
                onClick={() => onChange(m.id)}
                className={`w-full text-left flex items-start gap-2.5 px-2 py-1.5 rounded-sm text-[11.5px] transition-colors ${
                  on
                    ? 'bg-accent/15 border border-accent/40 text-ink-100'
                    : 'border border-transparent text-ink-300 hover:bg-ink-700/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5 mt-0.5 shrink-0" strokeWidth={1.7} />
                <span className="flex-1">
                  <div className="font-medium">{m.label}</div>
                  <div className="text-[9.5px] text-ink-400 mt-0.5 leading-snug">{m.hint}</div>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="pt-2 border-t border-ink-700">
        <button
          onClick={onToggleDensidad}
          className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-sm text-[11.5px] transition-colors ${
            showDensidad ? 'bg-ink-700/70 text-ink-100' : 'text-ink-300 hover:bg-ink-700/40'
          }`}
        >
          <Users className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
          <span className="flex-1 text-left">
            <div>Densidad de población</div>
            <div className="text-[9.5px] text-ink-400">Overlay sobre cualquier modo</div>
          </span>
          <span className={`text-[9px] uppercase ${showDensidad ? 'text-accent' : 'text-ink-500'}`}>
            {showDensidad ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>
    </div>
  )
}
