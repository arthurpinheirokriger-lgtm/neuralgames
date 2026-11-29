import { createFileRoute, Link } from "@tanstack/react-router";
import { Casca } from "@/web/casca";
import { useLingua } from "@/web/lingua";
import { TEXTOS } from "@/web/textos";

export const Route = createFileRoute("/conectar")({ component: Conectar });

function Conectar() {
  const [lingua, mudar] = useLingua();
  const t = TEXTOS[lingua];
  return (
    <Casca lingua={lingua} aoMudar={mudar}>
      <h1>{t.conectar.titulo}</h1>
      <p className="ne-sub">{t.conectar.intro}</p>
      {t.conectar.blocos.map((bloco) => (
        <section key={bloco.titulo} className="ne-bloco">
          <h2>{bloco.titulo}</h2>
          <ol>
            {bloco.passos.map((passo) => (
              <li key={passo}>{passo}</li>
            ))}
          </ol>
        </section>
      ))}
      <p>
        <Link to="/estudio" className="ne-secundario">
          {t.estudio}
        </Link>
      </p>
    </Casca>
  );
}
