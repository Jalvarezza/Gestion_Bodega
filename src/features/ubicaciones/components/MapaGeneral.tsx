import { useMemo, useState } from 'react'
import type { PasilloMapa, RackMapa, PosicionMapa } from '../hooks/useUbicaciones'
import { RACKS_LAYOUT, PASILLOS_LAYOUT, FRANJAS_PASILLO, BODEGA_VIEWBOX, LIMITE_PASILLOS_CHICOS, LIMITE_PASILLOS_CHICOS_TOPE, ZONA_VACIA_CHICA, MAPA_CONTENIDO } from '../config/racksLayout'
import { SubtituloModulo } from '../../../shared/components/SubtituloModulo'

type EstadoFiltro = 'ninguno' | 'disponibles' | 'busqueda'

function pctOcupacion(rack: RackMapa): number {
  const total = rack.posiciones.length
  if (total === 0) return 0
  const ocupadas = rack.posiciones.filter((p) => p.ocupada).length
  return Math.round((ocupadas / total) * 100)
}

function rackTieneDisponible(rack: RackMapa): boolean {
  return rack.posiciones.some((p) => !p.ocupada)
}

const MIN_BUSQUEDA = 2

function posicionCoincide(pos: PosicionMapa, q: string): boolean {
  const l = pos.lote
  if (!pos.ocupada || !l) return false
  return [l.sku, l.nombre, l.codigoBarra, l.codigoBarraAlt]
    .some((v) => v?.toLowerCase().includes(q))
}

const COLOR_VACIO     = '#e8dcc0'  // beige claro, sin productos
const COLOR_PARCIAL   = '#fbbf24'  // ámbar, con productos y espacio libre
const COLOR_LLENO     = '#f87171'  // rojo, todas las posiciones ocupadas
const COLOR_RESALTADO = '#4ade80'  // verde, disponible / coincide la búsqueda
const COLOR_ATENUADO  = '#64748b'  // gris, no cumple el filtro activo

function colorOcupacion(pct: number): string {
  if (pct === 0) return COLOR_VACIO
  if (pct === 100) return COLOR_LLENO
  return COLOR_PARCIAL
}

type Coincidencia = { rack: RackMapa; pos: PosicionMapa }

function FlechaPasillo({ x, y }: { x: number; y: number }) {
  return <polygon points={`${x - 7},${y} ${x + 7},${y} ${x},${y + 10}`} className="mapa-svg-flecha" />
}

