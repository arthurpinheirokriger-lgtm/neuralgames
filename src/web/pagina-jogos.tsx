import { useState } from "react";
import { BlocoLista } from "./lista-form";
import { Moldura } from "./moldura";
import { Palco } from "./palco";
import { caminho, TEXTOS, type Lingua } from "./textos";

export function PaginaJogos({ lingua }: { lingua: Lingua }) {
  const t = TEXTOS[lingua];
  const [exemplo, setExemplo] = useState(0);
  const [jogando, setJogando] = useState(false);

  function abrir(indice: number) {
    setExemplo(indice);
    setJogando(true);
    document.getElementById("palco")?.scrollIntoView({ block: "start" });
  }

  return (
    <Moldura lingua={lingua} pagina="jogos">
      <section className="hero">
        <div className="wrap">
          <h1>{t.jogosTitulo}</h1>
          <p>{t.jogosApoio}</p>
          <Palco lingua={lingua} exemplo={exemplo} jogando={jogando} aoJogar={() => setJogando((atual) => !atual)} />
        </div>
      </section>
      <section className="site-section" aria-labelledby="biblioteca-titulo">
        <div className="wrap">
          <h2 id="biblioteca-titulo">{t.biblioteca}</h2>
          <div className="games-grid">
            {[0, 1, 2, 3].map((indice) => (
              <article key={indice} className="game-card">
                <Miniatura indice={indice} nome={`${t.exemplo} ${indice + 1}`} />
                <div className="game-card__body">
                  <h3>
                    {t.exemplo} {indice + 1}
                  </h3>
                  <button type="button" className="btn btn--primary" onClick={() => abrir(indice)}>
                    {t.jogarNavegador}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="site-section">
        <div className="wrap">
          <h2>{t.conectarIas}</h2>
          <p>{t.conectarLinha}</p>
          <a className="btn btn--secondary" href={caminho(lingua, "conectar")}>
            {t.nav.conectar}
          </a>
        </div>
      </section>
      <BlocoLista lingua={lingua} />
    </Moldura>
  );
}

function Miniatura({ indice, nome }: { indice: number; nome: string }) {
  const cores = ["#4ade80", "#5ad1ff", "#fb923c", "#fbbf24"];
  return (
    <div className="game-card__preview" role="img" aria-label={`${nome}`}>
      <svg viewBox="0 0 160 100" width="100%" height="100%" aria-hidden="true">
        <rect width="160" height="100" fill="#0b0d12" />
        {Array.from({ length: 8 }, (_, i) => (
          <line key={`v${i}`} x1={i * 20} y1="0" x2={i * 20} y2="100" stroke="#1c2433" />
        ))}
        {Array.from({ length: 5 }, (_, i) => (
          <line key={`h${i}`} x1="0" y1={i * 20} x2="160" y2={i * 20} stroke="#1c2433" />
        ))}
        <rect x={12 + indice * 6} y="62" width="50" height="8" fill="#3a4460" />
        <rect x={28 + indice * 4} y="46" width="14" height="12" fill={cores[indice]} />
        <rect x="92" y="40" width="40" height="8" fill="#3a4460" />
        <rect x="112" y="24" width="10" height="14" fill="#f87171" />
      </svg>
    </div>
  );
}
