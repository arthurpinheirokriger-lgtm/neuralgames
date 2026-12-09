import { ehCodigoAgente, type CodigoAgente, type LeituraIa } from "./erros-agentes.ts";

/** Id partilhado pelo botão e pelo aviso (aria-describedby). */
export const AVISO_RODAR_ID = "aviso-rodar-agentes";

export type SituacaoBotao = "publico" | "aguarda" | "aviso" | "sem-ia" | "leitura";

export function situacaoDoBotao(entrada: {
  publico: boolean;
  conectada: boolean | null;
  leitura?: LeituraIa;
}): SituacaoBotao {
  if (entrada.publico) return "publico";
  if (entrada.leitura === "falha") return "leitura";
  if (entrada.conectada === null) return "aguarda";
  if (!entrada.conectada) return "sem-ia";
  return "aviso";
}

export function blocoDoBotao(situacao: SituacaoBotao): {
  aviso: boolean;
  semIa: boolean;
  botao: boolean;
  leitura: boolean;
  describedBy: string | null;
} {
  if (situacao === "aviso") {
    return { aviso: true, semIa: false, botao: true, leitura: false, describedBy: AVISO_RODAR_ID };
  }
  if (situacao === "sem-ia") {
    return { aviso: false, semIa: true, botao: false, leitura: false, describedBy: null };
  }
  if (situacao === "leitura") {
    return { aviso: false, semIa: false, botao: false, leitura: true, describedBy: null };
  }
  return { aviso: false, semIa: false, botao: false, leitura: false, describedBy: null };
}

type FrasesNota = {
  equipeFalhou: string;
  semIa: string;
  equipeCalada: string;
  pedidoAusente?: string;
  agentesAusentes?: string;
  jsonPedido?: string;
  documentoInvalido?: string;
};

const POR_CODIGO: Record<CodigoAgente, keyof FrasesNota> = {
  ia_sem_chave: "semIa",
  ia_falhou: "equipeFalhou",
  pedido_vazio: "pedidoAusente",
  agentes_vazios: "agentesAusentes",
  json_invalido: "jsonPedido",
  documento_invalido: "documentoInvalido",
};

/** O que a Mesa mostra depois de «Rodar agentes». Código ou status; o texto do fio não decide. */
export function notaAposRodar(
  entrada: { status: number; ok: boolean; texto: string; codigo?: string },
  frases: FrasesNota,
): string {
  if (ehCodigoAgente(entrada.codigo)) {
    const frase = frases[POR_CODIGO[entrada.codigo]];
    if (frase) return frase;
  }
  if (entrada.status === 0 || entrada.status === 502) return frases.equipeFalhou;
  if (entrada.status === 503) return frases.semIa;
  if (!entrada.ok && entrada.status >= 500) return frases.equipeFalhou;
  return entrada.texto || frases.equipeCalada;
}