export function MapaGeneral({
  pasillos,
  onSelectRack,
}: {
  pasillos:     PasilloMapa[]
  onSelectRack: (r: RackMapa) => void
}) {
  const [estado, setEstado] = useState<EstadoFiltro>('ninguno')
  const [codigo, setCodigo] = useState('')

  function alternarEstado(nuevo: EstadoFiltro) {
    setEstado((actual) => (actual === nuevo ? 'ninguno' : nuevo))
  }

  const q = codigo.trim().toLowerCase()
  const buscando = estado === 'busqueda' && q.length >= MIN_BUSQUEDA

  const coincidencias = useMemo<Coincidencia[]>(() => {
    if (!buscando) return []
    return pasillos.flatMap((pa) => pa.racks.flatMap((rack) =>
      rack.posiciones.filter((pos) => posicionCoincide(pos, q)).map((pos) => ({ rack, pos }))))
  }, [buscando, pasillos, q])

  const racksCoinciden = useMemo(() => new Set(coincidencias.map((c) => c.rack.id)), [coincidencias])

  function colorDelRack(rack: RackMapa): string {
    if (estado === 'disponibles') return rackTieneDisponible(rack) ? COLOR_RESALTADO : COLOR_ATENUADO
    if (buscando) return racksCoinciden.has(rack.id) ? COLOR_RESALTADO : COLOR_ATENUADO
    return colorOcupacion(pctOcupacion(rack))
  }

  return (
    <>
      <div className="notas-encabezado mapa-encabezado">
        <h1 className="mapa-titulo">Mapa de Bodega</h1>
        <SubtituloModulo modulo="mapa" />
      </div>

      <div className="mapa-filtro-estado">
        <button
          className={`mapa-filtro-btn ${estado === 'disponibles' ? 'mapa-filtro-btn--activo' : ''}`}
          onClick={() => alternarEstado('disponibles')}
        >
          Disponibles
        </button>
        <button
          className={`mapa-filtro-btn ${estado === 'busqueda' ? 'mapa-filtro-btn--activo' : ''}`}
          onClick={() => alternarEstado('busqueda')}
        >
          Búsqueda de producto
        </button>
        {estado === 'busqueda' && (
          <input
            type="text"
            className="mapa-filtro-input"
            placeholder="SKU, nombre o código de barra"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            autoFocus
          />
        )}
      </div>

      {estado === 'ninguno' && (
        <div className="mapa-leyenda">
          <span className="mapa-leyenda-item"><i style={{ background: COLOR_VACIO }} />Vacío</span>
          <span className="mapa-leyenda-item"><i style={{ background: COLOR_PARCIAL }} />Con espacio</span>
          <span className="mapa-leyenda-item"><i style={{ background: COLOR_LLENO }} />Lleno</span>
        </div>
      )}

      {estado === 'busqueda' && q.length > 0 && (
        <div className="mapa-resultados">
          {!buscando ? (
            <p className="mapa-resultados-resumen">Escribe al menos {MIN_BUSQUEDA} caracteres</p>
          ) : coincidencias.length === 0 ? (
            <p className="mapa-resultados-resumen">Sin productos ubicados que coincidan</p>
          ) : (
            <>
              <p className="mapa-resultados-resumen">
                {coincidencias.length} {coincidencias.length === 1 ? 'ubicación' : 'ubicaciones'} en {racksCoinciden.size} {racksCoinciden.size === 1 ? 'rack' : 'racks'}
              </p>
              <ul className="mapa-resultados-lista">
                {coincidencias.slice(0, 20).map(({ rack, pos }) => (
                  <li key={pos.id}>
                    <button className="mapa-resultado" onClick={() => onSelectRack(rack)}>
                      <span className="mapa-resultado-pos">{pos.codigo}</span>
                      <span className="mapa-resultado-sku">{pos.lote!.sku}</span>
                      <span className="mapa-resultado-nombre">{pos.lote!.nombre}</span>
                      <span className="mapa-resultado-cant">{pos.lote!.cantidad} u.</span>
                    </button>
                  </li>
                ))}
              </ul>
              {coincidencias.length > 20 && (
                <p className="mapa-resultados-resumen">y {coincidencias.length - 20} más; precisa la búsqueda</p>
              )}
            </>
          )}
        </div>
      )}

      <div className="mapa-svg-wrap">
        <svg
          className="mapa-svg"
          viewBox={`0 0 ${BODEGA_VIEWBOX.width} ${BODEGA_VIEWBOX.height}`}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label="Plano físico de la bodega"
        >
          <text
            x={MAPA_CONTENIDO.x + MAPA_CONTENIDO.width / 2}
            y={44}
            textAnchor="middle"
            className="mapa-svg-titulo"
          >
            Plano General Bodega
          </text>

          {Object.entries(FRANJAS_PASILLO).map(([codigoPasillo, franja]) => (
            <rect
              key={codigoPasillo}
              x={MAPA_CONTENIDO.x}
              y={franja.yStart}
              width={MAPA_CONTENIDO.width}
              height={franja.height}
              className="mapa-svg-franja-gris"
            />
          ))}

          <rect
            x={ZONA_VACIA_CHICA.x}
            y={ZONA_VACIA_CHICA.y}
            width={ZONA_VACIA_CHICA.width}
            height={ZONA_VACIA_CHICA.height}
            className="mapa-svg-zona-vacia"
          />

          <line
            x1={LIMITE_PASILLOS_CHICOS.x}
            y1={LIMITE_PASILLOS_CHICOS.y1}
            x2={LIMITE_PASILLOS_CHICOS.x}
            y2={LIMITE_PASILLOS_CHICOS.y2}
            className="mapa-svg-limite"
          />

          <line
            x1={LIMITE_PASILLOS_CHICOS_TOPE.x1}
            y1={LIMITE_PASILLOS_CHICOS_TOPE.y}
            x2={LIMITE_PASILLOS_CHICOS_TOPE.x2}
            y2={LIMITE_PASILLOS_CHICOS_TOPE.y}
            className="mapa-svg-limite"
          />

          <rect
            x={MAPA_CONTENIDO.x}
            y={MAPA_CONTENIDO.y}
            width={MAPA_CONTENIDO.width}
            height={MAPA_CONTENIDO.height}
            className="mapa-svg-borde"
          />

          {pasillos.map((pasillo) => {
            const layoutPasillo = PASILLOS_LAYOUT[pasillo.codigo]

            return (
              <g key={pasillo.id}>
                {layoutPasillo && (
                  <g className="mapa-svg-pasillo">
                    <text
                      x={layoutPasillo.labelX}
                      y={layoutPasillo.labelY}
                      textAnchor="middle"
                      className="mapa-svg-pasillo-label"
                    >
                      {`Pasillo ${pasillo.codigo}`}
                    </text>
                    <FlechaPasillo x={layoutPasillo.labelX} y={layoutPasillo.labelY + 10} />
                  </g>
                )}

                {pasillo.racks.map((rack) => {
                  const l = RACKS_LAYOUT[rack.codigo]
                  if (!l) return null

                  const pct = pctOcupacion(rack)
                  const [, rackNum] = rack.codigo.split('-')
                  const cx = l.x + l.width / 2
                  const cy = l.y + l.height / 2

                  return (
                    <g
                      key={rack.id}
                      className={`mapa-svg-rack${colorDelRack(rack) === COLOR_ATENUADO ? ' mapa-svg-rack--atenuado' : ''}`}
                      onClick={() => onSelectRack(rack)}
                    >
                      <rect
                        x={l.x}
                        y={l.y}
                        width={l.width}
                        height={l.height}
                        rx={2}
                        fill={colorDelRack(rack)}
                      />
                      <text x={cx} y={cy} textAnchor="middle" dominantBaseline="middle" className="mapa-svg-rack-label">
                        {rackNum}
                      </text>
                      <title>{`${rack.codigo} · ${pct}% ocupado`}</title>
                    </g>
                  )
                })}
              </g>
            )
          })}
        </svg>
      </div>
    </>
  )
}
