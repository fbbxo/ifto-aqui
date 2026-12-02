import { Fragment, useEffect, useMemo, useRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import L from 'leaflet'
import { Circle, MapContainer, Marker, Polygon, Polyline, Rectangle, Tooltip, useMap } from 'react-leaflet'
import { Crosshair, Layers, Minus, Plus } from 'lucide-react'
import type { Caminho, LocalMapa, Mapa, Rota } from '../api/tipos'
import { COR_TIPO, IconeLocal } from './Icones'

/**
 * Mapa ilustrado do Campus Palmas desenhado a partir dos dados do banco
 * (polígonos dos blocos, malha de caminhos e pontos), em um plano local em metros (L.CRS.Simple).
 * Coordenadas Leaflet: [y, x].
 */

type Props = {
  mapa: Mapa
  selecionado?: LocalMapa | null
  origem?: LocalMapa | null
  rota?: Rota | null
  pontos: LocalMapa[]
  mostrarRotulos: boolean
  onSelecionar: (l: LocalMapa) => void
  onAlternarRotulos: () => void
}

const P = (x: number, y: number): [number, number] => [y, x]

const ESTILO_TIPO: Record<string, { fill: string; stroke: string }> = {
  BLOCO: { fill: '#efe6d6', stroke: '#a3937a' },
  BIBLIOTECA: { fill: '#f7e7cf', stroke: '#c49a62' },
  AUDITORIO: { fill: '#f4dedb', stroke: '#c48a83' },
  ESPORTE: { fill: '#dde9f4', stroke: '#8aa7c4' },
  ALIMENTACAO: { fill: '#fbe8c8', stroke: '#d1a45a' },
  ESTACIONAMENTO: { fill: '#e3e6e3', stroke: '#b4bbb5' },
}

function icone(html: string, tamanho: [number, number], ancora: [number, number], classe = '') {
  return L.divIcon({ html, className: classe, iconSize: tamanho, iconAnchor: ancora })
}

const pinDestino = icone(
  `<svg width="34" height="44" viewBox="0 0 34 44"><path d="M17 43s15-14.2 15-26A15 15 0 0 0 2 17c0 11.8 15 26 15 26Z" fill="#14773d" stroke="#fff" stroke-width="2.5"/><circle cx="17" cy="17" r="6" fill="#fff"/></svg>`,
  [34, 44], [17, 42], 'pin-destino')
const pinOrigem = icone('<div class="pin-origem"></div>', [18, 18], [9, 9])

function iconePoi(l: LocalMapa) {
  const svg = renderToStaticMarkup(<IconeLocal tipo={l.tipo} size={14} />)
  return icone(`<div class="poi" style="background:${COR_TIPO[l.tipo] ?? '#5b6b62'}">${svg}</div>`, [26, 26], [13, 13])
}

/** Árvores decorativas em posições determinísticas fora de prédios e caminhos. */
function gerarArvores(locais: LocalMapa[], caminhos: Caminho[]) {
  const dentro = (x: number, y: number) => locais.some(l => {
    if (!l.geometria) return false
    const xs = l.geometria.map(p => p[0]), ys = l.geometria.map(p => p[1])
    return x > Math.min(...xs) - 10 && x < Math.max(...xs) + 10 && y > Math.min(...ys) - 10 && y < Math.max(...ys) + 10
  })
  const pertoCaminho = (x: number, y: number) => caminhos.some(c => {
    const dx = c.x2 - c.x1, dy = c.y2 - c.y1, len = dx * dx + dy * dy || 1
    const t = Math.max(0, Math.min(1, ((x - c.x1) * dx + (y - c.y1) * dy) / len))
    return Math.hypot(x - (c.x1 + t * dx), y - (c.y1 + t * dy)) < 11
  })
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const out: { x: number; y: number; r: number }[] = []
  for (let gx = 24; gx < 590; gx += 26) for (let gy = 22; gy < 440; gy += 26) {
    const x = gx + (rnd() - .5) * 16, y = gy + (rnd() - .5) * 16
    if (rnd() < .45 || dentro(x, y) || pertoCaminho(x, y) || y < 18 || x < 18) continue
    out.push({ x, y, r: 4 + rnd() * 3.5 })
  }
  return out
}

function Controles({ onAlternarRotulos, mostrarRotulos, limites }: { onAlternarRotulos: () => void; mostrarRotulos: boolean; limites: L.LatLngBoundsExpression }) {
  const map = useMap()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { if (ref.current) { L.DomEvent.disableClickPropagation(ref.current); L.DomEvent.disableScrollPropagation(ref.current) } }, [])
  return (
    <div className="mapa-fab" style={{ bottom: 30 }} ref={ref}>
      <div className="grupo">
        <button onClick={onAlternarRotulos} className={mostrarRotulos ? 'on' : ''} aria-label="Mostrar ou ocultar nomes" title="Nomes dos locais"><Layers size={19} /></button>
      </div>
      <div className="grupo">
        <button onClick={() => map.zoomIn()} aria-label="Aproximar"><Plus size={19} /></button>
        <button onClick={() => map.zoomOut()} aria-label="Afastar"><Minus size={19} /></button>
      </div>
      <div className="grupo">
        <button onClick={() => map.flyToBounds(limites, { padding: [20, 20], duration: .5 })} aria-label="Ver campus inteiro" title="Ver campus inteiro"><Crosshair size={19} /></button>
      </div>
    </div>
  )
}

