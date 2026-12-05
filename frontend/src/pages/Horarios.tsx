import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CalendarPlus, CalendarX2, Check, Clock, Info, Moon, Navigation, Plus, Sun, Sunrise, Trash2 } from 'lucide-react'
import { api } from '../api/cliente'
import type { Aula, Curso, ProximaAula } from '../api/tipos'
import TopBar from '../components/TopBar'
import { Erro, ListaSkel, Skel, Vazio } from '../components/Estados'
import { useToast } from '../components/Toast'
import { DIAS_CURTOS, diaSemanaHoje, hm, horas, semanaAtual, turnoDe, type Turno } from '../lib/formato'
import { adicionarDisciplinas, chaveDisciplina, grade, limparGrade, prefs, removerDisciplina, useNaGrade } from '../lib/store'
import { useMedia } from '../lib/useMedia'

const ICONE_TURNO: Record<Turno, React.ReactNode> = {
  Manhã: <Sunrise size={14} />, Tarde: <Sun size={14} />, Noite: <Moon size={14} />,
}

/** Uma entrada por disciplina (componente) da turma, com seus dias e horários. */
function agruparDisciplinas(aulas: Aula[]) {
  const m = new Map<string, { codigo: string; componente: string; professor: string; turmaId: number; turma: string; aulas: Aula[] }>()
  for (const a of aulas) {
    const d = m.get(a.componenteCodigo) ?? { codigo: a.componenteCodigo, componente: a.componente, professor: a.professor, turmaId: a.turmaId, turma: a.turma, aulas: [] }
    d.aulas.push(a); m.set(a.componenteCodigo, d)
  }
  return [...m.values()].sort((a, b) => a.componente.localeCompare(b.componente, 'pt-BR'))
}

export default function Horarios() {
  const p = prefs.use()
  const g = grade.use()
  const [aba, setAba] = useState<'grade' | 'todas'>('grade')
  const [turmaParaAdicionar, setTurmaParaAdicionar] = useState<number | undefined>(undefined)
  const cursos = useQuery({ queryKey: ['cursos'], queryFn: api.cursos })
  const meuCurso = cursos.data?.find(c => c.id === p.cursoId)

  return (
    <div className="page">
      <TopBar titulo="Horários" />
      <div className="row wrap between">
        <div className="segmented" role="tablist">
          <button role="tab" aria-selected={aba === 'grade'} className={aba === 'grade' ? 'on' : ''} onClick={() => setAba('grade')}>
            Minha grade{g.disciplinas.length > 0 && ` (${g.disciplinas.length})`}
          </button>
          <button role="tab" aria-selected={aba === 'todas'} className={aba === 'todas' ? 'on' : ''} onClick={() => setAba('todas')}>Todas as turmas</button>
        </div>
      </div>

      {cursos.isLoading ? <div className="mt-16"><ListaSkel n={3} /></div> : cursos.isError ? <div className="mt-16"><Erro erro={cursos.error} /></div>
        : aba === 'grade'
          ? <MinhaGrade meuCurso={meuCurso} cursos={cursos.data ?? []} turmaInicial={turmaParaAdicionar} />
          : <TodasAsTurmas cursos={cursos.data ?? []} meuCurso={meuCurso}
              irParaGrade={t => { setTurmaParaAdicionar(t); setAba('grade') }} />}
    </div>
  )
}

// ======================================================================= MINHA GRADE

