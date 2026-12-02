import { useSyncExternalStore } from 'react'

/** Pequeno store persistido em localStorage (preferências e favoritos do estudante). */
function criarStore<S>(chave: string, inicial: S) {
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
  return { get: () => estado, set, use }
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
