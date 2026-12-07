export type LinguaUi = "pt" | "en";

export type TituloPagina = { documento: string; cabeca: string; descricao: string };

export const CHAVE_LINGUA = "neuralgames.packs.lingua";

export const TITULOS_PAGINA = {
  pedidos: {
    pt: {
      documento: "Packs de assets — Neuron Hub",
      cabeca: "Packs de assets",
      descricao: "A IA pede a cópia. Você aprova ou recusa.",
    },
    en: {
      documento: "Asset packs — Neuron Hub",
      cabeca: "Asset packs",
      descricao: "The AI asks to copy a pack. You approve or refuse.",
    },
  },
  protocolo: {
    pt: {
      documento: "Protocolo — Neuron Hub",
      cabeca: "Protocolo",
      descricao: "Protocolo para uma IA criar o jogo.",
    },
    en: {
      documento: "Protocol — Neuron Hub",
      cabeca: "Protocol",
      descricao: "Protocol for an AI to build the game.",
    },
  },
} as const satisfies Record<string, Record<LinguaUi, TituloPagina>>;

export type PaginaMesa = keyof typeof TITULOS_PAGINA;

export function linguaGuardada(valor: string | null | undefined): LinguaUi {
  return valor === "en" ? "en" : "pt";
}

export function tituloDaPagina(pagina: PaginaMesa, lingua: LinguaUi = "pt"): TituloPagina {
  return TITULOS_PAGINA[pagina][lingua];
}

/** Lê a língua da mesa. No servidor fica em português, igual ao `<title>` inicial. */
export function linguaDaMesa(): LinguaUi {
  if (typeof localStorage === "undefined") return "pt";
  try {
    return linguaGuardada(localStorage.getItem(CHAVE_LINGUA));
  } catch {
    return "pt";
  }
}
