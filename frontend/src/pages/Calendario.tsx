import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CalendarDays } from 'lucide-react'
import { api } from '../api/cliente'
import type { Evento } from '../api/tipos'
import TopBar from '../components/TopBar'
import { Erro, ListaSkel, Vazio } from '../components/Estados'
import { nivelLabel, periodo } from '../lib/formato'

export function StatusEvento({ e }: { e: Evento }) {
  if (e.status === 'ABERTO') return <span className="badge"><span className="dot pulse" />{e.diasParaFim === 0 ? 'Último dia' : `Aberto · ${e.diasParaFim} dia(s)`}</span>
  if (e.status === 'PROXIMO') return <span className="badge azul">{e.diasParaInicio <= 7 ? `Começa em ${e.diasParaInicio} dia(s)` : 'Em breve'}</span>
  return <span className="badge neutro">Encerrado</span>
}

export function CartaoEvento({ e }: { e: Evento }) {
  const d = new Date(e.inicio + 'T12:00:00')
  return (
    <div className="card row" style={{ alignItems: 'flex-start', gap: 14 }}>
      <div style={{ width: 52, textAlign: 'center', flexShrink: 0, borderRadius: 12, background: e.status === 'ABERTO' ? 'var(--brand-50)' : 'var(--line-2)', padding: '6px 0' }}>
        <div className="xsmall forte" style={{ textTransform: 'uppercase', color: 'var(--muted)' }}>{d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</div>
        <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>{d.getDate()}</div>
      </div>
      <div className="grow">
        <div className="row wrap" style={{ gap: 6 }}><StatusEvento e={e} />{e.nivelEnsino && <span className="badge roxo">{nivelLabel(e.nivelEnsino)}</span>}</div>
        <strong style={{ display: 'block', marginTop: 6 }}>{e.titulo}</strong>
        <p className="small muted">{periodo(e.inicio, e.fim)}{e.descricao && ` · ${e.descricao}`}</p>
        {e.procedimentos.map(p => <Link key={p.slug} to={`/resolver/${p.slug}`} className="link-btn mt-8">Como solicitar: {p.nome} →</Link>)}
      </div>
    </div>
  )
}

export default function Calendario() {
  const hoje = new Date()
  const de = new Date(hoje.getFullYear(), hoje.getMonth() - 4, 1).toISOString().slice(0, 10)
  const ate = new Date(hoje.getFullYear(), hoje.getMonth() + 6, 0).toISOString().slice(0, 10)
  const q = useQuery({ queryKey: ['calendario', de, ate], queryFn: () => api.calendario(de, ate) })
  const grupos = new Map<string, Evento[]>()
  q.data?.forEach(e => {
    const k = new Date(e.inicio + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    grupos.set(k, [...(grupos.get(k) ?? []), e])
  })
  return (
    <div className="page narrow">
      <TopBar titulo="Calendário acadêmico" />
      <p className="muted small">Períodos e prazos do Campus Palmas. Procedimentos vinculados mostram automaticamente se o prazo está aberto.</p>
      {q.isLoading ? <div className="mt-16"><ListaSkel /></div> : q.isError ? <Erro erro={q.error} tentar={() => q.refetch()} /> : grupos.size === 0 ? (
        <Vazio titulo="Nenhum evento cadastrado" icone={<CalendarDays size={40} />} />
      ) : [...grupos.entries()].map(([mes, evs]) => (
        <section key={mes}>
          <h2 className="titulo-secao" style={{ textTransform: 'capitalize' }}>{mes}</h2>
          <div className="col-gap">{evs.map(e => <CartaoEvento key={e.id} e={e} />)}</div>
        </section>
      ))}
    </div>
  )
}
