import { useEffect, useState } from "react";
import type { Lingua } from "../web/textos";

/** A mesma chave que os painéis já gravavam. Um seletor vale para o estúdio inteiro. */
export const CHAVE_LINGUA = "neuralgames.packs.lingua";

const EVENTO = "neuralgames-lingua";

/** /en/… fica em inglês. Fora isso, vale o idioma que a pessoa escolheu. */
export function linguaDaRota(pathname: string, guardada: Lingua | null): Lingua {
  if (pathname === "/en" || pathname.startsWith("/en/")) return "en";
  if (guardada === "en" || guardada === "pt") return guardada;
  return "pt";
}

export function lerLinguaGuardada(): Lingua | null {
  try {
    const guardada = localStorage.getItem(CHAVE_LINGUA);
    if (guardada === "en" || guardada === "pt") return guardada;
  } catch {
    /* sem armazenamento */
  }
  return null;
}

export function gravarLingua(proxima: Lingua) {
  try {
    localStorage.setItem(CHAVE_LINGUA, proxima);
  } catch {
    /* sem armazenamento */
  }
  if (typeof document !== "undefined") document.documentElement.lang = proxima === "en" ? "en" : "pt";
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENTO, { detail: proxima }));
}

export function useLinguaUi(): [Lingua, (proxima: Lingua) => void] {
  const [lingua, setLingua] = useState<Lingua>("pt");
  useEffect(() => {
    const atual = lerLinguaGuardada();
    if (atual) {
      setLingua(atual);
      document.documentElement.lang = atual === "en" ? "en" : "pt";
    }
    const aoMudar = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (detail === "en" || detail === "pt") setLingua(detail);
    };
    window.addEventListener(EVENTO, aoMudar);
    return () => window.removeEventListener(EVENTO, aoMudar);
  }, []);
  return [lingua, gravarLingua];
}
