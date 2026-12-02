import { Link } from 'react-router-dom'
import { Bookmark, Building2, ChevronRight, Clock, MapPin, Star, Trash2 } from 'lucide-react'
import TopBar from '../components/TopBar'
import { Vazio } from '../components/Estados'
import { favoritos, type ItemFavorito } from '../lib/store'

const GRUPOS: { tipo: ItemFavorito['tipo']; titulo: string; icone: React.ReactNode }[] = [
  { tipo: 'procedimento', titulo: 'Procedimentos', icone: <Bookmark size={18} /> },
  { tipo: 'aula', titulo: 'Aulas', icone: <Clock size={18} /> },
  { tipo: 'local', titulo: 'Locais', icone: <MapPin size={18} /> },
  { tipo: 'setor', titulo: 'Setores', icone: <Building2 size={18} /> },
]

export default function Favoritos() {
  const { itens } = favoritos.use()
  const remover = (i: ItemFavorito) => favoritos.set(s => ({ itens: s.itens.filter(x => !(x.tipo === i.tipo && x.chave === i.chave)) }))
  return (
    <div className="page narrow">
      <TopBar titulo="Favoritos" voltar={false} />
      {itens.length === 0 ? (
        <Vazio titulo="Nada salvo ainda" icone={<Star size={40} />}>
          <p className="small">Toque no coração ou no marcador em procedimentos, aulas, locais e setores para acessá-los rapidamente aqui.</p>
          <Link to="/resolver" className="btn sec sm mt-16">Explorar procedimentos</Link>
        </Vazio>
      ) : GRUPOS.map(g => {
        const lista = itens.filter(i => i.tipo === g.tipo)
        if (!lista.length) return null
        return (
          <section key={g.tipo}>
            <h2 className="titulo-secao">{g.titulo}</h2>
            <div className="card lista">
              {lista.map(i => (
                <div key={i.chave} className="lista-item" style={{ paddingRight: 8 }}>
                  <div className="ic">{g.icone}</div>
                  <Link to={i.link} className="txt" style={{ color: 'inherit', textDecoration: 'none' }}><strong>{i.titulo}</strong>{i.subtitulo && <span>{i.subtitulo}</span>}</Link>
                  <button className="icon-btn" aria-label={`Remover ${i.titulo}`} onClick={() => remover(i)}><Trash2 size={17} /></button>
                  <Link to={i.link} aria-label="Abrir"><ChevronRight size={18} color="#a3b0a8" /></Link>
                </div>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
