import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Bookmark, BookmarkCheck, CalendarClock, ChevronRight, Clock, Download, ExternalLink, FileText, Heart,
  ListOrdered, Mail, MapPin, Navigation, Phone, Scale, Share2, UserCheck, CheckCircle2, Circle, Gavel, Info,
} from 'lucide-react'
import { api } from '../api/cliente'
import type { ProcedimentoDetalhe } from '../api/tipos'
import TopBar from '../components/TopBar'
import { Carregando, Erro } from '../components/Estados'
import Modal from '../components/Modal'
import Sinalizar from '../components/Sinalizar'
import { useToast } from '../components/Toast'
import { data, hm, nivelLabel, periodo, DIAS_CURTOS } from '../lib/formato'
import { prefs, useFavorito } from '../lib/store'

export default function Procedimento() {
  const { slug = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const p = prefs.use()
  const cursos = useQuery({ queryKey: ['cursos'], queryFn: api.cursos })
  const nivelPrefs = cursos.data?.find(c => c.id === p.cursoId)?.nivelEnsino
  const nivel = params.get('nivel') ?? nivelPrefs ?? undefined
  const q = useQuery({ queryKey: ['procedimento', slug, nivel], queryFn: () => api.procedimento(slug, nivel) })
  const fav = useFavorito('procedimento', slug)
  const toast = useToast()

  if (q.isLoading) return <Carregando linhas={5} />
  if (q.isError) return <div className="page narrow"><TopBar titulo="Como Resolvo?" /><Erro erro={q.error} tentar={() => q.refetch()} /></div>
  const d = q.data!

  const compartilhar = async () => {
    const url = window.location.href
    if (navigator.share) { try { await navigator.share({ title: d.nome, text: d.descricaoResumida, url }) } catch { /* cancelado */ } }
    else { await navigator.clipboard.writeText(url); toast('Link copiado!') }
  }
  const alternarFav = () => {
    fav.alternar({ titulo: d.nome, subtitulo: d.categoria, link: `/resolver/${d.slug}` })
    toast(fav.ativo ? 'Removido dos favoritos' : 'Salvo nos favoritos')
  }

  return (
    <div className="page narrow">
      <TopBar titulo="Como Resolvo?" esconderVoltarDesktop={false} acoes={<>
        <button className="icon-btn" onClick={compartilhar} aria-label="Compartilhar"><Share2 size={21} /></button>
        <button className={`icon-btn heart ${fav.ativo ? 'on' : ''}`} onClick={alternarFav} aria-label="Favoritar" aria-pressed={fav.ativo}>
          <Heart size={21} fill={fav.ativo ? 'currentColor' : 'none'} />
        </button>
      </>} />

      <section className="proc-cab">
        <span className="badge">{d.categoria}</span>
        <div className="linha">
          <h2>{d.nome}</h2>
          <button className={`icon-btn ${fav.ativo ? 'on' : ''}`} onClick={alternarFav} aria-label="Salvar" style={{ marginTop: 6 }}>
            {fav.ativo ? <BookmarkCheck size={22} /> : <Bookmark size={22} />}
          </button>
        </div>
        <p>{d.descricao}</p>
        {d.niveisDisponiveis.length > 1 && (
          <div className="mt-16">
            <div className="segmented" role="tablist" aria-label="Nível de ensino">
              {d.niveisDisponiveis.map(n => (
                <button key={n} role="tab" aria-selected={(d.nivelEnsino ?? 'TODOS') === n} className={(d.nivelEnsino ?? 'TODOS') === n ? 'on' : ''}
                  onClick={() => setParams({ nivel: n }, { replace: true })}>{nivelLabel(n)}</button>
              ))}
            </div>
            <p className="xsmall muted mt-8">As regras variam conforme a modalidade de ensino.</p>
          </div>
        )}
      </section>

      <div className="card secao">
        <h3><UserCheck size={18} /> Quem pode solicitar?</h3>
        <p className="small">{d.quemPodeSolicitar}</p>
      </div>

      <Prazo d={d} />

      {d.documentos.length > 0 && <Documentos d={d} />}

      <div className="card secao">
        <h3><ListOrdered size={18} /> Passo a passo</h3>
        <ol className="passos">
          {d.etapas.map(e => (
            <li key={e.ordem}>
              <span className="n">{e.ordem}</span>
              <div>{e.descricao}{e.setor && <div><Link to={`/setores/${e.setor.sigla}`} className="badge neutro">{e.setor.sigla}</Link></div>}</div>
            </li>
          ))}
        </ol>
        {(d.linkSistema || d.linkFormulario) && (
          <div className="acao">
            <span className="small muted">Links úteis</span>
            <div className="row">
              {d.linkSistema && <a className="btn xs sec" href={d.linkSistema} target="_blank" rel="noreferrer">Acessar sistema <ExternalLink size={13} /></a>}
              {d.linkFormulario && <a className="btn xs sec" href={d.linkFormulario} target="_blank" rel="noreferrer">Abrir link <ExternalLink size={13} /></a>}
            </div>
          </div>
        )}
      </div>

      <OndeSolicitar d={d} />

      {(d.quemAnalisa || d.oQueAconteceDepois || d.prazoResposta) && (
        <div className="card secao">
          <h3><Gavel size={18} /> Análise e resposta</h3>
          <dl className="campos">
            {d.quemAnalisa && <><dt>Quem analisa</dt><dd>{d.quemAnalisa}</dd></>}
            {d.oQueAconteceDepois && <><dt>O que acontece depois</dt><dd>{d.oQueAconteceDepois}</dd></>}
            {d.prazoResposta && <><dt>Prazo para resposta</dt><dd>{d.prazoResposta}</dd></>}
          </dl>
        </div>
      )}

      {d.observacoes?.length > 0 && (
        <div className="card secao">
          <h3><Info size={18} /> Observações importantes</h3>
          <ul className="docs">
            {d.observacoes.map((o, i) => <li key={i}><Info size={15} /><div>{o}</div></li>)}
          </ul>
        </div>
      )}

      <div className="card secao">
        <h3><Scale size={18} /> Fundamentação normativa</h3>
        {d.fundamentacao.map((f, i) => (
          <div key={i} className="small" style={{ marginTop: i ? 10 : 0 }}>
            <p>{f.documento}{f.artigo && ` – ${f.artigo}`}{f.paragrafo && `, ${f.paragrafo}`}{f.inciso && `, ${f.inciso}`}</p>
            {f.descricao && <p className="muted xsmall">{f.descricao}</p>}
            {f.url && <a className="link-btn mt-8" href={f.url} target="_blank" rel="noreferrer">Ver documento <ExternalLink size={13} /></a>}
          </div>
        ))}
      </div>

      <div className="meta-rodape">
        <span>Última atualização: <b>{data(d.atualizadoEm)}</b>{d.revisadoEm && <> · Conferido em <b>{data(d.revisadoEm)}</b></>}</span>
        {d.responsavelConteudo && <span>Responsável pela informação: <b>{d.responsavelConteudo.nome}</b></span>}
        <span>Vigência: <b>desde {data(d.vigenciaInicio)}{d.vigenciaFim ? ` até ${data(d.vigenciaFim)}` : ''}</b> · versão {d.versao} · {nivelLabel(d.nivelEnsino)}</span>
        <div className="mt-8"><Sinalizar entidade="PROCEDIMENTO" registroId={d.id} /></div>
      </div>
    </div>
  )
}

function Prazo({ d }: { d: ProcedimentoDetalhe }) {
  const pz = d.prazo
  const rot = pz && {
    ABERTO: { b: 'Período aberto', c: '' },
    PROXIMO: { b: 'Próximo período', c: 'azul' },
    ENCERRADO: { b: 'Período encerrado', c: 'vermelho' },
  }[pz.status]
  return (
    <div className="card secao">
      <h3><CalendarClock size={18} /> Prazo para solicitar</h3>
      <p className="small">{d.quandoSolicitar}</p>
      {pz && rot && (
        <div className={`prazo-box ${pz.status}`}>
          <div className="grow">
            <span className={`badge ${rot.c}`}>{pz.status === 'ABERTO' && <span className="dot pulse" />}{rot.b}</span>
            <p className="small forte mt-8">{periodo(pz.inicio, pz.fim)}</p>
            <p className="xsmall muted">{pz.titulo}
              {pz.status === 'ABERTO' && pz.diasRestantes != null && ` · ${pz.diasRestantes === 0 ? 'último dia!' : `faltam ${pz.diasRestantes} dia(s)`}`}
              {pz.status === 'PROXIMO' && pz.diasRestantes != null && ` · começa em ${pz.diasRestantes} dia(s)`}</p>
          </div>
        </div>
      )}
      <div className="acao"><Link to="/calendario" className="link-btn">Ver calendário acadêmico</Link><ChevronRight size={18} color="var(--muted)" /></div>
    </div>
  )
}

function Documentos({ d }: { d: ProcedimentoDetalhe }) {
  const [modelo, setModelo] = useState(false)
  const temModelo = d.documentos.some(x => x.linkModelo)
  const texto = `À ${d.setorResponsavel.nome}\n\nEu, ______________________________, matrícula nº __________, estudante do curso ______________________, turma ________, venho requerer: ${d.nome.toLowerCase()}.\n\nJustificativa: _____________________________________________\n______________________________________________________________\n\nDocumentos anexos:\n${d.documentos.map(x => `( ) ${x.nome}`).join('\n')}\n\nPalmas – TO, ____/____/______.\n\n______________________________\nAssinatura do(a) estudante`
  return (
    <div className="card secao">
      <h3><FileText size={18} /> Documentos necessários</h3>
      <ul className="docs">
        {d.documentos.map((x, i) => (
          <li key={i}>
            {x.obrigatorio ? <CheckCircle2 size={17} /> : <Circle size={17} color="#a3b0a8" />}
            <div>{x.nome}{!x.obrigatorio && !/solicitad/i.test(x.nome) && <span className="muted"> (se solicitado)</span>}{x.descricao && <small>{x.descricao}</small>}</div>
          </li>
        ))}
      </ul>
      {temModelo && (
        <div className="acao">
          <button className="link-btn" onClick={() => setModelo(true)}>Ver modelo do requerimento</button>
          <button className="icon-btn" onClick={() => setModelo(true)} aria-label="Baixar modelo"><Download size={18} /></button>
        </div>
      )}
      <Modal titulo="Modelo de requerimento" aberto={modelo} fechar={() => setModelo(false)} rodape={<>
        <button className="btn ghost" onClick={() => navigator.clipboard.writeText(texto)}>Copiar texto</button>
        <button className="btn" onClick={() => {
          const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }))
          const a = document.createElement('a'); a.href = url; a.download = `requerimento-${d.slug}.txt`; a.click(); URL.revokeObjectURL(url)
        }}><Download size={16} /> Baixar</button>
      </>}>
        <p className="small muted">Modelo genérico. Confirme no setor se existe formulário oficial atualizado.</p>
        <pre className="json mt-12" style={{ maxHeight: 340, fontFamily: 'inherit', fontSize: 13 }}>{texto}</pre>
      </Modal>
    </div>
  )
}

