export const DIAS_CURTOS = ['', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
export const DIAS = ['', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo']

export const hm = (t?: string) => (t ? t.slice(0, 5) : '')

export function data(iso?: string, opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' }) {
  if (!iso) return ''
  const d = iso.length === 10 ? new Date(iso + 'T12:00:00') : new Date(iso)
  return d.toLocaleDateString('pt-BR', opts)
}

export const dataCurta = (iso?: string) => data(iso, { day: '2-digit', month: 'short' }).replace('.', '')

export function periodo(inicio: string, fim: string) {
  if (inicio === fim) return data(inicio, { day: '2-digit', month: 'long' })
  const a = new Date(inicio + 'T12:00:00'), b = new Date(fim + 'T12:00:00')
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear())
    return `${a.getDate()} a ${b.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}`
  return `${a.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })} a ${b.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })}`
}

export function nivelLabel(n?: string) {
  return ({ TECNICO: 'Cursos técnicos', GRADUACAO: 'Graduação', POS_GRADUACAO: 'Pós-graduação', TODOS: 'Todos os cursos' } as Record<string, string>)[n ?? 'TODOS'] ?? n
}

export function tipoLocalLabel(t: string) {
  return ({
    BLOCO: 'Bloco', SALA: 'Sala de aula', LABORATORIO: 'Laboratório', SETOR: 'Setor', BIBLIOTECA: 'Biblioteca',
    AUDITORIO: 'Auditório', BANHEIRO: 'Banheiro', CONVIVENCIA: 'Convivência', ESTACIONAMENTO: 'Estacionamento',
    ESPORTE: 'Esporte', ENTRADA: 'Entrada', ALIMENTACAO: 'Alimentação', SERVICO: 'Serviço', OUTRO: 'Local',
  } as Record<string, string>)[t] ?? t
}

export function descreverLocal(l: { nome: string; bloco?: string; andar: number; tipo: string }) {
  const partes: string[] = []
  if (l.bloco && l.tipo !== 'BLOCO') partes.push(`Bloco ${l.bloco}`)
  if (l.tipo !== 'BLOCO') partes.push(l.andar > 0 ? `${l.andar}º pavimento` : 'Térreo')
  return partes.join(' · ')
}

export function minutos(m: number) {
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60), r = m % 60
  return r ? `${h}h${String(r).padStart(2, '0')}` : `${h}h`
}

/** Datas (yyyy-mm-dd) da semana corrente, de segunda a domingo. */
export function semanaAtual(base = new Date()) {
  const d = new Date(base); const dow = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - dow)
  return Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return x })
}

export const diaSemanaHoje = () => ((new Date().getDay() + 6) % 7) + 1

export type Turno = 'Manhã' | 'Tarde' | 'Noite'
export const turnoDe = (inicio: string): Turno => (inicio < '12:00' ? 'Manhã' : inicio < '18:00' ? 'Tarde' : 'Noite')

/** 600 -> "10h", 400 -> "6h40" */
export function horas(min: number) {
  const h = Math.floor(min / 60), m = min % 60
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}
