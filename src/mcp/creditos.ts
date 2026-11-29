/**
 * Os dois fluxos de pack gravam CREDITOS.md.
 * Um CREDITS.md antigo, se for arquivo comum, entra nesse arquivo e sai do disco.
 * Link simbólico não é seguido nem apagado.
 */
import { constants, lstat, open, readFile, rm } from "node:fs/promises";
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

export async function gravarCreditos(opcoes: {
  diretorio: string;
  nome?: string;
  bloco: string;
  id: string;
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
  const nofollow = constants.O_NOFOLLOW;
  if (typeof nofollow !== "number") throw new Error("CREDITOS.md recusado");
  const fd = await open(
    arquivo,
    constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | nofollow,
  );
  try {
    await fd.writeFile(corpo, "utf8");
  } finally {
    await fd.close();
  }
  if (legado.tipo === "arquivo") {
    const deNovo = await lstat(antigo);
    if (deNovo.isFile() && !deNovo.isSymbolicLink()) await rm(antigo);
  }
}
