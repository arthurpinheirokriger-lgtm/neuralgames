import type { Passo } from "./sim.ts";

export type FrasesFim = {
  fimCaiu: string;
  fimInimigo: string;
  fimBandeira: string;
  fimEstrela: string;
  fimMeta: string;
  fimTempo: string;
  fimDerrota: string;
  semJogador: string;
};

export type ContextoFim = {
  tipo: "vitoria" | "derrota" | "tempo" | "semJogador";
  caiu: boolean;
  regra: string;
  entidade: string;
  tocou: string[];
  vitoria: string;
  derrota: string;
  regras: Array<{ id: string; nome: string; quando: string }>;
  entidades: Array<{ id: string; papel: string }>;
};

export function contextoDoPasso(
  jogo: {
    vitoria: string;
    derrota: string;
    regras: Array<{ id: string; nome: string; quando: string }>;
    entidades: Array<{ id: string; papel: string }>;
  },
  passo: Pick<Passo, "caiu" | "regra" | "entidade" | "tocou">,
  tipo: "vitoria" | "derrota",
): ContextoFim {
  return {
    tipo,
    caiu: passo.caiu,
    regra: passo.regra,
    entidade: passo.entidade,
    tocou: passo.tocou,
    vitoria: jogo.vitoria,
    derrota: jogo.derrota,
    regras: jogo.regras,
    entidades: jogo.entidades,
  };
}

export function contextoTempo(): ContextoFim {
  return {
    tipo: "tempo",
    caiu: false,
    regra: "",
    entidade: "",
    tocou: [],
    vitoria: "",
    derrota: "",
    regras: [],
    entidades: [],
  };
}

export function contextoSemJogador(): ContextoFim {
  return { ...contextoTempo(), tipo: "semJogador" };
}

function semAcento(valor: string): string {
  return valor.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

function ehFrase(texto: string): boolean {
  const limpo = texto.trim().replace(/[.!]+$/u, "");
  return limpo.split(/\s+/).filter(Boolean).length >= 3;
}

function regraDeQueda(ctx: ContextoFim): boolean {
  if (ctx.caiu) return true;
  const item = ctx.regras.find((regra) => regra.id === ctx.regra);
  const texto = semAcento(`${item?.quando ?? ""} ${item?.nome ?? ""} ${ctx.regra}`);
  return /\bcai\b/.test(texto) || texto.includes("queda") || texto.includes("buraco") || texto.includes("fora da tela");
}

function foiInimigo(ctx: ContextoFim): boolean {
  if (regraDeQueda(ctx)) return false;
  const papeis = new Map(ctx.entidades.map((entidade) => [entidade.id, entidade.papel]));
  const inimigo = (id: string) => id === "espinho" || papeis.get(id) === "inimigo";
  if (inimigo(ctx.entidade) || ctx.tocou.some(inimigo)) return true;
  const item = ctx.regras.find((regra) => regra.id === ctx.regra);
  const quando = semAcento(item?.quando ?? "");
  return quando.includes("inimigo") || quando.includes("espinho");
}

/**
 * Frase do fim da fase para a pessoa. Não mostra o id da regra.
 * A classificação usa o que o passo já sabe (caiu, toque, papel); o motor não muda.
 */
export function textoFimFase(ctx: ContextoFim, frases: FrasesFim): string {
  if (ctx.tipo === "tempo") return frases.fimTempo;
  if (ctx.tipo === "semJogador") return frases.semJogador;
  if (ctx.tipo === "vitoria") {
    if (ehFrase(ctx.vitoria)) return ctx.vitoria.trim();
    const item = ctx.regras.find((regra) => regra.id === ctx.regra);
    const alvo = semAcento(`${ctx.vitoria} ${item?.nome ?? ""}`);
    if (alvo.includes("bandeira") || alvo.includes("flag")) return frases.fimBandeira;
    if (alvo.includes("estrela") || alvo.includes("star")) return frases.fimEstrela;
    return frases.fimMeta;
  }
  if (regraDeQueda(ctx)) return frases.fimCaiu;
  if (foiInimigo(ctx)) return frases.fimInimigo;
  if (ehFrase(ctx.derrota)) return ctx.derrota.trim();
  return frases.fimDerrota;
}

export type FrasesHttp = { http401: string; httpRecusado: string; httpServidor: string };

export type CorpoHttp = { error?: { message?: string }; erro?: string };

export function mensagemHttp(status: number, frases: FrasesHttp): string {
  if (status === 401) return frases.http401;
  if (status >= 500) return frases.httpServidor.replaceAll("{n}", String(status));
  return frases.httpRecusado.replaceAll("{n}", String(status));
}

/**
 * Frase que a Mesa mostra para uma resposta HTTP.
 * 401, 4xx e 5xx usam o texto tratado e ignoram o `erro` cru do corpo
 * (por exemplo «token ausente» ou «missing token»).
 */
export function mensagemDaResposta(
  status: number,
  payload: CorpoHttp | null | undefined,
  frases: FrasesHttp,
): string {
  if (status >= 400) return mensagemHttp(status, frases);
  return payload?.error?.message || payload?.erro || mensagemHttp(status, frases);
}
