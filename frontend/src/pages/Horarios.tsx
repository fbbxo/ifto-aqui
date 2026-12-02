import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Bookmark, BookmarkCheck, CalendarX2, Filter, Navigation } from 'lucide-react'
import { api } from '../api/cliente'
import type { Aula, ProximaAula } from '../api/tipos'
import TopBar from '../components/TopBar'
import { Erro, ListaSkel, Skel, Vazio } from '../components/Estados'
import Modal from '../components/Modal'
import { DIAS_CURTOS, diaSemanaHoje, hm, semanaAtual } from '../lib/formato'
import { favoritos, prefs, useFavorito } from '../lib/store'
import { useMedia } from '../lib/useMedia'

export default function Horarios() {
  const p = prefs.use()
  const [modo, setModo] = useState<'minha' | 'todas'>(p.turmaId ? 'minha' : 'todas')
  const [cursoLocal, setCursoLocal] = useState<number | undefined>(p.cursoId)
  const [turmaLocal, setTurmaLocal] = useState<number | undefined>(p.turmaId)
  const hoje = diaSemanaHoje()
  const [dia, setDia] = useState(hoje <= 5 ? hoje : 1)
  const [filtro, setFiltro] = useState(false)
  const [soFavoritas, setSoFavoritas] = useState(false)
  const largo = useMedia('(min-width: 1100px)')
  const { itens } = favoritos.use()

  const cursoId = modo === 'minha' ? p.cursoId : cursoLocal
  const turmaId = modo === 'minha' ? p.turmaId : turmaLocal

  const cursos = useQuery({ queryKey: ['cursos'], queryFn: api.cursos })
  const grade = useQuery({ queryKey: ['grade', turmaId], queryFn: () => api.grade(turmaId!), enabled: !!turmaId })
  const proxima = useQuery({ queryKey: ['proxima', turmaId], queryFn: () => api.proximaAula(turmaId!), enabled: !!turmaId, refetchInterval: 60_000 })
  const curso = cursos.data?.find(c => c.id === cursoId)

  useEffect(() => {
    // primeira turma do curso ao trocar de curso
    if (curso && !curso.turmas.some(t => t.id === turmaId)) {
      const t = curso.turmas[0]?.id
      if (modo === 'minha') prefs.set({ turmaId: t }); else setTurmaLocal(t)
    }
  }, [curso, turmaId, modo])

  const escolherCurso = (id: number) => modo === 'minha' ? prefs.set({ cursoId: id, turmaId: undefined }) : (setCursoLocal(id), setTurmaLocal(undefined))
  const escolherTurma = (id: number) => modo === 'minha' ? prefs.set({ turmaId: id }) : setTurmaLocal(id)

  const datas = useMemo(() => semanaAtual(), [])
  const aulas = useMemo(() => (grade.data?.aulas ?? []).filter(a => !soFavoritas || itens.some(i => i.tipo === 'aula' && i.chave === String(a.id))), [grade.data, soFavoritas, itens])
  const doDia = aulas.filter(a => a.diaSemana === dia)

  return (
    <div className="page">
      <TopBar titulo="Horários" acoes={
        <button className={`icon-btn ${soFavoritas ? 'on' : ''}`} aria-label="Filtros" onClick={() => setFiltro(true)}><Filter size={21} /></button>
      } />

      <div className="row wrap between">
        <div className="segmented">
          <button className={modo === 'minha' ? 'on' : ''} onClick={() => setModo('minha')}>Minha turma</button>
          <button className={modo === 'todas' ? 'on' : ''} onClick={() => setModo('todas')}>Todas as turmas</button>
        </div>
        {grade.data?.versao && <span className="xsmall muted">Grade vigente · versão {grade.data.versao}</span>}
      </div>

      <div className="card filtros-card mt-16" style={{ maxWidth: largo ? 760 : undefined }}>
        {cursos.isLoading ? <div style={{ padding: 12 }}><Skel h={70} /></div> : (
          <div className={largo ? 'grid c2' : ''}>
            <label className="campo"><span>Curso</span>
              <select className="select" value={cursoId ?? ''} onChange={e => escolherCurso(Number(e.target.value))}>
                <option value="" disabled>Selecione o curso</option>
                {cursos.data?.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
            </label>
            <label className="campo" style={largo ? { borderTop: 0 } : undefined}><span>Turma</span>
              <select className="select" value={turmaId ?? ''} disabled={!curso} onChange={e => escolherTurma(Number(e.target.value))}>
                <option value="" disabled>Selecione a turma</option>
                {curso?.turmas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
              </select>
            </label>
          </div>
        )}
      </div>
      {modo === 'minha' && !p.turmaId && <p className="xsmall muted mt-8">Sua escolha fica salva neste dispositivo e alimenta a “Minha próxima aula” da tela inicial.</p>}

      {!turmaId ? (
        <Vazio titulo="Selecione o curso e a turma" icone={<CalendarX2 size={40} />}>Para ver as aulas organizadas por dia da semana.</Vazio>
      ) : grade.isLoading ? <div className="mt-16"><ListaSkel n={4} h={110} /></div>
        : grade.isError ? <div className="mt-16"><Erro erro={grade.error} tentar={() => grade.refetch()} /></div>
        : largo ? (
          <div className="semana mt-24">
            {[1, 2, 3, 4, 5].map(d => (
              <div className="col" key={d}>
                <h4 className={d === hoje ? 'hoje' : ''}>{DIAS_CURTOS[d]} <span className="muted" style={{ fontWeight: 500 }}>{datas[d - 1].toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span>{d === hoje && <span className="badge">Hoje</span>}</h4>
                <div className="col-gap">
                  {aulas.filter(a => a.diaSemana === d).map(a => <CartaoAula key={a.id} a={a} proxima={proxima.data} hoje={d === hoje} compacto />)}
                  {aulas.filter(a => a.diaSemana === d).length === 0 && <div className="card muted small">Sem aulas</div>}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="dias" role="tablist" aria-label="Dia da semana">
              {[1, 2, 3, 4, 5].map(d => (
                <button key={d} role="tab" aria-selected={dia === d} className={`${dia === d ? 'on' : ''} ${d === hoje ? 'hoje' : ''}`} onClick={() => setDia(d)}>
                  <b>{DIAS_CURTOS[d]}</b><small>{datas[d - 1].toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</small>
                </button>
              ))}
            </div>
            <div className="col-gap">
              {doDia.map(a => <CartaoAula key={a.id} a={a} proxima={proxima.data} hoje={dia === hoje} />)}
              {doDia.length === 0 && <Vazio titulo="Nenhuma aula neste dia" icone={<CalendarX2 size={40} />}>{soFavoritas ? 'Você está vendo apenas aulas salvas.' : 'Aproveite para estudar na biblioteca 📚'}</Vazio>}
            </div>
          </>
        )}

      <Modal titulo="Filtros" aberto={filtro} fechar={() => setFiltro(false)} rodape={<button className="btn" onClick={() => setFiltro(false)}>Aplicar</button>}>
        <label className="switch"><input type="checkbox" checked={soFavoritas} onChange={e => setSoFavoritas(e.target.checked)} /> Mostrar apenas aulas salvas</label>
        <p className="xsmall muted mt-12">Toque no ícone de marcador de uma aula para salvá-la.</p>
      </Modal>
    </div>
  )
}

function CartaoAula({ a, proxima, hoje, compacto }: { a: Aula; proxima?: ProximaAula | null; hoje: boolean; compacto?: boolean }) {
  const fav = useFavorito('aula', String(a.id))
  const ehProxima = proxima?.aula.id === a.id
  const agora = ehProxima && proxima?.situacao === 'EM_ANDAMENTO'
  const agoraMin = new Date().getHours() * 60 + new Date().getMinutes()
  const [hf, mf] = a.fim.split(':').map(Number)
  const passada = hoje && hf * 60 + mf <= agoraMin
  return (
    <article className={`card aula ${agora ? 'agora' : ehProxima ? 'destaque' : ''} ${passada ? 'passada' : ''}`}>
      <div className="topo">
        <span className="h">{hm(a.inicio)} – {hm(a.fim)}</span>
        {agora ? <span className="badge ambar"><span className="dot pulse" />Agora</span>
          : ehProxima ? <span className="badge">Próxima aula</span>
          : (
            <button className={`icon-btn ${fav.ativo ? 'on' : ''}`} style={{ width: 32, height: 32, margin: -6 }} aria-label="Salvar aula"
              onClick={() => fav.alternar({ titulo: a.componente, subtitulo: `${a.turma} · ${['', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex'][a.diaSemana]} ${hm(a.inicio)} · ${a.local.nome}`, link: `/mapa?destino=${a.local.codigo}` })}>
              {fav.ativo ? <BookmarkCheck size={19} /> : <Bookmark size={19} />}
            </button>
          )}
      </div>
      <strong>{a.componente}</strong>
      <span className="prof">Prof. {a.professor}</span>
      <div className="base" style={compacto ? { flexDirection: 'column', alignItems: 'flex-start' } : undefined}>
        <span>{a.local.nome}{a.local.bloco && ` – Bloco ${a.local.bloco}`}{a.local.andar > 0 && <span className="muted"> · {a.local.andar}º pav.</span>}</span>
        <Link className="btn xs sec" to={`/mapa?destino=${a.local.codigo}`}>Como chegar <Navigation size={12} /></Link>
      </div>
    </article>
  )
}
