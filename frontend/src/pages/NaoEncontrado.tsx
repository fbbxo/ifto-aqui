import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Vazio } from '../components/Estados'

export default function NaoEncontrado() {
  return (
    <div className="page narrow" style={{ paddingTop: 60 }}>
      <Vazio titulo="Página não encontrada" icone={<Compass size={44} />}>
        <p className="small">O endereço pode ter mudado. Que tal voltar ao início?</p>
        <Link to="/" className="btn mt-16">Ir para o início</Link>
      </Vazio>
    </div>
  )
}
