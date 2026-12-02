import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Search } from 'lucide-react'
import { api } from '../api/cliente'
import TopBar from '../components/TopBar'
import { Erro, ListaSkel } from '../components/Estados'

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export default function Setores() {
  const q = useQuery({ queryKey: ['setores'], queryFn: api.setores })
  const [texto, setTexto] = useState('')
  const [abertos, setAbertos] = useState(false)
  const lista = useMemo(() => (q.data ?? []).filter(s =>
    (!abertos || s.atendendoAgora) && (!texto || norm(`${s.nome} ${s.sigla} ${s.descricao ?? ''}`).includes(norm(texto)))), [q.data, texto, abertos])

  return (
    <div className="page narrow">
      <TopBar titulo="Setores e Serviços" />
      <div className="busca">
        <Search size={19} />
        <input className="input" value={texto} onChange={e => setTexto(e.target.value)} placeholder="Buscar setor ou serviço…" aria-label="Buscar setor" />
      </div>
      <div className="chips mt-12">
        <button className={`chip ${!abertos ? 'on' : ''}`} onClick={() => setAbertos(false)}>Todos</button>
        <button className={`chip ${abertos ? 'on' : ''}`} onClick={() => setAbertos(true)}><span className="badge" style={{ height: 8, width: 8, padding: 0, background: abertos ? '#fff' : 'var(--brand-500)' }} />Atendendo agora</button>
      </div>
      <div className="mt-16">
        {q.isLoading ? <ListaSkel n={6} /> : q.isError ? <Erro erro={q.error} tentar={() => q.refetch()} /> : (
          <div className="card lista">
            {lista.map(s => (
              <Link key={s.sigla} to={`/setores/${s.sigla}`} className="lista-item">
                <div className="ic" style={{ background: 'var(--orange-bg)', color: 'var(--orange)', fontWeight: 800, fontSize: 11 }}>{s.sigla.slice(0, 5)}</div>
                <div className="txt">
                  <strong>{s.nome}</strong>
                  <span>{s.local ? `${s.local.nome.includes(s.sigla) ? '' : s.local.nome + ' · '}${s.local.bloco ? `Bloco ${s.local.bloco}` : ''}${s.local.sala ? ` – Sala ${s.local.sala}` : ''}` : ''}</span>
                  <span className={`badge ${s.atendendoAgora ? '' : 'neutro'} mt-8`} style={{ display: 'inline-flex' }}><span className={`dot ${s.atendendoAgora ? 'pulse' : ''}`} />{s.situacaoAtendimento}</span>
                </div>
                <ChevronRight size={18} />
              </Link>
            ))}
            {lista.length === 0 && <div className="lista-item muted">Nenhum setor encontrado.</div>}
          </div>
        )}
      </div>
    </div>
  )
}
