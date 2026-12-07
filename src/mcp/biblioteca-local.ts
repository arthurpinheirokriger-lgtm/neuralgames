import { sanitizeJogo, type Jogo } from "./document.ts";

const CHAVE = "neuralgames.biblioteca.v1";

export type ItemGuardado = {
  id: string;
  nome: string;
  dimensao: "2d" | "3d";
  jogo: Jogo;
  atualizado?: string;
};

export type AvisoGuardado = { id: string; texto: string };

export type Memoria = { getItem(chave: string): string | null; setItem(chave: string, valor: string): void };

const AVISO = "neuralgames.biblioteca.aviso";

export const IDS_RESERVADOS = new Set(["mare", "patio"]);

export function memoriaDoNavegador(): Memoria | null {
  if (typeof localStorage === "undefined") return null;
  return localStorage;
}

function ler(memoria: Memoria): ItemGuardado[] {
  try {
    const cru = memoria.getItem(CHAVE);
    if (!cru) return [];
    const data = JSON.parse(cru) as unknown;
    if (!Array.isArray(data)) return [];
    const itens: ItemGuardado[] = [];
    for (const item of data) {
      if (!item || typeof item !== "object") continue;
      const linha = item as Partial<ItemGuardado>;
      const jogo = sanitizeJogo(linha.jogo);
      if (!jogo || typeof linha.id !== "string" || typeof linha.nome !== "string") continue;
      const atualizado = typeof linha.atualizado === "string" ? linha.atualizado : undefined;
      itens.push({
        id: linha.id,
        nome: linha.nome,
        dimensao: linha.dimensao === "3d" ? "3d" : "2d",
        jogo,
        ...(atualizado ? { atualizado } : {}),
      });
    }
    return itens;
  } catch {
    return [];
  }
}

function gravar(memoria: Memoria, itens: ItemGuardado[]) {
  memoria.setItem(CHAVE, JSON.stringify(itens));
}

export function idPublico(valor: string): string {
  return valor
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
}

export function listarGuardados(memoria: Memoria | null = memoriaDoNavegador()): ItemGuardado[] {
  if (!memoria) return [];
  return ler(memoria);
}

export function abrirGuardado(id: string, memoria: Memoria | null = memoriaDoNavegador()): ItemGuardado | null {
  return listarGuardados(memoria).find((item) => item.id === idPublico(id)) ?? null;
}

/**
 * Sem id pedido, regrava o projeto do mesmo nome.
 * Um id explícito continua sendo esse registro.
 * mare e patio ficam livres para os jogos prontos.
 */
export function escolherIdGuardado(
  nome: string,
  idPedido: string,
  existentes: ReadonlyArray<{ id: string; nome: string }>,
  reservados: ReadonlySet<string> = IDS_RESERVADOS,
): string {
  const pedido = idPublico(idPedido).slice(0, 24);
  if (pedido) return pedido;
  const titulo = nome.slice(0, 80);
  const mesmo = titulo
    ? existentes.find((item) => item.nome === titulo && !reservados.has(item.id))
    : undefined;
  if (mesmo) return mesmo.id;
  const base = idPublico(nome) || "jogo";
  let id = base;
  let n = 2;
  while (existentes.some((item) => item.id === id) || reservados.has(id)) {
    id = `${base}-${n}`.slice(0, 24);
    n += 1;
  }
  return id;
}

export function rotuloData(quando: string, lingua: "pt" | "en" = "pt"): string {
  const data = new Date(quando);
  if (Number.isNaN(data.getTime())) return "";
  return new Intl.DateTimeFormat(lingua === "en" ? "en" : "pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(data);
}

export function textoConfirmacao(nome: string, quando: string, lingua: "pt" | "en" = "pt"): string {
  const titulo = nome.trim().slice(0, 80) || (lingua === "en" ? "Game" : "Jogo");
  const data = rotuloData(quando, lingua);
  if (lingua === "en") return data ? `${titulo} saved to the library on ${data}.` : `${titulo} saved to the library.`;
  return data ? `${titulo} guardado na biblioteca em ${data}.` : `${titulo} guardado na biblioteca.`;
}

function memoriaSessao(): Memoria | null {
  if (typeof sessionStorage === "undefined") return null;
  return sessionStorage;
}

export function guardarAviso(aviso: AvisoGuardado, memoria: Memoria | null = memoriaSessao()): void {
  if (!memoria) return;
  memoria.setItem(AVISO, JSON.stringify(aviso));
}

export function lerAviso(memoria: Memoria | null = memoriaSessao()): AvisoGuardado | null {
  if (!memoria) return null;
  const cru = memoria.getItem(AVISO);
  if (!cru) return null;
  try {
    const data = JSON.parse(cru) as Partial<AvisoGuardado>;
    if (!data || typeof data.texto !== "string" || !data.texto.trim()) return null;
    return { id: typeof data.id === "string" ? data.id : "", texto: data.texto };
  } catch {
    return null;
  }
}

export function guardarJogo(
  nome: string,
  jogo: Jogo,
  idPedido = "",
  memoria: Memoria | null = memoriaDoNavegador(),
): ItemGuardado {
  if (!memoria) throw new Error("biblioteca indisponível");
  const itens = ler(memoria);
  const id = escolherIdGuardado(nome, idPedido, itens);
  const titulo = nome.slice(0, 80) || id;
  const item: ItemGuardado = {
    id,
    nome: titulo,
    dimensao: jogo.dimensao === "3d" ? "3d" : "2d",
    jogo,
    atualizado: new Date().toISOString(),
  };
  const proximo = itens.some((atual) => atual.id === id)
    ? itens.map((atual) => (atual.id === id ? item : atual))
    : [item, ...itens];
  gravar(memoria, proximo);
  return item;
}
