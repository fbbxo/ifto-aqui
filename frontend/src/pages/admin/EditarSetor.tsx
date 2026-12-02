import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Save, Trash2 } from 'lucide-react'
import { api } from '../../api/cliente'
import type { Eu, HorarioAtendimento } from '../../api/tipos'
import { Erro, Skel } from '../../components/Estados'
import { useToast } from '../../components/Toast'
import { DIAS, data, hm } from '../../lib/formato'

export default function EditarSetor({ eu }: { eu: Eu }) {
  const todos = useQuery({ queryKey: ['setores'], queryFn: api.setores, enabled: eu.perfil === 'ADMINISTRADOR' })
  const opcoes = eu.perfil === 'ADMINISTRADOR' ? (todos.data ?? []).map(s => ({ sigla: s.sigla, nome: s.nome })) : eu.setores
  const [sigla, setSigla] = useState(eu.setores[0]?.sigla)
  const atual = sigla ?? opcoes[0]?.sigla
  const q = useQuery({ queryKey: ['setor', atual], queryFn: () => api.setor(atual!), enabled: !!atual })
  const [form, setForm] = useState({ descricao: '', email: '', telefone: '', pagina: '' })
  const [horarios, setHorarios] = useState<HorarioAtendimento[]>([])
  const qc = useQueryClient()
  const toast = useToast()
  useEffect(() => {
    if (q.data) {
      setForm({ descricao: q.data.descricao ?? '', email: q.data.email ?? '', telefone: q.data.telefone ?? '', pagina: q.data.pagina ?? '' })
      setHorarios(q.data.horarios.map(h => ({ ...h, inicio: hm(h.inicio), fim: hm(h.fim) })))
    }
  }, [q.data])
  const salvar = useMutation({
    mutationFn: () => api.admin.atualizarSetor(atual!, { ...form, horarios }),
    onSuccess: () => { toast('Informações do setor atualizadas'); qc.invalidateQueries({ queryKey: ['setor'] }); qc.invalidateQueries({ queryKey: ['setores'] }) },
  })
  const set = (i: number, p: Partial<HorarioAtendimento>) => setHorarios(h => h.map((x, j) => (j === i ? { ...x, ...p } : x)))

  if (!opcoes.length) return <p className="muted">Nenhum setor vinculado ao seu usuário.</p>
  return (
    <div style={{ maxWidth: 760 }}>
      <label className="campo"><span>Setor</span>
        <select className="select" value={atual} onChange={e => setSigla(e.target.value)}>
          {opcoes.map(s => <option key={s.sigla} value={s.sigla}>{s.nome}</option>)}
        </select>
      </label>
      {q.isLoading ? <Skel h={300} r={14} /> : q.isError ? <Erro erro={q.error} /> : (
        <form className="card mt-16 col-gap" onSubmit={e => { e.preventDefault(); salvar.mutate() }}>
          <label className="campo"><span>Descrição</span><textarea className="textarea" value={form.descricao} onChange={e => setForm({ ...form, descricao: e.target.value })} /></label>
          <div className="grid c2-md">
            <label className="campo"><span>E-mail</span><input className="input" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
            <label className="campo"><span>Telefone</span><input className="input" value={form.telefone} onChange={e => setForm({ ...form, telefone: e.target.value })} /></label>
          </div>
          <label className="campo"><span>Página institucional</span><input className="input" value={form.pagina} onChange={e => setForm({ ...form, pagina: e.target.value })} /></label>
          <div>
            <div className="row between"><b>Horários de atendimento</b>
              <button type="button" className="btn xs sec" onClick={() => setHorarios(h => [...h, { diaSemana: 1, inicio: '08:00', fim: '12:00' }])}><Plus size={13} /> Adicionar</button></div>
            <div className="col-gap mt-12" style={{ gap: 8 }}>
              {horarios.map((h, i) => (
                <div key={i} className="row">
                  <select className="select" style={{ height: 40 }} value={h.diaSemana} onChange={e => set(i, { diaSemana: Number(e.target.value) })}>
                    {[1, 2, 3, 4, 5, 6, 7].map(d => <option key={d} value={d}>{DIAS[d]}</option>)}
                  </select>
                  <input className="input" style={{ height: 40, width: 120 }} type="time" value={h.inicio} onChange={e => set(i, { inicio: e.target.value })} />
                  <input className="input" style={{ height: 40, width: 120 }} type="time" value={h.fim} onChange={e => set(i, { fim: e.target.value })} />
                  <button type="button" className="icon-btn" aria-label="Remover horário" onClick={() => setHorarios(x => x.filter((_, j) => j !== i))}><Trash2 size={17} /></button>
                </div>
              ))}
            </div>
          </div>
          {salvar.isError && <p className="small" style={{ color: 'var(--danger)' }}>{(salvar.error as Error).message}</p>}
          <div className="row between wrap">
            <span className="xsmall muted">Última atualização: {data(q.data?.atualizadoEm, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })} · alterações ficam registradas na auditoria</span>
            <button className="btn" disabled={salvar.isPending}><Save size={16} /> Salvar</button>
          </div>
        </form>
      )}
    </div>
  )
}
