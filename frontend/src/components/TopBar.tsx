import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

export default function TopBar({ titulo, voltar = true, acoes, solid, esconderVoltarDesktop = true }:
  { titulo: ReactNode; voltar?: boolean; acoes?: ReactNode; solid?: boolean; esconderVoltarDesktop?: boolean }) {
  const nav = useNavigate()
  return (
    <header className={`topbar ${solid ? 'solid' : ''}`}>
      {voltar && (
        <button className={`icon-btn ${esconderVoltarDesktop ? 'voltar-mobile' : ''}`} aria-label="Voltar"
          onClick={() => (window.history.length > 1 ? nav(-1) : nav('/'))}>
          <ArrowLeft size={22} />
        </button>
      )}
      <h1>{titulo}</h1>
      {acoes && <div className="acoes">{acoes}</div>}
    </header>
  )
}
