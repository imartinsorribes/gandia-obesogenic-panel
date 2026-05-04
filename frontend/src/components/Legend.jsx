const STOPS_RIESGO = [
  { c: '#3aa674', l: '0–30' },
  { c: '#7eaa56', l: '30–50' },
  { c: '#d4a13a', l: '50–65' },
  { c: '#c25b3a', l: '65–80' },
  { c: '#7a1f1f', l: '80–100' },
]

const STOPS_RENTA = [
  { c: '#D7191C', l: '<10,6' },
  { c: '#FDAE61', l: '10,6–11,1' },
  { c: '#FFFFBF', l: '11,1–13' },
  { c: '#A6D96A', l: '13–14,6' },
  { c: '#1A9641', l: '>14,6' },
]

const STOPS_ESCOLAR = [
  { c: '#fff5f0', l: '≤1' },
  { c: '#fcbba1', l: '≤3' },
  { c: '#fb6a4a', l: '≤5' },
  { c: '#cb181d', l: '≤7' },
  { c: '#67000d', l: '>8' },
]

const TITLES = {
  riesgo: 'Índice obesogénico (0–100)',
  renta: 'Renta neta media (mil €)',
  escolar: 'Comercios en 300 m (colegio)',
}

export default function Legend({ symbology = 'riesgo' }) {
  const stops =
    symbology === 'renta' ? STOPS_RENTA : symbology === 'escolar' ? STOPS_ESCOLAR : STOPS_RIESGO
  return (
    <div className="bg-ink-900/95 backdrop-blur border border-ink-700 rounded-sm shadow-panel px-3 py-2">
      <div className="text-[9px] uppercase tracking-institutional text-ink-400 mb-1.5">
        {TITLES[symbology]}
      </div>
      <div className="flex items-center gap-1">
        {stops.map((s) => (
          <div key={s.l} className="flex-1">
            <div className="h-2 rounded-sm" style={{ background: s.c }} />
            <div className="text-[9px] text-ink-300 tabular mt-0.5 text-center">{s.l}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
