import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/cliente'
import { Erro, ListaSkel } from '../../components/Estados'
import { data } from '../../lib/formato'

const fmt = (j?: string) => { if (!j) return '—'; try { return JSON.stringify(JSON.parse(j), null, 1) } catch { return j } }

export default function Auditoria() {
  const q = useQuery({ queryKey: ['auditoria'], queryFn: api.admin.auditoria })
  if (q.isLoading) return <ListaSkel />
  if (q.isError) return <Erro erro={q.error} />
  return (
    <div className="tabela-wrap"><table className="tabela">
      <thead><tr><th>Data/hora</th><th>Usuário</th><th>Operação</th><th>Registro</th><th>Valor anterior</th><th>Novo valor</th></tr></thead>
      <tbody>{q.data?.map(a => (
        <tr key={a.id}>
          <td style={{ whiteSpace: 'nowrap' }}>{data(a.dataHora, { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td>
          <td>{a.usuario}</td><td><span className="badge neutro">{a.operacao}</span></td>
          <td className="mono">{a.entidade}{a.registroId ? ` #${a.registroId}` : ''}</td>
          <td><pre className="json">{fmt(a.valorAnterior)}</pre></td><td><pre className="json">{fmt(a.valorNovo)}</pre></td>
        </tr>
      ))}</tbody>
    </table></div>
  )
}
