export type LinguaPacks = "pt" | "en";

export type TextosPacks = {
  titulo: string;
  intro: string;
  publico: string;
  legenda: string;
  pedidos: string;
  catalogo: string;
  vazioPedidos: string;
  vazioCatalogo: string;
  aprovar: string;
  recusar: string;
  exemplo: string;
  naoInstala: string;
  destino: string;
  tamanho: string;
  creditos: string;
  tamanhoAusente: string;
  idioma: string;
  erroLista: string;
  cc0: string;
  pedeCredito: string;
  licencaInclara: string;
  status: Record<string, string>;
  tipos: Record<string, string>;
};

export const TEXTOS_PACKS: Record<LinguaPacks, TextosPacks> = {
  pt: {
    titulo: "Packs de assets",
    intro:
      "A IA pede a instalação. Você aprova ou recusa. Nada é baixado antes disso. O crédito entra em CREDITOS.md, na raiz do projeto.",
    publico: "Instalação de assets desligada neste endereço. Nada é baixado.",
    legenda: "Verde: CC0. Amarela: crédito obrigatório. Vermelha: licença não clara, não instala.",
    pedidos: "Pedidos",
    catalogo: "Catálogo",
    vazioPedidos: "Nenhum pedido.",
    vazioCatalogo: "Nenhum pack no manifesto.",
    aprovar: "Aprovar",
    recusar: "Recusar",
    exemplo: "Exemplo",
    naoInstala: "Não pode ser instalado",
    destino: "Destino",
    tamanho: "Tamanho",
    creditos: "Créditos",
    tamanhoAusente: "não informado",
    idioma: "Idioma",
    erroLista: "Não deu para carregar os pedidos. Confira se o motor está rodando e tente de novo.",
    cc0: "CC0",
    pedeCredito: "Crédito obrigatório",
    licencaInclara: "Licença não clara",
    status: {
      pendente: "pendente",
      baixando: "baixando",
      aprovado: "aprovado",
      negado: "recusado",
      instalado: "instalado",
      falhou: "falhou",
    },
    tipos: {
      sprites: "Sprites",
      sons: "Sons",
      musica: "Música",
      "3d": "3D",
      efeitos: "Efeitos",
      ceus: "Céus HDRI",
    },
  },
  en: {
    titulo: "Asset packs",
    intro:
      "The AI requests the install. You approve or decline. Nothing is downloaded before that. Credit is written to CREDITOS.md, at the project root.",
    publico: "Asset installation is off at this address. Nothing is downloaded.",
    legenda:
      "Green: CC0. Yellow: credit required. Red: license unclear, and it cannot be installed.",
    pedidos: "Requests",
    catalogo: "Catalog",
    vazioPedidos: "No requests.",
    vazioCatalogo: "No packs in the manifest.",
    aprovar: "Approve",
    recusar: "Decline",
    exemplo: "Example",
    naoInstala: "Cannot be installed",
    destino: "Destination",
    tamanho: "Size",
    creditos: "Credits",
    tamanhoAusente: "not set",
    idioma: "Language",
    erroLista: "Couldn't load the requests. Check that the engine is running and try again.",
    cc0: "CC0",
    pedeCredito: "Credit required",
    licencaInclara: "License unclear",
    status: {
      pendente: "pending",
      baixando: "downloading",
      aprovado: "approved",
      negado: "declined",
      instalado: "installed",
      falhou: "failed",
    },
    tipos: {
      sprites: "Sprites",
      sons: "Sounds",
      musica: "Music",
      "3d": "3D",
      efeitos: "Effects",
      ceus: "HDRI skies",
    },
  },
};

export function rotuloLicenca(lingua: LinguaPacks, cor: string): string {
  const textos = TEXTOS_PACKS[lingua];
  if (cor === "verde") return textos.cc0;
  if (cor === "amarela") return textos.pedeCredito;
  return textos.licencaInclara;
}
