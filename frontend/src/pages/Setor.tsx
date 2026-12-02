import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Briefcase, ChevronRight, Clock, Globe, Heart, Mail, MapPin, Navigation, Phone, Users } from 'lucide-react'
import { api } from '../api/cliente'
import TopBar from '../components/TopBar'
import { Carregando, Erro } from '../components/Estados'
import { IconeProcedimento } from '../components/Icones'
import Sinalizar from '../components/Sinalizar'
import { useToast } from '../components/Toast'
import { DIAS, data, hm, diaSemanaHoje } from '../lib/formato'
import { useFavorito } from '../lib/store'

export default function Setor() {
  const { sigla = '' } = useParams()
  const q = useQuery({ queryKey: ['setor', sigla], queryFn: () => api.setor(sigla) })
  const fav = useFavorito('setor', sigla)
  const toast = useToast()
  if (q.isLoading) return <Carregando />
  if (q.isError) return <div className="page narrow"><TopBar titulo="Setor" /><Erro erro={q.error} /></div>
  const s = q.data!
  const hoje = diaSemanaHoje()
  const porDia = [1, 2, 3, 4, 5, 6, 7].map(d => ({ d, h: s.horarios.filter(h => h.diaSemana === d) })).filter(x => x.h.length)

  return (
    <div className="page narrow">
      <TopBar titulo={s.sigla} esconderVoltarDesktop={false} acoes={
        <button className={`icon-btn heart ${fav.ativo ? 'on' : ''}`} aria-label="Favoritar setor"
          onClick={() => { fav.alternar({ titulo: s.nome, subtitulo: s.local?.nome, link: `/setores/${s.sigla}` }); toast(fav.ativo ? 'Removido dos favoritos' : 'Setor salvo nos favoritos') }}>
          <Heart size={21} fill={fav.ativo ? 'currentColor' : 'none'} />
        </button>} />
      <section className="proc-cab">
        <span className={`badge ${s.atendendoAgora ? '' : 'neutro'}`}><span className={`dot ${s.atendendoAgora ? 'pulse' : ''}`} />{s.situacaoAtendimento}</span>
        <h2>{s.nome}</h2>
        {s.descricao && <p>{s.descricao}</p>}
      </section>

      <div className="card secao">
        <h3><MapPin size={18} /> Localização</h3>
        <div className="onde">
          <div className="grow small">
            <p className="forte">{s.local?.nome}</p>
            <p className="muted">{s.local?.bloco && `Bloco ${s.local.bloco}`}{s.local?.sala && ` · Sala ${s.local.sala}`} · {s.local && s.local.andar > 0 ? `${s.local.andar}º pavimento` : 'Térreo'}</p>
          </div>
          {s.local && <Link className="btn sm" to={`/mapa?destino=${s.local.codigo}`}>Como chegar <Navigation size={14} /></Link>}
        </div>
      </div>

      <div className="card secao">
        <h3><Clock size={18} /> Horário de atendimento</h3>
        <table className="tabela" style={{ marginTop: 4 }}>
          <tbody>
            {porDia.map(({ d, h }) => (
              <tr key={d} style={d === hoje ? { background: 'var(--brand-50)', fontWeight: 700 } : undefined}>
                <td style={{ paddingLeft: 0 }}>{DIAS[d]}{d === hoje && <span className="badge" style={{ marginLeft: 8 }}>Hoje</span>}</td>
                <td style={{ textAlign: 'right', paddingRight: 0 }}>{h.map(x => `${hm(x.inicio)} – ${hm(x.fim)}`).join('  ·  ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card secao">
        <h3><Phone size={18} /> Contato</h3>
        <div className="col-gap small" style={{ gap: 8 }}>
          {s.email && <a href={`mailto:${s.email}`} className="link-btn"><Mail size={15} /> {s.email}</a>}
          {s.telefone && <a href={`tel:${s.telefone.replace(/\D/g, '')}`} className="link-btn"><Phone size={15} /> {s.telefone}</a>}
          {s.pagina && <a href={s.pagina} target="_blank" rel="noreferrer" className="link-btn"><Globe size={15} /> Página institucional</a>}
        </div>
      </div>

      {s.servidores.length > 0 && (
        <div className="card secao">
          <h3><Users size={18} /> Responsáveis pelo atendimento</h3>
          {s.servidores.map(x => <p key={x.nome} className="small"><b>{x.nome}</b> <span className="muted">· {x.funcao}</span></p>)}
        </div>
      )}

      {s.servicos.length > 0 && (
        <div className="card secao">
          <h3><Briefcase size={18} /> Serviços oferecidos</h3>
          <div className="chips" style={{ flexWrap: 'wrap' }}>{s.servicos.map(x => <span key={x.nome} className="chip" style={{ cursor: 'default' }} title={x.descricao}>{x.nome}</span>)}</div>
        </div>
      )}

      {s.procedimentos.length > 0 && (
        <>
          <h2 className="titulo-secao">Procedimentos com participação deste setor</h2>
          <div className="card lista">
            {s.procedimentos.map(p => (
              <Link key={p.slug} className="lista-item" to={`/resolver/${p.slug}`}>
                <div className="ic"><IconeProcedimento nome={p.icone} /></div>
                <div className="txt"><strong>{p.nome}</strong><span>{p.descricaoResumida}</span></div>
                <ChevronRight size={18} />
              </Link>
            ))}
          </div>
        </>
      )}
      <div className="meta-rodape">
        <span>Informações mantidas pelo próprio setor · Última atualização: <b>{data(s.atualizadoEm)}</b></span>
        <div className="mt-8"><Sinalizar entidade="SETOR" registroId={s.id} /></div>
      </div>
    </div>
  )
}
