import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { BellOff } from 'lucide-react'
import { api } from '../api/cliente'
import TopBar from '../components/TopBar'
import { Erro, ListaSkel, Vazio } from '../components/Estados'
import { CartaoEvento } from './Calendario'

export default function Avisos() {
  const q = useQuery({ queryKey: ['avisos'], queryFn: api.avisos })
  const abertos = q.data?.filter(e => e.status === 'ABERTO') ?? []
  const proximos = q.data?.filter(e => e.status === 'PROXIMO') ?? []
  return (
    <div className="page narrow">
      <TopBar titulo="Avisos e prazos" acoes={<Link to="/calendario" className="btn ghost sm">Calendário</Link>} />
      {q.isLoading ? <ListaSkel /> : q.isError ? <Erro erro={q.error} tentar={() => q.refetch()} /> : (
        <>
          {abertos.length === 0 && proximos.length === 0 && <Vazio titulo="Tudo em dia!" icone={<BellOff size={40} />}>Nenhum prazo aberto ou próximo nos próximos 45 dias.</Vazio>}
          {abertos.length > 0 && <><h2 className="titulo-secao">Prazos abertos agora</h2><div className="col-gap">{abertos.map(e => <CartaoEvento key={e.id} e={e} />)}</div></>}
          {proximos.length > 0 && <><h2 className="titulo-secao">Em breve</h2><div className="col-gap">{proximos.map(e => <CartaoEvento key={e.id} e={e} />)}</div></>}
          <p className="xsmall muted mt-24">Em uma próxima versão você poderá receber notificações de prazos e de mudanças de sala diretamente no celular.</p>
        </>
      )}
    </div>
  )
}
