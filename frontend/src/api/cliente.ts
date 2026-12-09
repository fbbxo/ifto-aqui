import type * as T from './tipos'

const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api'
const CHAVE_AUTH = 'ifto-aqui:auth'
const CHAVE_SESSAO = 'ifto-aqui:sessao'

export class ApiErro extends Error {
  constructor(public status: number, public titulo: string, mensagem: string) { super(mensagem) }
}

export const auth = {
  get: () => sessionStorage.getItem(CHAVE_AUTH),
  set: (email: string, senha: string) => sessionStorage.setItem(CHAVE_AUTH, btoa(unescape(encodeURIComponent(`${email}:${senha}`)))),
  limpar: () => sessionStorage.removeItem(CHAVE_AUTH),
}

/** Token da sessão do estudante (login com Google), guardado neste aparelho. */
export const sessaoToken = {
  get: () => localStorage.getItem(CHAVE_SESSAO),
  set: (t: string) => localStorage.setItem(CHAVE_SESSAO, t),
  limpar: () => localStorage.removeItem(CHAVE_SESSAO),
}

/** autenticado: true = gestão (login e senha); 'estudante' = conta do estudante (Google). */
async function req<R>(caminho: string, init: RequestInit = {}, autenticado: boolean | 'estudante' = false): Promise<R> {
  const headers = new Headers(init.headers)
  if (autenticado === 'estudante') {
    const t = sessaoToken.get()
    if (t) headers.set('Authorization', `Bearer ${t}`)
  } else if (autenticado) {
    const t = auth.get()
    if (t) headers.set('Authorization', `Basic ${t}`)
  }
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  let res: Response
  try {
    res = await fetch(BASE + caminho, { ...init, headers })
  } catch {
    throw new ApiErro(0, 'Sem conexão', 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.')
  }
  if (res.status === 204) return null as R
  if (!res.ok) {
    let titulo = 'Erro', detalhe = `Erro ${res.status}`
    const corpo = await res.text().catch(() => '')
    try { const p = JSON.parse(corpo); titulo = p.title ?? titulo; detalhe = p.detail ?? detalhe }
    catch { if (corpo.trim()) detalhe = `${detalhe}: ${corpo.trim().slice(0, 200)}` }
    if (res.status === 401 && autenticado === true) auth.limpar()
    throw new ApiErro(res.status, titulo, detalhe)
  }
  const tipo = res.headers.get('content-type') ?? ''
  return (tipo.includes('json') ? res.json() : res.blob()) as Promise<R>
}

const q = (p: Record<string, string | number | boolean | undefined | null>) => {
  const s = new URLSearchParams()
  Object.entries(p).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') s.set(k, String(v)) })
  const r = s.toString()
  return r ? `?${r}` : ''
}

export const api = {
  buscar: (termo: string) => req<T.ResultadoBusca>(`/procedimentos/busca${q({ q: termo })}`),
  procedimentos: (categoria?: string) => req<T.ProcedimentoResumo[]>(`/procedimentos${q({ categoria })}`),
  categorias: () => req<T.Categoria[]>('/procedimentos/categorias'),
  populares: () => req<T.ProcedimentoResumo[]>('/procedimentos/populares'),
  procedimento: (slug: string, nivel?: string) => req<T.ProcedimentoDetalhe>(`/procedimentos/${slug}${q({ nivel })}`),
  setores: () => req<T.SetorResumo[]>('/setores'),
  setor: (sigla: string) => req<T.SetorDetalhe>(`/setores/${sigla}`),
  mapa: () => req<T.Mapa>('/mapa'),
  locais: (texto?: string, tipo?: string) => req<T.LocalMapa[]>(`/locais${q({ q: texto, tipo })}`),
  local: (codigo: string) => req<T.LocalDetalhe>(`/locais/${codigo}`),
  rota: (origem: string, destino: string, acessivel: boolean) => req<T.Rota>(`/rotas${q({ origem, destino, acessivel })}`),
  cursos: () => req<T.Curso[]>('/cursos'),
  grade: (turmaId: number) => req<T.GradeTurma>(`/turmas/${turmaId}/horarios`),
  proximaAula: (turmaId: number) => req<T.ProximaAula | null>(`/turmas/${turmaId}/proxima-aula`),
  gradePessoal: (itens: string[]) => req<T.GradePessoal>(`/grade-pessoal${q({ disciplinas: itens.join(',') })}`),
  calendario: (de?: string, ate?: string) => req<T.Evento[]>(`/calendario${q({ de, ate })}`),
  avisos: () => req<T.Evento[]>('/avisos'),
  sinalizar: (corpo: { entidade: string; registroId?: number; mensagem: string; contato?: string }) =>
    req<T.Sinalizacao>('/sinalizacoes', { method: 'POST', body: JSON.stringify(corpo) }),

  estudante: {
    config: () => req<{ loginGoogle: boolean; dominio: string }>('/estudante/config'),
    login: (credencial: string) => req<T.SessaoEstudante>('/estudante/login', { method: 'POST', body: JSON.stringify({ credencial }) }),
    eu: () => req<T.SessaoEstudante>('/estudante/me', {}, 'estudante'),
    salvar: (dados: T.DadosEstudante) => req<T.DadosEstudante>('/estudante/dados', { method: 'PUT', body: JSON.stringify(dados) }, 'estudante'),
    excluirConta: () => req<void>('/estudante/conta', { method: 'DELETE' }, 'estudante'),
  },

  admin: {
    eu: () => req<T.Eu>('/admin/me', {}, true),
    /** cursoId null = arquivo geral (todos os cursos, somente administrador). */
    enviarPlanilha: (cursoId: number | null, arquivo: File) => {
      const f = new FormData(); if (cursoId != null) f.append('cursoId', String(cursoId)); f.append('arquivo', arquivo)
      return req<T.Previa>('/admin/importacoes', { method: 'POST', body: f }, true)
    },
    importacoes: () => req<T.ImportacaoResumo[]>('/admin/importacoes', {}, true),
    previa: (id: number) => req<T.Previa>(`/admin/importacoes/${id}`, {}, true),
    publicar: (id: number) => req<T.Versao[]>(`/admin/importacoes/${id}/publicar`, { method: 'POST' }, true),
    descartar: (id: number) => req<void>(`/admin/importacoes/${id}/descartar`, { method: 'POST' }, true),
    versoes: (cursoId: number) => req<T.Versao[]>(`/admin/cursos/${cursoId}/versoes`, {}, true),
    restaurar: (id: number) => req<T.Versao>(`/admin/versoes/${id}/restaurar`, { method: 'POST' }, true),
    exportarCsv: (cursoId: number | null) => req<Blob>(cursoId == null ? '/admin/horario-geral.csv' : `/admin/cursos/${cursoId}/horario.csv`, {}, true),
    atualizarSetor: (sigla: string, corpo: Partial<{ descricao: string; email: string; telefone: string; pagina: string; horarios: T.HorarioAtendimento[] }>) =>
      req<T.SetorDetalhe>(`/admin/setores/${sigla}`, { method: 'PUT', body: JSON.stringify(corpo) }, true),
    sinalizacoes: () => req<T.Sinalizacao[]>('/admin/sinalizacoes', {}, true),
    statusSinalizacao: (id: number, status: string) =>
      req<T.Sinalizacao>(`/admin/sinalizacoes/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }, true),
    auditoria: () => req<T.RegistroAuditoria[]>('/admin/auditoria?limite=200', {}, true),
    estatisticas: () => req<T.Estatisticas>('/admin/estatisticas', {}, true),
  },
}
