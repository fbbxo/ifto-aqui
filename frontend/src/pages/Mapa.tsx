import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Accessibility, ArrowDownUp, ArrowUpRight, Building2, CornerDownRight, DoorOpen, Flag, Footprints, Heart,
  MapPin, MoreVertical, Navigation, Search, TrendingUp, X, ArrowUpFromLine, Leaf, Clock,
} from 'lucide-react'
import { api } from '../api/cliente'
import type { LocalMapa, Passo } from '../api/tipos'
import TopBar from '../components/TopBar'
import MapaCampus from '../components/MapaCampus'
import { Carregando, Erro, Skel } from '../components/Estados'
import { IconeLocal } from '../components/Icones'
import Modal from '../components/Modal'
import { useToast } from '../components/Toast'
import { descreverLocal, tipoLocalLabel } from '../lib/formato'
import { prefs, useFavorito } from '../lib/store'

const FILTROS: { id: string; rotulo: string; tipos: string[] }[] = [
  { id: 'todos', rotulo: 'Todos', tipos: [] },
  { id: 'salas', rotulo: 'Salas', tipos: ['SALA'] },
  { id: 'labs', rotulo: 'Laboratórios', tipos: ['LABORATORIO'] },
  { id: 'setores', rotulo: 'Setores', tipos: ['SETOR'] },
  { id: 'servicos', rotulo: 'Serviços', tipos: ['BANHEIRO', 'ALIMENTACAO', 'BIBLIOTECA', 'AUDITORIO', 'ESPORTE', 'ESTACIONAMENTO', 'CONVIVENCIA', 'ENTRADA'] },
]
const ORIGENS = ['ENTRADA', 'BLOCO', 'BIBLIOTECA', 'ALIMENTACAO', 'CONVIVENCIA', 'ESTACIONAMENTO', 'AUDITORIO', 'ESPORTE']

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

function IconePasso({ p }: { p: Passo }) {
  const s = 17
  switch (p.tipo) {
    case 'INICIO': return <Footprints size={s} />
    case 'FIM': return <Flag size={s} />
    case 'ESCADA': return <TrendingUp size={s} />
    case 'ELEVADOR': return <ArrowUpFromLine size={s} />
    case 'GRAMADO': return <Leaf size={s} />
    case 'PORTA': return <DoorOpen size={s} />
    default: return <CornerDownRight size={s} />
  }
}

