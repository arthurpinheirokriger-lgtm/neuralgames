/**
 * Os dois fluxos de pack gravam CREDITOS.md.
 * Um CREDITS.md antigo, se for arquivo comum, é copiado para CREDITOS.md e permanece no disco.
 * O temporário tem nome aleatório e é criado com "wx", para um link plantado não
 * ser seguido. O destino é conferido com lstat antes e depois do rename.
 */
import { randomBytes } from "node:crypto";
import { lstat, mkdir, readFile, realpath, rename, rm, writeFile } from "node:fs/promises";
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

function codigoErro(erro: unknown): string {
  return erro && typeof erro === "object" && "code" in erro ? String(erro.code) : "";
}

async function exigirArquivoComum(arquivo: string, permitirAusente: boolean) {
  try {
    const st = await lstat(arquivo);
    if (st.isSymbolicLink() || !st.isFile()) throw new Error("pasta recusada");
  } catch (erro) {
    if (codigoErro(erro) === "ENOENT" && permitirAusente) return;
    throw erro;
  }
}

/** Grava sem seguir link: tmp aleatório, wx, e lstat do destino antes e depois do rename. */
export async function gravarSemSeguirLink(
  destino: string,
  corpo: string,
  disco?: DiscoGravacao,
): Promise<void> {
  const dirReal = await mkdirSeguro(path.dirname(destino));
  const destinoReal = path.join(dirReal, path.basename(destino));
  const tmp = path.join(dirReal, `.${randomBytes(16).toString("hex")}.tmp`);
  if (!estaDentro(dirReal, tmp) || !estaDentro(dirReal, destinoReal)) {
    throw new Error("pasta recusada");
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
    await exigirArquivoComum(destinoReal, true);
    await renomear(tmp, destinoReal);
    criado = false;
    await exigirArquivoComum(destinoReal, false);
  } finally {
    if (criado) await rm(tmp, { force: true });
  }
}

function partesRelativas(base: string, alvo: string): string[] | null {
  const rel = path.relative(path.resolve(base), path.resolve(alvo));
  if (rel.startsWith("..") || path.isAbsolute(rel)) return null;
  if (!rel) return [];
  const partes = rel.split(path.sep).filter(Boolean);
  if (partes.some((parte) => !parte || parte === "." || parte === ".." || parte.includes("\0")))
    return null;
  return partes;
}

/**
 * Cria só o que falta, um mkdir por vez.
 * Links acima da pasta que já existe são aceitos (realpath).
 * Link no destino ou num nível criado abaixo da base é recusado.
 */
export async function mkdirSeguro(dir: string, contentor?: string): Promise<string> {
  const absoluto = path.resolve(dir);
  if (contentor) {
    const baseLex = path.resolve(contentor);
    let baseReal: string;
    try {
      const stBase = await lstat(baseLex);
      if (!stBase.isDirectory() && !stBase.isSymbolicLink()) throw new Error("pasta recusada");
      baseReal = await realpath(baseLex);
      const stReal = await lstat(baseReal);
      if (stReal.isSymbolicLink() || !stReal.isDirectory()) throw new Error("pasta recusada");
    } catch (erro) {
      if (erro instanceof Error && erro.message === "pasta recusada") throw erro;
      throw new Error("pasta recusada");
    }
    const partes = partesRelativas(baseLex, absoluto) ?? partesRelativas(baseReal, absoluto);
    if (!partes) throw new Error("pasta recusada");
    let atual = baseReal;
    for (const nome of partes) {
      const proximo = path.join(atual, nome);
      let st: Awaited<ReturnType<typeof lstat>> | null = null;
      try {
        st = await lstat(proximo);
      } catch (erro) {
        if (codigoErro(erro) !== "ENOENT") throw new Error("pasta recusada");
      }
      if (!st) {
        try {
          await mkdir(proximo);
        } catch (erro) {
          if (codigoErro(erro) !== "EEXIST") throw erro;
        }
        st = await lstat(proximo);
      }
      if (st.isSymbolicLink() || !st.isDirectory()) throw new Error("pasta recusada");
      const real = await realpath(proximo);
      if (!estaDentro(atual, real) || !estaDentro(baseReal, real))
        throw new Error("pasta recusada");
      atual = real;
    }
    return atual;
  }

  const faltam: string[] = [];
  let cursor = absoluto;
  for (;;) {
    let existe = false;
    try {
      await lstat(cursor);
      existe = true;
    } catch (erro) {
      if (codigoErro(erro) !== "ENOENT") throw new Error("pasta recusada");
    }
    if (existe) break;
    const pai = path.dirname(cursor);
    if (pai === cursor) throw new Error("pasta recusada");
    faltam.unshift(path.basename(cursor));
    cursor = pai;
  }
  const stCursor = await lstat(cursor);
  if (faltam.length === 0 && stCursor.isSymbolicLink()) throw new Error("pasta recusada");
  if (!stCursor.isDirectory() && !stCursor.isSymbolicLink()) throw new Error("pasta recusada");
  let atual: string;
  try {
    atual = await realpath(cursor);
  } catch {
    throw new Error("pasta recusada");
  }
  const stReal = await lstat(atual);
  if (stReal.isSymbolicLink() || !stReal.isDirectory()) throw new Error("pasta recusada");
  for (const nome of faltam) {
    if (!nome || nome === "." || nome === ".." || nome.includes("\0"))
      throw new Error("pasta recusada");
    const proximo = path.join(atual, nome);
    try {
      await mkdir(proximo);
    } catch (erro) {
      if (codigoErro(erro) !== "EEXIST") throw erro;
    }
    const st = await lstat(proximo);
    if (st.isSymbolicLink() || !st.isDirectory()) throw new Error("pasta recusada");
    const real = await realpath(proximo);
    if (!estaDentro(atual, real)) throw new Error("pasta recusada");
    atual = real;
  }
  return atual;
}
