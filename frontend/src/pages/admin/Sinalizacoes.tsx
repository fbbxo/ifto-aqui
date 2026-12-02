import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Flag } from 'lucide-react'
import { api } from '../../api/cliente'
import { Erro, ListaSkel, Vazio } from '../../components/Estados'
import { data } from '../../lib/formato'

const STATUS = [['ABERTA', 'Aberta'], ['EM_ANALISE', 'Em análise'], ['RESOLVIDA', 'Resolvida'], ['DESCARTADA', 'Descartada']]

export default function Sinalizacoes() {
  const q = useQuery({ queryKey: ['sinalizacoes'], queryFn: api.admin.sinalizacoes })
  const qc = useQueryClient()
  const m = useMutation({ mutationFn: ({ id, s }: { id: number; s: string }) => api.admin.statusSinalizacao(id, s), onSuccess: () => qc.invalidateQueries({ queryKey: ['sinalizacoes'] }) })
  if (q.isLoading) return <ListaSkel />
  if (q.isError) return <Erro erro={q.error} />
  if (!q.data?.length) return <Vazio titulo="Nenhuma sinalização" icone={<Flag size={40} />}>Quando estudantes indicarem informações desatualizadas, elas aparecerão aqui.</Vazio>
  return (
    <div className="col-gap">
      {q.data.map(s => (
        <div key={s.id} className="card">
          <div className="row between wrap">
            <div className="row wrap" style={{ gap: 6 }}>
              <span className="badge neutro">{s.entidade}</span>
              {s.referencia && <b className="small">{s.referencia}</b>}
              {s.setor && <span className="badge azul">→ {s.setor.sigla}</span>}
            </div>
            <span className="xsmall muted">{data(s.criadoEm, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          <p className="mt-8">{s.mensagem}</p>
          {s.contato && <p className="small muted">Contato: {s.contato}</p>}
          <div className="row mt-12">
            <span className="small muted">Situação:</span>
            <select className="select" style={{ height: 36, width: 'auto' }} value={s.status} onChange={e => m.mutate({ id: s.id, s: e.target.value })}>
              {STATUS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
            </select>
          </div>
        </div>
      ))}
    </div>
  )
}
