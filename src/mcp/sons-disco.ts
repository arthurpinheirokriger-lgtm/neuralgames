/**
 * Sons instalados por pack e o crédito em CREDITOS.md.
 * A lista só entra com licença verde ou amarela. O arquivo servido
 * é o que a varredura achou: o pedido não escolhe o caminho.
 */
import { lstat, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { estaDentro } from "./asset-packs.ts";
import { gravarCreditos } from "./creditos.ts";
import { listarPedidosPack, type ContextoPacks, type PedidoPack } from "./packs-remotos.ts";
import { acharRepertorio } from "./repertorio.ts";
import {
  blocoCreditoSom,
  idRepertorioValido,
  opcoesDePacks,
  type FonteSom,
  type OpcaoSom,
} from "./sons.ts";
import { deployPublico } from "./publico.ts";
import { pedidoVeioDaMesa } from "./porta.server.ts";

const EXTENSOES = new Set([".ogg", ".wav", ".mp3", ".webm"]);
const LIMITE_ARQUIVOS = 400;
const LIMITE_BYTES = 12 * 1024 * 1024;

export type OpcaoComOrigem = OpcaoSom & { origem: string; diretorio: string };

type PedidoResumo = Pick<
  PedidoPack,
  "status" | "pack" | "nome" | "tipo" | "cor" | "credito" | "destino" | "destino_final"
>;

function mesmoProjeto(destino: string, projeto: string): boolean {
  if (!projeto.trim()) return true;
  return path.resolve(destino) === path.resolve(projeto);
}

function idDoArquivo(tipo: "sons" | "musica", packId: string, arquivo: string): string | null {
  const classe = tipo === "musica" ? "musica" : "som";
  const stem = path.basename(arquivo, path.extname(arquivo));
  const canonico = `${classe}/${stem}`;
  const peca = acharRepertorio(canonico);
  if (peca && peca.classe === classe) return canonico;
  const seguro = stem
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
  if (!seguro) return null;
  const id = `${classe}/${packId}/${seguro}`;
  return idRepertorioValido(id) ? id : null;
}

async function audiosDaPasta(raiz: string): Promise<string[]> {
  const saida: string[] = [];
  const fila = [""];
  while (fila.length && saida.length < LIMITE_ARQUIVOS) {
    const rel = fila.pop() ?? "";
    const dir = rel ? path.join(raiz, rel) : raiz;
    if (!estaDentro(raiz, dir)) continue;
    let nomes: string[];
    try {
      const st = await lstat(dir);
      if (st.isSymbolicLink() || !st.isDirectory()) continue;
      nomes = await readdir(dir);
    } catch {
      continue;
    }
    for (const nome of nomes.sort()) {
      if (!nome || nome.startsWith(".")) continue;
      const filho = rel ? `${rel}/${nome}` : nome;
      const abs = path.join(raiz, filho);
      if (!estaDentro(raiz, abs)) continue;
      let st: Awaited<ReturnType<typeof lstat>>;
      try {
        st = await lstat(abs);
      } catch {
        continue;
      }
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) fila.push(filho);
      else if (st.isFile() && EXTENSOES.has(path.extname(nome).toLowerCase())) saida.push(filho);
    }
  }
  return saida;
}

export async function montarOpcoes(
  pedidos: PedidoResumo[],
  projeto = "",
): Promise<OpcaoComOrigem[]> {
  const saida: OpcaoComOrigem[] = [];
  for (const pedido of pedidos) {
    if (pedido.status !== "instalado") continue;
    if (pedido.cor !== "verde" && pedido.cor !== "amarela") continue;
    if (pedido.tipo !== "sons" && pedido.tipo !== "musica") continue;
    if (!mesmoProjeto(pedido.destino, projeto)) continue;
    const raiz = path.resolve(pedido.destino_final);
    const arquivos = await audiosDaPasta(raiz);
    const sons: FonteSom["sons"] = [];
    const origens = new Map<string, string>();
    for (const rel of arquivos) {
      const id = idDoArquivo(pedido.tipo, pedido.pack, rel);
      if (!id || origens.has(id)) continue;
      const abs = path.join(raiz, rel);
      if (!estaDentro(raiz, abs)) continue;
      const peca = acharRepertorio(id);
      const arquivo =
        peca && peca.classe !== "efeito"
          ? peca.arquivo
          : `/api/sons?arquivo=${encodeURIComponent(id)}`;
      sons.push({ id, nome: path.basename(rel, path.extname(rel)), arquivo });
      origens.set(id, abs);
    }
    const fonte: FonteSom = {
      id: pedido.pack,
      nome: pedido.nome,
      tipo: pedido.tipo,
      cor: pedido.cor,
      instalado: true,
      credito: pedido.credito,
      sons,
    };
    for (const opcao of opcoesDePacks([fonte])) {
      const origem = origens.get(opcao.id);
      if (!origem) continue;
      saida.push({ ...opcao, origem, diretorio: path.resolve(pedido.destino) });
    }
  }
  const vistos = new Set<string>();
  return saida.filter((opcao) => {
    if (vistos.has(opcao.id)) return false;
    vistos.add(opcao.id);
    return true;
  });
}

