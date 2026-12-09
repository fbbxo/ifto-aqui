import { useSyncExternalStore } from 'react'

/** Pequeno store persistido em localStorage (preferências e favoritos do estudante). */
export function criarStore<S>(chave: string, inicial: S) {
  let estado: S = inicial
  try {
    const salvo = localStorage.getItem(chave)
    if (salvo) estado = { ...inicial, ...JSON.parse(salvo) }
  } catch { /* ignora */ }
  const ouvintes = new Set<() => void>()
  const set = (parcial: Partial<S> | ((s: S) => Partial<S>)) => {
    const p = typeof parcial === 'function' ? parcial(estado) : parcial
    estado = { ...estado, ...p }
    localStorage.setItem(chave, JSON.stringify(estado))
    ouvintes.forEach(o => o())
  }
  const subscribe = (o: () => void) => { ouvintes.add(o); return () => { ouvintes.delete(o) } }
  const use = () => useSyncExternalStore(subscribe, () => estado)
  /** Substitui o estado inteiro (ex.: dados vindos da conta do estudante). */
  const substituir = (novo: S) => { estado = novo; localStorage.setItem(chave, JSON.stringify(estado)); ouvintes.forEach(o => o()) }
  return { get: () => estado, set, substituir, use, subscribe }
}

export interface Preferencias {
  nome: string
  cursoId?: number
  turmaId?: number
  rotaAcessivel: boolean
  origemPadrao: string
}

export const prefs = criarStore<Preferencias>('ifto-aqui:prefs', {
  nome: '', rotaAcessivel: false, origemPadrao: 'ENTRADA_PRINCIPAL',
})

export interface ItemFavorito { tipo: 'procedimento' | 'local' | 'setor' | 'aula'; chave: string; titulo: string; subtitulo?: string; link: string }

export const favoritos = criarStore<{ itens: ItemFavorito[] }>('ifto-aqui:favoritos', { itens: [] })

export function useFavorito(tipo: ItemFavorito['tipo'], chave: string) {
  const { itens } = favoritos.use()
  const ativo = itens.some(i => i.tipo === tipo && i.chave === chave)
  const alternar = (item: Omit<ItemFavorito, 'tipo' | 'chave'>) => favoritos.set(s => ({
    itens: ativo ? s.itens.filter(i => !(i.tipo === tipo && i.chave === chave)) : [{ tipo, chave, ...item }, ...s.itens],
  }))
  return { ativo, alternar }
}

/** Disciplina que o estudante cursa: um componente curricular em uma turma do seu curso. */
export interface DisciplinaGrade { turmaId: number; codigo: string; componente: string; turma: string }

/** Grade pessoal – pertence a um único curso; pode misturar turmas, períodos e turnos desse curso. */
export const grade = criarStore<{ cursoId?: number; disciplinas: DisciplinaGrade[] }>('ifto-aqui:grade', { disciplinas: [] })

export const chaveDisciplina = (d: { turmaId: number; codigo: string }) => `${d.turmaId}:${d.codigo}`

export function useNaGrade(turmaId: number, codigo: string) {
  const g = grade.use()
  const ativo = g.disciplinas.some(d => d.turmaId === turmaId && d.codigo === codigo)
  const alternar = (d: DisciplinaGrade, cursoId: number) => grade.set(s => ({
    cursoId,
    disciplinas: ativo
      ? s.disciplinas.filter(x => !(x.turmaId === turmaId && x.codigo === codigo))
      : [...s.disciplinas, d],
  }))
  return { ativo, alternar }
}

/** Adiciona várias disciplinas de uma vez (ex.: a turma inteira), sem duplicar. */
export function adicionarDisciplinas(lista: DisciplinaGrade[], cursoId: number) {
  grade.set(s => {
    const existentes = new Set(s.disciplinas.map(chaveDisciplina))
    return { cursoId, disciplinas: [...s.disciplinas, ...lista.filter(d => !existentes.has(chaveDisciplina(d)))] }
  })
}

export function removerDisciplina(turmaId: number, codigo: string) {
  grade.set(s => ({ disciplinas: s.disciplinas.filter(x => !(x.turmaId === turmaId && x.codigo === codigo)) }))
}

export const limparGrade = () => grade.set({ cursoId: undefined, disciplinas: [] })
