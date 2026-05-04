import { Trees, Bike, Pizza, Beer, GraduationCap, Bus, Armchair } from 'lucide-react'

const ITEMS = [
  { key: 'parques', label: 'Parques', Icon: Trees, dot: '#2CA25F' },
  { key: 'carriles_bici', label: 'Carriles bici', Icon: Bike, dot: '#006D2C' },
  { key: 'fastfood', label: 'Fast food', Icon: Pizza, dot: '#c25b3a' },
  { key: 'bares', label: 'Bares', Icon: Beer, dot: '#FF7F00' },
  { key: 'colegios', label: 'Colegios', Icon: GraduationCap, dot: '#ffffff' },
  { key: 'paradas_bus', label: 'Paradas de bus', Icon: Bus, dot: '#dde2eb' },
  { key: 'bancos_fuentes', label: 'Bancos y fuentes', Icon: Armchair, dot: '#7da7ff' },
]

export default function LayerToggle({ visible, onToggle }) {
  return (
    <ul className="px-3 space-y-0.5">
      {ITEMS.map((it) => {
        const on = !!visible[it.key]
        const Icon = it.Icon
        return (
          <li key={it.key}>
            <button
              onClick={() => onToggle(it.key)}
              className={`w-full text-left flex items-center gap-2.5 px-2 py-1.5 rounded-sm text-[11.5px] transition-colors ${
                on ? 'bg-ink-700/70 text-ink-100' : 'text-ink-300 hover:bg-ink-700/40'
              }`}
            >
              <Icon
                className="w-3.5 h-3.5 shrink-0"
                strokeWidth={1.7}
                style={{ color: on ? it.dot : undefined }}
              />
              <span className="flex-1">{it.label}</span>
              <span
                className={`w-2.5 h-2.5 rounded-sm border ${on ? 'border-ink-300' : 'border-ink-600'}`}
                style={{ background: on ? it.dot : 'transparent' }}
              />
            </button>
          </li>
        )
      })}
    </ul>
  )
}
