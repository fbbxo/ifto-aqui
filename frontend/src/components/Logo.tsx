import { Link } from 'react-router-dom'

export default function Logo() {
  return (
    <Link to="/" className="logo" aria-label="IFTO Aqui – página inicial">
      <span className="ifto"><i aria-hidden />IFTO</span><span className="aqui">Aqui</span>
    </Link>
  )
}
