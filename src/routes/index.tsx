import { createFileRoute, Link } from "@tanstack/react-router";
import { Casca } from "@/web/casca";
import { useLingua } from "@/web/lingua";
import { LISTA_ESPERA, TEXTOS } from "@/web/textos";

export const Route = createFileRoute("/")({ component: Inicio });

function Inicio() {
  const [lingua, mudar] = useLingua();
  const t = TEXTOS[lingua];
  return (
    <Casca lingua={lingua} aoMudar={mudar}>
      <p className="ne-selo">{t.selo}</p>
      <h1>{t.h1}</h1>
      <p className="ne-sub">{t.sub}</p>
      <div className="ne-acoes">
        <a className="ne-cta" href={LISTA_ESPERA}>
          {t.cta}
        </a>
        <button type="button" className="ne-breve" disabled>
          <span>{t.baixar}</span>
          <strong>{t.breve}</strong>
        </button>
        <Link to="/estudio" className="ne-secundario">
          {t.estudio}
        </Link>
      </div>
      <p className="ne-nota">{t.nota}</p>
      <h2>{t.como}</h2>
      <ol className="ne-passos">
        {t.passos.map((passo, indice) => (
          <li key={passo.titulo}>
            <span>{indice + 1}</span>
            <div>
              <strong>{passo.titulo}</strong>
              <p>{passo.texto}</p>
            </div>
          </li>
        ))}
      </ol>
      <h2>{t.controle}</h2>
      <ul className="ne-controle">
        {t.itens.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </Casca>
  );
}
