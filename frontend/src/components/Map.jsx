import { useEffect, useMemo } from 'react'
import { MapContainer, TileLayer, GeoJSON, Pane, useMap } from 'react-leaflet'
import L from 'leaflet'
import AppliedOverlay from './AppliedOverlay'
import {
  riskColor,
  rentaColor,
  riesgoEscolarColor,
  densidadOpacity,
  fmt,
  fmt1,
} from '../lib/format'

const GANDIA_CENTER = [38.967, -0.182]
const ZOOM = 14

const TILE_DARK = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
const TILE_POSITRON = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png'
const TILE_ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · &copy; <a href="https://carto.com/attributions">CARTO</a>'

const PANE_Z = {
  choropleth: 350,
  density: 360,
  parques: 410,
  bici: 420,
  pois: 600,
}

function FitToData({ data }) {
  const map = useMap()
  useEffect(() => {
    if (!data) return
    try {
      const layer = L.geoJSON(data)
      const bounds = layer.getBounds()
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [20, 20] })
    } catch (e) {}
  }, [data, map])
  return null
}

/**
 * Llama map.invalidateSize() cuando cambia el layout para que Leaflet
 * recalcule las dimensiones tras ocultar/mostrar las sidebars.
 */
function InvalidateOnResize({ trigger }) {
  const map = useMap()
  useEffect(() => {
    // Esperar a que la transición CSS termine antes de recalcular
    const t1 = setTimeout(() => map.invalidateSize({ animate: false }), 50)
    const t2 = setTimeout(() => map.invalidateSize({ animate: false }), 350)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [trigger, map])

  // También observar el tamaño del contenedor (cambios fluidos)
  useEffect(() => {
    const container = map.getContainer()
    if (!container || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => map.invalidateSize({ animate: false }))
    ro.observe(container)
    return () => ro.disconnect()
  }, [map])

  return null
}

const TOOLTIP_BY_MODE = {
  riesgo: (p) =>
    `<div style="font-family:Inter;font-size:11px;line-height:1.5">
      <div style="color:#8b94a8;font-size:10px;text-transform:uppercase;letter-spacing:0.06em">${p.seccion_label || p.seccion_id}</div>
      <div style="color:#dde2eb;margin-top:2px"><b>Riesgo</b> ${fmt1(p.risk_score)} / 100</div>
      <div style="color:#b8c0d0;font-size:10px">Renta ${fmt(p.renta_eur)} € · Pob. ${fmt(p.poblacion)}</div>
    </div>`,
  renta: (p) =>
    `<div style="font-family:Inter;font-size:11px;line-height:1.5">
      <div style="color:#8b94a8;font-size:10px;text-transform:uppercase;letter-spacing:0.06em">${p.seccion_label || p.seccion_id}</div>
      <div style="color:#dde2eb;margin-top:2px"><b>Renta</b> ${fmt1(p.renta_miles)} mil €</div>
      <div style="color:#b8c0d0;font-size:10px">Densidad ${fmt(p.densidad_hab_km2)} hab/km²</div>
    </div>`,
  escolar: (p) =>
    `<div style="font-family:Inter;font-size:11px;line-height:1.5">
      <div style="color:#8b94a8;font-size:10px;text-transform:uppercase;letter-spacing:0.06em">${p.name || 'Centro educativo'}</div>
      <div style="color:#dde2eb;margin-top:2px"><b>Comercios en 300 m</b> ${fmt(p.total_come)}</div>
    </div>`,
}

// === Iconos divIcon con SVG (lucide minimal) =============================
const makeIcon = (svg, bg, ringColor = '#0a0e14') =>
  L.divIcon({
    className: '',
    html: `<div style="width:24px;height:24px;display:flex;align-items:center;justify-content:center;background:${bg};border:1.5px solid ${ringColor};border-radius:50%;box-shadow:0 1px 3px rgba(0,0,0,0.5)">${svg}</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  })

const SVG_SCHOOL =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#1c2533" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.42 10.92a1 1 0 0 0-.02-1.84L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.83l8.57 3.91a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/></svg>'

const SVG_BURGER =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16H4a2 2 0 1 1 0-4h16a2 2 0 1 1 0 4h-4.25"/><path d="M5 12a7 7 0 0 1 14 0"/><path d="M5 16c0 1.7 1.3 3 3 3h8c1.7 0 3-1.3 3-3"/></svg>'

const SVG_BEER =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 11h1a3 3 0 0 1 0 6h-1"/><path d="M9 12v6"/><path d="M13 12v6"/><path d="M14 7.5c-1 0-1.4.5-3 .5s-2-.5-3-.5-1.5.5-1.5 2v.5h9V9.5c0-1.5-.5-2-1.5-2"/><path d="M5 8v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"/></svg>'

const SVG_BUS =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#1c2533" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M16 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3a1 1 0 0 0 1-1v-6.5a1 1 0 0 0-.32-.74L19 7H4a2 2 0 0 0-2 2v8a1 1 0 0 0 1 1h2"/><circle cx="7" cy="18" r="2"/><circle cx="15" cy="18" r="2"/></svg>'

const SVG_BENCH =
  '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#0a0e14" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9h20"/><path d="M4 9v6"/><path d="M20 9v6"/><path d="M2 15h20"/></svg>'

const ICON_COLEGIO = makeIcon(SVG_SCHOOL, '#ffffff')
const ICON_FASTFOOD = makeIcon(SVG_BURGER, '#c25b3a', '#3a0a08')
const ICON_BAR = makeIcon(SVG_BEER, '#FF7F00', '#3a1a08')
const ICON_BUS = makeIcon(SVG_BUS, '#dde2eb')
const ICON_BENCH = makeIcon(SVG_BENCH, '#7da7ff')

// =========================================================================

export default function MapView({
  secciones,
  comercios300,
  layers,
  visibleLayers,
  showDensidad,
  symbology,
  selectedId,
  onSelect,
  hovered,
  onHover,
  appliedSeccionIds = [],
  appliedProposals = [],
  layoutKey,
}) {
  const isLight = symbology === 'renta'
  const tile = isLight ? TILE_POSITRON : TILE_DARK
  const borderColor = isLight ? '#666' : '#0a0e14'
  const hasSelection = !!selectedId

  const styleFor = (feat) => {
    const p = feat.properties
    const isSelected = p.seccion_id === selectedId
    const isHovered = p.seccion_id === hovered
    const isApplied = appliedSeccionIds.includes(p.seccion_id)

    let fill
    if (symbology === 'renta') fill = rentaColor(p.renta_miles)
    else fill = riskColor(p.risk_score)

    // Focalización: si hay sección seleccionada, atenuar las demás
    let fillOpacity
    if (isSelected) fillOpacity = 0.85
    else if (isApplied) fillOpacity = 0.75
    else if (hasSelection) fillOpacity = 0.18
    else fillOpacity = isLight ? 0.7 : 0.65

    let stroke
    let weight
    let dashArray
    if (isSelected) {
      stroke = isLight ? '#000' : '#fff'
      weight = 2.6
    } else if (isApplied) {
      stroke = '#4f8cff'
      weight = 3.2
      dashArray = '6 3'
    } else if (isHovered) {
      stroke = isLight ? '#222' : '#dde2eb'
      weight = 1.4
    } else {
      stroke = borderColor
      weight = 0.6
    }

    return {
      fillColor: fill,
      fillOpacity,
      color: stroke,
      weight,
      opacity: hasSelection && !isSelected && !isApplied ? 0.55 : 1,
      dashArray,
      className: isApplied ? 'applied-section-pulse' : undefined,
    }
  }

  const onEach = (feature, layer) => {
    layer.on({
      click: () => onSelect(feature.properties.seccion_id),
      mouseover: () => onHover(feature.properties.seccion_id),
      mouseout: () => onHover(null),
    })
    const builder = TOOLTIP_BY_MODE[symbology] || TOOLTIP_BY_MODE.riesgo
    layer.bindTooltip(builder(feature.properties), {
      sticky: true,
      direction: 'top',
      offset: [0, -4],
    })
  }

  const seccionesKey = useMemo(
    () =>
      JSON.stringify({
        n: secciones?.features?.length,
        sel: selectedId,
        hov: hovered,
        sym: symbology,
        applied: appliedSeccionIds.join(','),
      }),
    [secciones, selectedId, hovered, symbology, appliedSeccionIds]
  )

  return (
    <MapContainer
      center={GANDIA_CENTER}
      zoom={ZOOM}
      className="h-full w-full"
      preferCanvas={false}
    >
      <TileLayer url={tile} attribution={TILE_ATTR} />
      <InvalidateOnResize trigger={layoutKey} />
      <Pane name="choroplethPane" style={{ zIndex: PANE_Z.choropleth }} />
      <Pane name="densityPane" style={{ zIndex: PANE_Z.density }} />
      <Pane name="parquesPane" style={{ zIndex: PANE_Z.parques }} />
      <Pane name="biciPane" style={{ zIndex: PANE_Z.bici }} />
      <Pane name="poiPane" style={{ zIndex: PANE_Z.pois }} />

      {secciones && symbology !== 'escolar' && (
        <>
          <GeoJSON
            key={seccionesKey}
            data={secciones}
            style={styleFor}
            onEachFeature={onEach}
            pane="choroplethPane"
          />
          <FitToData data={secciones} />
        </>
      )}

      {symbology === 'escolar' && comercios300 && (
        <>
          <GeoJSON
            key="escolar"
            data={comercios300}
            style={(f) => ({
              fillColor: riesgoEscolarColor(f.properties.total_come),
              fillOpacity: 0.6,
              color: '#800026',
              weight: 1.4,
            })}
            onEachFeature={(feature, layer) =>
              layer.bindTooltip(TOOLTIP_BY_MODE.escolar(feature.properties), { sticky: true })
            }
            pane="choroplethPane"
          />
          <FitToData data={comercios300} />
        </>
      )}

      {showDensidad && secciones && (
        <GeoJSON
          key={`dens-${symbology}`}
          data={secciones}
          interactive={false}
          pane="densityPane"
          style={(f) => ({
            fillColor: '#000',
            fillOpacity: densidadOpacity(f.properties.densidad_hab_km2),
            stroke: false,
          })}
        />
      )}

      {visibleLayers.parques && layers.parques && (
        <GeoJSON
          key="parques"
          data={layers.parques}
          pane="parquesPane"
          style={{ color: '#1f7a48', weight: 0.8, fillColor: '#2CA25F', fillOpacity: 0.55 }}
          onEachFeature={(f, l) => {
            const n = f.properties?.name
            if (n) l.bindTooltip(n, { sticky: true })
          }}
        />
      )}

      {visibleLayers.carriles_bici && layers.carriles_bici && (
        <GeoJSON
          key="carriles_bici"
          data={layers.carriles_bici}
          pane="biciPane"
          style={{ color: '#006D2C', weight: 2.6, opacity: 0.95 }}
        />
      )}

      {visibleLayers.fastfood && layers.fastfood && (
        <GeoJSON
          key="fastfood"
          data={layers.fastfood}
          pane="poiPane"
          pointToLayer={(f, latlng) =>
            L.marker(latlng, { pane: 'poiPane', icon: ICON_FASTFOOD }).bindTooltip(
              `<b>Fast food</b>${f.properties.name ? ' · ' + f.properties.name : ''}`,
              { sticky: true }
            )
          }
        />
      )}

      {visibleLayers.bares && layers.bares && (
        <GeoJSON
          key="bares"
          data={layers.bares}
          pane="poiPane"
          pointToLayer={(f, latlng) =>
            L.marker(latlng, { pane: 'poiPane', icon: ICON_BAR }).bindTooltip(
              `<b>Bar</b>${f.properties.name ? ' · ' + f.properties.name : ''}`,
              { sticky: true }
            )
          }
        />
      )}

      {visibleLayers.colegios && layers.colegios && (
        <GeoJSON
          key="colegios"
          data={layers.colegios}
          pane="poiPane"
          pointToLayer={(f, latlng) =>
            L.marker(latlng, { pane: 'poiPane', icon: ICON_COLEGIO }).bindTooltip(
              `<b>${f.properties.name || 'Colegio'}</b>`,
              { sticky: true }
            )
          }
        />
      )}

      {visibleLayers.paradas_bus && layers.paradas_bus && (
        <GeoJSON
          key="paradas_bus"
          data={layers.paradas_bus}
          pane="poiPane"
          pointToLayer={(f, latlng) =>
            L.marker(latlng, { pane: 'poiPane', icon: ICON_BUS }).bindTooltip(
              'Parada de bus',
              { sticky: true }
            )
          }
        />
      )}

      {visibleLayers.bancos_fuentes && layers.bancos_fuentes && (
        <GeoJSON
          key="bancos_fuentes"
          data={layers.bancos_fuentes}
          pane="poiPane"
          pointToLayer={(f, latlng) =>
            L.marker(latlng, { pane: 'poiPane', icon: ICON_BENCH }).bindTooltip(
              'Banco / fuente',
              { sticky: true }
            )
          }
        />
      )}

      {/* Visualización de la intervención aplicada (qué y dónde) */}
      <AppliedOverlay secciones={secciones} applied={appliedProposals} />
    </MapContainer>
  )
}
