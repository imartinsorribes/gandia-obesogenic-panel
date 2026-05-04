export default function Header({ kpis }) {
  return (
    <header className="border-b border-ink-700 bg-ink-900/80 backdrop-blur-sm">
      <div className="px-4 lg:px-6 py-2.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {/* Contenedor blanco institucional — respeta el manual de marca del Ajuntament,
              independiente de si el PNG tiene fondo blanco o transparencia */}
          <div className="bg-white rounded-sm px-2 py-1 flex items-center justify-center border border-ink-700 shrink-0">
            <img
              src="/logo-gandia.png"
              alt="Ajuntament de Gandia"
              className="h-9 lg:h-10 w-auto"
              loading="eager"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
            />
          </div>
          <div className="leading-tight min-w-0 hidden lg:block">
            <div className="text-[10px] uppercase tracking-institutional text-ink-300 truncate">
              Observatorio de Prevención · Movilidad y Entorno
            </div>
            <h1 className="text-[15px] font-semibold text-ink-100 truncate">
              Panel Predictivo · Prevención por Movilidad Activa
            </h1>
          </div>
        </div>
        <div className="hidden md:flex items-center gap-5 lg:gap-6 text-[11px] text-ink-300 shrink-0">
          <Stat label="Población" value={kpis?.global?.poblacion_total} />
          <Stat label="Secciones" value={kpis?.global?.n_secciones} />
          <Stat label="Riesgo medio" value={kpis?.global?.riesgo_medio_ponderado} suffix="/100" />
        </div>
      </div>
    </header>
  )
}

function Stat({ label, value, suffix }) {
  return (
    <div className="flex flex-col items-end">
      <span className="uppercase tracking-institutional text-[9px] text-ink-400">{label}</span>
      <span className="tabular text-ink-100 text-[13px] font-medium">
        {value == null ? '—' : new Intl.NumberFormat('es-ES').format(value)}
        {suffix ? <span className="text-ink-400 ml-0.5">{suffix}</span> : null}
      </span>
    </div>
  )
}
