import { BlocoLista } from "./lista-form";
import { Moldura } from "./moldura";
import { caminho, TEXTOS, type Lingua } from "./textos";

const NEURALS: Array<{ id: string; letra: string; nome: string; cor: string; pronto: boolean }> = [
  { id: "games", letra: "N", nome: "NeuralGames", cor: "var(--app-games)", pronto: true },
  { id: "image", letra: "I", nome: "Imagem", cor: "var(--app-image)", pronto: false },
  { id: "video", letra: "V", nome: "Vídeo", cor: "var(--app-video)", pronto: false },
  { id: "music", letra: "M", nome: "Música", cor: "var(--app-music)", pronto: false },
  { id: "chat", letra: "C", nome: "Chat", cor: "var(--app-chat)", pronto: false },
  { id: "audio", letra: "Á", nome: "Áudio", cor: "var(--app-audio)", pronto: false },
  { id: "design", letra: "D", nome: "Design", cor: "var(--app-design)", pronto: false },
];

const NOMES_EN: Record<string, string> = {
  games: "NeuralGames",
  image: "Image",
  video: "Video",
  music: "Music",
  chat: "Chat",
  audio: "Audio",
  design: "Design",
};

export function Home({ lingua }: { lingua: Lingua }) {
  const t = TEXTOS[lingua];
  return (
    <Moldura lingua={lingua} pagina="inicio">
      <section className="hero">
        <div className="wrap">
          <p className="badge">{t.selo}</p>
          <h1>{t.h1}</h1>
          <p>{t.sub}</p>
          <div className="hero-actions">
            <a className="btn btn--primary" href={caminho(lingua, "lista")}>
              {t.cta}
            </a>
            <button type="button" className="btn btn--soon" disabled aria-disabled="true">
              {t.baixar}
            </button>
          </div>
        </div>
      </section>
      <section className="site-section" aria-labelledby="neurals-titulo">
        <div className="wrap">
          <h2 id="neurals-titulo" className="kicker">
            {t.neurals}
          </h2>
          <div className="neurals-grid">
            {NEURALS.map((item) => {
              const nome = lingua === "en" ? NOMES_EN[item.id] : item.nome;
              if (item.pronto) {
                return (
                  <a key={item.id} className="card-app card-app--available" href={caminho(lingua, "jogos")}>
                    <span className="card-app__icon" style={{ background: item.cor }} aria-hidden="true">
                      {item.letra}
                    </span>
                    <span className="card-app__name">{nome}</span>
                    <span className="card-app__status">{t.disponivel}</span>
                    <span className="btn btn--primary">{t.verBiblioteca}</span>
                  </a>
                );
              }
              return (
                <div key={item.id} className="card-app card-app--soon" aria-disabled="true">
                  <span className="card-app__icon" style={{ background: item.cor }} aria-hidden="true">
                    {item.letra}
                  </span>
                  <span className="card-app__name">{nome}</span>
                  <span className="badge badge--soon">{t.emBreve}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      <section className="site-section" aria-labelledby="como-titulo">
        <div className="wrap">
          <h2 id="como-titulo">{t.como}</h2>
          <ol className="steps">
            {t.passos.map((passo, indice) => (
              <li key={passo.titulo} className="step">
                <span className="step__num">{indice + 1}</span>
                <h3 className="step__title">{passo.titulo}</h3>
                <p className="step__body">{passo.texto}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="site-section" aria-labelledby="controle-titulo">
        <div className="wrap">
          <h2 id="controle-titulo">{t.controle}</h2>
          <ul className="control-list">
            {t.itens.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </section>
      <BlocoLista lingua={lingua} />
    </Moldura>
  );
}
