import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RotateCcw } from 'lucide-react'
import { api } from '../../api/cliente'
import type { Eu, Versao } from '../../api/tipos'
import { Erro, ListaSkel } from '../../components/Estados'
import Modal from '../../components/Modal'
import { useToast } from '../../components/Toast'
import { data } from '../../lib/formato'

export default function Versoes({ eu }: { eu: Eu }) {
  const todos = useQuery({ queryKey: ['cursos'], queryFn: api.cursos, enabled: eu.perfil === 'ADMINISTRADOR' })
  const cursos = eu.perfil === 'ADMINISTRADOR' ? todos.data ?? [] : eu.cursos
  const [cursoId, setCursoId] = useState<number | undefined>(eu.cursos[0]?.id)
  const id = cursoId ?? cursos[0]?.id
  const q = useQuery({ queryKey: ['versoes', id], queryFn: () => api.admin.versoes(id!), enabled: !!id })
  const [alvo, setAlvo] = useState<Versao | null>(null)
  const qc = useQueryClient()
  const toast = useToast()
  const restaurar = useMutation({
    mutationFn: (v: Versao) => api.admin.restaurar(v.id),
    onSuccess: v => { toast(`Versão ${v.numero} restaurada`); setAlvo(null); qc.invalidateQueries() },
  })
  return (
    <>
      <label className="campo" style={{ maxWidth: 520 }}><span>Curso</span>
        <select className="select" value={id ?? ''} onChange={e => setCursoId(Number(e.target.value))}>
          {cursos.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </label>
      <div className="mt-16">
        {q.isLoading ? <ListaSkel /> : q.isError ? <Erro erro={q.error} /> : (
          <div className="tabela-wrap"><table className="tabela">
            <thead><tr><th>Versão</th><th>Origem</th><th>Aulas</th><th>Vigência</th><th>Situação</th><th></th></tr></thead>
            <tbody>{q.data?.map(v => (
              <tr key={v.id}>
                <td><b>v{v.numero}</b></td><td className="mono">{v.arquivo}</td><td>{v.aulas}</td>
                <td>{data(v.vigenciaInicio)}{v.vigenciaFim ? ` – ${data(v.vigenciaFim)}` : ' – atual'}</td>
                <td>{v.ativa ? <span className="badge"><span className="dot" />Ativa</span> : <span className="badge neutro">Histórico</span>}</td>
                <td style={{ textAlign: 'right' }}>{!v.ativa && <button className="btn xs sec" onClick={() => setAlvo(v)}><RotateCcw size={13} /> Restaurar</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      <Modal titulo="Restaurar versão" aberto={!!alvo} fechar={() => setAlvo(null)} rodape={<>
        <button className="btn ghost" onClick={() => setAlvo(null)}>Cancelar</button>
        <button className="btn" disabled={restaurar.isPending} onClick={() => alvo && restaurar.mutate(alvo)}>Restaurar v{alvo?.numero}</button>
      </>}>
        <p>A versão <b>v{alvo?.numero}</b> ({alvo?.aulas} aulas) voltará a ser exibida aos estudantes. A versão atual ficará no histórico.</p>
        {restaurar.isError && <p className="small mt-8" style={{ color: 'var(--danger)' }}>{(restaurar.error as Error).message}</p>}
      </Modal>
    </>
  )
}
