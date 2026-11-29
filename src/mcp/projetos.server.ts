import { getSql } from "@/lib/db";
import { sanitizeJogo, type Jogo } from "./document";

export type Projeto = { id: string; nome: string; jogo: Jogo };
export type ItemBiblioteca = { id: string; nome: string; dimensao: "2d" | "3d" };

function idLimpo(valor: string) {
  return valor.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24);
}

function pacote(valor: unknown) {
  if (typeof valor === "string") {
    try {
      return sanitizeJogo(JSON.parse(valor));
    } catch {
      return null;
    }
  }
  return sanitizeJogo(valor);
}

export async function salvarProjeto(nome: string, jogo: Jogo, idPedido = ""): Promise<Projeto> {
  const sql = await getSql();
  const base = idLimpo(idPedido) || idLimpo(nome) || "jogo";
  let id = base;
  if (!idPedido) {
    let n = 2;
    while ((await sql<{ id: string }>`select id from biblioteca where id = ${id}`).length) {
      id = `${base}-${n}`.slice(0, 24);
      n += 1;
    }
  }
  const titulo = nome.slice(0, 80) || id;
  await sql`insert into biblioteca (id, nome, pacote, atualizado)
    values (${id}, ${titulo}, ${JSON.stringify(jogo)}::jsonb, now())
    on conflict (id) do update set nome = excluded.nome, pacote = excluded.pacote, atualizado = now()`;
  return { id, nome: titulo, jogo };
}

export async function abrirProjeto(id: string): Promise<Projeto | null> {
  const sql = await getSql();
  const linhas = await sql<{ id: string; nome: string; pacote: unknown }>`select id, nome, pacote from biblioteca where id = ${idLimpo(id)}`;
  const linha = linhas[0];
  if (!linha) return null;
  const jogo = pacote(linha.pacote);
  if (!jogo) return null;
  return { id: linha.id, nome: linha.nome, jogo };
}

export async function listarProjetos(): Promise<ItemBiblioteca[]> {
  const sql = await getSql();
  const linhas = await sql<{ id: string; nome: string; dimensao: string | null }>`
    select id, nome, pacote->>'dimensao' as dimensao from biblioteca order by atualizado desc
  `;
  return linhas.map((linha) => ({ id: linha.id, nome: linha.nome, dimensao: linha.dimensao === "3d" ? "3d" : "2d" }));
}