export default function Mapa() {
  const [params, setParams] = useSearchParams()
  const p = prefs.use()
  const destinoCod = params.get('destino')
  const origemCod = params.get('origem') ?? p.origemPadrao
  const [filtro, setFiltro] = useState('todos')
  const [texto, setTexto] = useState('')
  const [focado, setFocado] = useState(false)
  const [rotulos, setRotulos] = useState(true)
  const [acessivel, setAcessivel] = useState(p.rotaAcessivel)
  const [navegando, setNavegando] = useState(false)
  const [passo, setPasso] = useState(0)
  const [menu, setMenu] = useState(false)
  const toast = useToast()

  const mapa = useQuery({ queryKey: ['mapa'], queryFn: api.mapa, staleTime: 10 * 60_000 })
  const porCodigo = useMemo(() => new Map((mapa.data?.locais ?? []).map(l => [l.codigo, l])), [mapa.data])
  const destino = destinoCod ? porCodigo.get(destinoCod) ?? null : null
  const origem = porCodigo.get(origemCod) ?? null

  const rota = useQuery({
    queryKey: ['rota', origemCod, destinoCod, acessivel],
    queryFn: () => api.rota(origemCod, destinoCod!, acessivel),
    enabled: !!destinoCod && !!origem && origemCod !== destinoCod,
  })
  const detalhe = useQuery({ queryKey: ['local', destinoCod], queryFn: () => api.local(destinoCod!), enabled: !!destinoCod })
  const fav = useFavorito('local', destinoCod ?? '')

  const tipos = FILTROS.find(f => f.id === filtro)!.tipos
  const pontos = useMemo(() => (mapa.data?.locais ?? []).filter(l => tipos.length ? tipos.includes(l.tipo) : ['ENTRADA', 'BANHEIRO', 'CONVIVENCIA'].includes(l.tipo)), [mapa.data, tipos])

  const sugestoes = useMemo(() => {
    const t = norm(texto.trim())
    if (t.length < 2) return []
    return (mapa.data?.locais ?? [])
      .map(l => {
        const alvo = [l.nome, l.codigo, ...(l.aliases ?? [])].map(norm)
        const score = alvo.some(a => a === t) ? 3 : alvo.some(a => a.startsWith(t)) ? 2 : alvo.some(a => a.includes(t)) ? 1 : 0
        return { l, score }
      })
      .filter(x => x.score > 0).sort((a, b) => b.score - a.score || a.l.nome.localeCompare(b.l.nome)).slice(0, 8).map(x => x.l)
  }, [texto, mapa.data])

  const escolherDestino = (l: LocalMapa) => {
    const n = new URLSearchParams(params); n.set('destino', l.codigo); setParams(n, { replace: !!destinoCod })
    setTexto(''); setFocado(false); setNavegando(false); setPasso(0)
  }
  const escolherOrigem = (cod: string) => {
    const n = new URLSearchParams(params); n.set('origem', cod); setParams(n, { replace: true }); prefs.set({ origemPadrao: cod }); setNavegando(false)
  }
  const trocar = () => {
    if (!destinoCod) return
    const n = new URLSearchParams(params); n.set('origem', destinoCod); n.set('destino', origemCod); setParams(n, { replace: true }); setNavegando(false)
  }
  const limpar = () => { const n = new URLSearchParams(params); n.delete('destino'); setParams(n); setNavegando(false) }

  if (mapa.isLoading) return <Carregando />
  if (mapa.isError) return <div className="page"><TopBar titulo="Mapa do Campus" /><Erro erro={mapa.error} tentar={() => mapa.refetch()} /></div>
  const m = mapa.data!
  const locaisOrdenados = [...m.locais].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  const r = rota.data

  return (
    <div className="mapa-page">
      <div className="mapa-topo">
        <TopBar titulo="Mapa do Campus" acoes={<button className="icon-btn" aria-label="Opções" onClick={() => setMenu(true)}><MoreVertical size={21} /></button>} />
      </div>

      <div className="controles">
        <div className="busca" style={{ position: 'relative' }}>
          <Search size={19} />
          <input className="input" value={texto} onChange={e => setTexto(e.target.value)} onFocus={() => setFocado(true)}
            onBlur={() => setTimeout(() => setFocado(false), 150)} placeholder="Buscar locais (salas, setores, laboratórios…)"
            aria-label="Buscar local" onKeyDown={e => { if (e.key === 'Enter' && sugestoes[0]) escolherDestino(sugestoes[0]) }} />
          {texto && <button className="icon-btn limpar" onClick={() => setTexto('')} aria-label="Limpar"><X size={17} /></button>}
          {focado && sugestoes.length > 0 && (
            <div className="sugestoes-flutuantes" role="listbox">
              {sugestoes.map(l => (
                <button key={l.codigo} className="lista-item" role="option" onMouseDown={e => e.preventDefault()} onClick={() => escolherDestino(l)}>
                  <div className="ic" style={{ width: 34, height: 34 }}><IconeLocal tipo={l.tipo} size={16} /></div>
                  <div className="txt"><strong>{l.nome}</strong><span>{tipoLocalLabel(l.tipo)}{descreverLocal(l) && ` · ${descreverLocal(l)}`}</span></div>
                </button>
              ))}
            </div>
          )}
          {focado && texto.trim().length >= 2 && sugestoes.length === 0 && (
            <div className="sugestoes-flutuantes"><div className="lista-item muted small">Nenhum local encontrado para “{texto}”.</div></div>
          )}
        </div>
        <div className="chips">
          {FILTROS.map(f => <button key={f.id} className={`chip ${filtro === f.id ? 'on' : ''}`} onClick={() => setFiltro(f.id)}>{f.rotulo}</button>)}
        </div>
      </div>

      <div className="mapa-wrap">
        <MapaCampus mapa={m} selecionado={destino} origem={origem} rota={r && destino ? r : null} pontos={pontos}
          mostrarRotulos={rotulos} onAlternarRotulos={() => setRotulos(v => !v)} onSelecionar={escolherDestino} />
      </div>

      <section className="painel" aria-label="Detalhes e rota">
        <div className="alca" />
        {!destino ? (
          <>
            <p className="forte">Para onde você quer ir?</p>
            <p className="small muted">Busque um local ou toque em um prédio no mapa.</p>
            {filtro !== 'todos' && (
              <div className="card lista mt-12">
                {pontos.slice(0, 12).map(l => (
                  <button key={l.codigo} className="lista-item" onClick={() => escolherDestino(l)}>
                    <div className="ic" style={{ width: 34, height: 34 }}><IconeLocal tipo={l.tipo} size={16} /></div>
                    <div className="txt"><strong>{l.nome}</strong><span>{descreverLocal(l)}</span></div>
                  </button>
                ))}
              </div>
            )}
            {filtro === 'todos' && (
              <div className="chips mt-12" style={{ flexWrap: 'wrap' }}>
                {['B01_CORES', 'BIBLIOTECA', 'B08_LAB_12', 'CANTINA', 'B06_SALA_610', 'AUDITORIO'].map(c => porCodigo.get(c)).filter(Boolean).map(l => (
                  <button key={l!.codigo} className="chip sugestao" onClick={() => escolherDestino(l!)}><MapPin size={14} />{l!.nome.replace(' (CORES)', '')}</button>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <div className="grow">
                <span className="badge neutro"><IconeLocal tipo={destino.tipo} size={13} /> {tipoLocalLabel(destino.tipo)}</span>
                <h2 style={{ fontSize: 18, marginTop: 6 }}>{destino.nome}</h2>
                <p className="small muted">{(detalhe.data?.blocoNome ? [detalhe.data.blocoNome, destino.andar > 0 ? `${destino.andar}º pavimento` : 'Térreo'] : [descreverLocal(destino)]).filter(Boolean).join(' · ') || destino.descricao}</p>
              </div>
              <button className={`icon-btn heart ${fav.ativo ? 'on' : ''}`} aria-label="Favoritar local"
                onClick={() => { fav.alternar({ titulo: destino.nome, subtitulo: descreverLocal(destino) || tipoLocalLabel(destino.tipo), link: `/mapa?destino=${destino.codigo}` }); toast(fav.ativo ? 'Removido dos favoritos' : 'Local salvo nos favoritos') }}>
                <Heart size={20} fill={fav.ativo ? 'currentColor' : 'none'} />
              </button>
              <button className="icon-btn" onClick={limpar} aria-label="Fechar"><X size={20} /></button>
            </div>

            <div className="od mt-12">
              <div className="marc"><span className="o" /><span className="l" /><MapPin size={16} color="var(--brand-700)" fill="var(--brand-100)" /></div>
              <div className="linha-od">
                <label htmlFor="origem">Origem · Você está onde?</label>
                <select id="origem" value={origemCod} onChange={e => escolherOrigem(e.target.value)}>
                  <optgroup label="Pontos de referência">
                    {locaisOrdenados.filter(l => ORIGENS.includes(l.tipo)).map(l => <option key={l.codigo} value={l.codigo}>{l.nome}</option>)}
                  </optgroup>
                  <optgroup label="Salas, laboratórios e setores">
                    {locaisOrdenados.filter(l => !ORIGENS.includes(l.tipo)).map(l => <option key={l.codigo} value={l.codigo}>{l.nome}</option>)}
                  </optgroup>
                </select>
              </div>
              <button className="icon-btn boxed trocar" onClick={trocar} aria-label="Inverter origem e destino"><ArrowDownUp size={18} /></button>
              <div className="linha-od">
                <label htmlFor="destino">Destino</label>
                <select id="destino" value={destino.codigo} onChange={e => { const l = porCodigo.get(e.target.value); if (l) escolherDestino(l) }}>
                  {locaisOrdenados.map(l => <option key={l.codigo} value={l.codigo}>{l.nome}{l.bloco && l.tipo !== 'BLOCO' ? ` – Bloco ${l.bloco}` : ''}</option>)}
                </select>
              </div>
            </div>

            <div className="row between wrap mt-12">
              <label className="switch"><input type="checkbox" checked={acessivel} onChange={e => { setAcessivel(e.target.checked); setNavegando(false) }} /><Accessibility size={17} /> Rota acessível</label>
            </div>

            {origemCod === destino.codigo ? (
              <p className="small muted mt-12">Você já está neste local. Escolha outra origem para traçar a rota.</p>
            ) : rota.isLoading ? <div className="mt-12"><Skel h={60} /></div> : rota.isError ? (
              <div className="mt-12"><Erro erro={rota.error} /></div>
            ) : r && (
              <>
                <div className="metricas">
                  <span><Footprints size={15} style={{ display: 'inline', verticalAlign: '-2px' }} /> Distância: <b>{r.distancia} m</b></span>
                  <span><Clock size={15} style={{ display: 'inline', verticalAlign: '-2px' }} /> Tempo estimado: <b>{r.tempoMinutos} min</b></span>
                </div>
                {!acessivel && r.possuiTrechoNaoAcessivel && (
                  <p className="xsmall muted" style={{ marginTop: -4, marginBottom: 10 }}>Esta rota inclui escadas ou atalho pelo gramado. Ative “Rota acessível” para evitá-los.</p>
                )}
                {!navegando ? (
                  <button className="btn block" onClick={() => { setNavegando(true); setPasso(0) }}><Navigation size={18} /> Iniciar rota</button>
                ) : (
                  <>
                    <ol className="passos-rota" aria-live="polite">
                      {r.passos.map((ps, i) => (
                        <li key={i} className={i === passo ? 'atual' : i < passo ? 'feito' : ''}>
                          <span className="pi"><IconePasso p={ps} /></span>
                          <span>{ps.descricao}</span>
                          <span className="xsmall muted">{ps.distancia > 0 ? `${ps.distancia} m` : ''}</span>
                        </li>
                      ))}
                    </ol>
                    <div className="row mt-12">
                      <button className="btn ghost" onClick={() => setNavegando(false)}>Encerrar</button>
                      {passo < r.passos.length - 1
                        ? <button className="btn grow" onClick={() => setPasso(x => x + 1)}>Próximo passo <ArrowUpRight size={16} /></button>
                        : <button className="btn grow" onClick={() => { setNavegando(false); toast('Você chegou ao destino! 🎉') }}>Cheguei!</button>}
                    </div>
                  </>
                )}
              </>
            )}

            {detalhe.data && detalhe.data.setores.length > 0 && (
              <>
                <h3 className="titulo-secao" style={{ marginTop: 20 }}><Building2 size={16} /> {destino.tipo === 'BLOCO' ? 'Setores neste bloco' : 'Setor neste local'}</h3>
                <div className="card lista">
                  {detalhe.data.setores.map(s => (
                    <Link key={s.sigla} to={`/setores/${s.sigla}`} className="lista-item">
                      <div className="txt"><strong>{s.nome}</strong><span>{s.situacaoAtendimento}</span></div>
                      <span className={`badge ${s.atendendoAgora ? '' : 'neutro'}`}><span className="dot" />{s.atendendoAgora ? 'Aberto' : 'Fechado'}</span>
                    </Link>
                  ))}
                </div>
              </>
            )}
            {detalhe.data && detalhe.data.aulasHoje.length > 0 && (
              <>
                <h3 className="titulo-secao" style={{ marginTop: 20 }}><Clock size={16} /> Aulas hoje neste local</h3>
                <div className="card lista">
                  {detalhe.data.aulasHoje.map((a, i) => (
                    <div key={i} className="lista-item" style={{ cursor: 'default' }}>
                      <div className="txt"><strong>{a.inicio}–{a.fim} · {a.componente}</strong><span>{a.curso} {a.turma} · {a.professor}{destino.tipo === 'BLOCO' ? ` · ${a.local}` : ''}</span></div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </section>

      <Modal titulo="Opções do mapa" aberto={menu} fechar={() => setMenu(false)}>
        <div className="col-gap">
          <label className="switch"><input type="checkbox" checked={rotulos} onChange={() => setRotulos(v => !v)} /> Mostrar nomes dos prédios</label>
          <label className="switch"><input type="checkbox" checked={p.rotaAcessivel} onChange={e => { prefs.set({ rotaAcessivel: e.target.checked }); setAcessivel(e.target.checked) }} /> Preferir rotas acessíveis sempre</label>
          <div className="info-box small"><MapPin size={18} /><div>Mapa ilustrativo baseado na malha de caminhos cadastrada. Em uma próxima fase, QR Codes no campus poderão definir sua localização automaticamente.</div></div>
        </div>
      </Modal>
    </div>
  )
}
