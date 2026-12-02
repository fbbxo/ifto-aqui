import type { ReactNode } from 'react'
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react'

export function Skel({ h = 16, w = '100%', r }: { h?: number; w?: number | string; r?: number }) {
  return <div className="skel" style={{ height: h, width: w, borderRadius: r }} aria-hidden />
}

export function Carregando({ linhas = 3 }: { linhas?: number }) {
  return (
    <div className="page" aria-busy="true" aria-live="polite">
      <div style={{ height: 70 }} />
      <div className="col-gap">
        {Array.from({ length: linhas }, (_, i) => <Skel key={i} h={88} r={14} />)}
      </div>
    </div>
  )
}

export function ListaSkel({ n = 4, h = 72 }: { n?: number; h?: number }) {
  return <div className="col-gap" aria-busy="true">{Array.from({ length: n }, (_, i) => <Skel key={i} h={h} r={14} />)}</div>
}

export function Erro({ erro, tentar }: { erro: unknown; tentar?: () => void }) {
  const msg = erro instanceof Error ? erro.message : 'Algo deu errado.'
  return (
    <div className="erro-box" role="alert">
      <AlertTriangle size={20} />
      <div className="grow">
        <b>Não foi possível carregar</b>
        <p>{msg}</p>
        {tentar && <button className="link-btn mt-8" onClick={tentar}><RefreshCw size={14} /> Tentar novamente</button>}
      </div>
    </div>
  )
}

export function Vazio({ titulo, children, icone }: { titulo: string; children?: ReactNode; icone?: ReactNode }) {
  return (
    <div className="vazio">
      {icone ?? <Inbox size={40} />}
      <strong>{titulo}</strong>
      {children}
    </div>
  )
}
