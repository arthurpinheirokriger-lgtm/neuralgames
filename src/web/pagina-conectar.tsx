import { Moldura } from "./moldura";
import { TEXTOS, type Lingua } from "./textos";

const IAS = ["ChatGPT", "Claude", "Grok"] as const;

export function PaginaConectar({ lingua }: { lingua: Lingua }) {
  const t = TEXTOS[lingua];
  return (
    <Moldura lingua={lingua} pagina="conectar">
      <section className="hero">
        <div className="wrap">
          <h1>{t.conectarIas}</h1>
          <p>
            {t.conectarIntro.split(t.endereco)[0]}
            <code className="mono">{t.endereco}</code>
            {t.conectarIntro.split(t.endereco)[1] ?? ""}
          </p>
        </div>
      </section>
      <section className="site-section">
        <div className="wrap">
          <h2>{t.preReq}</h2>
          <button type="button" className="btn btn--soon" disabled aria-disabled="true">
            {t.baixar}
          </button>
        </div>
      </section>
      <section className="site-section" aria-labelledby="escolha-ia">
        <div className="wrap">
          <h2 id="escolha-ia">{t.escolha}</h2>
          <div className="ia-grid">
            {IAS.map((nome) => (
              <a key={nome} className="ia-card" href={`#${nome.toLowerCase()}`}>
                {nome}
              </a>
            ))}
          </div>
        </div>
      </section>
      {IAS.map((nome) => (
        <section key={nome} id={nome.toLowerCase()} className="site-section" aria-labelledby={`titulo-${nome}`}>
          <div className="wrap">
            <h2 id={`titulo-${nome}`}>{nome}</h2>
            <ol className="steps">
              {t.passosIa.map((passo, indice) => (
                <li key={passo} className="step">
                  <span className="step__num">{indice + 1}</span>
                  <p className="step__body">{passo}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ))}
      <section className="site-section">
        <div className="wrap">
          <p>{t.notaHonesta}</p>
        </div>
      </section>
    </Moldura>
  );
}
