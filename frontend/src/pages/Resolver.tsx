import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, MapPin, MessageSquarePlus, Search, SearchX, X } from 'lucide-react'
import { api } from '../api/cliente'
import TopBar from '../components/TopBar'
import { Erro, ListaSkel, Vazio } from '../components/Estados'
import { IconeLocal, IconeProcedimento } from '../components/Icones'
import Sinalizar from '../components/Sinalizar'
import { descreverLocal, nivelLabel } from '../lib/formato'

/** Remove expressões de pergunta para buscar locais ("onde fica a secretaria?" -> "secretaria"). */
function termoLocal(q: string) {
  return q.toLowerCase().replace(/[?!.]/g, '')
    .replace(/^(onde (fica|é|e|está|esta|encontro)|como (chego|chegar) (a|ao|à|na|no)?|cadê|cade)\s*/, '')
    .replace(/^(o|a|os|as)\s+/, '').trim()
}

export default function Resolver() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const cat = params.get('categoria') ?? ''
  const [texto, setTexto] = useState(q)
  useEffect(() => setTexto(q), [q])

  const busca = useQuery({ queryKey: ['busca', q], queryFn: () => api.buscar(q), enabled: q.length >= 2 })
  const locais = useQuery({ queryKey: ['locais-busca', q], queryFn: () => api.locais(termoLocal(q)), enabled: termoLocal(q).length >= 3 })
  const categorias = useQuery({ queryKey: ['categorias'], queryFn: api.categorias })
  const lista = useQuery({ queryKey: ['procedimentos', cat], queryFn: () => api.procedimentos(cat || undefined), enabled: q.length < 2 })

  const enviar = (e: FormEvent) => { e.preventDefault(); setParams(texto.trim() ? { q: texto.trim() } : {}) }
  const pergunta = /^(onde|como chego|cad[eê])/i.test(q)
  const locaisAchados = (locais.data ?? []).slice(0, pergunta ? 5 : 3)

  return (
    <div className="page narrow">
      <TopBar titulo="Como Resolvo?" esconderVoltarDesktop={false} />
      <form onSubmit={enviar} role="search" className="busca">
        <Search size={20} />
        <input className="input" style={{ height: 50 }} value={texto} onChange={e => setTexto(e.target.value)}
          placeholder="Descreva sua situação: perdi uma prova, trancar curso…" aria-label="O que você precisa resolver?" enterKeyHint="search" autoFocus={!q} />
        {texto && <button type="button" className="icon-btn limpar" aria-label="Limpar" onClick={() => { setTexto(''); setParams({}) }}><X size={18} /></button>}
      </form>

      {q.length >= 2 ? (
        <>
          {busca.isLoading && <div className="mt-16"><ListaSkel /></div>}
          {busca.isError && <div className="mt-16"><Erro erro={busca.error} tentar={() => busca.refetch()} /></div>}

          {pergunta && locaisAchados.length > 0 && <LocaisEncontrados locais={locaisAchados} />}

          {busca.data && busca.data.resultados.length > 0 && (
            <>
              <h2 className="titulo-secao">Procedimentos relacionados <span className="muted small" style={{ fontWeight: 500 }}>· “{q}”</span></h2>
              <div className="card lista">
                {busca.data.resultados.map((r, i) => (
                  <Link key={r.slug} className="lista-item" to={`/resolver/${r.slug}`}>
                    <div className="ic"><IconeProcedimento nome={r.icone} /></div>
                    <div className="txt">
                      <strong>{r.nome} {i === 0 && (r.relevancia ?? 0) > .8 && <span className="badge" style={{ marginLeft: 6, verticalAlign: 'middle' }}>Melhor resultado</span>}</strong>
                      <span>{r.descricaoResumida}</span>
                      <span className="xsmall mt-8" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <span className="badge neutro">{r.categoria}</span>
                        {r.niveis.map(n => <span key={n} className="badge azul">{nivelLabel(n)}</span>)}
                      </span>
                    </div>
                    <ChevronRight size={18} />
                  </Link>
                ))}
              </div>
            </>
          )}

          {!pergunta && locaisAchados.length > 0 && <LocaisEncontrados locais={locaisAchados} />}

          {busca.data && busca.data.resultados.length === 0 && (
            <>
              {locaisAchados.length === 0 && (
                <Vazio titulo="Não encontramos um procedimento compatível" icone={<SearchX size={42} />}>
                  <p className="small">Tente descrever de outra forma ou navegue pelas categorias abaixo.</p>
                </Vazio>
              )}
              <div className="info-box"><MessageSquarePlus size={20} />
                <div>Não achou o que precisava? Avise a equipe para que essa orientação seja incluída.<div className="mt-8">
                  <Sinalizar entidade="BUSCA" rotulo={`Informar que falta: “${q}”`} /></div></div>
              </div>
              <h2 className="titulo-secao">Categorias</h2>
              <div className="chips" style={{ flexWrap: 'wrap' }}>
                {busca.data.categoriasSugeridas.map(c => <Link key={c.nome} className="chip" to={`/resolver?categoria=${encodeURIComponent(c.nome)}`}>{c.nome} <span className="muted">{c.total}</span></Link>)}
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div className="chips mt-16">
            <button className={`chip ${!cat ? 'on' : ''}`} onClick={() => setParams({})}>Todos</button>
            {categorias.data?.map(c => (
              <button key={c.nome} className={`chip ${cat === c.nome ? 'on' : ''}`} onClick={() => setParams({ categoria: c.nome })}>{c.nome}</button>
            ))}
          </div>
          <h2 className="titulo-secao">{cat || 'Todos os procedimentos'}</h2>
          {lista.isLoading ? <ListaSkel /> : lista.isError ? <Erro erro={lista.error} tentar={() => lista.refetch()} /> : (
            <div className="card lista">
              {lista.data?.map(r => (
                <Link key={r.slug} className="lista-item" to={`/resolver/${r.slug}`}>
                  <div className="ic"><IconeProcedimento nome={r.icone} /></div>
                  <div className="txt"><strong>{r.nome}</strong><span>{r.descricaoResumida}</span></div>
                  <ChevronRight size={18} />
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function LocaisEncontrados({ locais }: { locais: { codigo: string; nome: string; tipo: string; bloco?: string; andar: number }[] }) {
  return (
    <>
      <h2 className="titulo-secao"><MapPin size={17} /> Locais no campus</h2>
      <div className="card lista">
        {locais.map(l => (
          <Link key={l.codigo} className="lista-item" to={`/mapa?destino=${l.codigo}`}>
            <div className="ic" style={{ background: 'var(--purple-bg)', color: 'var(--purple)' }}><IconeLocal tipo={l.tipo} /></div>
            <div className="txt"><strong>{l.nome}</strong><span>{descreverLocal(l) || 'Ver no mapa'}</span></div>
            <span className="btn xs sec">Como chegar</span>
          </Link>
        ))}
      </div>
    </>
  )
}
