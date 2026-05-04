import { useMemo } from 'react'
import { GeoJSON, Marker } from 'react-leaflet'
import L from 'leaflet'

/**
 * Visualiza la intervención aplicada con geometría REAL calculada por el backend
 * (`intervention_geometry`). Soporta cuatro tipos:
 *   - add_bike_lane → LineString (trazado Manhattan que conecta POI con red)
 *   - add_green_space → Polygon (en el centroide del déficit verde)
 *   - add_trees → MultiPoint (cluster de árboles donde menos cobertura hay)
 *   - add_street_furniture → MultiPoint (cluster de bancos/fuentes)
 */
export default function AppliedOverlay({ secciones, applied }) {
  const features = useMemo(() => {
    if (!applied?.length) return []
    return applied
      .map((p) => {
        const g = p.intervention_geometry
        if (g && g.type) return buildFromBackend(p, g)
        return null
      })
      .filter(Boolean)
  }, [secciones, applied])

  if (features.length === 0) return null
  return (
    <>
      {features.map((f) => (
        <FeatureRender key={f.id} feature={f} />
      ))}
    </>
  )
}

function buildFromBackend(p, geom) {
  if (geom.type === 'LineString') return buildBikeLine(p, geom)
  if (geom.type === 'Polygon' || geom.type === 'MultiPolygon')
    return buildGreenPolygon(p, geom)
  if (geom.type === 'MultiPoint') return buildPointCluster(p, geom)
  return null
}

function buildBikeLine(p, geom) {
  const coords = geom.coordinates
  const mid = coords[Math.floor(coords.length / 2)]
  const realKm = geom.length_m ? (geom.length_m / 1000).toFixed(2) : p.magnitude
  return {
    id: p.id,
    kind: 'line',
    label: `Carril bici · ${realKm} km`,
    rationale: geom.rationale,
    geometry: { type: 'LineString', coordinates: coords },
    markerLatLng: [mid[1], mid[0]],
    color: '#4f8cff',
  }
}

function buildGreenPolygon(p, geom) {
  const ring =
    geom.type === 'Polygon' ? geom.coordinates[0] : geom.coordinates[0][0]
  let lng = 0,
    lat = 0
  for (const [x, y] of ring) {
    lng += x
    lat += y
  }
  lng /= ring.length
  lat /= ring.length
  return {
    id: p.id,
    kind: 'green',
    label: `Zona verde · ${p.magnitude} ha`,
    rationale: geom.rationale,
    geometry: { type: geom.type, coordinates: geom.coordinates },
    markerLatLng: [lat, lng],
    color: '#3aa674',
  }
}

function buildPointCluster(p, geom) {
  const isTrees = p.type === 'add_trees'
  // centroide del cluster
  const pts = geom.coordinates
  let lng = 0,
    lat = 0
  for (const [x, y] of pts) {
    lng += x
    lat += y
  }
  lng /= pts.length
  lat /= pts.length
  return {
    id: p.id,
    kind: isTrees ? 'trees' : 'furniture',
    label: isTrees
      ? `${pts.length} árboles · sombra`
      : `${pts.length} bancos / fuentes`,
    rationale: geom.rationale,
    points: pts,
    markerLatLng: [lat, lng],
    color: isTrees ? '#3aa674' : '#7da7ff',
  }
}

function FeatureRender({ feature }) {
  return (
    <>
      {feature.kind === 'line' && (
        <GeoJSON
          key={feature.id}
          data={{ type: 'Feature', geometry: feature.geometry, properties: {} }}
          pane="poiPane"
          style={{
            color: '#4f8cff',
            weight: 6,
            opacity: 0.95,
            dashArray: '8 5',
            lineCap: 'round',
            lineJoin: 'round',
            className: 'pulse-dash',
          }}
        />
      )}
      {feature.kind === 'green' && (
        <GeoJSON
          key={feature.id}
          data={{ type: 'Feature', geometry: feature.geometry, properties: {} }}
          pane="poiPane"
          style={{
            color: '#3aa674',
            fillColor: '#3aa674',
            fillOpacity: 0.55,
            weight: 2,
            className: 'pulse-fill',
          }}
        />
      )}
      {feature.kind === 'trees' &&
        feature.points.map((pt, i) => (
          <Marker
            key={`${feature.id}-tree-${i}`}
            position={[pt[1], pt[0]]}
            pane="poiPane"
            icon={treeIcon}
          />
        ))}
      {feature.kind === 'furniture' &&
        feature.points.map((pt, i) => (
          <Marker
            key={`${feature.id}-fur-${i}`}
            position={[pt[1], pt[0]]}
            pane="poiPane"
            icon={furnitureIcon}
          />
        ))}

      <Marker
        position={feature.markerLatLng}
        pane="poiPane"
        icon={L.divIcon({
          className: '',
          html: `
            <div style="background:${feature.color};color:#0a0e14;font-family:Inter;font-size:10px;font-weight:600;padding:3px 8px;border-radius:3px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.55);text-transform:uppercase;letter-spacing:0.04em">
              ${feature.label}
            </div>${
              feature.rationale
                ? `<div style="margin-top:2px;background:rgba(15,20,28,0.92);color:#dde2eb;font-family:Inter;font-size:9px;padding:2px 6px;border-radius:2px;border:1px solid #2a3447;max-width:240px;white-space:normal;line-height:1.4">${feature.rationale}</div>`
                : ''
            }
          `,
          iconSize: null,
          iconAnchor: [0, 0],
        })}
      />
    </>
  )
}

const treeIcon = L.divIcon({
  className: '',
  html: `<div style="width:14px;height:14px;display:flex;align-items:center;justify-content:center;background:#3aa674;border:1.4px solid #0a0e14;border-radius:50%;box-shadow:0 1px 3px rgba(0,0,0,0.5);animation:treePop 1.2s ease-out"><svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L7 9h3v5h4V9h3z"/><path d="M12 14v6"/></svg></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
})

const furnitureIcon = L.divIcon({
  className: '',
  html: `<div style="width:14px;height:14px;display:flex;align-items:center;justify-content:center;background:#7da7ff;border:1.4px solid #0a0e14;border-radius:3px;box-shadow:0 1px 3px rgba(0,0,0,0.5)"><svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#0a0e14" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9h20"/><path d="M4 9v6"/><path d="M20 9v6"/><path d="M2 15h20"/></svg></div>`,
  iconSize: [14, 14],
  iconAnchor: [7, 7],
})
