import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../api/cliente'
import { GESTAO } from './rotas'
import type { Eu } from '../../api/tipos'
import { Erro, Skel } from '../../components/Estados'
import { data } from '../../lib/formato'

export default function Painel({ eu }: { eu: Eu }) {
  const est = useQuery({ queryKey: ['estatisticas'], queryFn: api.admin.estatisticas })
  const imps = useQuery({ queryKey: ['importacoes'], queryFn: api.admin.importacoes, enabled: eu.perfil === 'ADMINISTRADOR' || eu.perfil === 'COORDENADOR' })
  if (est.isLoading) return <Skel h={240} r={14} />
  if (est.isError) return <Erro erro={est.error} />
  const e = est.data!
  const max = Math.max(1, ...e.termosMaisBuscados.map(t => t.total))
  return (
    <>
      <div className="grid c2 c4-lg">
        <div className="card stat verde"><b>{e.pesquisas}</b><span>Pesquisas realizadas</span></div>
        <div className="card stat ambar"><b>{e.pesquisasSemResultado}</b><span>Pesquisas sem resultado</span></div>
        <div className="card stat azul"><b>{e.procedimentosMaisAcessados.reduce((s, x) => s + x.total, 0)}</b><span>Acessos a procedimentos</span></div>
        <Link to={`${GESTAO}/sinalizacoes`} className="card stat vermelho card-link"><b>{e.sinalizacoesAbertas}</b><span>Sinalizações abertas</span></Link>
      </div>
      <div className="grid c2-md mt-16">
        <div className="card">
          <h3>Termos mais buscados</h3>
          {e.termosMaisBuscados.length === 0 && <p className="small muted">Ainda não há pesquisas.</p>}
          {e.termosMaisBuscados.map(t => (
            <div key={t.termo} className="mt-8">
              <div className="row between small"><span>{t.termo}</span><b>{t.total}</b></div>
              <div style={{ height: 6, borderRadius: 6, background: 'var(--line-2)', marginTop: 4 }}><div style={{ width: `${(t.total / max) * 100}%`, height: '100%', borderRadius: 6, background: 'var(--brand-600)' }} /></div>
            </div>
          ))}
        </div>
        <div className="card">
          <h3>Buscas sem resultado <span className="muted xsmall">(oportunidades de conteúdo)</span></h3>
          {e.buscasSemResultado.length === 0 && <p className="small muted">Nenhuma até agora. 🎉</p>}
          {e.buscasSemResultado.map(t => <div key={t.termo} className="row between small mt-8"><span>“{t.termo}”</span><span className="badge ambar">{t.total}×</span></div>)}
          <h3 className="mt-16">Procedimentos mais acessados</h3>
          {e.procedimentosMaisAcessados.map(t => <div key={t.termo} className="row between small mt-8"><span>{t.termo}</span><b>{t.total}</b></div>)}
        </div>
      </div>
      {imps.data && imps.data.length > 0 && (
        <>
          <h2 className="titulo-secao">Últimas importações de horário</h2>
          <div className="tabela-wrap"><table className="tabela">
            <thead><tr><th>Data</th><th>Curso</th><th>Arquivo</th><th>Registros</th><th>Responsável</th><th>Situação</th></tr></thead>
            <tbody>{imps.data.slice(0, 8).map(i => (
              <tr key={i.id}><td>{data(i.data, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td>{i.curso}</td><td className="mono">{i.arquivo}</td><td>{i.registros}</td><td>{i.usuario}</td>
                <td><span className={`badge ${i.status === 'PUBLICADA' ? '' : i.status === 'PREVIA' ? 'azul' : i.status === 'REJEITADA' ? 'vermelho' : 'neutro'}`}>{i.status}</span></td></tr>
            ))}</tbody>
          </table></div>
        </>
      )}
    </>
  )
}