function OndeSolicitar({ d }: { d: ProcedimentoDetalhe }) {
  const s = d.setorResponsavel
  const hoje = ((new Date().getDay() + 6) % 7) + 1
  const hojeHor = s.horarios.filter(h => h.diaSemana === hoje)
  return (
    <div className="card secao">
      <h3><MapPin size={18} /> Onde solicitar?</h3>
      <div className="onde">
        <div className="grow">
          <Link to={`/setores/${s.sigla}`} className="forte" style={{ color: 'var(--ink)' }}>{s.nome}</Link>
          <p className="small muted">{d.ondeSolicitar}</p>
          <p className="small mt-8" style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className={`badge ${s.atendendoAgora ? '' : 'neutro'}`}><span className={`dot ${s.atendendoAgora ? 'pulse' : ''}`} />{s.situacaoAtendimento}</span>
          </p>
          {hojeHor.length > 0 && <p className="xsmall muted mt-8"><Clock size={12} style={{ display: 'inline', verticalAlign: '-2px' }} /> Hoje ({DIAS_CURTOS[hoje]}): {hojeHor.map(h => `${hm(h.inicio)}–${hm(h.fim)}`).join(', ')}</p>}
        </div>
        {s.local && <Link className="btn sec sm" to={`/mapa?destino=${s.local.codigo}`}>Como chegar <Navigation size={14} /></Link>}
      </div>
      {(s.email || s.telefone) && (
        <div className="acao" style={{ justifyContent: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
          {s.email && <a className="link-btn" href={`mailto:${s.email}`}><Mail size={15} /> {s.email}</a>}
          {s.telefone && <a className="link-btn" href={`tel:${s.telefone.replace(/\D/g, '')}`}><Phone size={15} /> {s.telefone}</a>}
        </div>
      )}
    </div>
  )
}
