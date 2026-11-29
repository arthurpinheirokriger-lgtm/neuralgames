/**
 * Os dois fluxos de pack gravam CREDITOS.md.
 * Um CREDITS.md antigo, se for arquivo comum, é copiado para CREDITOS.md e permanece no disco.
 * O temporário tem nome aleatório e é criado com "wx", para um link plantado não
 * ser seguido. O destino é conferido com lstat antes e depois do rename.
 */
import { randomBytes } from "node:crypto";
import { lstat, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

function estaDentro(raiz: string, alvo: string): boolean {
  const rel = path.relative(path.resolve(raiz), path.resolve(alvo));
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function nomeAntigo(nome: string): string {
  if (nome.endsWith(".CREDITOS.md")) return nome.replace(/\.CREDITOS\.md$/, ".CREDITS.md");
  return "CREDITS.md";
}

function blocos(texto: string): string[] {
  const limpo = texto.replace(/\r\n/g, "\n").trim();
  if (!limpo) return [];
  return limpo
    .split(/\n(?=## )/)
    .map((bloco) => bloco.trim())
    .filter(Boolean);
}

function idDoBloco(bloco: string): string {
  const achado = /^- id: (.+)$/m.exec(bloco);
  return achado?.[1]?.trim() ?? "";
}

function juntar(partes: string[]): string {
  const ids = new Set<string>();
  const saida: string[] = [];
  for (const texto of partes) {
    for (const bloco of blocos(texto)) {
      const id = idDoBloco(bloco);
      if (id) {
        if (ids.has(id)) continue;
        ids.add(id);
      } else if (saida.some((item) => item.includes(bloco))) {
        continue;
      }
      saida.push(bloco);
    }
  }
  let corpo = saida.join("\n\n").trim();
  if (!corpo) corpo = "# Créditos";
  else if (!corpo.startsWith("# ")) corpo = `# Créditos\n\n${corpo}`;
  return `${corpo.replace(/\s*$/, "")}\n`;
}

type Leitura =
  { tipo: "ausente" } | { tipo: "link" } | { tipo: "outro" } | { tipo: "arquivo"; texto: string };

async function classificar(arquivo: string): Promise<Leitura> {
  try {
    const st = await lstat(arquivo);
    if (st.isSymbolicLink()) return { tipo: "link" };
    if (!st.isFile()) return { tipo: "outro" };
    return { tipo: "arquivo", texto: await readFile(arquivo, "utf8") };
  } catch {
    return { tipo: "ausente" };
  }
}

export type DiscoGravacao = {
  escrever?: (caminho: string, corpo: string) => Promise<void>;
  renomear?: (de: string, para: string) => Promise<void>;
};

export async function gravarCreditos(opcoes: {
  diretorio: string;
  nome?: string;
  bloco: string;
  id: string;
  disco?: DiscoGravacao;
}): Promise<void> {
  const nome = opcoes.nome ?? "CREDITOS.md";
  const arquivo = path.join(opcoes.diretorio, nome);
  const antigo = path.join(opcoes.diretorio, nomeAntigo(nome));
  if (!estaDentro(opcoes.diretorio, arquivo) || !estaDentro(opcoes.diretorio, antigo)) {
    throw new Error("CREDITOS.md sairia do projeto");
  }
  const atual = await classificar(arquivo);
  if (atual.tipo === "link" || atual.tipo === "outro") throw new Error("CREDITOS.md recusado");
  const legado = await classificar(antigo);
  const bloco =
    idDoBloco(opcoes.bloco) || !opcoes.id
      ? opcoes.bloco
      : `${opcoes.bloco.trim()}\n\n- id: ${opcoes.id}\n`;
  const corpo = juntar([
    atual.tipo === "arquivo" ? atual.texto : "",
    bloco,
    legado.tipo === "arquivo" ? legado.texto : "",
  ]);
  await gravarSemSeguirLink(arquivo, corpo, opcoes.disco);
}

async function exigirArquivoComum(arquivo: string, permitirAusente: boolean) {
  try {
    const st = await lstat(arquivo);
    if (st.isSymbolicLink() || !st.isFile()) throw new Error("CREDITOS.md recusado");
  } catch (erro) {
    const codigo = erro && typeof erro === "object" && "code" in erro ? String(erro.code) : "";
    if (codigo === "ENOENT" && permitirAusente) return;
    throw erro;
  }
}

/** Grava sem seguir link: tmp aleatório, wx, e lstat do destino antes e depois do rename. */
export async function gravarSemSeguirLink(
  destino: string,
  corpo: string,
  disco?: DiscoGravacao,
): Promise<void> {
  const dir = path.dirname(destino);
  await mkdirSeguro(dir);
  const tmp = path.join(dir, `.${randomBytes(16).toString("hex")}.tmp`);
  if (!estaDentro(dir, tmp) || !estaDentro(dir, destino)) {
    throw new Error("CREDITOS.md sairia do projeto");
  }
  const escrever =
    disco?.escrever ??
    ((caminho: string, texto: string) =>
      writeFile(caminho, texto, { encoding: "utf8", flag: "wx" }));
  const renomear = disco?.renomear ?? rename;
  let criado = false;
  try {
    await escrever(tmp, corpo);
    criado = true;
    await exigirArquivoComum(destino, true);
    await renomear(tmp, destino);
    criado = false;
    await exigirArquivoComum(destino, false);
  } finally {
    if (criado) await rm(tmp, { force: true });
  }
}

async function mkdirSeguro(dir: string) {
  const absoluto = path.resolve(dir);
  const raiz = path.parse(absoluto).root;
  const partes = path.relative(raiz, absoluto).split(path.sep).filter(Boolean);
  let atual = raiz;
  for (const parte of partes) {
    atual = path.join(atual, parte);
    let st: Awaited<ReturnType<typeof lstat>> | null = null;
    try {
      st = await lstat(atual);
    } catch {
      st = null;
    }
    if (!st) {
      await mkdir(atual);
      const criado = await lstat(atual);
      if (criado.isSymbolicLink() || !criado.isDirectory()) throw new Error("CREDITOS.md recusado");
      continue;
    }
    if (st.isSymbolicLink() || !st.isDirectory()) throw new Error("CREDITOS.md recusado");
  }
}
