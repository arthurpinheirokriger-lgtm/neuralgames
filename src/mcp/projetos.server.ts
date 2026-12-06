import { getSql } from "@/lib/db";
import { escolherIdGuardado } from "./biblioteca-local";
import { sanitizeJogo, type Jogo } from "./document";

export type Projeto = { id: string; nome: string; jogo: Jogo; atualizado?: string };
export type ItemBiblioteca = { id: string; nome: string; dimensao: "2d" | "3d"; atualizado?: string };

function idLimpo(valor: string) {
  return valor.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24);
}

function instante(valor: unknown): string {
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) return valor.toISOString();
  if (typeof valor === "string" && valor.trim() && !Number.isNaN(Date.parse(valor))) {
    return new Date(valor).toISOString();
  }
  return new Date().toISOString();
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
  const existentes = await sql<{ id: string; nome: string }>`
    select id, nome from biblioteca order by atualizado desc
  `;
  const id = escolherIdGuardado(nome, idPedido, existentes);
  const titulo = nome.slice(0, 80) || id;
  const gravados = await sql<{ atualizado: unknown }>`
    insert into biblioteca (id, nome, pacote, atualizado)
    values (${id}, ${titulo}, ${JSON.stringify(jogo)}::jsonb, now())
    on conflict (id) do update set nome = excluded.nome, pacote = excluded.pacote, atualizado = now()
    returning atualizado
  `;
  return { id, nome: titulo, jogo, atualizado: instante(gravados[0]?.atualizado) };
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
  const linhas = await sql<{ id: string; nome: string; dimensao: string | null; atualizado: unknown }>`
    select id, nome, pacote->>'dimensao' as dimensao, atualizado from biblioteca order by atualizado desc
  `;
  return linhas.map((linha) => ({
    id: linha.id,
    nome: linha.nome,
    dimensao: linha.dimensao === "3d" ? "3d" : "2d",
    atualizado: instante(linha.atualizado),
  }));
}
