import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { gravarLingua, lerLinguaGuardada, linguaDaRota } from "../mcp/lingua-ui";
import { TEXTOS, type Lingua } from "./textos";

export function PaginaNaoEncontrada() {
  const pathname = useRouterState({ select: (estado) => estado.location.pathname });
  const [guardada, setGuardada] = useState<Lingua | null>(() =>
    typeof window === "undefined" ? null : lerLinguaGuardada(),
  );
  useEffect(() => {
    const lida = lerLinguaGuardada();
    setGuardada(lida);
    if (pathname === "/en" || pathname.startsWith("/en/")) gravarLingua("en");
    else document.documentElement.lang = linguaDaRota(pathname, lida) === "en" ? "en" : "pt";
  }, [pathname]);
  const lingua = linguaDaRota(pathname, guardada);
  const t = TEXTOS[lingua].paginas;
  const inicio = lingua === "en" ? "/en" : "/";
  return (
    <main className="mcp-doc">
      <h1>{t.naoEncontrada}</h1>
      <p>
        <a className="mcp-alvo-link" href={inicio}>
          {t.voltarInicio}
        </a>{" "}
        <a className="mcp-alvo-link" href="/estudio">
          {t.irEstudio}
        </a>
      </p>
    </main>
  );
}
