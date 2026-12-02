import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

export default function Modal({ titulo, aberto, fechar, children, rodape }:
  { titulo: string; aberto: boolean; fechar: () => void; children: ReactNode; rodape?: ReactNode }) {
  useEffect(() => {
    if (!aberto) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [aberto, fechar])
  if (!aberto) return null
  return (
    <div className="overlay" onClick={fechar}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={titulo} onClick={e => e.stopPropagation()}>
        <header><h2>{titulo}</h2><button className="icon-btn" onClick={fechar} aria-label="Fechar"><X size={20} /></button></header>
        {children}
        {rodape && <footer>{rodape}</footer>}
      </div>
    </div>
  )
}
