import { sanitizeJogo, type Jogo } from "./document.ts";

const CHAVE = "neuralgames.biblioteca.v1";

export type ItemGuardado = { id: string; nome: string; dimensao: "2d" | "3d"; jogo: Jogo };

export type Memoria = { getItem(chave: string): string | null; setItem(chave: string, valor: string): void };

const RESERVADOS = new Set(["mare", "patio"]);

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
      itens.push({
        id: linha.id,
        nome: linha.nome,
        dimensao: linha.dimensao === "3d" ? "3d" : "2d",
        jogo,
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

export function guardarJogo(
  nome: string,
  jogo: Jogo,
  idPedido = "",
  memoria: Memoria | null = memoriaDoNavegador(),
): ItemGuardado {
  if (!memoria) throw new Error("biblioteca indisponível");
  const itens = ler(memoria);
  const base = idPublico(idPedido) || idPublico(nome) || "jogo";
  let id = base;
  if (!idPedido) {
    let n = 2;
    while (itens.some((item) => item.id === id) || RESERVADOS.has(id)) {
      id = `${base}-${n}`.slice(0, 24);
      n += 1;
    }
  }
  const titulo = nome.slice(0, 80) || id;
  const item: ItemGuardado = { id, nome: titulo, dimensao: jogo.dimensao === "3d" ? "3d" : "2d", jogo };
  const proximo = itens.some((atual) => atual.id === id) ? itens.map((atual) => (atual.id === id ? item : atual)) : [item, ...itens];
  gravar(memoria, proximo);
  return item;
}
