import { useState, type FormEvent } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BarChart3, Building2, ExternalLink, FileSpreadsheet, Flag, History, LogOut, ScrollText, ShieldCheck } from 'lucide-react'
import { api, auth } from '../../api/cliente'
import type { Eu } from '../../api/tipos'
import { Carregando } from '../../components/Estados'
import { GESTAO } from './rotas'
import Painel from './Painel'
import Importar from './Importar'
import Versoes from './Versoes'
import Sinalizacoes from './Sinalizacoes'
import Auditoria from './Auditoria'
import EditarSetor from './EditarSetor'

const PERFIS: Record<string, string> = {
  ADMINISTRADOR: 'Administrador', COORDENADOR: 'Coordenador de curso', RESPONSAVEL_SETOR: 'Responsável pelo setor', GESTOR_CONTEUDO: 'Gestor de conteúdo',
}

/** Marca da área de gestão (separada do app do estudante). */
function Marca() {
  return (
    <span className="logo" style={{ fontSize: 19 }}>
      <span className="ifto"><i aria-hidden />IFTO</span><span className="aqui">Aqui</span>
      <span className="badge" style={{ marginLeft: 6, alignSelf: 'center' }}>Gestão</span>
    </span>
  )
}

/**
 * Área de gestão: endereço próprio (/gestao), sem a navegação do estudante.
 * /gestao/login é a entrada; as demais rotas exigem login.
 */
export default function Admin() {
  const [token, setToken] = useState(auth.get())
  const eu = useQuery({ queryKey: ['eu', token], queryFn: api.admin.eu, enabled: !!token, retry: false })
  const { pathname } = useLocation()
  const naLogin = pathname.startsWith(`${GESTAO}/login`)

  if (!token || eu.isError) {
    if (!naLogin) return <Navigate to={`${GESTAO}/login`} replace state={{ de: pathname }} />
    return <Login aoEntrar={() => setToken(auth.get())} erroAnterior={eu.isError ? (eu.error as Error).message : undefined} />
  }
  if (eu.isLoading || !eu.data) return <Carregando />
  if (naLogin) return <Navigate to={GESTAO} replace />
  return <Gestao eu={eu.data} sairOk={() => setToken(null)} />
}

function Gestao({ eu: u, sairOk }: { eu: Eu; sairOk: () => void }) {
  const qc = useQueryClient()
  const nav = useNavigate()
  const admin = u.perfil === 'ADMINISTRADOR'
  const coord = admin || u.perfil === 'COORDENADOR'
  const sair = () => { auth.limpar(); qc.removeQueries({ queryKey: ['eu'] }); sairOk(); nav(`${GESTAO}/login`, { replace: true }) }

  return (
    <div className="gestao">
      <header className="gestao-topo">
        <div className="gestao-largura row between">
          <Marca />
          <div className="row" style={{ gap: 6 }}>
            <span className="small gestao-usuario"><ShieldCheck size={16} color="var(--brand-700)" />
              <b>{u.nome}</b> <span className="muted">· {PERFIS[u.perfil] ?? u.perfil}</span></span>
            <a className="btn ghost sm" href="/" target="_blank" rel="noopener"><ExternalLink size={15} /> <span className="so-largo">Ver site</span></a>
            <button className="btn ghost sm" onClick={sair}><LogOut size={15} /> Sair</button>
          </div>
        </div>
        <nav className="gestao-largura admin-tabs" aria-label="Seções da gestão">
          <NavLink to={GESTAO} end><BarChart3 size={16} /> Painel</NavLink>
          {coord && <NavLink to={`${GESTAO}/importar`}><FileSpreadsheet size={16} /> Importar horários</NavLink>}
          {coord && <NavLink to={`${GESTAO}/versoes`}><History size={16} /> Versões</NavLink>}
          {(admin || u.setores.length > 0) && <NavLink to={`${GESTAO}/setor`}><Building2 size={16} /> {admin ? 'Setores' : 'Meu setor'}</NavLink>}
          <NavLink to={`${GESTAO}/sinalizacoes`}><Flag size={16} /> Sinalizações</NavLink>
          {admin && <NavLink to={`${GESTAO}/auditoria`}><ScrollText size={16} /> Auditoria</NavLink>}
        </nav>
      </header>
      <main className="gestao-largura gestao-conteudo">
        <Routes>
          <Route index element={<Painel eu={u} />} />
          <Route path="importar" element={<Importar eu={u} />} />
          <Route path="versoes" element={<Versoes eu={u} />} />
          <Route path="setor" element={<EditarSetor eu={u} />} />
          <Route path="sinalizacoes" element={<Sinalizacoes />} />
          <Route path="auditoria" element={<Auditoria />} />
          <Route path="*" element={<Navigate to={GESTAO} replace />} />
        </Routes>
      </main>
    </div>
  )
}

function Login({ aoEntrar, erroAnterior }: { aoEntrar: () => void; erroAnterior?: string }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState(erroAnterior && erroAnterior !== 'E-mail ou senha inválidos.' ? erroAnterior : '')
  const [carregando, setCarregando] = useState(false)
  const nav = useNavigate()
  const { state } = useLocation() as { state?: { de?: string } }
  const entrar = async (e: FormEvent) => {
    e.preventDefault(); setErro(''); setCarregando(true)
    auth.set(email.trim(), senha)
    try {
      await api.admin.eu()
      aoEntrar()
      nav(state?.de && !state.de.startsWith(`${GESTAO}/login`) ? state.de : GESTAO, { replace: true })
    } catch (x) { auth.limpar(); setErro((x as Error).message) }
    finally { setCarregando(false) }
  }
  return (
    <div className="gestao-login">
      <form className="card pad-l col-gap" onSubmit={entrar}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}><Marca /></div>
          <h1 style={{ fontSize: 20 }}>Acesso à gestão</h1>
          <p className="small muted">Para coordenadores, responsáveis por setores e administradores.</p>
        </div>
        <label className="campo"><span>E-mail institucional</span>
          <input className="input" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required placeholder="nome@ifto.edu.br" autoFocus />
        </label>
        <label className="campo"><span>Senha</span>
          <input className="input" type="password" autoComplete="current-password" value={senha} onChange={e => setSenha(e.target.value)} required />
        </label>
        {erro && <p className="small" style={{ color: 'var(--danger)' }} role="alert">{erro}</p>}
        <button className="btn block" disabled={carregando}>{carregando ? 'Entrando…' : 'Entrar'}</button>
        <details className="xsmall muted">
          <summary style={{ cursor: 'pointer' }}>Usuários de demonstração</summary>
          <p className="mt-8">admin@ifto.edu.br / admin123 · coordenador@ifto.edu.br / coord123 · cores@ifto.edu.br / setor123</p>
        </details>
      </form>
    </div>
  )
}
