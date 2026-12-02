import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Accessibility, ChevronRight, GraduationCap, Info, ShieldCheck, Trash2, User } from 'lucide-react'
import { api } from '../api/cliente'
import TopBar from '../components/TopBar'
import { useToast } from '../components/Toast'
import { favoritos, grade, limparGrade, prefs } from '../lib/store'

export default function Perfil() {
  const p = prefs.use()
  const cursos = useQuery({ queryKey: ['cursos'], queryFn: api.cursos })
  const curso = cursos.data?.find(c => c.id === p.cursoId)
  const toast = useToast()
  const g = grade.use()
  const trocarCurso = (id: number) => {
    const c = cursos.data?.find(x => x.id === id)
    if (g.disciplinas.length > 0 && g.cursoId !== id) {
      if (!window.confirm('Sua grade tem disciplinas do curso atual. Ao trocar de curso, a grade será limpa. Continuar?')) return
      limparGrade()
    }
    prefs.set({ cursoId: c?.id, turmaId: c?.turmas[0]?.id })
  }
  return (
    <div className="page narrow">
      <TopBar titulo="Perfil" voltar={false} />
      <div className="card row" style={{ gap: 14 }}>
        <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--brand-100)', color: 'var(--brand-700)', display: 'grid', placeItems: 'center', flexShrink: 0 }}><User size={28} /></div>
        <div className="grow">
          <b style={{ fontSize: 17 }}>{p.nome || 'Estudante'}</b>
          <p className="small muted">{curso ? `${curso.sigla} · ${curso.turmas.find(t => t.id === p.turmaId)?.nome ?? 'sem turma'}` : 'Acesso sem login · dados salvos neste dispositivo'}</p>
        </div>
      </div>

      <h2 className="titulo-secao"><GraduationCap size={18} /> Meus dados acadêmicos</h2>
      <div className="card col-gap">
        <label className="campo"><span>Como podemos te chamar? (opcional)</span>
          <input className="input" value={p.nome} maxLength={60} onChange={e => prefs.set({ nome: e.target.value })} placeholder="Seu primeiro nome" />
        </label>
        <label className="campo"><span>Curso</span>
          <select className="select" value={p.cursoId ?? ''} onChange={e => trocarCurso(Number(e.target.value))}>
            <option value="" disabled>Selecione</option>
            {cursos.data?.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        <label className="campo"><span>Turma de referência</span>
          <select className="select" value={p.turmaId ?? ''} disabled={!curso} onChange={e => prefs.set({ turmaId: Number(e.target.value) })}>
            <option value="" disabled>Selecione</option>
            {curso?.turmas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </select>
        </label>
        <p className="xsmall muted">O curso define as regras do seu nível de ensino (técnico ou graduação) e de quais turmas você pode montar sua grade. Se você cursa disciplinas de períodos ou turnos diferentes, monte sua grade pessoal.</p>
        <Link to="/horarios" className="btn sec sm" style={{ alignSelf: 'flex-start' }}>{g.disciplinas.length ? `Minha grade (${g.disciplinas.length} disciplinas)` : 'Montar minha grade'}</Link>
      </div>

      <h2 className="titulo-secao"><Accessibility size={18} /> Acessibilidade</h2>
      <div className="card">
        <label className="switch"><input type="checkbox" checked={p.rotaAcessivel} onChange={e => prefs.set({ rotaAcessivel: e.target.checked })} /> Preferir rotas acessíveis (sem escadas)</label>
      </div>

      <h2 className="titulo-secao">Mais</h2>
      <div className="card lista">
        <Link to="/admin" className="lista-item"><div className="ic"><ShieldCheck size={20} /></div><div className="txt"><strong>Área administrativa</strong><span>Coordenadores, setores e administradores</span></div><ChevronRight size={18} /></Link>
        <Link to="/calendario" className="lista-item"><div className="ic"><Info size={20} /></div><div className="txt"><strong>Calendário acadêmico</strong><span>Períodos e prazos</span></div><ChevronRight size={18} /></Link>
        <button className="lista-item" onClick={() => { favoritos.set({ itens: [] }); limparGrade(); prefs.set({ nome: '', cursoId: undefined, turmaId: undefined, rotaAcessivel: false }); toast('Dados locais apagados') }}>
          <div className="ic" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}><Trash2 size={20} /></div><div className="txt"><strong>Apagar meus dados deste dispositivo</strong><span>Preferências, grade e favoritos (LGPD)</span></div>
        </button>
      </div>
      <p className="xsmall muted mt-24" style={{ textAlign: 'center' }}>IFTO Aqui · v0.1 · Projeto de Extensão III – TSI · IFTO Campus Palmas</p>
    </div>
  )
}
