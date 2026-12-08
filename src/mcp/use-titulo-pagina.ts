import { useEffect, useState } from "react";
import { TITULOS_PAGINA, linguaDaMesa, type LinguaUi, type PaginaMesa, type TituloPagina } from "./titulos-pagina";

export function useTituloPagina(pagina: PaginaMesa): TituloPagina {
  const [lingua, setLingua] = useState<LinguaUi>("pt");
  useEffect(() => {
    const proxima = linguaDaMesa();
    setLingua(proxima);
    document.title = TITULOS_PAGINA[pagina][proxima].documento;
    document.documentElement.lang = proxima === "en" ? "en" : "pt";
  }, [pagina]);
  return TITULOS_PAGINA[pagina][lingua];
}
