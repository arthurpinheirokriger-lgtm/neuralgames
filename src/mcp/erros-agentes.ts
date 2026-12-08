import { ESTUDIO, TEXTOS_EQUIPE, type LinguaEquipe } from "../web/textos-estudio.ts";

export const CODIGOS_AGENTE = [
  "ia_sem_chave",
  "ia_falhou",
  "pedido_vazio",
  "agentes_vazios",
  "json_invalido",
  "documento_invalido",
] as const;

export type CodigoAgente = (typeof CODIGOS_AGENTE)[number];

const FRASE_ESTUDIO = {
  ia_sem_chave: "semIa",
  ia_falhou: "equipeFalhou",
} as const;

const FRASE_EQUIPE = {
  pedido_vazio: "pedidoAusente",
  agentes_vazios: "agentesAusentes",
  json_invalido: "jsonPedido",
  documento_invalido: "documentoInvalido",
} as const;

export function ehCodigoAgente(valor: unknown): valor is CodigoAgente {
  return typeof valor === "string" && (CODIGOS_AGENTE as readonly string[]).includes(valor);
}

/** Texto visível do código, na língua pedida. Não olha a frase que veio no fio. */
export function textoDoCodigo(codigo: CodigoAgente, lingua: LinguaEquipe): string {
  if (codigo === "ia_sem_chave" || codigo === "ia_falhou") {
    return ESTUDIO[lingua][FRASE_ESTUDIO[codigo]];
  }
  return TEXTOS_EQUIPE[lingua][FRASE_EQUIPE[codigo]];
}

/**
 * Status HTTP da equipe. 503 só com o código `ia_sem_chave`.
 * O texto da resposta não entra na conta.
 */
export function statusDaEquipe(resultado: { ok: boolean; codigo?: string; agentes: readonly unknown[] }): number {
  if (resultado.ok) return 200;
  if (resultado.codigo === "ia_sem_chave") return 503;
  if (resultado.codigo === "ia_falhou") return 502;
  if (resultado.agentes.length === 0) return 400;
  return 502;
}

/** GET /api/agentes. O valor da chave não entra, e a resposta não fica em cache. */
export function respostaStatusIa(conectada: boolean): Response {
  return Response.json({ conectada }, { headers: { "cache-control": "no-store" } });
}

export type LeituraIa = "pendente" | "ok" | "falha";

/** Falha de rede ou HTTP na leitura do status. Não vira «sem IA». */
export function leituraDoStatus(entrada: { ok: boolean; conectada?: unknown } | null): {
  conectada: boolean | null;
  leitura: Exclude<LeituraIa, "pendente">;
} {
  if (!entrada || entrada.ok !== true) return { conectada: null, leitura: "falha" };
  return { conectada: entrada.conectada === true, leitura: "ok" };
}
