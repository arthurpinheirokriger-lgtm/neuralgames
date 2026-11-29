import { useEffect, useState } from "react";
import type { Lingua } from "./textos";

const CHAVE = "neuralgames.lingua.v1";

export function useLingua(): [Lingua, (lingua: Lingua) => void] {
  const [lingua, setLingua] = useState<Lingua>("pt");
  useEffect(() => {
    try {
      const guardada = localStorage.getItem(CHAVE);
      if (guardada === "en" || guardada === "pt") setLingua(guardada);
    } catch {
      /* cota */
    }
  }, []);
  function mudar(proxima: Lingua) {
    setLingua(proxima);
    try {
      localStorage.setItem(CHAVE, proxima);
    } catch {
      /* cota */
    }
    if (typeof document !== "undefined") document.documentElement.lang = proxima === "en" ? "en" : "pt-BR";
  }
  return [lingua, mudar];
}
