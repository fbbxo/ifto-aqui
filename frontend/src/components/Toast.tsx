import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { CheckCircle2 } from 'lucide-react'

const Ctx = createContext<(msg: string) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null)
  const t = useRef<number>(undefined)
  const mostrar = useCallback((m: string) => {
    setMsg(m)
    window.clearTimeout(t.current)
    t.current = window.setTimeout(() => setMsg(null), 2800)
  }, [])
  return (
    <Ctx.Provider value={mostrar}>
      {children}
      {msg && <div className="toast" role="status"><CheckCircle2 size={18} color="#7bd89c" />{msg}</div>}
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
