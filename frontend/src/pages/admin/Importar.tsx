import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertOctagon, AlertTriangle, CheckCircle2, Download, FileSpreadsheet, GitCompareArrows, UploadCloud, XCircle } from 'lucide-react'
import { api } from '../../api/cliente'
import { GESTAO } from './rotas'
import type { Eu, Previa } from '../../api/tipos'
import Modal from '../../components/Modal'
import { useToast } from '../../components/Toast'
import { DIAS_CURTOS } from '../../lib/formato'

export default function Importar({ eu }: { eu: Eu }) {
  const admin = eu.perfil === 'ADMINISTRADOR'
  const todos = useQuery({ queryKey: ['cursos'], queryFn: api.cursos, enabled: admin })
  // Admin: arquivo geral (todos os cursos) ou um curso. Coordenador: somente os próprios cursos.
  const cursos = admin ? todos.data ?? [] : eu.cursos
  const [selecao, setSelecao] = useState<string>(admin ? 'geral' : String(eu.cursos[0]?.id ?? ''))
  const geral = admin && selecao === 'geral'
  const curso = geral ? undefined : cursos.find(c => String(c.id) === selecao) ?? (admin ? undefined : cursos[0])
  const alvoId: number | null = geral ? null : curso?.id ?? null
  const [previa, setPrevia] = useState<Previa | null>(null)
  const [sobre, setSobre] = useState(false)
  const [confirmar, setConfirmar] = useState(false)
  const [aba, setAba] = useState<'MUDANCAS' | 'TODAS'>('MUDANCAS')
  const input = useRef<HTMLInputElement>(null)
  const toast = useToast()
  const qc = useQueryClient()

  const envio = useMutation({ mutationFn: (f: File) => api.admin.enviarPlanilha(alvoId, f), onSuccess: setPrevia })
  const publicar = useMutation({
    mutationFn: () => api.admin.publicar(previa!.importacaoId),
    onSuccess: vs => { toast(`Horário publicado! ${vs.length} nova(s) versão(ões) ativa(s).`); setPrevia(null); setConfirmar(false); qc.invalidateQueries() },
  })
  const descartar = useMutation({ mutationFn: () => api.admin.descartar(previa!.importacaoId), onSuccess: () => { setPrevia(null); toast('Importação descartada') } })

  const baixarModelo = async () => {
    const blob = await api.admin.exportarCsv(alvoId)
    const url = URL.createObjectURL(blob); const a = document.createElement('a')
    a.href = url; a.download = geral ? 'horario-geral.csv' : `horario-${curso!.sigla}.csv`; a.click(); URL.revokeObjectURL(url)
  }
  const escolher = (f?: File | null) => { if (f && (geral || curso)) { setPrevia(null); envio.mutate(f) } }

  const difs = useMemo(() => (previa?.diferencas ?? []).filter(d => aba === 'TODAS' || d.tipo !== 'SEM_ALTERACAO'), [previa, aba])

  if (!admin && cursos.length === 0) return <div className="info-box">Seu usuário não está vinculado a nenhum curso.</div>

  return (
    <>
      <div className="info-box small"><GitCompareArrows size={20} />
        <div><b>Fluxo seguro de publicação:</b> envio → validação → prévia das diferenças → confirmação → nova versão. Nada é alterado para os estudantes até você confirmar, e é possível <Link to={`${GESTAO}/versoes`}>restaurar versões anteriores</Link>.</div>
      </div>

      <div className="grid c2-md mt-16" style={{ alignItems: 'end' }}>
        <label className="campo"><span>{admin ? 'Arquivo de' : 'Curso'}</span>
          <select className="select" value={selecao} onChange={e => { setSelecao(e.target.value); setPrevia(null) }}>
            {admin && <option value="geral">Todos os cursos (arquivo geral)</option>}
            {admin && <option value="" disabled>──────────</option>}
            {cursos.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        <div className="row wrap">
          <button className="btn ghost" onClick={baixarModelo} disabled={!geral && !curso}><Download size={16} /> {geral ? 'Baixar horário atual de todos os cursos (modelo)' : 'Baixar horário atual (modelo CSV)'}</button>
        </div>
      </div>

      <div className={`dropzone mt-16 ${sobre ? 'sobre' : ''}`} role="button" tabIndex={0}
        onClick={() => input.current?.click()} onKeyDown={e => e.key === 'Enter' && input.current?.click()}
        onDragOver={e => { e.preventDefault(); setSobre(true) }} onDragLeave={() => setSobre(false)}
        onDrop={e => { e.preventDefault(); setSobre(false); escolher(e.dataTransfer.files[0]) }}>
        <UploadCloud size={40} />
        <b>{envio.isPending ? 'Processando planilha…' : 'Arraste a planilha aqui ou clique para selecionar'}</b>
        <p className="small muted">Formatos aceitos: <b>.xlsx</b> ou <b>.csv</b> (até 5 MB). Colunas: {geral && <b>curso, </b>}turma, dia, inicio, fim, componente, professor, local.</p>
        <input ref={input} type="file" accept=".xlsx,.xls,.csv" hidden onChange={e => { escolher(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      {geral && (
        <p className="xsmall muted mt-8">No arquivo geral, a coluna <b>curso</b> leva a sigla (INF, EDI, TSI, ECV…). Cada curso presente no arquivo ganha uma nova versão; cursos que não aparecem no arquivo não são alterados.</p>
      )}
      {envio.isError && <div className="erro-box mt-12"><XCircle size={20} /><div><b>Não foi possível processar</b><p>{(envio.error as Error).message}</p></div></div>}

      {previa && (
        <section className="mt-24">
          <div className="row between wrap">
            <h2 style={{ fontSize: 18 }}><FileSpreadsheet size={18} style={{ display: 'inline', verticalAlign: '-3px' }} /> Prévia: <span className="mono">{previa.arquivo}</span></h2>
            {previa.podePublicar
              ? <span className="badge"><CheckCircle2 size={14} /> Pronta para publicar</span>
              : <span className="badge vermelho"><XCircle size={14} /> Publicação bloqueada</span>}
          </div>

          {previa.geral && (
            <div className="row wrap mt-8" style={{ gap: 6 }}>
              <span className="small muted">Cursos que receberão nova versão:</span>
              {previa.cursosAfetados.map(c => <span key={c} className="badge azul">{c}</span>)}
            </div>
          )}
          <div className="grid c2 c4-lg mt-12">
            <div className="card stat verde"><b>{previa.resumo.total}</b><span>aulas identificadas</span></div>
            <div className="card stat"><b>{previa.resumo.semAlteracao}</b><span>sem alteração</span></div>
            <div className="card stat ambar"><b>{previa.resumo.modificados}</b><span>aulas modificadas</span></div>
            <div className="card stat azul"><b>{previa.resumo.novos}</b><span>aulas novas</span></div>
            <div className="card stat vermelho"><b>{previa.resumo.removidos}</b><span>aulas removidas</span></div>
            <div className="card stat roxo"><b>{previa.resumo.salasAlteradas}</b><span>salas alteradas</span></div>
            <div className="card stat"><b>{previa.resumo.horariosAlterados} / {previa.resumo.professoresAlterados}</b><span>horários / professores alterados</span></div>
            <div className="card stat"><b>{previa.resumo.novosComponentes} / {previa.resumo.novosProfessores}</b><span>novos componentes / professores</span></div>
          </div>

          {previa.problemas.length > 0 && (
            <div className="card mt-16">
              <h3>Inconsistências e conflitos
                {previa.resumo.erros > 0 && <span className="badge vermelho">{previa.resumo.erros} erro(s)</span>}
                {previa.resumo.conflitos > 0 && <span className="badge roxo">{previa.resumo.conflitos} conflito(s)</span>}
                {previa.resumo.alertas > 0 && <span className="badge ambar">{previa.resumo.alertas} alerta(s)</span>}
              </h3>
              <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                {[...previa.problemas].sort((a, b) => ['ERRO', 'CONFLITO', 'ALERTA'].indexOf(a.nivel) - ['ERRO', 'CONFLITO', 'ALERTA'].indexOf(b.nivel) || a.linha - b.linha).map((p, i) => (
                  <div key={i} className={`problema ${p.nivel}`}>
                    {p.nivel === 'ERRO' ? <XCircle size={18} /> : p.nivel === 'CONFLITO' ? <AlertOctagon size={18} /> : <AlertTriangle size={18} />}
                    <div><b>Linha {p.linha}</b> · {p.mensagem}</div>
                  </div>
                ))}
              </div>
              {!previa.podePublicar && <p className="small mt-12" style={{ color: 'var(--danger)' }}>Corrija os erros e conflitos na planilha e envie novamente. Alertas não impedem a publicação.</p>}
            </div>
          )}

          <div className="row between wrap mt-24">
            <h3 style={{ fontSize: 16 }}>Diferenças em relação ao horário vigente</h3>
            <div className="segmented">
              <button className={aba === 'MUDANCAS' ? 'on' : ''} onClick={() => setAba('MUDANCAS')}>Somente mudanças</button>
              <button className={aba === 'TODAS' ? 'on' : ''} onClick={() => setAba('TODAS')}>Todas</button>
            </div>
          </div>
          <div className="tabela-wrap mt-12">
            <table className="tabela">
              <thead><tr><th>Tipo</th>{previa.geral && <th>Curso</th>}<th>Turma</th><th>Dia</th><th>Início</th><th>Antes</th><th>Depois</th></tr></thead>
              <tbody>
                {difs.map((d, i) => (
                  <tr key={i} className={d.tipo}>
                    <td><span className={`badge ${d.tipo === 'NOVO' ? '' : d.tipo === 'MODIFICADO' ? 'ambar' : d.tipo === 'REMOVIDO' ? 'vermelho' : 'neutro'}`}>{d.tipo.replace('_', ' ').toLowerCase()}</span>
                      {d.campos.length > 0 && <div className="xsmall muted mt-8">{d.campos.join(', ')}</div>}</td>
                    {previa.geral && <td><b>{d.curso}</b></td>}<td>{d.turma}</td><td>{DIAS_CURTOS[d.diaSemana]}</td><td>{d.inicio}</td>
                    <td className="antes">{d.antes ?? '—'}</td><td className="depois">{d.depois ?? '—'}</td>
                  </tr>
                ))}
                {difs.length === 0 && <tr><td colSpan={previa.geral ? 7 : 6} className="muted">Nenhuma diferença – a planilha é igual ao horário vigente.</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="row mt-16" style={{ justifyContent: 'flex-end' }}>
            {previa.status === 'PREVIA' && <button className="btn ghost" onClick={() => descartar.mutate()} disabled={descartar.isPending}>Descartar</button>}
            <button className="btn" disabled={!previa.podePublicar} onClick={() => setConfirmar(true)}><CheckCircle2 size={17} /> Publicar novo horário</button>
          </div>
        </section>
      )}

      <Modal titulo="Confirmar publicação" aberto={confirmar} fechar={() => setConfirmar(false)} rodape={<>
        <button className="btn ghost" onClick={() => setConfirmar(false)}>Cancelar</button>
        <button className="btn" onClick={() => publicar.mutate()} disabled={publicar.isPending}>{publicar.isPending ? 'Publicando…' : 'Confirmar e publicar'}</button>
      </>}>
        {previa?.geral
          ? <p>Será criada uma <b>nova versão para cada curso</b> do arquivo (<b>{previa.cursosAfetados.join(', ')}</b>), com {previa.resumo.total} aulas no total, exibidas imediatamente aos estudantes. Cursos que não estão no arquivo não mudam.</p>
          : <p>Será criada uma <b>nova versão</b> do horário de <b>{previa?.curso}</b> com {previa?.resumo.total} aulas, que passará a ser exibida imediatamente aos estudantes.</p>}
        <p className="small muted mt-8">{previa?.resumo.modificados} modificadas · {previa?.resumo.novos} novas · {previa?.resumo.removidos} removidas. A versão atual ficará no histórico e poderá ser restaurada em Versões.</p>
        {publicar.isError && <p className="small mt-8" style={{ color: 'var(--danger)' }}>{(publicar.error as Error).message}</p>}
      </Modal>
    </>
  )
}
