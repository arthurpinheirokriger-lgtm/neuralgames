import { useEffect, useState } from "react";
import type { Lingua } from "../web/textos";

/** A mesma chave que os painéis já gravavam. Um seletor vale para o estúdio inteiro. */
export const CHAVE_LINGUA = "neuralgames.packs.lingua";

export const EVENTO_LINGUA = "neuralgames-lingua";

/** Páginas do site cujo texto é português pela rota, não pelo idioma guardado. */
const PAGINAS_PT = new Set(["/", "/lista", "/neuralgames", "/conectar"]);

/** /en/… fica em inglês. Fora isso, vale o idioma que a pessoa escolheu. */
export function linguaDaRota(pathname: string, guardada: Lingua | null): Lingua {
  if (pathname === "/en" || pathname.startsWith("/en/")) return "en";
  if (guardada === "en" || guardada === "pt") return guardada;
  return "pt";
}

/** `<html lang>`: /en/… é inglês, as páginas fixas ficam em pt, o resto segue o guardado. */
export function langDoDocumento(pathname: string, guardada: Lingua | null): "pt" | "en" {
  if (pathname === "/en" || pathname.startsWith("/en/")) return "en";
  if (PAGINAS_PT.has(pathname)) return "pt";
  return guardada === "en" ? "en" : "pt";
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
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(EVENTO_LINGUA, { detail: proxima }));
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
    window.addEventListener(EVENTO_LINGUA, aoMudar);
    return () => window.removeEventListener(EVENTO_LINGUA, aoMudar);
  }, []);
  return [lingua, gravarLingua];
}