export async function listarOpcoesNoDisco(ctx: Pick<ContextoPacks, "pedidos" | "projeto">) {
  const pedidos = await listarPedidosPack(ctx.pedidos);
  return montarOpcoes(pedidos, ctx.projeto);
}

export async function registrarCreditoSom(opcoes: {
  diretorio: string;
  opcao: {
    id: string;
    nome: string;
    pack: string;
    cor: "verde" | "amarela" | "vermelha";
    credito: string;
  };
}): Promise<void> {
  const cor = opcoes.opcao.cor;
  if (cor !== "verde" && cor !== "amarela") throw new Error("licença recusada");
  if (!idRepertorioValido(opcoes.opcao.id)) throw new Error("id recusado");
  await gravarCreditos({
    diretorio: opcoes.diretorio,
    bloco: blocoCreditoSom({ ...opcoes.opcao, cor }),
    id: opcoes.opcao.id,
  });
}

function tipoAudio(arquivo: string): string {
  const ext = path.extname(arquivo).toLowerCase();
  if (ext === ".wav") return "audio/wav";
  if (ext === ".mp3") return "audio/mpeg";
  if (ext === ".webm") return "audio/webm";
  return "audio/ogg";
}

async function servirSom(opcao: OpcaoComOrigem): Promise<Response> {
  const peca = acharRepertorio(opcao.id);
  if (peca && peca.classe !== "efeito" && peca.arquivo.startsWith("/repertorio/")) {
    return Response.redirect(peca.arquivo, 302);
  }
  let st: Awaited<ReturnType<typeof lstat>>;
  try {
    st = await lstat(opcao.origem);
  } catch {
    return Response.json({ ok: false, mensagem: "som não encontrado" }, { status: 404 });
  }
  if (st.isSymbolicLink() || !st.isFile()) {
    return Response.json({ ok: false, mensagem: "som recusado" }, { status: 404 });
  }
  if (st.size > LIMITE_BYTES) {
    return Response.json({ ok: false, mensagem: "som grande demais" }, { status: 413 });
  }
  const bytes = await readFile(opcao.origem);
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: { "content-type": tipoAudio(opcao.origem), "cache-control": "private, max-age=60" },
  });
}

function publica(opcao: OpcaoComOrigem): OpcaoSom {
  return {
    id: opcao.id,
    nome: opcao.nome,
    arquivo: opcao.arquivo,
    pack: opcao.pack,
    packNome: opcao.packNome,
    cor: opcao.cor,
    credito: opcao.credito,
    classe: opcao.classe,
  };
}

async function responderSonsHttp(
  request: Request,
  ctx: Pick<ContextoPacks, "pedidos" | "projeto">,
): Promise<Response> {
  if (deployPublico()) return new Response(null, { status: 404 });
  const metodo = request.method.toUpperCase();
  if (metodo === "GET") {
    const opcoes = await listarOpcoesNoDisco(ctx);
    const pedido = new URL(request.url).searchParams.get("arquivo")?.trim() ?? "";
    if (pedido) {
      const achado = opcoes.find((opcao) => opcao.id === pedido);
      if (!achado)
        return Response.json({ ok: false, mensagem: "som não encontrado" }, { status: 404 });
      return servirSom(achado);
    }
    return Response.json({ opcoes: opcoes.map(publica) });
  }
  if (metodo !== "POST") {
    return Response.json({ ok: false, mensagem: "método não suportado" }, { status: 405 });
  }
  if (!pedidoVeioDaMesa(request)) {
    return Response.json(
      { ok: false, mensagem: "só a pessoa, na mesa, escolhe o som" },
      { status: 403 },
    );
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, mensagem: "JSON inválido" }, { status: 400 });
  }
  const data =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {};
  const id = typeof data.id === "string" ? data.id.trim() : "";
  if (!idRepertorioValido(id)) {
    return Response.json({ ok: false, mensagem: "id recusado" }, { status: 400 });
  }
  const opcoes = await listarOpcoesNoDisco(ctx);
  const achado = opcoes.find((opcao) => opcao.id === id);
  if (!achado) {
    return Response.json({ ok: false, mensagem: "som fora dos packs instalados" }, { status: 404 });
  }
  await registrarCreditoSom({ diretorio: achado.diretorio, opcao: achado });
  return Response.json({ ok: true, mensagem: "crédito anotado", id: achado.id });
}

export async function tratarSonsHttp(
  request: Request,
  ctx: Pick<ContextoPacks, "pedidos" | "projeto">,
): Promise<Response> {
  try {
    return await responderSonsHttp(request, ctx);
  } catch (erro) {
    const detalhe = erro instanceof Error ? erro.message : "falha";
    return Response.json({ ok: false, mensagem: `Falha nos sons: ${detalhe}` }, { status: 500 });
  }
}
