import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import Inicio from './pages/Inicio'
import Resolver from './pages/Resolver'
import Procedimento from './pages/Procedimento'
import Horarios from './pages/Horarios'
import Setores from './pages/Setores'
import Setor from './pages/Setor'
import Calendario from './pages/Calendario'
import Favoritos from './pages/Favoritos'
import Avisos from './pages/Avisos'
import Perfil from './pages/Perfil'
import NaoEncontrado from './pages/NaoEncontrado'
import { Carregando } from './components/Estados'

// O mapa (Leaflet) e a área de gestão são carregados sob demanda
const Mapa = lazy(() => import('./pages/Mapa'))
const Admin = lazy(() => import('./pages/admin/Admin'))

function RolarParaTopo() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

export default function App() {
  return (
    <>
      <RolarParaTopo />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Inicio />} />
          <Route path="resolver" element={<Resolver />} />
          <Route path="resolver/:slug" element={<Procedimento />} />
          <Route path="horarios" element={<Horarios />} />
          <Route path="mapa" element={<Suspense fallback={<Carregando />}><Mapa /></Suspense>} />
          <Route path="setores" element={<Setores />} />
          <Route path="setores/:sigla" element={<Setor />} />
          <Route path="calendario" element={<Calendario />} />
          <Route path="favoritos" element={<Favoritos />} />
          <Route path="avisos" element={<Avisos />} />
          <Route path="perfil" element={<Perfil />} />
          <Route path="*" element={<NaoEncontrado />} />
        </Route>
        {/* Gestão: endereço e tela próprios, fora da navegação do estudante */}
        <Route path="gestao/*" element={<Suspense fallback={<Carregando />}><Admin /></Suspense>} />
      </Routes>
    </>
  )
}
