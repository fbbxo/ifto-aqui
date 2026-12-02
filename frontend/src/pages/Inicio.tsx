import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Bell, Building2, ChevronRight, Clock, MapPin, Navigation, Route, Search, Sparkles } from 'lucide-react'
import { api } from '../api/cliente'
import { chaveDisciplina, grade, prefs } from '../lib/store'
import { DIAS, hm, minutos, periodo, descreverLocal } from '../lib/formato'
import Logo from '../components/Logo'
import { Skel } from '../components/Estados'
import { IconeProcedimento } from '../components/Icones'

const SUGESTOES = ['Perdi uma prova', 'Quero trancar o curso', 'Onde fica a Secretaria?', 'Como faço estágio?', 'Aproveitar disciplina']

export default function Inicio() {
  const nav = useNavigate()
  const p = prefs.use()
  const [texto, setTexto] = useState('')
  const g = grade.use()
  const itens = g.disciplinas.map(chaveDisciplina)
  const usaGrade = itens.length > 0 && g.cursoId === p.cursoId
  // "Minha próxima aula": usa a grade pessoal quando existir; senão, a turma de referência
  const proxima = useQuery({
    queryKey: usaGrade ? ['proxima-grade', itens] : ['proxima', p.turmaId],
    queryFn: async () => (usaGrade ? (await api.gradePessoal(itens)).proxima ?? null : api.proximaAula(p.turmaId!)),
    enabled: usaGrade || !!p.turmaId, refetchInterval: 60_000,
  })
  const avisos = useQuery({ queryKey: ['avisos'], queryFn: api.avisos })
  const populares = useQuery({ queryKey: ['populares'], queryFn: api.populares })

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (texto.trim()) nav(`/resolver?q=${encodeURIComponent(texto.trim())}`)
  }

  const hora = new Date().getHours()
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite'

  return (
    <div className="page">
      <header className="topbar" style={{ paddingLeft: 16 }}>
        <div className="grow"><span className="voltar-mobile" style={{ display: 'inline-flex' }}><Logo /></span></div>
        <Link to="/avisos" className="icon-btn" aria-label="Avisos e prazos" style={{ position: 'relative' }}>
          <Bell size={22} />
          {!!avisos.data?.some(a => a.status === 'ABERTO') && <span className="badge-dot" style={{ position: 'absolute', top: 9, right: 10, width: 8, height: 8, borderRadius: 9, background: 'var(--red)', border: '2px solid #fff' }} />}
        </Link>
      </header>

      <div className="layout-2">
        <div>
          <section className="saudacao">
            <h2>{p.nome ? `${saudacao}, ${p.nome.split(' ')[0]}!` : 'Olá, estudante!'} <span aria-hidden>👋</span></h2>
            <p>Como podemos te ajudar hoje?</p>
          </section>

          <form className="card hero-card" onSubmit={enviar} role="search">
            <h3><label htmlFor="q-home">O que você precisa resolver?</label></h3>
            <div className="busca-hero">
              <input id="q-home" className="input" value={texto} onChange={e => setTexto(e.target.value)}
                placeholder="Ex.: perdi uma prova, segunda chamada…" autoComplete="off" enterKeyHint="search" />
              <button className="btn" aria-label="Pesquisar"><Search size={22} /></button>
            </div>
            <div className="chips sugestoes">
              {SUGESTOES.map(s => <Link key={s} className="chip sugestao" to={`/resolver?q=${encodeURIComponent(s)}`}>{s}</Link>)}
            </div>
          </form>

          <h2 className="titulo-secao">Acessos rápidos</h2>
          <div className="grid c2 c4-lg">
            <Link to="/resolver" className="atalho verde">
              <div className="ic"><Route size={34} strokeWidth={1.7} /></div>
              <strong>Como<br />Resolvo?</strong><span>Procedimentos e orientações</span>
            </Link>
            <Link to="/horarios" className="atalho azul">
              <div className="ic"><Clock size={34} strokeWidth={1.7} /></div>
              <strong>Horários<br />de aulas</strong><span>Consulte suas aulas e professores</span>
            </Link>
            <Link to="/mapa" className="atalho roxo">
              <div className="ic"><MapPin size={34} strokeWidth={1.7} /></div>
              <strong>Mapa do<br />Campus</strong><span>Encontre locais e veja rotas</span>
            </Link>
            <Link to="/setores" className="atalho laranja">
              <div className="ic"><Building2 size={34} strokeWidth={1.7} /></div>
              <strong>Setores e<br />Serviços</strong><span>Contatos e horários de atendimento</span>
            </Link>
          </div>

          <h2 className="titulo-secao">Minha próxima aula {(usaGrade || p.turmaId) && <Link to="/horarios">{usaGrade ? 'Minha grade' : 'Ver horário'}</Link>}</h2>
          {!usaGrade && !p.turmaId ? (
            <div className="card row between wrap">
              <div className="grow"><b>Escolha sua turma</b><p className="muted small">Assim mostramos sua próxima aula e como chegar até a sala.</p></div>
              <Link to="/perfil" className="btn sec sm">Definir turma</Link>
            </div>
          ) : proxima.isLoading ? <Skel h={128} r={14} /> : !proxima.data ? (
            <div className="card muted">Nenhuma aula cadastrada para sua turma.</div>
          ) : (() => {
            const { aula, situacao, minutosParaInicio, minutosParaFim } = proxima.data
            const quando = situacao === 'EM_ANDAMENTO' ? `Em andamento · termina em ${minutos(minutosParaFim ?? 0)}`
              : situacao === 'HOJE' ? `Hoje · começa em ${minutos(minutosParaInicio ?? 0)}`
              : situacao === 'AMANHA' ? 'Amanhã' : DIAS[aula.diaSemana]
            return (
              <div className="card proxima">
                <div className="hora"><b>{hm(aula.inicio)}</b><small>– {hm(aula.fim)}</small></div>
                <div className="corpo">
                  <span className={`badge ${situacao === 'EM_ANDAMENTO' ? 'ambar' : situacao === 'HOJE' ? '' : 'neutro'}`} style={{ alignSelf: 'flex-start' }}>
                    {situacao === 'EM_ANDAMENTO' && <span className="dot pulse" />}{quando}
                  </span>
                  <strong className="mt-8">{aula.componente}</strong>
                  <span className="muted small">Prof. {aula.professor}{usaGrade && ` · ${aula.turma}`}</span>
                  <span className="small">{aula.local.nome}{aula.local.bloco ? ` – Bloco ${aula.local.bloco}` : ''} <span className="muted">· {descreverLocal(aula.local)}</span></span>
                  <div className="mt-8">
                    <Link className="btn sm" to={`/mapa?destino=${aula.local.codigo}`}>Como chegar <Navigation size={15} /></Link>
                  </div>
                </div>
              </div>
            )
          })()}
        </div>

        <aside>
          <h2 className="titulo-secao">Prazos abertos e próximos <Link to="/calendario">Calendário</Link></h2>
          {avisos.isLoading ? <Skel h={160} r={14} /> : (
            <div className="card lista">
              {(avisos.data ?? []).slice(0, 4).map(a => (
                <Link key={a.id} className="lista-item" to={a.procedimentos[0] ? `/resolver/${a.procedimentos[0].slug}` : '/calendario'}>
                  <div className="txt">
                    <strong>{a.titulo}</strong>
                    <span>{periodo(a.inicio, a.fim)}</span>
                  </div>
                  <span className={`badge ${a.status === 'ABERTO' ? '' : 'azul'}`}>{a.status === 'ABERTO' ? (a.diasParaFim === 0 ? 'Último dia' : `${a.diasParaFim} dias`) : 'Em breve'}</span>
                </Link>
              ))}
              {avisos.data?.length === 0 && <div className="lista-item muted">Nenhum prazo nos próximos dias.</div>}
            </div>
          )}

          <h2 className="titulo-secao"><Sparkles size={17} color="var(--brand-600)" /> Mais procurados</h2>
          <div className="card lista">
            {(populares.data ?? []).slice(0, 5).map(pr => (
              <Link key={pr.slug} className="lista-item" to={`/resolver/${pr.slug}`}>
                <div className="ic"><IconeProcedimento nome={pr.icone} /></div>
                <div className="txt"><strong>{pr.nome}</strong><span>{pr.categoria}</span></div>
                <ChevronRight size={18} />
              </Link>
            ))}
            {populares.isLoading && <div style={{ padding: 16 }}><Skel h={120} /></div>}
          </div>
        </aside>
      </div>
    </div>
  )
}
