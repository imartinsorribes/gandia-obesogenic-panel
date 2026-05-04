import { useEffect, useMemo, useState } from 'react'
import {
  Eye,
  Layers,
  MapPin,
  FlaskConical,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react'
import Header from './components/Header'
import MapView from './components/Map'
import LayerToggle from './components/LayerToggle'
import Legend from './components/Legend'
import SectionPanel from './components/SectionPanel'
import Simulator from './components/Simulator'
import KpiPanel from './components/KpiPanel'
import SymbologyControl from './components/SymbologyControl'
import Accordion from './components/Accordion'
import Chatbot from './components/Chatbot'
import MapImpactCounter from './components/MapImpactCounter'
import { api } from './api/client'

const TABS = [
  { id: 'left', label: 'Filtros y barrio' },
  { id: 'sim', label: 'Soluciones' },
  { id: 'kpi', label: 'Resultados' },
]

export default function App() {
  const [secciones, setSecciones] = useState(null)
  const [seccionList, setSeccionList] = useState([])
  const [layers, setLayers] = useState({})
  const [comercios300, setComercios300] = useState(null)
  const [kpis, setKpis] = useState(null)
  const [visibleLayers, setVisibleLayers] = useState({
    parques: true,
    carriles_bici: true,
    fastfood: false,
    bares: false,
    colegios: false,
    paradas_bus: false,
    bancos_fuentes: false,
  })
  const [symbology, setSymbology] = useState('riesgo')
  const [showDensidad, setShowDensidad] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const [hovered, setHovered] = useState(null)
  const [running, setRunning] = useState(false)
  const [simulation, setSimulation] = useState(null)
  const [appliedProposals, setAppliedProposals] = useState([])
  const [budget, setBudget] = useState(2_000_000) // presupuesto anual editable
  const [error, setError] = useState(null)
  const [mobileTab, setMobileTab] = useState('left')
  const [leftOpen, setLeftOpen] = useState(true)
  const [rightOpen, setRightOpen] = useState(true)

  useEffect(() => {
    let cancel = false
    Promise.all([api.secciones(), api.kpis(), api.seccionesList()])
      .then(([s, k, list]) => {
        if (cancel) return
        setSecciones(s)
        setKpis(k)
        setSeccionList(list)
      })
      .catch((e) => setError(e.message))
    return () => {
      cancel = true
    }
  }, [])

  useEffect(() => {
    if (symbology === 'escolar' && !comercios300) {
      api.layer('comercios_300m').then(setComercios300).catch((e) => setError(e.message))
    }
  }, [symbology, comercios300])

  useEffect(() => {
    Object.entries(visibleLayers).forEach(([k, on]) => {
      if (on && !layers[k]) {
        const apiKey = k === 'fastfood' ? 'fastfood_solo' : k
        api.layer(apiKey)
          .then((d) => setLayers((prev) => ({ ...prev, [k]: d })))
          .catch((e) => setError(`No se pudo cargar la capa ${k}: ${e.message}`))
      }
    })
  }, [visibleLayers, layers])

  const onToggle = (key) => setVisibleLayers((v) => ({ ...v, [key]: !v[key] }))

  const selectedFeature = useMemo(() => {
    if (!secciones || !selectedId) return null
    return secciones.features.find((f) => f.properties.seccion_id === selectedId)
  }, [secciones, selectedId])

  useEffect(() => {
    if (selectedId) setMobileTab('left')
  }, [selectedId])

  // Recalcula el impacto agregado de la lista de propuestas aplicadas.
  const recomputeSim = async (list) => {
    if (list.length === 0) {
      setSimulation(null)
      return
    }
    setRunning(true)
    setError(null)
    try {
      const data = await api.simulate(
        list.map((p) => ({
          type: p.type,
          seccion_id: p.seccion_id,
          magnitude: p.magnitude,
        }))
      )
      setSimulation(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setRunning(false)
    }
  }

  // Toggle: añade o retira una propuesta del plan
  const applyProposal = async (proposal) => {
    const isApplied = appliedProposals.some((p) => p.id === proposal.id)
    const next = isApplied
      ? appliedProposals.filter((p) => p.id !== proposal.id)
      : [...appliedProposals, proposal]
    setAppliedProposals(next)
    await recomputeSim(next)
    if (!isApplied) setMobileTab('kpi')
  }

  // Aplica TODAS las propuestas óptimas a la vez
  const applyAll = async (allProposals) => {
    setAppliedProposals(allProposals)
    await recomputeSim(allProposals)
    setMobileTab('kpi')
  }

  // Reinicia el plan
  const resetPlan = async () => {
    setAppliedProposals([])
    setSimulation(null)
  }

  const appliedSeccionIds = appliedProposals.map((p) => p.seccion_id)

  const leftSidebar = (
    <>
      <Accordion title="Modo de visualización" icon={Eye} defaultOpen>
        <SymbologyControl
          value={symbology}
          onChange={setSymbology}
          showDensidad={showDensidad}
          onToggleDensidad={() => setShowDensidad((v) => !v)}
        />
      </Accordion>
      <Accordion
        title="Capas operativas"
        icon={Layers}
        badge={Object.values(visibleLayers).filter(Boolean).length}
      >
        <LayerToggle visible={visibleLayers} onToggle={onToggle} />
      </Accordion>
      <Accordion title="Sección seleccionada" icon={MapPin} defaultOpen>
        <SectionPanel feature={selectedFeature} sortedList={seccionList} onSelect={setSelectedId} />
      </Accordion>
    </>
  )

  const rightSidebar = (
    <>
      <Accordion title="Soluciones óptimas" icon={FlaskConical} defaultOpen>
        <Simulator
          onApply={applyProposal}
          onApplyAll={applyAll}
          onReset={resetPlan}
          applied={appliedProposals}
          running={running}
          onSelect={setSelectedId}
          budget={budget}
          onBudgetChange={setBudget}
        />
      </Accordion>
      <KpiPanel kpis={kpis} simulation={simulation} />
    </>
  )

  return (
    <div className="h-full w-full flex flex-col overflow-hidden bg-ink-950">
      <Header kpis={kpis} />

      {error && (
        <div className="px-4 py-1.5 bg-risk-high/20 border-b border-risk-high/40 text-[11px] text-ink-100">
          {error}
        </div>
      )}

      <main className="flex-1 grid lg:grid-cols-12 grid-cols-1 grid-rows-[minmax(280px,40vh)_auto] lg:grid-rows-1 overflow-hidden relative">
        {/* Sidebar izquierda */}
        {leftOpen && (
          <aside className="hidden lg:flex lg:col-span-3 border-r border-ink-700 bg-ink-900 overflow-y-auto flex-col">
            {leftSidebar}
          </aside>
        )}

        {/* Mapa */}
        <section
          className={`relative min-h-0 row-start-1 lg:row-start-auto ${
            !leftOpen && !rightOpen
              ? 'lg:col-span-12'
              : !leftOpen || !rightOpen
              ? 'lg:col-span-9'
              : 'lg:col-span-6'
          }`}
        >
          <MapView
            secciones={secciones}
            comercios300={comercios300}
            layers={layers}
            visibleLayers={visibleLayers}
            symbology={symbology}
            showDensidad={showDensidad}
            selectedId={selectedId}
            onSelect={setSelectedId}
            hovered={hovered}
            onHover={setHovered}
            appliedSeccionIds={appliedSeccionIds}
            appliedProposals={appliedProposals}
            layoutKey={`${leftOpen}-${rightOpen}`}
          />

          {/* Botón ocultar/mostrar sidebar izquierda — desplazado para no chocar
              con los controles de zoom de Leaflet (que están en top-left) */}
          <button
            onClick={() => setLeftOpen((v) => !v)}
            className="hidden lg:flex absolute top-3 left-14 z-[500] items-center gap-1.5 px-2 py-1 text-[10px] uppercase tracking-institutional bg-ink-900/95 border border-ink-700 rounded-sm text-ink-200 hover:bg-ink-800"
            title={leftOpen ? 'Ocultar panel izquierdo' : 'Mostrar panel izquierdo'}
          >
            {leftOpen ? (
              <PanelLeftClose className="w-3.5 h-3.5" strokeWidth={1.7} />
            ) : (
              <PanelLeftOpen className="w-3.5 h-3.5" strokeWidth={1.7} />
            )}
          </button>

          {/* Botón ocultar/mostrar sidebar derecha */}
          <button
            onClick={() => setRightOpen((v) => !v)}
            className="hidden lg:flex absolute top-3 right-3 z-[500] items-center gap-1.5 px-2 py-1 text-[10px] uppercase tracking-institutional bg-ink-900/95 border border-ink-700 rounded-sm text-ink-200 hover:bg-ink-800"
            title={rightOpen ? 'Ocultar panel derecho' : 'Mostrar panel derecho'}
          >
            {rightOpen ? (
              <PanelRightClose className="w-3.5 h-3.5" strokeWidth={1.7} />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5" strokeWidth={1.7} />
            )}
          </button>

          {/* Contador de impacto agregado sobre el mapa, sólo si hay plan aplicado */}
          {simulation && appliedProposals.length > 0 && (
            <MapImpactCounter
              simulation={simulation}
              count={appliedProposals.length}
              applied={appliedProposals}
              budget={budget}
              secciones={secciones}
            />
          )}

          <div className="absolute bottom-7 left-3 right-3 lg:right-auto lg:w-72 z-[500]">
            <Legend symbology={symbology} />
          </div>

          {!secciones && (
            <div className="absolute inset-0 flex items-center justify-center text-ink-300 text-[12px]">
              Cargando capas geoespaciales…
            </div>
          )}
        </section>

        {/* Sidebar derecha */}
        {rightOpen && (
          <aside className="hidden lg:flex lg:col-span-3 border-l border-ink-700 bg-ink-900 overflow-y-auto flex-col">
            {rightSidebar}
          </aside>
        )}

        {/* Mobile / tablet: tabs */}
        <section className="lg:hidden border-t border-ink-700 bg-ink-900 overflow-hidden flex flex-col min-h-0">
          <nav className="flex border-b border-ink-700 bg-ink-900 sticky top-0 z-10">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setMobileTab(t.id)}
                className={`flex-1 py-2 text-[11px] uppercase tracking-institutional transition-colors ${
                  mobileTab === t.id
                    ? 'text-ink-100 border-b-2 border-accent bg-ink-800/40'
                    : 'text-ink-400 border-b-2 border-transparent'
                }`}
              >
                {t.label}
              </button>
            ))}
          </nav>
          <div className="overflow-y-auto flex-1">
            {mobileTab === 'left' && leftSidebar}
            {mobileTab === 'sim' && (
              <Accordion title="Soluciones óptimas" icon={FlaskConical} defaultOpen>
                <Simulator
                  onApply={applyProposal}
                  onApplyAll={applyAll}
                  onReset={resetPlan}
                  applied={appliedProposals}
                  running={running}
                  onSelect={setSelectedId}
                  budget={budget}
                  onBudgetChange={setBudget}
                />
              </Accordion>
            )}
            {mobileTab === 'kpi' && <KpiPanel kpis={kpis} simulation={simulation} />}
          </div>
        </section>
      </main>

      <footer className="border-t border-ink-700 bg-ink-900 px-4 py-1.5 text-[10px] text-ink-400 flex flex-col md:flex-row md:justify-between gap-1">
        <span>Datos: INE · Catastro · OSM · QGIS local · Generalitat Valenciana</span>
        <span>Metodología: OMS HEAT · ISGlobal HUDI · gradiente social Whitehead</span>
      </footer>

      <Chatbot />
    </div>
  )
}
