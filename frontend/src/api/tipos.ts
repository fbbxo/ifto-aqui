// Tipos espelhando os DTOs da API (br.edu.ifto.aqui.dto)

export type Nivel = 'TECNICO' | 'GRADUACAO' | 'POS_GRADUACAO' | 'TODOS'

export interface ProcedimentoResumo {
  id: number; slug: string; nome: string; descricaoResumida: string; categoria: string
  icone?: string; niveis: Nivel[]; relevancia?: number
}
export interface Categoria { nome: string; total: number }
export interface ResultadoBusca {
  termo: string; resultados: ProcedimentoResumo[]
  categoriasSugeridas: Categoria[]; populares: ProcedimentoResumo[]
}
export interface Prazo {
  status: 'ABERTO' | 'PROXIMO' | 'ENCERRADO'; titulo: string; inicio: string; fim: string; diasRestantes?: number
}
export interface SetorRef { id: number; sigla: string; nome: string }
export interface HorarioAtendimento { diaSemana: number; inicio: string; fim: string }
export interface LocalRef {
  id: number; codigo: string; nome: string; tipo: string; bloco?: string; andar: number; sala?: string
}
export interface SetorResumo {
  id: number; sigla: string; nome: string; descricao?: string; email?: string; telefone?: string
  local?: LocalRef; atendendoAgora: boolean; situacaoAtendimento: string; horarios: HorarioAtendimento[]
}
export interface SetorDetalhe extends SetorResumo {
  pagina?: string; servidores: { nome: string; funcao?: string; email?: string }[]
  servicos: { nome: string; descricao?: string }[]; procedimentos: ProcedimentoResumo[]; atualizadoEm?: string
}
export interface ProcedimentoDetalhe {
  id: number; slug: string; nome: string; descricaoResumida: string; categoria: string; icone?: string
  palavrasChave: string[]; versaoId: number; versao: number; nivelEnsino?: Nivel; niveisDisponiveis: Nivel[]
  descricao: string; quemPodeSolicitar: string; quandoSolicitar: string; ondeSolicitar: string
  prazo?: Prazo
  documentos: { nome: string; descricao?: string; obrigatorio: boolean; linkModelo?: string }[]
  etapas: { ordem: number; descricao: string; setor?: SetorRef }[]
  setorResponsavel: SetorResumo; responsavelConteudo?: SetorRef
  fundamentacao: { documento: string; artigo?: string; paragrafo?: string; inciso?: string; descricao?: string; url?: string }[]
  linkFormulario?: string; linkSistema?: string; vigenciaInicio: string; vigenciaFim?: string
  atualizadoEm?: string; revisadoEm?: string
  quemAnalisa?: string; oQueAconteceDepois?: string; prazoResposta?: string; observacoes: string[]
}
export interface LocalMapa extends LocalRef {
  descricao?: string; x: number; y: number; geometria?: [number, number][]; acessivel: boolean; aliases: string[]
}
export interface Caminho { x1: number; y1: number; x2: number; y2: number; tipo: string; acessivel: boolean }
export interface Mapa { largura: number; altura: number; locais: LocalMapa[]; caminhos: Caminho[] }
export interface LocalDetalhe {
  local: LocalMapa; setores: SetorResumo[]; blocoNome?: string
  aulasHoje: { componente: string; local: string; turma: string; curso: string; professor: string; inicio: string; fim: string }[]
}
export interface Passo { descricao: string; tipo: string; distancia: number }
export interface Rota {
  origem: LocalRef; destino: LocalRef; acessivel: boolean; distancia: number; tempoMinutos: number
  pontos: { x: number; y: number; andar: number }[]; passos: Passo[]; possuiTrechoNaoAcessivel: boolean
}
export interface TurmaRef { id: number; nome: string; periodo?: string; turno: string }
export interface Curso { id: number; nome: string; sigla: string; nivelEnsino: Nivel; modalidade: string; turmas: TurmaRef[] }
export interface Aula {
  id: number; diaSemana: number; inicio: string; fim: string; componente: string; componenteCodigo: string
  professor: string; local: LocalRef; turma: string; turmaId: number; curso: string
}
export interface GradeTurma { turma: TurmaRef; curso: Curso; versao?: number; aulas: Aula[] }
export interface ProximaAula {
  aula: Aula; situacao: 'EM_ANDAMENTO' | 'HOJE' | 'AMANHA' | 'PROXIMOS_DIAS'
  minutosParaInicio?: number; minutosParaFim?: number; hoje: boolean
}
export interface DisciplinaPessoal {
  turmaId: number; componenteCodigo: string; componente: string; turma?: string; curso?: string; turno?: string
  aulasPorSemana: number; minutosPorSemana: number; encontrada: boolean
}
export interface Choque { aulaA: number; aulaB: number; diaSemana: number; descricao: string }
export interface GradePessoal {
  cursoId?: number; curso?: string; aulas: Aula[]; disciplinas: DisciplinaPessoal[]; proxima?: ProximaAula
  choques: Choque[]; minutosPorSemana: number
}
export interface Evento {
  id: number; titulo: string; descricao?: string; inicio: string; fim: string; nivelEnsino?: Nivel
  status: 'ABERTO' | 'PROXIMO' | 'ENCERRADO'; diasParaInicio: number; diasParaFim: number
  procedimentos: ProcedimentoResumo[]
}

