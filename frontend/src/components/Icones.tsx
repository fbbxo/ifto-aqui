import {
  Accessibility, Award, BadgeCheck, BookOpen, Briefcase, FileCheck2, FileText, GraduationCap, HeartHandshake,
  PauseCircle, RefreshCcw, LogOut, Repeat, ScrollText, Search, SearchCheck, Wifi, HelpCircle,
  Building2, DoorOpen, FlaskConical, Library, Mic2, Toilet, Trees, ParkingCircle, Dumbbell, Utensils, MapPin, Landmark,
  type LucideIcon,
} from 'lucide-react'

const PROC: Record<string, LucideIcon> = {
  'file-check': FileCheck2, repeat: Repeat, pause: PauseCircle, 'search-check': SearchCheck, award: Award,
  badge: BadgeCheck, briefcase: Briefcase, 'file-text': FileText, scroll: ScrollText, refresh: RefreshCcw,
  graduation: GraduationCap, 'door-exit': LogOut, heart: HeartHandshake, accessibility: Accessibility, book: BookOpen, wifi: Wifi, search: Search,
}

export function IconeProcedimento({ nome, size = 20 }: { nome?: string; size?: number }) {
  const I = (nome && PROC[nome]) || HelpCircle
  return <I size={size} />
}

export const COR_TIPO: Record<string, string> = {
  BLOCO: '#5b6b62', SALA: '#2f62c4', LABORATORIO: '#6b4fa8', SETOR: '#14773d', BIBLIOTECA: '#b0601a',
  AUDITORIO: '#c2352b', BANHEIRO: '#0e7490', CONVIVENCIA: '#3f8f3a', ESTACIONAMENTO: '#475569', ESPORTE: '#d6791f',
  ENTRADA: '#0f5a30', ALIMENTACAO: '#d97706', SERVICO: '#14773d', OUTRO: '#5b6b62',
}

const TIPO: Record<string, LucideIcon> = {
  BLOCO: Building2, SALA: DoorOpen, LABORATORIO: FlaskConical, SETOR: Landmark, BIBLIOTECA: Library, AUDITORIO: Mic2,
  BANHEIRO: Toilet, CONVIVENCIA: Trees, ESTACIONAMENTO: ParkingCircle, ESPORTE: Dumbbell, ENTRADA: DoorOpen,
  ALIMENTACAO: Utensils, SERVICO: Landmark, OUTRO: MapPin,
}

export function IconeLocal({ tipo, size = 18 }: { tipo: string; size?: number }) {
  const I = TIPO[tipo] ?? MapPin
  return <I size={size} />
}
