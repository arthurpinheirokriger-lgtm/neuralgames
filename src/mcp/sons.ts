import { acharRepertorio } from "./repertorio.ts";

export const EVENTOS_SOM = [
  { id: "pulo", atalho: "som/impactSoft_medium_000" },
  { id: "passo", atalho: "som/footstep_concrete_000" },
  { id: "moeda", atalho: "som/dropLeather" },
  { id: "vitoria", atalho: "musica/jingles_HIT00" },
  { id: "derrota", atalho: "som/impactPunch_heavy_000" },
] as const;

export type EventoSom = (typeof EVENTOS_SOM)[number]["id"];

export const ATALHO_SOM: Record<string, string> = Object.fromEntries(
  EVENTOS_SOM.map((evento) => [evento.id, evento.atalho]),
);

export type EstadoSom = "generico" | "sem" | "escolhido";

export type EscolhasPorProjeto = Record<string, Record<string, string>>;

export type FonteSom = {
  id: string;
  nome: string;
  tipo: string;
  cor: "verde" | "amarela" | "vermelha";
  instalado: boolean;
  credito: string;
  sons: Array<{ id: string; nome: string; arquivo: string }>;
};

export type OpcaoSom = {
  id: string;
  nome: string;
  arquivo: string;
  pack: string;
  packNome: string;
  cor: "verde" | "amarela";
  credito: string;
  classe: "som" | "musica";
};

export type AcaoTecla =
  | { tipo: "mover"; indice: number }
  | { tipo: "ouvir" }
  | { tipo: "confirmar" }
  | { tipo: "fechar" }
  | { tipo: "ignorar" };

const EVENTOS = new Set<string>(EVENTOS_SOM.map((evento) => evento.id));

export function eventoSom(id: string): id is EventoSom {
  return EVENTOS.has(id);
}

export function idRepertorioValido(id: string): boolean {
  return (
    /^[\w./-]{1,120}$/.test(id) && !id.includes("..") && !id.startsWith("/") && !id.endsWith("/")
  );
}

export function somTocavel(id: string): boolean {
  const peca = acharRepertorio(id);
  return Boolean(peca && peca.classe !== "efeito");
}

/** Nome para a pessoa. O id cru do repertório não aparece na lista. */
export function rotuloSomAtual(
  id: string,
  estado: EstadoSom,
  opcoes: ReadonlyArray<{ id: string; nome: string }>,
  frases: { generico: string; sem: string },
): string {
  if (estado === "generico") return frases.generico;
  if (estado === "sem") return frases.sem;
  const achou = opcoes.find((opcao) => opcao.id === id);
  const nome = achou?.nome.trim();
  if (nome) return nome;
  const arquivo = id.split("/").filter(Boolean).pop() ?? id;
  const limpo = arquivo.replace(/[_-]+/g, " ").replace(/\s+\d+$/, "").trim();
  return limpo || arquivo;
}

export function idResolvido(evento: string, escolhas: Record<string, string> | undefined): string {
  const escolha = escolhas?.[evento]?.trim() ?? "";
  if (escolha) return escolha;
  return ATALHO_SOM[evento] ?? evento;
}

export function estadoDoSom(
  evento: string,
  escolha: string | undefined,
  existe: (id: string) => boolean = somTocavel,
): EstadoSom {
  const pedido = escolha?.trim() ?? "";
  const padrao = ATALHO_SOM[evento] ?? "";
  if (pedido) {
    if (!existe(pedido)) return "sem";
    if (pedido === padrao) return "generico";
    return "escolhido";
  }
  if (padrao && existe(padrao)) return "generico";
  return "sem";
}

export function lerEscolhas(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const saida: Record<string, string> = {};
  for (const evento of EVENTOS_SOM) {
    const valor = (raw as Record<string, unknown>)[evento.id];
    if (typeof valor !== "string") continue;
    const id = valor.trim();
    if (!idRepertorioValido(id)) continue;
    saida[evento.id] = id;
  }
  return Object.keys(saida).length ? saida : undefined;
}

