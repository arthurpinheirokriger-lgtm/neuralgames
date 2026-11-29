import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { TEXTOS, type Lingua } from "./textos";

export function Casca({ lingua, aoMudar, children }: { lingua: Lingua; aoMudar: (lingua: Lingua) => void; children: ReactNode }) {
  const t = TEXTOS[lingua];
  return (
    <div className="ne">
      <header className="ne-bar">
        <Link to="/" className="ne-logo">
          NeuralEngine
        </Link>
        <nav className="ne-nav" aria-label={t.nav.estudio}>
          <Link to="/estudio">{t.nav.estudio}</Link>
          <Link to="/biblioteca">{t.nav.biblioteca}</Link>
          <Link to="/conectar">{t.nav.conectar}</Link>
        </nav>
        <div className="ne-linguas" role="group" aria-label={t.nav.idioma}>
          <button type="button" aria-pressed={lingua === "pt"} onClick={() => aoMudar("pt")}>
            PT
          </button>
          <button type="button" aria-pressed={lingua === "en"} onClick={() => aoMudar("en")}>
            EN
          </button>
        </div>
      </header>
      <main className="ne-main">{children}</main>
      <footer className="ne-foot">{t.rodape}</footer>
    </div>
  );
}
