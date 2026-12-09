import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { api } from '../api/cliente'
import { entrarComGoogle } from '../lib/conta'

/** Client ID do "Entrar com Google" (Google Cloud Console), definido no build: VITE_GOOGLE_CLIENT_ID. */
const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? ''

type Gsi = {
  accounts: { id: {
    initialize: (c: Record<string, unknown>) => void
    renderButton: (el: HTMLElement, o: Record<string, unknown>) => void
  } }
}
declare global { interface Window { google?: Gsi } }

let carregando: Promise<void> | null = null
function carregarGsi() {
  if (window.google?.accounts?.id) return Promise.resolve()
  carregando ??= new Promise<void>((ok, falha) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => ok()
    s.onerror = () => { carregando = null; falha(new Error('Não foi possível carregar o login do Google. Verifique sua conexão.')) }
    document.head.appendChild(s)
  })
  return carregando
}

export default function EntrarGoogle({ aoEntrar }: { aoEntrar?: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const config = useQuery({ queryKey: ['estudante-config'], queryFn: api.estudante.config, staleTime: Infinity })
  const [erro, setErro] = useState('')
  const [entrando, setEntrando] = useState(false)
  const dominio = config.data?.dominio ?? 'estudante.ifto.edu.br'
  const ativo = !!CLIENT_ID && !!config.data?.loginGoogle

  useEffect(() => {
    if (!ativo || !ref.current) return
    let cancelado = false
    carregarGsi().then(() => {
      if (cancelado || !ref.current || !window.google) return
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        hd: dominio,               // mostra só contas do domínio institucional
        auto_select: false,
        callback: async (r: { credential: string }) => {
          setErro(''); setEntrando(true)
          try { await entrarComGoogle(r.credential); aoEntrar?.() }
          catch (e) { setErro((e as Error).message) }
          finally { setEntrando(false) }
        },
      })
      window.google.accounts.id.renderButton(ref.current, {
        type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', locale: 'pt-BR', width: 280,
      })
    }).catch(e => setErro((e as Error).message))
    return () => { cancelado = true }
  }, [ativo, dominio, aoEntrar])

  if (config.isLoading) return null
  if (!ativo) {
    return (
      <p className="xsmall muted row" style={{ gap: 6 }}><AlertTriangle size={14} />
        Login com Google ainda não configurado neste servidor.</p>
    )
  }
  return (
    <div className="col-gap" style={{ gap: 8 }}>
      <div ref={ref} aria-label="Entrar com Google" style={{ minHeight: 44, opacity: entrando ? 0.5 : 1 }} />
      <p className="xsmall muted">Somente e-mails <b>@{dominio}</b>.</p>
      {entrando && <p className="small muted">Entrando…</p>}
      {erro && <p className="small" role="alert" style={{ color: 'var(--danger)' }}>{erro}</p>}
    </div>
  )
}