/** Enquadra rota/seleção sempre que mudarem. */
function Enquadrar({ rota, selecionado, limites }: { rota?: Rota | null; selecionado?: LocalMapa | null; limites: L.LatLngBoundsExpression }) {
  const map = useMap()
  useEffect(() => {
    const t = setTimeout(() => {
      map.invalidateSize()
      if (rota && rota.pontos.length > 1) {
        map.flyToBounds(L.latLngBounds(rota.pontos.map(p => P(p.x, p.y))), { padding: [40, 40], duration: .6, maxZoom: 0.25 })
      } else if (selecionado) {
        map.flyTo(P(selecionado.x, selecionado.y), Math.max(map.getZoom(), 0.5), { duration: .5 })
      } else {
        map.fitBounds(limites, { padding: [10, 10] })
      }
    }, 60)
    return () => clearTimeout(t)
  }, [map, rota, selecionado, limites])
  return null
}

export default function MapaCampus({ mapa, selecionado, origem, rota, pontos, mostrarRotulos, onSelecionar, onAlternarRotulos }: Props) {
  const limites = useMemo<L.LatLngBoundsExpression>(() => [[-10, -10], [mapa.altura + 10, mapa.largura + 10]], [mapa])
  const comGeometria = useMemo(() => mapa.locais.filter(l => l.geometria && l.geometria.length > 2), [mapa])
  const arvores = useMemo(() => gerarArvores(mapa.locais, mapa.caminhos), [mapa])
  const caminhos = mapa.caminhos.filter(c => c.tipo !== 'GRAMADO')
  const atalhos = mapa.caminhos.filter(c => c.tipo === 'GRAMADO')

  const selBloco = selecionado?.geometria ? selecionado.codigo
    : selecionado?.bloco ? `BLOCO_${selecionado.bloco}` : selecionado?.tipo === 'SETOR' && selecionado.codigo.startsWith('BIB') ? 'BIBLIOTECA' : null

  return (
    <MapContainer crs={L.CRS.Simple} bounds={limites} maxBounds={[[-120, -160], [mapa.altura + 120, mapa.largura + 160]]}
      minZoom={-2} maxZoom={3} zoomSnap={0.25} zoomControl={false} attributionControl={false}
      style={{ background: '#d4e6cc' }} aria-label="Mapa do campus">
      {/* terreno e vias externas */}
      <Rectangle bounds={[[0, 0], [mapa.altura, mapa.largura]]} pathOptions={{ color: '#bcd7b0', weight: 1, fillColor: '#cfe5c4', fillOpacity: 1 }} interactive={false} />
      <Rectangle bounds={[[-60, -100], [8, mapa.largura + 100]]} pathOptions={{ stroke: false, fillColor: '#c8ccc7', fillOpacity: 1 }} interactive={false} />
      <Polyline positions={[P(-100, -26), P(mapa.largura + 100, -26)]} pathOptions={{ color: '#fff', weight: 2, dashArray: '10 12', opacity: .9 }} interactive={false} />
      <Rectangle bounds={[[-60, -100], [mapa.altura + 60, 8]]} pathOptions={{ stroke: false, fillColor: '#c8ccc7', fillOpacity: 1 }} interactive={false} />

      {/* caminhos (calçadas) */}
      {caminhos.map((c, i) => <Polyline key={'cb' + i} positions={[P(c.x1, c.y1), P(c.x2, c.y2)]} pathOptions={{ color: '#e1d6bf', weight: 12, lineCap: 'round' }} interactive={false} />)}
      {caminhos.map((c, i) => <Polyline key={'c' + i} positions={[P(c.x1, c.y1), P(c.x2, c.y2)]} pathOptions={{ color: '#f6f0e2', weight: 9, lineCap: 'round' }} interactive={false} />)}
      {atalhos.map((c, i) => <Polyline key={'g' + i} positions={[P(c.x1, c.y1), P(c.x2, c.y2)]} pathOptions={{ color: '#a9c79b', weight: 3, dashArray: '2 7' }} interactive={false} />)}

      {/* árvores */}
      {arvores.map((a, i) => (
        <Circle key={'t' + i} center={P(a.x, a.y)} radius={a.r} pathOptions={{ color: '#5d9a4c', weight: 1, fillColor: i % 3 ? '#79b765' : '#6aa957', fillOpacity: 1 }} interactive={false} />
      ))}

      {/* edificações: sombra + telhado + cumeeira */}
      {comGeometria.map(l => {
        const e = ESTILO_TIPO[l.tipo] ?? ESTILO_TIPO.BLOCO
        const g = l.geometria!
        const ativo = selBloco === l.codigo
        const xs = g.map(p => p[0]), ys = g.map(p => p[1])
        const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
        const horizontal = x1 - x0 >= y1 - y0
        return (
          <Fragment key={l.codigo}>
            {l.tipo !== 'ESTACIONAMENTO' && (
              <Polygon positions={g.map(([x, y]) => P(x + 4, y - 5))} pathOptions={{ stroke: false, fillColor: '#2c4a33', fillOpacity: .22 }} interactive={false} />
            )}
            <Polygon positions={g.map(([x, y]) => P(x, y))}
              pathOptions={{ color: ativo ? '#14773d' : e.stroke, weight: ativo ? 3 : 1.4, fillColor: ativo ? '#e5f3ea' : e.fill, fillOpacity: 1 }}
              eventHandlers={{ click: () => onSelecionar(l) }}>
              {mostrarRotulos && (
                <Tooltip permanent direction="center" className="rotulo-bloco" opacity={1}>
                  {l.nome.replace(' – Administrativo', '').replace(' – Informática', '').replace(' poliesportivo', '')}
                </Tooltip>
              )}
            </Polygon>
            {l.tipo !== 'ESTACIONAMENTO' && (
              <Polyline positions={horizontal ? [P(x0 + 4, (y0 + y1) / 2), P(x1 - 4, (y0 + y1) / 2)] : [P((x0 + x1) / 2, y0 + 4), P((x0 + x1) / 2, y1 - 4)]}
                pathOptions={{ color: e.stroke, weight: 1, opacity: .7 }} interactive={false} />
            )}
          </Fragment>
        )
      })}

      {/* pontos de interesse filtrados */}
      {pontos.filter(p => !p.geometria && p.codigo !== selecionado?.codigo).map(p => (
        <Marker key={p.codigo} position={P(p.x, p.y)} icon={iconePoi(p)} eventHandlers={{ click: () => onSelecionar(p) }}>
          <Tooltip direction="top" offset={[0, -12]} className="rotulo-bloco">{p.nome}</Tooltip>
        </Marker>
      ))}

      {/* rota */}
      {rota && rota.pontos.length > 1 && (
        <>
          <Polyline positions={rota.pontos.map(p => P(p.x, p.y))} pathOptions={{ color: '#fff', weight: 10, opacity: .95, lineJoin: 'round', lineCap: 'round' }} interactive={false} />
          <Polyline positions={rota.pontos.map(p => P(p.x, p.y))} pathOptions={{ color: '#2563eb', weight: 5, lineJoin: 'round', lineCap: 'round', className: 'rota-anim' }} interactive={false} />
        </>
      )}
      {origem && rota && <Marker position={P(rota.pontos[0].x, rota.pontos[0].y)} icon={pinOrigem} interactive={false} />}
      {selecionado && (
        <Marker position={rota ? P(rota.pontos[rota.pontos.length - 1].x, rota.pontos[rota.pontos.length - 1].y) : P(selecionado.x, selecionado.y)} icon={pinDestino}>
          <Tooltip direction="top" offset={[0, -40]} className="rotulo-bloco">{selecionado.nome}</Tooltip>
        </Marker>
      )}

      <Controles onAlternarRotulos={onAlternarRotulos} mostrarRotulos={mostrarRotulos} limites={limites} />
      <Enquadrar rota={rota} selecionado={selecionado} limites={limites} />
    </MapContainer>
  )
}
