import { useState, type FormEvent } from 'react'
import { NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BarChart3, Building2, FileSpreadsheet, Flag, History, LogOut, ScrollText, ShieldCheck } from 'lucide-react'
import { api, auth } from '../../api/cliente'
import TopBar from '../../components/TopBar'
import { Carregando } from '../../components/Estados'
import Painel from './Painel'
import Importar from './Importar'
import Versoes from './Versoes'
import Sinalizacoes from './Sinalizacoes'
import Auditoria from './Auditoria'
import EditarSetor from './EditarSetor'

const PERFIS: Record<string, string> = {
  ADMINISTRADOR: 'Administrador', COORDENADOR: 'Coordenador de curso', RESPONSAVEL_SETOR: 'Responsável pelo setor', GESTOR_CONTEUDO: 'Gestor de conteúdo',
}

export default function Admin() {
  const [token, setToken] = useState(auth.get())
  const eu = useQuery({ queryKey: ['eu', token], queryFn: api.admin.eu, enabled: !!token, retry: false })
  const qc = useQueryClient()
  const nav = useNavigate()

  if (!token || eu.isError) return <Login aoEntrar={() => setToken(auth.get())} erroAnterior={eu.isError ? (eu.error as Error).message : undefined} />
  if (eu.isLoading || !eu.data) return <Carregando />
  const u = eu.data
  const admin = u.perfil === 'ADMINISTRADOR'
  const coord = admin || u.perfil === 'COORDENADOR'
  const sair = () => { auth.limpar(); qc.removeQueries({ queryKey: ['eu'] }); setToken(null); nav('/admin') }

  return (
    <div className="page">
      <TopBar titulo="Área administrativa" acoes={<button className="btn ghost sm" onClick={sair}><LogOut size={15} /> Sair</button>} />
      <div className="row" style={{ marginBottom: 14 }}>
        <ShieldCheck size={18} color="var(--brand-700)" />
        <span className="small"><b>{u.nome}</b> <span className="muted">· {PERFIS[u.perfil] ?? u.perfil}</span></span>
      </div>
      <nav className="admin-tabs">
        <NavLink to="/admin" end><BarChart3 size={16} /> Painel</NavLink>
        {coord && <NavLink to="/admin/importar"><FileSpreadsheet size={16} /> Importar horários</NavLink>}
        {coord && <NavLink to="/admin/versoes"><History size={16} /> Versões</NavLink>}
        {(admin || u.setores.length > 0) && <NavLink to="/admin/setor"><Building2 size={16} /> {admin ? 'Setores' : 'Meu setor'}</NavLink>}
        <NavLink to="/admin/sinalizacoes"><Flag size={16} /> Sinalizações</NavLink>
        {admin && <NavLink to="/admin/auditoria"><ScrollText size={16} /> Auditoria</NavLink>}
      </nav>
      <Routes>
        <Route index element={<Painel eu={u} />} />
        <Route path="importar" element={<Importar eu={u} />} />
        <Route path="versoes" element={<Versoes eu={u} />} />
        <Route path="setor" element={<EditarSetor eu={u} />} />
        <Route path="sinalizacoes" element={<Sinalizacoes />} />
        <Route path="auditoria" element={<Auditoria />} />
      </Routes>
    </div>
  )
}

function Login({ aoEntrar, erroAnterior }: { aoEntrar: () => void; erroAnterior?: string }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState(erroAnterior && erroAnterior !== 'E-mail ou senha inválidos.' ? erroAnterior : '')
  const [carregando, setCarregando] = useState(false)
  const entrar = async (e: FormEvent) => {
    e.preventDefault(); setErro(''); setCarregando(true)
    auth.set(email.trim(), senha)
    try { await api.admin.eu(); aoEntrar() }
    catch (x) { auth.limpar(); setErro((x as Error).message) }
    finally { setCarregando(false) }
  }
  return (
    <div className="page narrow" style={{ maxWidth: 440 }}>
      <TopBar titulo="Área administrativa" />
      <form className="card pad-l col-gap" onSubmit={entrar}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: 56, height: 56, margin: '4px auto 10px', borderRadius: 16, background: 'var(--brand-100)', color: 'var(--brand-700)', display: 'grid', placeItems: 'center' }}><ShieldCheck size={28} /></div>
          <h2 style={{ fontSize: 19 }}>Acesso restrito</h2>
          <p className="small muted">Para coordenadores, responsáveis por setores e administradores.</p>
        </div>
        <label className="campo"><span>E-mail institucional</span>
          <input className="input" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required placeholder="nome@ifto.edu.br" />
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
