/** Id partilhado pelo botão e pelo aviso (aria-describedby). */
export const AVISO_RODAR_ID = "aviso-rodar-agentes";

export type SituacaoBotao = "publico" | "aguarda" | "aviso" | "sem-ia";

export function situacaoDoBotao(entrada: { publico: boolean; conectada: boolean | null }): SituacaoBotao {
  if (entrada.publico) return "publico";
  if (entrada.conectada === null) return "aguarda";
  if (!entrada.conectada) return "sem-ia";
  return "aviso";
}

export function blocoDoBotao(situacao: SituacaoBotao): {
  aviso: boolean;
  semIa: boolean;
  botao: boolean;
  describedBy: string | null;
} {
  if (situacao === "aviso") {
    return { aviso: true, semIa: false, botao: true, describedBy: AVISO_RODAR_ID };
  }
  if (situacao === "sem-ia") {
    return { aviso: false, semIa: true, botao: false, describedBy: null };
  }
  return { aviso: false, semIa: false, botao: false, describedBy: null };
}

type FrasesNota = { equipeFalhou: string; semIa: string; equipeCalada: string };

/** O que a Mesa mostra depois de «Rodar agentes». Status 0 é a rede que não respondeu. */
export function notaAposRodar(
  entrada: { status: number; ok: boolean; texto: string },
  frases: FrasesNota,
): string {
  if (entrada.status === 0 || entrada.status === 502) return frases.equipeFalhou;
  if (entrada.status === 503) return frases.semIa;
  if (!entrada.ok && entrada.status >= 500) return frases.equipeFalhou;
  return entrada.texto || frases.equipeCalada;
}
