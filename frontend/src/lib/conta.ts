import { useSyncExternalStore } from 'react'
import { api, ApiErro, sessaoToken } from '../api/cliente'
import type { DadosEstudante, PerfilEstudante, SessaoEstudante } from '../api/tipos'
import { favoritos, grade, prefs, type ItemFavorito } from './store'

/**
 * Conta do estudante (login com Google, e-mail institucional).
 * Com login, preferências, Minha grade e favoritos ficam salvos na conta e acompanham o estudante
 * em qualquer aparelho; sem login, continuam só neste aparelho, como antes.
 */
type Estado = { estudante: PerfilEstudante | null; sincronizando: boolean; erro: string | null; ultimaSincronia: number | null }
let estado: Estado = { estudante: lerPerfil(), sincronizando: false, erro: null, ultimaSincronia: null }
const ouvintes = new Set<() => void>()
const mudar = (p: Partial<Estado>) => { estado = { ...estado, ...p }; ouvintes.forEach(o => o()) }

function lerPerfil(): PerfilEstudante | null {
  try { return sessaoToken.get() ? JSON.parse(localStorage.getItem('ifto-aqui:perfil') ?? 'null') : null } catch { return null }
}

export const useConta = () => useSyncExternalStore(
  o => { ouvintes.add(o); return () => { ouvintes.delete(o) } }, () => estado)

// ---------------------------------------------------------------- conversões local <-> conta
function dadosLocais(): DadosEstudante {
  const p = prefs.get(), g = grade.get()
  return {
    preferencias: { cursoId: p.cursoId ?? null, turmaId: p.turmaId ?? null, rotaAcessivel: p.rotaAcessivel, origemPadrao: p.origemPadrao },
    grade: { cursoId: g.cursoId ?? null, disciplinas: g.disciplinas.map(d => ({ turmaId: d.turmaId, codigo: d.codigo, componente: d.componente, turma: d.turma })) },
    favoritos: favoritos.get().itens.filter(i => i.link.startsWith('/')).slice(0, 200)
      .map(i => ({ tipo: i.tipo, chave: i.chave, titulo: i.titulo, subtitulo: i.subtitulo, link: i.link })),
  }
}

let aplicando = false
function aplicar(d: DadosEstudante, nome: string) {
  aplicando = true
  try {
    prefs.substituir({
      nome: nome.split(' ')[0] ?? '', cursoId: d.preferencias.cursoId ?? undefined, turmaId: d.preferencias.turmaId ?? undefined,
      rotaAcessivel: d.preferencias.rotaAcessivel, origemPadrao: d.preferencias.origemPadrao || 'ENTRADA_PRINCIPAL',
    })
    grade.substituir({
      cursoId: d.grade.cursoId ?? d.preferencias.cursoId ?? undefined,
      disciplinas: d.grade.disciplinas.map(x => ({ turmaId: x.turmaId, codigo: x.codigo, componente: x.componente, turma: x.turma ?? '' })),
    })
    favoritos.substituir({ itens: d.favoritos as ItemFavorito[] })
  } finally { aplicando = false }
}

const vazio = (d: DadosEstudante) => !d.preferencias.cursoId && d.grade.disciplinas.length === 0 && d.favoritos.length === 0

// ---------------------------------------------------------------- envio automático (com espera)
let timer: number | undefined
function agendarEnvio() {
  if (aplicando || !estado.estudante) return
  window.clearTimeout(timer)
  timer = window.setTimeout(enviar, 800)
}

async function enviar() {
  if (!estado.estudante) return
  mudar({ sincronizando: true })
  try {
    await api.estudante.salvar(dadosLocais())
    mudar({ sincronizando: false, erro: null, ultimaSincronia: Date.now() })
  } catch (e) {
    if (e instanceof ApiErro && e.status === 401) { encerrarLocal(false); return }
    mudar({ sincronizando: false, erro: (e as Error).message })
  }
}

let iniciado = false
/** Liga a sincronização: chamada uma vez ao abrir o app. */
export function iniciarConta() {
  if (iniciado) return
  iniciado = true
  prefs.subscribe(agendarEnvio); grade.subscribe(agendarEnvio); favoritos.subscribe(agendarEnvio)
  if (sessaoToken.get()) {
    // traz o que está salvo na conta (pode ter mudado em outro aparelho)
    api.estudante.eu().then(s => { guardarPerfil(s.estudante); aplicar(s.dados, s.estudante.nome) })
      .catch(e => { if (e instanceof ApiErro && e.status === 401) encerrarLocal(false) })
  }
}

function guardarPerfil(p: PerfilEstudante) {
  localStorage.setItem('ifto-aqui:perfil', JSON.stringify(p))
  mudar({ estudante: p })
}

/** Após o "Entrar com Google": a conta vazia recebe o que já estava neste aparelho; senão, vale o que está na conta. */
export async function entrarComGoogle(credencial: string) {
  const s: SessaoEstudante = await api.estudante.login(credencial)
  sessaoToken.set(s.token!)
  guardarPerfil(s.estudante)
  const local = dadosLocais()
  if (s.dadosVazios && !vazio(local)) {
    prefs.set({ nome: s.estudante.nome.split(' ')[0] ?? '' })
    await enviar()
  } else {
    aplicar(s.dados, s.estudante.nome)
  }
}

function encerrarLocal(limparDados: boolean) {
  window.clearTimeout(timer)
  sessaoToken.limpar()
  localStorage.removeItem('ifto-aqui:perfil')
  if (limparDados) {
    aplicando = true
    prefs.substituir({ nome: '', rotaAcessivel: false, origemPadrao: 'ENTRADA_PRINCIPAL' })
    grade.substituir({ disciplinas: [] })
    favoritos.substituir({ itens: [] })
    aplicando = false
  }
  mudar({ estudante: null, sincronizando: false, erro: null })
  ;(window as unknown as { google?: { accounts?: { id?: { disableAutoSelect?: () => void } } } }).google?.accounts?.id?.disableAutoSelect?.()
}

/** Sai da conta e apaga deste aparelho os dados dela (continuam salvos na conta). */
export function sair() { encerrarLocal(true) }

/** LGPD: apaga a conta e tudo o que estava salvo nela. */
export async function excluirConta() {
  await api.estudante.excluirConta()
  encerrarLocal(true)
}
