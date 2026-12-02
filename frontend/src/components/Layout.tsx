import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Bell, CalendarDays, Clock, Home, LifeBuoy, MapPinned, Building2, Star, User, ShieldCheck } from 'lucide-react'
import { api } from '../api/cliente'
import Logo from './Logo'

export default function Layout() {
  const { pathname } = useLocation()
  const avisos = useQuery({ queryKey: ['avisos'], queryFn: api.avisos })
  const abertos = avisos.data?.filter(a => a.status === 'ABERTO').length ?? 0

  return (
    <div className="app">
      <aside className="sidebar" aria-label="Navegação principal">
        <div className="logo-wrap"><Logo /></div>
        <nav>
          <NavLink to="/" end className="item"><Home size={20} /> Início</NavLink>
          <NavLink to="/resolver" className="item"><LifeBuoy size={20} /> Como Resolvo?</NavLink>
          <NavLink to="/horarios" className="item"><Clock size={20} /> Horários de aula</NavLink>
          <NavLink to="/mapa" className="item"><MapPinned size={20} /> Mapa do Campus</NavLink>
          <NavLink to="/setores" className="item"><Building2 size={20} /> Setores e Serviços</NavLink>
          <NavLink to="/calendario" className="item"><CalendarDays size={20} /> Calendário</NavLink>
          <div className="grupo">Você</div>
          <NavLink to="/favoritos" className="item"><Star size={20} /> Favoritos</NavLink>
          <NavLink to="/avisos" className="item"><Bell size={20} /> Avisos e prazos {abertos > 0 && <span className="cont">{abertos}</span>}</NavLink>
          <NavLink to="/perfil" className="item"><User size={20} /> Perfil</NavLink>
          <NavLink to="/admin" className="item"><ShieldCheck size={20} /> Área administrativa</NavLink>
        </nav>
        <div className="rodape">IFTO – Campus Palmas<br />Projeto de Extensão III · TSI</div>
      </aside>

      <main className="main" id="conteudo">
        <Outlet />
      </main>

      <nav className="tabbar" aria-label="Navegação inferior">
        <NavLink to="/" end><Home size={22} />Início</NavLink>
        <NavLink to="/mapa" className={pathname.startsWith('/mapa') ? 'active' : ''}><MapPinned size={22} />Mapa</NavLink>
        <NavLink to="/favoritos"><Star size={22} />Favoritos</NavLink>
        <NavLink to="/avisos"><Bell size={22} />{abertos > 0 && <span className="badge-dot" />}Avisos</NavLink>
        <NavLink to="/perfil" className={pathname.startsWith('/admin') ? 'active' : ''}><User size={22} />Perfil</NavLink>
      </nav>
    </div>
  )
}