function MinhaGrade({ meuCurso, cursos, turmaInicial }: { meuCurso?: Curso; cursos: Curso[]; turmaInicial?: number }) {
  const p = prefs.use()
  const g = grade.use()
  const largo = useMedia('(min-width: 1100px)')
  const toast = useToast()
  const itens = g.disciplinas.map(chaveDisciplina)
  const outroCurso = g.disciplinas.length > 0 && g.cursoId !== undefined && g.cursoId !== p.cursoId
  const q = useQuery({
    queryKey: ['grade-pessoal', itens], queryFn: () => api.gradePessoal(itens),
    enabled: itens.length > 0 && !outroCurso, refetchInterval: 60_000, placeholderData: prev => prev,
  })
  const [montando, setMontando] = useState(false)
  useEffect(() => { if (turmaInicial) setMontando(true) }, [turmaInicial])

  if (!meuCurso) {
    return (
      <div className="card mt-16 col-gap">
        <div><b>Qual é o seu curso?</b><p className="small muted">Sua grade só pode ter disciplinas do seu curso, de qualquer período ou turno.</p></div>
        <select className="select" value="" onChange={e => { const c = cursos.find(x => x.id === Number(e.target.value)); prefs.set({ cursoId: c?.id, turmaId: c?.turmas[0]?.id }) }}>
          <option value="" disabled>Selecione o curso</option>
          {cursos.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </div>
    )
  }

  if (outroCurso) {
    return (
      <div className="erro-box mt-16"><AlertTriangle size={20} />
        <div className="grow"><b>Sua grade é de outro curso</b>
          <p>Você trocou de curso no Perfil. Limpe a grade para montar uma nova com disciplinas de {meuCurso.nome}.</p>
          <button className="btn sm mt-8" onClick={limparGrade}>Limpar grade</button></div>
      </div>
    )
  }

  const dados = q.data
  const vazia = g.disciplinas.length === 0
  const choqueIds = new Set((dados?.choques ?? []).flatMap(c => [c.aulaA, c.aulaB]))
  const turmaRef = meuCurso.turmas.find(t => t.id === p.turmaId)

  return (
    <>
      <div className="card mt-16 row wrap between">
        <div className="grow">
          <span className="xsmall muted">Meu curso</span>
          <p className="forte">{meuCurso.nome}</p>
        </div>
        <Link to="/perfil" className="btn ghost sm">Trocar</Link>
      </div>

      {vazia ? (
        <div className="card mt-16" style={{ textAlign: 'center', padding: '28px 20px' }}>
          <CalendarPlus size={40} color="var(--brand-600)" style={{ margin: '0 auto 10px' }} />
          <b>Monte sua grade de aulas</b>
          <p className="small muted mt-8">Escolha as disciplinas que você cursa neste semestre, mesmo que sejam de períodos ou turnos diferentes.</p>
          <div className="row wrap mt-16" style={{ justifyContent: 'center' }}>
            {turmaRef && <AdicionarTurmaInteira turmaId={turmaRef.id} turmaNome={turmaRef.nome} cursoId={meuCurso.id} primario />}
            <button className={`btn ${turmaRef ? 'ghost' : ''}`} onClick={() => setMontando(true)}><Plus size={16} /> Escolher disciplinas</button>
          </div>
        </div>
      ) : q.isLoading && !dados ? <div className="mt-16"><ListaSkel n={3} h={100} /></div>
        : q.isError ? <div className="mt-16"><Erro erro={q.error} tentar={() => q.refetch()} /></div>
        : dados && (
          <>
            <div className="grid c2 c4-lg mt-16">
              <div className="card stat verde"><b>{horas(dados.minutosPorSemana)}</b><span>de aula por semana</span></div>
              <div className="card stat azul"><b>{dados.disciplinas.length}</b><span>disciplina(s)</span></div>
              <div className="card stat roxo"><b>{new Set(dados.disciplinas.map(d => d.turno)).size}</b><span>turno(s): {[...new Set(dados.aulas.map(a => turnoDe(a.inicio)))].join(', ') || '—'}</span></div>
              <div className={`card stat ${dados.choques.length ? 'vermelho' : ''}`}><b>{dados.choques.length}</b><span>choque(s) de horário</span></div>
            </div>

            {dados.choques.length > 0 && (
              <div className="erro-box mt-12"><AlertTriangle size={20} />
                <div><b>Atenção: aulas no mesmo horário</b>
                  {dados.choques.map((c, i) => <p key={i} className="small">{DIAS_CURTOS[c.diaSemana]} · {c.descricao}</p>)}
                  <p className="xsmall mt-8">{meuCurso.nivelEnsino === 'GRADUACAO'
                    ? 'A ODP da Graduação veda a matrícula em componentes curriculares com horários em colisão (Art. 78, §4º). Procure a Coordenação do Curso.'
                    : 'Confirme com a Coordenação do Curso se essa combinação é permitida.'}</p></div>
              </div>
            )}

            <SemanaOuDias aulas={dados.aulas} proxima={dados.proxima} largo={largo} choqueIds={choqueIds} mostrarTurma />

            <h2 className="titulo-secao">Minhas disciplinas</h2>
            <div className="card lista">
              {dados.disciplinas.map(d => (
                <div key={`${d.turmaId}:${d.componenteCodigo}`} className="lista-item" style={{ cursor: 'default' }}>
                  <div className="ic" style={d.encontrada ? undefined : { background: 'var(--danger-bg)', color: 'var(--danger)' }}>
                    {d.encontrada ? <Clock size={19} /> : <AlertTriangle size={19} />}
                  </div>
                  <div className="txt">
                    <strong>{d.encontrada ? d.componente : (g.disciplinas.find(x => x.turmaId === d.turmaId && x.codigo === d.componenteCodigo)?.componente ?? d.componente)}</strong>
                    <span>{d.encontrada
                      ? `${d.turma} · ${d.turno ? d.turno.toLowerCase() : ''} · ${d.aulasPorSemana} aula(s) · ${horas(d.minutosPorSemana)}/semana`
                      : 'Não encontrada no horário vigente – a coordenação pode ter alterado a grade.'}</span>
                  </div>
                  <button className="icon-btn" aria-label={`Remover ${d.componente}`}
                    onClick={() => { removerDisciplina(d.turmaId, d.componenteCodigo); toast('Disciplina removida da sua grade') }}><Trash2 size={17} /></button>
                </div>
              ))}
            </div>
            <div className="row wrap mt-12">
              <button className="btn sec sm" onClick={() => setMontando(m => !m)}><Plus size={15} /> {montando ? 'Fechar' : 'Adicionar disciplinas'}</button>
              <button className="btn ghost sm" onClick={() => { if (window.confirm('Remover todas as disciplinas da sua grade?')) { limparGrade(); toast('Grade limpa') } }}>Limpar grade</button>
            </div>
          </>
        )}

      {montando && <Montar curso={meuCurso} turmaInicial={turmaInicial ?? p.turmaId} />}
    </>
  )
}

function AdicionarTurmaInteira({ turmaId, turmaNome, cursoId, primario }: { turmaId: number; turmaNome: string; cursoId: number; primario?: boolean }) {
  const toast = useToast()
  const [carregando, setCarregando] = useState(false)
  return (
    <button className={`btn ${primario ? '' : 'sec sm'}`} disabled={carregando} onClick={async () => {
      setCarregando(true)
      try {
        const gr = await api.grade(turmaId)
        const ds = agruparDisciplinas(gr.aulas).map(d => ({ turmaId, codigo: d.codigo, componente: d.componente, turma: turmaNome }))
        adicionarDisciplinas(ds, cursoId)
        toast(`${ds.length} disciplina(s) do ${turmaNome} adicionadas`)
      } catch (e) { toast((e as Error).message) } finally { setCarregando(false) }
    }}><CalendarPlus size={16} /> Adicionar todas do {turmaNome}</button>
  )
}

/** Painel para escolher disciplinas de qualquer turma do meu curso. */
function Montar({ curso, turmaInicial }: { curso: Curso; turmaInicial?: number }) {
  const [turmaId, setTurmaId] = useState<number | undefined>(
    curso.turmas.some(t => t.id === turmaInicial) ? turmaInicial : curso.turmas[0]?.id)
  const q = useQuery({ queryKey: ['grade', turmaId], queryFn: () => api.grade(turmaId!), enabled: !!turmaId })
  const turma = curso.turmas.find(t => t.id === turmaId)
  const disciplinas = useMemo(() => agruparDisciplinas(q.data?.aulas ?? []), [q.data])
  return (
    <section className="card mt-16" aria-label="Adicionar disciplinas">
      <h3><CalendarPlus size={18} /> Adicionar disciplinas</h3>
      <p className="small muted">Escolha a turma (período/turno) e marque as disciplinas que você cursa. Você pode combinar turmas diferentes do seu curso.</p>
      <div className="row wrap mt-12" style={{ alignItems: 'flex-end' }}>
        <label className="campo grow" style={{ minWidth: 220 }}><span>Turma de {curso.sigla}</span>
          <select className="select" value={turmaId ?? ''} onChange={e => setTurmaId(Number(e.target.value))}>
            {curso.turmas.map(t => <option key={t.id} value={t.id}>{t.nome} · {t.turno.toLowerCase()}</option>)}
          </select>
        </label>
        {turma && <AdicionarTurmaInteira turmaId={turma.id} turmaNome={turma.nome} cursoId={curso.id} />}
      </div>
      <div className="mt-12">
        {q.isLoading ? <Skel h={160} /> : q.isError ? <Erro erro={q.error} /> : disciplinas.length === 0 ? <p className="small muted">Nenhuma aula cadastrada para esta turma.</p> : (
          <div className="lista" style={{ border: '1px solid var(--line)', borderRadius: 12, overflow: 'hidden' }}>
            {disciplinas.map(d => <LinhaDisciplina key={d.codigo} d={d} cursoId={curso.id} />)}
          </div>
        )}
      </div>
    </section>
  )
}

function LinhaDisciplina({ d, cursoId }: { d: ReturnType<typeof agruparDisciplinas>[number]; cursoId: number }) {
  const na = useNaGrade(d.turmaId, d.codigo)
  const toast = useToast()
  return (
    <div className="lista-item" style={{ cursor: 'default' }}>
      <div className="txt">
        <strong>{d.componente}</strong>
        <span>Prof. {d.professor} · {d.aulas.map(a => `${DIAS_CURTOS[a.diaSemana]} ${hm(a.inicio)}`).join(', ')}</span>
      </div>
      <button className={`btn xs ${na.ativo ? '' : 'sec'}`} aria-pressed={na.ativo}
        onClick={() => { na.alternar({ turmaId: d.turmaId, codigo: d.codigo, componente: d.componente, turma: d.turma }, cursoId); toast(na.ativo ? 'Removida da sua grade' : `${d.componente} adicionada à sua grade`) }}>
        {na.ativo ? <><Check size={13} /> Na minha grade</> : <><Plus size={13} /> Adicionar</>}
      </button>
    </div>
  )
}

// ======================================================================= TODAS AS TURMAS (consulta)

function TodasAsTurmas({ cursos, meuCurso, irParaGrade }: { cursos: Curso[]; meuCurso?: Curso; irParaGrade: (turmaId: number) => void }) {
  const p = prefs.use()
  const [cursoId, setCursoId] = useState<number | undefined>(p.cursoId ?? cursos[0]?.id)
  const curso = cursos.find(c => c.id === cursoId)
  const [turmaId, setTurmaId] = useState<number | undefined>(curso?.turmas[0]?.id)
  useEffect(() => { if (curso && !curso.turmas.some(t => t.id === turmaId)) setTurmaId(curso.turmas[0]?.id) }, [curso, turmaId])
  const largo = useMedia('(min-width: 1100px)')
  const q = useQuery({ queryKey: ['grade', turmaId], queryFn: () => api.grade(turmaId!), enabled: !!turmaId })
  const proxima = useQuery({ queryKey: ['proxima', turmaId], queryFn: () => api.proximaAula(turmaId!), enabled: !!turmaId })
  const doMeuCurso = !!meuCurso && curso?.id === meuCurso.id

  return (
    <>
      <div className="card filtros-card mt-16" style={{ maxWidth: largo ? 760 : undefined }}>
        <div className={largo ? 'grid c2' : ''}>
          <label className="campo"><span>Curso</span>
            <select className="select" value={cursoId ?? ''} onChange={e => setCursoId(Number(e.target.value))}>
              {cursos.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
          <label className="campo" style={largo ? { borderTop: 0 } : undefined}><span>Turma</span>
            <select className="select" value={turmaId ?? ''} onChange={e => setTurmaId(Number(e.target.value))}>
              {curso?.turmas.map(t => <option key={t.id} value={t.id}>{t.nome} · {t.turno.toLowerCase()}</option>)}
            </select>
          </label>
        </div>
      </div>

      {turmaId && (doMeuCurso ? (
        <div className="info-box small mt-12"><Info size={18} />
          <div className="grow">Esta turma é do seu curso. Você pode adicionar as disciplinas dela à sua grade.
            <div className="mt-8"><button className="btn xs" onClick={() => irParaGrade(turmaId)}><CalendarPlus size={13} /> Adicionar à minha grade</button></div></div>
        </div>
      ) : (
        <p className="xsmall muted mt-12"><Info size={13} style={{ display: 'inline', verticalAlign: '-2px' }} /> Somente consulta. Disciplinas de outros cursos não podem ser adicionadas à sua grade.</p>
      ))}

      {!turmaId ? <Vazio titulo="Selecione a turma" icone={<CalendarX2 size={40} />} />
        : q.isLoading ? <div className="mt-16"><ListaSkel n={4} h={110} /></div>
        : q.isError ? <div className="mt-16"><Erro erro={q.error} tentar={() => q.refetch()} /></div>
        : <SemanaOuDias aulas={q.data?.aulas ?? []} proxima={proxima.data} largo={largo} />}
      {q.data?.versao && <p className="xsmall muted mt-12">Grade vigente · versão {q.data.versao}</p>}
    </>
  )
}

// ======================================================================= VISUALIZAÇÃO

function SemanaOuDias({ aulas, proxima, largo, choqueIds, mostrarTurma }:
  { aulas: Aula[]; proxima?: ProximaAula | null; largo: boolean; choqueIds?: Set<number>; mostrarTurma?: boolean }) {
  const hoje = diaSemanaHoje()
  const dias = aulas.some(a => a.diaSemana === 6) ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5]
  const [dia, setDia] = useState(dias.includes(hoje) ? hoje : 1)
  const datas = useMemo(() => semanaAtual(), [])
  const cartao = (a: Aula, compacto?: boolean) => (
    <CartaoAula key={a.id} a={a} proxima={proxima} hoje={a.diaSemana === hoje} compacto={compacto}
      mostrarTurma={mostrarTurma} choque={choqueIds?.has(a.id)} />
  )
  const porTurno = (lista: Aula[], compacto?: boolean) => (['Manhã', 'Tarde', 'Noite'] as Turno[]).map(t => {
    const doTurno = lista.filter(a => turnoDe(a.inicio) === t)
    if (!doTurno.length) return null
    return (
      <div key={t} className="turno">
        <h5 className="turno-cab">{ICONE_TURNO[t]} {t}</h5>
        <div className="col-gap">{doTurno.map(a => cartao(a, compacto))}</div>
      </div>
    )
  })

  if (largo) {
    return (
      <div className="semana mt-24" style={{ gridTemplateColumns: `repeat(${dias.length}, minmax(0, 1fr))` }}>
        {dias.map(d => {
          const doDia = aulas.filter(a => a.diaSemana === d)
          return (
            <div className="col" key={d}>
              <h4 className={d === hoje ? 'hoje' : ''}>{DIAS_CURTOS[d]} <span className="muted" style={{ fontWeight: 500 }}>{datas[d - 1].toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span>{d === hoje && <span className="badge">Hoje</span>}</h4>
              {doDia.length ? porTurno(doDia, true) : <div className="card muted small">Sem aulas</div>}
            </div>
          )
        })}
      </div>
    )
  }
  const doDia = aulas.filter(a => a.diaSemana === dia)
  return (
    <>
      <div className="dias" role="tablist" aria-label="Dia da semana" style={{ gridTemplateColumns: `repeat(${dias.length}, 1fr)` }}>
        {dias.map(d => (
          <button key={d} role="tab" aria-selected={dia === d} className={`${dia === d ? 'on' : ''} ${d === hoje ? 'hoje' : ''}`} onClick={() => setDia(d)}>
            <b>{DIAS_CURTOS[d]}</b><small>{datas[d - 1].toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</small>
          </button>
        ))}
      </div>
      {doDia.length ? porTurno(doDia) : <Vazio titulo="Nenhuma aula neste dia" icone={<CalendarX2 size={40} />}>Aproveite para estudar na biblioteca 📚</Vazio>}
    </>
  )
}

function CartaoAula({ a, proxima, hoje, compacto, mostrarTurma, choque }:
  { a: Aula; proxima?: ProximaAula | null; hoje: boolean; compacto?: boolean; mostrarTurma?: boolean; choque?: boolean }) {
  const ehProxima = proxima?.aula.id === a.id
  const agora = ehProxima && proxima?.situacao === 'EM_ANDAMENTO'
  const agoraMin = new Date().getHours() * 60 + new Date().getMinutes()
  const [hf, mf] = a.fim.split(':').map(Number)
  const passada = hoje && hf * 60 + mf <= agoraMin
  return (
    <article className={`card aula ${choque ? 'choque' : agora ? 'agora' : ehProxima ? 'destaque' : ''} ${passada ? 'passada' : ''}`}>
      <div className="topo">
        <span className="h">{hm(a.inicio)} – {hm(a.fim)}</span>
        {choque ? <span className="badge vermelho"><AlertTriangle size={12} />Choque</span>
          : agora ? <span className="badge ambar"><span className="dot pulse" />Agora</span>
          : ehProxima ? <span className="badge">Próxima aula</span> : null}
      </div>
      <strong>{a.componente}</strong>
      <span className="prof">Prof. {a.professor}</span>
      {mostrarTurma && <span><span className="badge neutro">{a.curso} · {a.turma}</span></span>}
      <div className="base" style={compacto ? { flexDirection: 'column', alignItems: 'flex-start' } : undefined}>
        <span>{a.local.nome}{a.local.bloco && ` – Bloco ${a.local.bloco}`}{a.local.andar > 0 && <span className="muted"> · {a.local.andar}º pav.</span>}</span>
        <Link className="btn xs sec" to={`/mapa?destino=${a.local.codigo}`}>Como chegar <Navigation size={12} /></Link>
      </div>
    </article>
  )
}
