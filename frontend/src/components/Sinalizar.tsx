import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Flag } from 'lucide-react'
import { api } from '../api/cliente'
import Modal from './Modal'
import { useToast } from './Toast'

/** RF58 – o estudante sinaliza informação possivelmente incorreta ou desatualizada. */
export default function Sinalizar({ entidade, registroId, rotulo = 'Esta informação está incorreta ou desatualizada?' }:
  { entidade: string; registroId?: number; rotulo?: string }) {
  const [aberto, setAberto] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const [contato, setContato] = useState('')
  const toast = useToast()
  const m = useMutation({
    mutationFn: () => api.sinalizar({ entidade, registroId, mensagem, contato: contato || undefined }),
    onSuccess: r => {
      setAberto(false); setMensagem(''); setContato('')
      toast(r.setor ? `Obrigado! Enviado para ${r.setor.sigla}.` : 'Obrigado! Sua sinalização foi registrada.')
    },
  })
  return (
    <>
      <button className="link-btn" onClick={() => setAberto(true)}><Flag size={15} /> {rotulo}</button>
      <Modal titulo="Sinalizar informação" aberto={aberto} fechar={() => setAberto(false)}
        rodape={<>
          <button className="btn ghost" onClick={() => setAberto(false)}>Cancelar</button>
          <button className="btn" disabled={mensagem.trim().length < 5 || m.isPending} onClick={() => m.mutate()}>
            {m.isPending ? 'Enviando…' : 'Enviar'}
          </button>
        </>}>
        <p className="muted small">Sua mensagem será encaminhada ao setor responsável pelo conteúdo. Não é preciso se identificar.</p>
        <label className="campo mt-16"><span>O que está errado?</span>
          <textarea className="textarea" value={mensagem} maxLength={1000} onChange={e => setMensagem(e.target.value)}
            placeholder="Ex.: o prazo informado mudou neste semestre…" autoFocus />
        </label>
        <label className="campo mt-12"><span>Contato para retorno (opcional)</span>
          <input className="input" value={contato} maxLength={160} onChange={e => setContato(e.target.value)} placeholder="seu e-mail institucional" />
        </label>
        {m.isError && <p className="small mt-8" style={{ color: 'var(--danger)' }}>{(m.error as Error).message}</p>}
      </Modal>
    </>
  )
}
