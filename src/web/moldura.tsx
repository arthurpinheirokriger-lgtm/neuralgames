import { useEffect, type ReactNode } from "react";
import { gravarLingua } from "../mcp/lingua-ui";
import { caminho, TEXTOS, type Lingua, type Pagina } from "./textos";

const TEMA = "neuralgames.tema";

function lerTema(): "light" | "dark" {
  if (typeof document === "undefined") return "dark";
  const marca = document.documentElement.getAttribute("data-theme");
  if (marca === "light" || marca === "dark") return marca;
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function Moldura({ lingua, pagina, children }: { lingua: Lingua; pagina: Pagina; children: ReactNode }) {
  const t = TEXTOS[lingua];

  useEffect(() => {
    gravarLingua(lingua);
    document.documentElement.lang = lingua === "en" ? "en" : "pt";
    const pares: Array<[string, string]> = [
      ["pt", caminho("pt", pagina)],
      ["en", caminho("en", pagina)],
      ["x-default", caminho("pt", pagina)],
    ];
    const criados: HTMLLinkElement[] = [];
    for (const [lang, href] of pares) {
      const link = document.createElement("link");
      link.rel = "alternate";
      link.hreflang = lang;
      link.href = new URL(href, window.location.origin).href;
      link.dataset.hub = "alternate";
      document.head.appendChild(link);
      criados.push(link);
    }
    return () => {
      for (const link of criados) link.remove();
    };
  }, [lingua, pagina]);

  function trocarTema() {
    const proximo = lerTema() === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", proximo);
    try {
      localStorage.setItem(TEMA, proximo);
    } catch {
      /* cota */
    }
  }

  const itens: Array<[Pagina, string]> = [
    ["inicio", t.nav.inicio],
    ["jogos", t.nav.jogos],
    ["conectar", t.nav.conectar],
    ["lista", t.nav.lista],
  ];

  return (
    <>
      <a className="skip-link" href="#conteudo">
        {t.nav.pular}
      </a>
      <header className="site-header">
        <div className="wrap site-header__inner">
          <a className="logo" href={caminho(lingua, "inicio")}>
            <span className="logo__mark" aria-hidden="true">
              N
            </span>
            <span className="logo__word">Neuron Hub</span>
          </a>
          <nav className="site-nav" aria-label={t.nav.inicio}>
            {itens.map(([id, nome]) => (
              <a key={id} href={caminho(lingua, id)} aria-current={id === pagina ? "page" : undefined}>
                {nome}
              </a>
            ))}
          </nav>
          <div className="header-tools">
            <button type="button" className="btn btn--secondary tema-btn" onClick={trocarTema}>
              {lingua === "pt" ? "Tema" : "Theme"}
            </button>
            <div className="lang" role="group" aria-label={lingua === "pt" ? "Idioma" : "Language"}>
              <a href={caminho("pt", pagina)} hrefLang="pt" lang="pt" aria-current={lingua === "pt" ? "true" : undefined}>
                PT
              </a>
              <a href={caminho("en", pagina)} hrefLang="en" lang="en" aria-current={lingua === "en" ? "true" : undefined}>
                EN
              </a>
            </div>
            <button type="button" className="btn btn--soon" disabled aria-disabled="true">
              {t.baixar}
            </button>
          </div>
        </div>
      </header>
      <main id="conteudo" className="site-main">
        {children}
      </main>
      <footer className="site-footer">
        <div className="wrap">
          <p>{t.rodape}</p>
        </div>
      </footer>
    </>
  );
}