export function escolhasDoProjeto(
  mapa: EscolhasPorProjeto,
  projeto: string,
): Record<string, string> {
  return { ...(mapa[projeto] ?? {}) };
}

export function salvarEscolha(
  mapa: EscolhasPorProjeto,
  projeto: string,
  evento: string,
  repertorioId: string,
): EscolhasPorProjeto {
  const chave = projeto.trim();
  if (!chave || !eventoSom(evento)) return mapa;
  const atual = { ...(mapa[chave] ?? {}) };
  const id = repertorioId.trim();
  if (!id) delete atual[evento];
  else if (!idRepertorioValido(id)) return mapa;
  else atual[evento] = id;
  const proximo = { ...mapa };
  if (Object.keys(atual).length) proximo[chave] = atual;
  else delete proximo[chave];
  return proximo;
}

export function comEscolha<T extends { som: { eventos?: Record<string, string> } }>(
  jogo: T,
  evento: string,
  repertorioId: string,
): T {
  const mapa = salvarEscolha({ p: jogo.som.eventos ?? {} }, "p", evento, repertorioId);
  const eventos = mapa.p;
  const som = { ...jogo.som };
  if (eventos && Object.keys(eventos).length) som.eventos = eventos;
  else delete som.eventos;
  return { ...jogo, som };
}

export function opcoesDePacks(fontes: FonteSom[]): OpcaoSom[] {
  const vistos = new Set<string>();
  const saida: OpcaoSom[] = [];
  for (const fonte of fontes) {
    if (!fonte.instalado) continue;
    if (fonte.cor !== "verde" && fonte.cor !== "amarela") continue;
    if (fonte.tipo !== "sons" && fonte.tipo !== "musica") continue;
    const classe = fonte.tipo === "musica" ? "musica" : "som";
    for (const som of fonte.sons) {
      if (!idRepertorioValido(som.id) || vistos.has(som.id)) continue;
      vistos.add(som.id);
      saida.push({
        id: som.id,
        nome: som.nome.trim() || som.id,
        arquivo: som.arquivo,
        pack: fonte.id,
        packNome: fonte.nome,
        cor: fonte.cor,
        credito: fonte.credito,
        classe,
      });
    }
  }
  return saida;
}

export function acaoDaTecla(tecla: string, indice: number, total: number): AcaoTecla {
  const teto = Math.max(0, total - 1);
  const atual = Math.min(Math.max(0, indice), total > 0 ? teto : 0);
  if (tecla === "ArrowDown") return { tipo: "mover", indice: Math.min(teto, atual + 1) };
  if (tecla === "ArrowUp") return { tipo: "mover", indice: Math.max(0, atual - 1) };
  if (tecla === " " || tecla === "Spacebar") return { tipo: "ouvir" };
  if (tecla === "Enter") return { tipo: "confirmar" };
  if (tecla === "Escape") return { tipo: "fechar" };
  return { tipo: "ignorar" };
}

export function blocoCreditoSom(opcao: {
  id: string;
  nome: string;
  pack: string;
  cor: "verde" | "amarela";
  credito: string;
}): string {
  const licenca = opcao.cor === "verde" ? "CC0" : "CC-BY 4.0";
  const credito =
    opcao.credito.trim() ||
    (opcao.cor === "verde" ? "não obrigatório (CC0)" : "crédito obrigatório");
  const nome =
    opcao.nome
      .replace(/[\r\n]+/g, " ")
      .trim()
      .slice(0, 120) || opcao.id;
  return [
    `## ${nome}`,
    "",
    `- id: ${opcao.id}`,
    `- pack: ${opcao.pack}`,
    `- licença: ${licenca}`,
    `- crédito: ${credito.replace(/[\r\n]+/g, " ").trim()}`,
    "",
  ].join("\n");
}