// ---- conta do estudante (login com Google)
export interface PerfilEstudante { id: number; nome: string; email: string; foto?: string }
export interface DadosEstudante {
  preferencias: { cursoId?: number | null; turmaId?: number | null; rotaAcessivel: boolean; origemPadrao: string }
  grade: { cursoId?: number | null; disciplinas: { turmaId: number; codigo: string; componente: string; turma?: string }[] }
  favoritos: { tipo: 'procedimento' | 'local' | 'setor' | 'aula'; chave: string; titulo: string; subtitulo?: string; link: string }[]
}
export interface SessaoEstudante { token?: string; estudante: PerfilEstudante; dados: DadosEstudante; dadosVazios: boolean }

// ---- administração
export interface Eu { id: number; nome: string; email: string; perfil: string; cursos: Curso[]; setores: SetorRef[] }
export interface LinhaImportacao {
  linha: number; cursoId?: number; curso?: string; turma: string; diaSemana?: number; inicio: string; fim: string; componente: string
  professor: string; local: string; localNome?: string
}
export interface Problema { linha: number; nivel: 'ERRO' | 'ALERTA' | 'CONFLITO'; tipo: string; mensagem: string }
export interface Diferenca {
  tipo: 'NOVO' | 'MODIFICADO' | 'REMOVIDO' | 'SEM_ALTERACAO'; curso?: string; turma: string; diaSemana: number; inicio: string
  antes?: string; depois?: string; campos: string[]
}
export interface ResumoImportacao {
  total: number; semAlteracao: number; novos: number; modificados: number; removidos: number
  horariosAlterados: number; salasAlteradas: number; professoresAlterados: number
  novosComponentes: number; novosProfessores: number; erros: number; alertas: number; conflitos: number
}
export interface Previa {
  importacaoId: number; cursoId?: number; curso: string; geral: boolean; cursosAfetados: string[]; arquivo: string; status: string; podePublicar: boolean
  resumo: ResumoImportacao; problemas: Problema[]; diferencas: Diferenca[]; linhas: LinhaImportacao[]
}
export interface Versao {
  id: number; numero: number; vigenciaInicio: string; vigenciaFim?: string; ativa: boolean; aulas: number
  importacaoId?: number; arquivo?: string; criadoEm?: string
}
export interface ImportacaoResumo { id: number; curso: string; usuario: string; arquivo: string; status: string; registros: number; data?: string }
export interface Sinalizacao {
  id: number; entidade: string; registroId?: number; referencia?: string; setor?: SetorRef
  mensagem: string; contato?: string; status: string; criadoEm?: string
}
export interface RegistroAuditoria {
  id: number; usuario: string; entidade: string; registroId?: number; operacao: string
  valorAnterior?: string; valorNovo?: string; dataHora: string
}
export interface Estatisticas {
  pesquisas: number; pesquisasSemResultado: number; termosMaisBuscados: { termo: string; total: number }[]
  buscasSemResultado: { termo: string; total: number }[]; procedimentosMaisAcessados: { termo: string; total: number }[]
  sinalizacoesAbertas: number
}
