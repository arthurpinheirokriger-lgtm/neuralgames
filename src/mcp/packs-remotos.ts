/**
 * Packs remotos descritos em data/packs/manifesto.json.
 * install_pack só abre um pedido. O download corre depois que a pessoa
 * aprova na aba Packs do estúdio. A IA não aprova.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { lstat, mkdir, readFile, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { crc32, inflateRawSync } from "node:zlib";
import { estaDentro, formatarBytes } from "./asset-packs.ts";
import { pedidoVeioDaMesa } from "./porta.server.ts";
import { deployPublico } from "./publico.ts";

export const TIPOS_PACK = ["sprites", "sons", "musica", "3d", "efeitos", "ceus"] as const;
export type TipoPack = (typeof TIPOS_PACK)[number];
export type CorLicenca = "verde" | "amarela" | "vermelha";
export type LicencaPack = "cc0" | "cc-by" | "indefinida";
export type StatusPack = "pendente" | "aprovado" | "negado" | "instalado" | "falhou";

export const LIMITE_ZIP_PADRAO = 64 * 1024 * 1024;
export const LIMITE_EXTRAIDO_PADRAO = 256 * 1024 * 1024;
export const LIMITE_ARQUIVOS_PADRAO = 2000;
export const LIMITE_RAZAO_PADRAO = 100;

export const FERRAMENTAS_PACKS = ["packs_list", "install_pack"] as const;

const TEXTO_PUBLICO = "Instalação de assets desligada neste endereço. Nada foi baixado.";
const SIG_LOCAL = 0x04034b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_EOCD = 0x06054b50;

export type PackRemoto = {
  id: string;
  nome: string;
  tipo: TipoPack;
  exemplo: boolean;
  licenca: LicencaPack;
  cor: CorLicenca;
  credito: string;
  url: string;
  tamanho: number | null;
  sha256: string;
  nota: string;
};

export type PedidoPack = {
  id: string;
  pack: string;
  nome: string;
  tipo: string;
  destino: string;
  destino_final: string;
  creditos_arquivo: string;
  status: StatusPack;
  licenca: string;
  cor: CorLicenca;
  credito: string;
  credito_obrigatorio: boolean;
  tamanho: number | null;
  sha256: string;
  exemplo: boolean;
  nota: string;
  motivo: string;
  criadoEm: string;
  decididoEm?: string;
  instaladoEm?: string;
};

export type ContextoPacks = {
  manifesto: string;
  pedidos: string;
  projeto: string;
  limiteZip: number;
  limiteExtraido: number;
  limiteArquivos: number;
  limiteRazao: number;
  baixar?: (url: string, limite: number) => Promise<Buffer>;
};

export type ArquivoZip = { caminho: string; bytes: Buffer };

type EntradaZip = {
  nome: string;
  metodo: number;
  crc: number;
  comp: number;
  uncomp: number;
  offset: number;
  diretorio: boolean;
};

function numeroPositivo(valor: string | undefined): number | null {
  if (!valor?.trim()) return null;
  const n = Number(valor);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.floor(n);
}

export function caminhoManifestoPadrao(env: NodeJS.ProcessEnv = process.env): string {
  const custom = env.NEURALGAMES_PACKS_MANIFEST?.trim();
  if (custom) return path.resolve(custom);
  return path.join(process.cwd(), "data", "packs", "manifesto.json");
}

export function caminhoPedidosPackPadrao(
  env: NodeJS.ProcessEnv = process.env,
  home = os.homedir(),
): string {
  const custom = env.NEURALGAMES_PACKS_PEDIDOS?.trim();
  if (custom) return path.resolve(custom);
  return path.join(home, ".neuralgames", "packs-pedidos.json");
}

export function contextoPacksDoAmbiente(env: NodeJS.ProcessEnv = process.env): ContextoPacks {
  return {
    manifesto: caminhoManifestoPadrao(env),
    pedidos: caminhoPedidosPackPadrao(env),
    projeto: env.NEURALGAMES_PROJETO?.trim() ? path.resolve(env.NEURALGAMES_PROJETO.trim()) : "",
    limiteZip: numeroPositivo(env.NEURALGAMES_PACKS_MAX_BYTES) ?? LIMITE_ZIP_PADRAO,
    limiteExtraido: numeroPositivo(env.NEURALGAMES_PACKS_MAX_EXTRAIDO) ?? LIMITE_EXTRAIDO_PADRAO,
    limiteArquivos: numeroPositivo(env.NEURALGAMES_PACKS_MAX_ARQUIVOS) ?? LIMITE_ARQUIVOS_PADRAO,
    limiteRazao: numeroPositivo(env.NEURALGAMES_PACKS_MAX_RAZAO) ?? LIMITE_RAZAO_PADRAO,
  };
}

export function ehFerramentaPack(nome: string): boolean {
  return (FERRAMENTAS_PACKS as readonly string[]).includes(nome);
}

function texto(valor: unknown, max = 400): string {
  if (typeof valor !== "string") return "";
  let limpo = "";
  for (const ch of valor) {
    const c = ch.codePointAt(0) ?? 0;
    if (c >= 32 && c !== 127) limpo += ch;
  }
  return limpo.trim().slice(0, max);
}

function semAcento(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const ALIAS_TIPO: Record<string, TipoPack> = {
  sprites: "sprites",
  sprite: "sprites",
  sons: "sons",
  som: "sons",
  audio: "sons",
  musica: "musica",
  musicas: "musica",
  "3d": "3d",
  efeitos: "efeitos",
  efeito: "efeitos",
  vfx: "efeitos",
  ceus: "ceus",
  ceu: "ceus",
  hdri: "ceus",
};

export function tipoDe(valor: string): TipoPack | null {
  return ALIAS_TIPO[semAcento(valor).replace(/[^a-z0-9]+/g, "")] ?? null;
}

export function corDaLicenca(licenca: string): CorLicenca {
  const n = semAcento(licenca).replace(/\s+/g, "");
  if (n === "cc0" || n === "cc-0") return "verde";
  if (n === "cc-by" || n === "cc-by-4.0" || n === "ccby" || n === "ccby4.0") return "amarela";
  return "vermelha";
}

function licencaDe(valor: string): LicencaPack {
  const cor = corDaLicenca(valor);
  if (cor === "verde") return "cc0";
  if (cor === "amarela") return "cc-by";
  return "indefinida";
}

function idValido(valor: string): boolean {
  return /^[a-z0-9][a-z0-9-]{0,63}$/.test(valor);
}

function urlHttps(valor: string): boolean {
  try {
    const alvo = new URL(valor);
    if (alvo.protocol !== "https:") return false;
    if (alvo.username || alvo.password) return false;
    return Boolean(alvo.hostname);
  } catch {
    return false;
  }
}

function shaValido(valor: string): boolean {
  return /^[a-f0-9]{64}$/.test(valor);
}

function hashConfere(atual: string, esperado: string): boolean {
  if (!shaValido(atual) || !shaValido(esperado)) return false;
  return timingSafeEqual(Buffer.from(atual, "hex"), Buffer.from(esperado, "hex"));
}

function sha256Hex(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

function raizDoSistema(alvo: string): boolean {
  return path.resolve(alvo) === path.parse(path.resolve(alvo)).root;
}

export function lerPack(bruto: unknown): PackRemoto | null {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const data = bruto as Record<string, unknown>;
  const id = texto(data.id, 64);
  const nome = texto(data.nome, 120);
  const tipo = tipoDe(texto(data.tipo, 32));
  if (!idValido(id) || !nome || !tipo) return null;
  const tamanhoBruto = data.tamanho;
  let tamanho: number | null = null;
  if (tamanhoBruto !== null && tamanhoBruto !== undefined) {
    if (typeof tamanhoBruto !== "number" || !Number.isInteger(tamanhoBruto) || tamanhoBruto < 0)
      return null;
    tamanho = tamanhoBruto;
  }
  const sha = texto(data.sha256, 80).toLowerCase();
  if (sha && !shaValido(sha)) return null;
  return {
    id,
    nome,
    tipo,
    exemplo: data.exemplo === true,
    licenca: licencaDe(texto(data.licenca, 40)),
    cor: corDaLicenca(texto(data.licenca, 40)),
    credito: texto(data.credito, 500),
    url: texto(data.url, 2000),
    tamanho,
    sha256: sha,
    nota: texto(data.nota, 400),
  };
}

export async function lerManifesto(
  arquivo: string,
): Promise<{ versao: 1; packs: PackRemoto[] } | null> {
  try {
    const data = JSON.parse(await readFile(arquivo, "utf8")) as {
      versao?: number;
      packs?: unknown[];
    };
    if (!data || data.versao !== 1 || !Array.isArray(data.packs)) return null;
    const packs: PackRemoto[] = [];
    const ids = new Set<string>();
    for (const item of data.packs) {
      const pack = lerPack(item);
      if (!pack || ids.has(pack.id)) continue;
      ids.add(pack.id);
      packs.push(pack);
    }
    return { versao: 1, packs };
  } catch {
    return null;
  }
}

export function filtrarManifesto(
  packs: PackRemoto[],
  filtro: { tipo?: string; busca?: string; limite?: number },
): PackRemoto[] {
  const tipo = filtro.tipo ? tipoDe(filtro.tipo) : null;
  const busca = semAcento(filtro.busca ?? "");
  const achados = packs.filter((pack) => {
    if (filtro.tipo && !tipo) return false;
    if (tipo && pack.tipo !== tipo) return false;
    if (busca) {
      const bolo = semAcento(
        `${pack.id} ${pack.nome} ${pack.tipo} ${pack.nota} ${pack.licenca} ${pack.credito}`,
      );
      if (!bolo.includes(busca)) return false;
    }
    return true;
  });
  const limite = Math.max(1, Math.min(80, filtro.limite || 30));
  return achados.slice(0, limite);
}

function linhaPack(pack: PackRemoto): string {
  const exemplo = pack.exemplo ? " | exemplo" : "";
  const tamanho = pack.tamanho === null ? "tamanho não informado" : formatarBytes(pack.tamanho);
  const credito =
    pack.cor === "amarela" ? " | pede créditos" : pack.cor === "vermelha" ? " | não instala" : "";
  return `${pack.id} | ${pack.nome} | ${pack.tipo} | ${pack.licenca} | ${pack.cor}${credito}${exemplo} | ${tamanho}`;
}

function motivoRecusa(pack: PackRemoto, limiteZip: number): string {
  if (pack.exemplo)
    return "Este item é um exemplo de esquema. O mantenedor ainda não publicou o arquivo. Nada foi baixado.";
  if (pack.cor === "vermelha")
    return "Licença não clara (vermelha). Este pack não pode ser instalado. Nada foi baixado.";
  if (pack.cor === "amarela" && !pack.credito)
    return "Pack com crédito obrigatório sem o texto do crédito. Nada foi baixado.";
  if (!pack.url || pack.tamanho === null || !pack.sha256) {
    return "O manifesto ainda não tem url, tamanho ou sha256 deste pack. Nada foi baixado.";
  }
  if (!urlHttps(pack.url))
    return "O link do manifesto precisa ser https, sem usuário nem senha. Nada foi baixado.";
  if (!shaValido(pack.sha256)) return "sha256 do manifesto inválido. Nada foi baixado.";
  if (pack.tamanho <= 0 || pack.tamanho > limiteZip) {
    return `Tamanho do manifesto fora do limite (${formatarBytes(limiteZip)}). Nada foi baixado.`;
  }
  return "";
}

function validarDestino(
  bruto: string,
  projeto: string,
): { ok: true; caminho: string } | { ok: false; texto: string } {
  if (!bruto || bruto.includes("\0") || bruto.split(/[\\/]/).includes("..")) {
    return { ok: false, texto: "Destino recusado. Nada foi baixado." };
  }
  const abs = path.resolve(bruto);
  if (raizDoSistema(abs)) return { ok: false, texto: "Destino recusado. Nada foi baixado." };
  if (projeto && !estaDentro(path.resolve(projeto), abs)) {
    return { ok: false, texto: "Destino fora do projeto. Nada foi baixado." };
  }
  return { ok: true, caminho: abs };
}

async function resolverDestino(
  bruto: string,
  projeto: string,
): Promise<{ ok: true; caminho: string } | { ok: false; texto: string }> {
  const lexico = validarDestino(bruto, projeto);
  if (!lexico.ok) return lexico;
  try {
    const destinoReal = await realpath(lexico.caminho);
    const info = await stat(destinoReal);
    if (!info.isDirectory())
      return { ok: false, texto: "O destino não é uma pasta. Nada foi baixado." };
    const projetoReal = projeto ? await realpath(projeto) : "";
    return validarDestino(destinoReal, projetoReal);
  } catch {
    return { ok: false, texto: "Destino inexistente. Nada foi baixado." };
  }
}

async function escreverAtomico(destino: string, corpo: string) {
  await mkdir(path.dirname(destino), { recursive: true });
  const tmp = path.join(path.dirname(destino), `.${path.basename(destino)}.${process.pid}.tmp`);
  await writeFile(tmp, corpo);
  await rename(tmp, destino);
}

async function lerPedidos(arquivo: string): Promise<PedidoPack[]> {
  try {
    const data = JSON.parse(await readFile(arquivo, "utf8")) as { pedidos?: PedidoPack[] };
    if (!data || !Array.isArray(data.pedidos)) return [];
    return data.pedidos;
  } catch {
    return [];
  }
}

async function gravarPedidos(arquivo: string, pedidos: PedidoPack[]) {
  const abertos = pedidos.filter((p) => p.status === "pendente" || p.status === "aprovado");
  const resto = pedidos
    .filter((p) => p.status !== "pendente" && p.status !== "aprovado")
    .slice(-100);
  await escreverAtomico(arquivo, JSON.stringify({ versao: 1, pedidos: [...resto, ...abertos] }));
}

function pastaDoPack(destino: string, id: string): string {
  return path.join(destino, "assets", "packs", id);
}

function mensagemPedido(pedido: PedidoPack): string {
  const licenca =
    pedido.cor === "verde"
      ? "CC0 (verde). Crédito não obrigatório."
      : `CC-BY (amarela). Crédito obrigatório. ${pedido.credito}`;
  const tamanho = pedido.tamanho === null ? "não informado" : formatarBytes(pedido.tamanho);
  return [
    `Pedido pendente: ${pedido.id}.`,
    `Pack: ${pedido.nome} (${pedido.pack}). Tipo: ${pedido.tipo}.`,
    `Licença: ${licenca}`,
    `Tamanho no manifesto: ${tamanho}.`,
    `Destino: ${pedido.destino_final}.`,
    `O crédito entra em ${pedido.creditos_arquivo}.`,
    "Nada foi baixado. A IA não pode aprovar este pedido.",
    "Autorize ou recuse na aba Packs do estúdio.",
  ].join("\n");
}

export async function pedirPack(opcoes: {
  ctx: ContextoPacks;
  pack: string;
  destino: string;
  agora?: () => string;
}): Promise<{ ok: boolean; texto: string; pedido?: PedidoPack }> {
  const manifesto = await lerManifesto(opcoes.ctx.manifesto);
  if (!manifesto) return { ok: false, texto: "Manifesto ausente ou inválido. Nada foi baixado." };
  const id = texto(opcoes.pack, 64);
  const pack = manifesto.packs.find((item) => item.id === id);
  if (!pack) return { ok: false, texto: `Pack não encontrado: ${id}. Nada foi baixado.` };
  const recusa = motivoRecusa(pack, opcoes.ctx.limiteZip);
  if (recusa) return { ok: false, texto: recusa };
  const destino = await resolverDestino(opcoes.destino, opcoes.ctx.projeto);
  if (!destino.ok) return destino;
  const final = pastaDoPack(destino.caminho, pack.id);
  if (!estaDentro(destino.caminho, final))
    return { ok: false, texto: "Destino final fora do projeto. Nada foi baixado." };
  const pedido: PedidoPack = {
    id: randomBytes(8).toString("hex"),
    pack: pack.id,
    nome: pack.nome,
    tipo: pack.tipo,
    destino: destino.caminho,
    destino_final: final,
    creditos_arquivo: path.join(destino.caminho, "CREDITOS.md"),
    status: "pendente",
    licenca: pack.licenca,
    cor: pack.cor,
    credito: pack.credito,
    credito_obrigatorio: pack.cor === "amarela",
    tamanho: pack.tamanho,
    sha256: pack.sha256,
    exemplo: false,
    nota: pack.nota,
    motivo: "",
    criadoEm: opcoes.agora ? opcoes.agora() : new Date().toISOString(),
  };
  const pedidos = await lerPedidos(opcoes.ctx.pedidos);
  pedidos.push(pedido);
  await gravarPedidos(opcoes.ctx.pedidos, pedidos);
  return { ok: true, texto: mensagemPedido(pedido), pedido };
}

function acharEocd(buf: Buffer): number | null {
  const inicio = Math.max(0, buf.length - 22 - 65535);
  for (let i = buf.length - 22; i >= inicio; i--) {
    if (buf.readUInt32LE(i) !== SIG_EOCD) continue;
    const comentario = buf.readUInt16LE(i + 20);
    if (i + 22 + comentario === buf.length) return i;
  }
  return null;
}

export function caminhoNoZip(nome: string): { partes: string[]; diretorio: boolean } | null {
  if (!nome || nome.includes("\0")) return null;
  const norm = nome.replace(/\\/g, "/");
  if (norm.startsWith("/") || norm.includes("//")) return null;
  const diretorio = norm.endsWith("/");
  const partes = norm.split("/").filter((parte) => parte.length > 0);
  if (!diretorio && partes.length === 0) return null;
  if (
    partes.some(
      (parte) => parte === "." || parte === ".." || parte.includes(":") || parte.length > 180,
    )
  )
    return null;
  if (partes.join("/").length > 240) return null;
  return { partes, diretorio };
}

function lerCentral(
  buf: Buffer,
  limiteArquivos: number,
): { ok: true; entradas: EntradaZip[] } | { ok: false; texto: string } {
  const eocd = acharEocd(buf);
  if (eocd === null) return { ok: false, texto: "Zip recusado: fim do diretório ausente." };
  if (buf.readUInt16LE(eocd + 4) !== 0 || buf.readUInt16LE(eocd + 6) !== 0) {
    return { ok: false, texto: "Zip recusado: arquivo dividido." };
  }
  const total = buf.readUInt16LE(eocd + 10);
  const tamanhoCd = buf.readUInt32LE(eocd + 12);
  const offsetCd = buf.readUInt32LE(eocd + 16);
  if (total === 0xffff || tamanhoCd === 0xffffffff || offsetCd === 0xffffffff) {
    return { ok: false, texto: "Zip recusado: zip64 não é aceito." };
  }
  if (total > limiteArquivos) return { ok: false, texto: "Zip recusado: entradas demais." };
  if (offsetCd > buf.length || tamanhoCd > buf.length - offsetCd) {
    return { ok: false, texto: "Zip recusado: diretório central inválido." };
  }
  const entradas: EntradaZip[] = [];
  let cursor = offsetCd;
  const fim = offsetCd + tamanhoCd;
  for (let n = 0; n < total; n++) {
    if (cursor + 46 > fim || buf.readUInt32LE(cursor) !== SIG_CENTRAL) {
      return { ok: false, texto: "Zip recusado: entrada central inválida." };
    }
    const flag = buf.readUInt16LE(cursor + 8);
    const metodo = buf.readUInt16LE(cursor + 10);
    const crc = buf.readUInt32LE(cursor + 16);
    const comp = buf.readUInt32LE(cursor + 20);
    const uncomp = buf.readUInt32LE(cursor + 24);
    const nomeLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const comentarioLen = buf.readUInt16LE(cursor + 32);
    const externo = buf.readUInt32LE(cursor + 38);
    const offset = buf.readUInt32LE(cursor + 42);
    if (comp === 0xffffffff || uncomp === 0xffffffff || offset === 0xffffffff) {
      return { ok: false, texto: "Zip recusado: zip64 não é aceito." };
    }
    const nomeInicio = cursor + 46;
    const nomeFim = nomeInicio + nomeLen;
    if (nomeFim + extraLen + comentarioLen > fim)
      return { ok: false, texto: "Zip recusado: nome inválido." };
    const nome = buf.toString("utf8", nomeInicio, nomeFim);
    const caminho = caminhoNoZip(nome);
    if (!caminho) return { ok: false, texto: "Zip recusado: caminho inseguro." };
    const modo = (externo >>> 16) & 0o170000;
    if (modo === 0o120000) return { ok: false, texto: "Zip recusado: link simbólico." };
    if (flag & 0x1) return { ok: false, texto: "Zip recusado: arquivo criptografado." };
    if (!caminho.diretorio && metodo !== 0 && metodo !== 8) {
      return { ok: false, texto: "Zip recusado: compressão não aceita." };
    }
    entradas.push({
      nome,
      metodo,
      crc,
      comp,
      uncomp,
      offset,
      diretorio: caminho.diretorio,
    });
    cursor = nomeFim + extraLen + comentarioLen;
  }
  if (cursor !== fim) return { ok: false, texto: "Zip recusado: diretório central incompleto." };
  return { ok: true, entradas };
}

export function extrairZip(
  buf: Buffer,
  limites: { zip: number; extraido: number; arquivos: number; razao: number },
): { ok: true; arquivos: ArquivoZip[] } | { ok: false; texto: string } {
  if (!Buffer.isBuffer(buf) || buf.length === 0)
    return { ok: false, texto: "Zip recusado: arquivo vazio." };
  if (buf.length > limites.zip)
    return { ok: false, texto: "Zip recusado: arquivo maior que o limite." };
  const central = lerCentral(buf, limites.arquivos);
  if (!central.ok) return central;
  let soma = 0;
  const vistos = new Set<string>();
  const arquivos: ArquivoZip[] = [];
  for (const entrada of central.entradas) {
    const caminho = caminhoNoZip(entrada.nome);
    if (!caminho) return { ok: false, texto: "Zip recusado: caminho inseguro." };
    if (entrada.diretorio) continue;
    const chave = caminho.partes.join("/");
    if (vistos.has(chave)) return { ok: false, texto: "Zip recusado: caminho repetido." };
    vistos.add(chave);
    if (entrada.comp === 0 && entrada.uncomp > 0)
      return { ok: false, texto: "Zip recusado: tamanho incoerente." };
    if (entrada.comp > 0 && entrada.uncomp > entrada.comp * limites.razao) {
      return { ok: false, texto: "Zip recusado: expansão acima do limite." };
    }
    soma += entrada.uncomp;
    if (soma > limites.extraido)
      return { ok: false, texto: "Zip recusado: conteúdo maior que o limite." };
    if (entrada.offset + 30 > buf.length || buf.readUInt32LE(entrada.offset) !== SIG_LOCAL) {
      return { ok: false, texto: "Zip recusado: cabeçalho local ausente." };
    }
    const nomeLen = buf.readUInt16LE(entrada.offset + 26);
    const extraLen = buf.readUInt16LE(entrada.offset + 28);
    const inicio = entrada.offset + 30 + nomeLen + extraLen;
    const fim = inicio + entrada.comp;
    if (inicio < entrada.offset || fim > buf.length)
      return { ok: false, texto: "Zip recusado: dados fora do arquivo." };
    const comprimido = buf.subarray(inicio, fim);
    let saida: Buffer;
    try {
      saida =
        entrada.metodo === 0
          ? Buffer.from(comprimido)
          : inflateRawSync(comprimido, { maxOutputLength: entrada.uncomp });
    } catch {
      return { ok: false, texto: "Zip recusado: expansão acima do limite." };
    }
    if (saida.length !== entrada.uncomp)
      return { ok: false, texto: "Zip recusado: tamanho descompactado não confere." };
    if (crc32(saida) >>> 0 !== entrada.crc)
      return { ok: false, texto: "Zip recusado: CRC não confere." };
    arquivos.push({ caminho: chave, bytes: saida });
  }
  if (!arquivos.length) return { ok: false, texto: "Zip recusado: nenhum arquivo." };
  return { ok: true, arquivos };
}

function parteSegura(parte: string) {
  return (
    Boolean(parte) &&
    parte !== "." &&
    parte !== ".." &&
    !parte.includes("/") &&
    !parte.includes("\\") &&
    !parte.includes("\0")
  );
}

async function escreverArquivo(raizReal: string, partes: string[], bytes: Buffer) {
  if (!partes.length || !partes.every(parteSegura)) throw new Error("caminho recusado");
  let atual = raizReal;
  for (const parte of partes.slice(0, -1)) {
    const proximo = path.join(atual, parte);
    let st: Awaited<ReturnType<typeof lstat>> | null = null;
    try {
      st = await lstat(proximo);
    } catch {
      st = null;
    }
    if (!st) {
      await mkdir(proximo);
    } else if (st.isSymbolicLink() || !st.isDirectory()) {
      throw new Error("caminho recusado");
    }
    const real = await realpath(proximo);
    if (!estaDentro(raizReal, real)) throw new Error("caminho recusado");
    atual = real;
  }
  const arquivo = path.join(atual, partes[partes.length - 1]!);
  if (!estaDentro(raizReal, arquivo)) throw new Error("caminho recusado");
  try {
    await lstat(arquivo);
    throw new Error("arquivo já existe");
  } catch (erro) {
    if (erro instanceof Error && erro.message === "arquivo já existe") throw erro;
  }
  await writeFile(arquivo, bytes, { flag: "wx" });
}

async function garantirPasta(raizReal: string, partes: string[]): Promise<string> {
  if (!partes.every(parteSegura)) throw new Error("caminho recusado");
  let atual = raizReal;
  for (const parte of partes) {
    const proximo = path.join(atual, parte);
    let st: Awaited<ReturnType<typeof lstat>> | null = null;
    try {
      st = await lstat(proximo);
    } catch {
      st = null;
    }
    if (!st) await mkdir(proximo);
    else if (st.isSymbolicLink() || !st.isDirectory()) throw new Error("caminho recusado");
    const real = await realpath(proximo);
    if (!estaDentro(raizReal, real)) throw new Error("caminho recusado");
    atual = real;
  }
  return atual;
}

function blocoCredito(pedido: PedidoPack): string {
  const licenca = pedido.cor === "verde" ? "CC0" : "CC-BY 4.0";
  const credito = pedido.credito_obrigatorio ? pedido.credito : "não obrigatório (CC0)";
  return [
    `## ${pedido.nome}`,
    "",
    `- id: ${pedido.pack}`,
    `- tipo: ${pedido.tipo}`,
    `- licença: ${licenca}`,
    `- pasta: assets/packs/${pedido.pack}`,
    `- crédito: ${credito}`,
    "",
  ].join("\n");
}

async function atualizarCreditos(destinoReal: string, pedido: PedidoPack) {
  const arquivo = path.join(destinoReal, "CREDITOS.md");
  if (!estaDentro(destinoReal, arquivo)) throw new Error("CREDITOS.md sairia do projeto");
  try {
    const st = await lstat(arquivo);
    if (st.isSymbolicLink() || !st.isFile()) throw new Error("CREDITOS.md recusado");
  } catch (erro) {
    const codigo = erro && typeof erro === "object" && "code" in erro ? String(erro.code) : "";
    if (codigo !== "ENOENT") throw erro;
  }
  let atual = "";
  try {
    atual = await readFile(arquivo, "utf8");
  } catch {
    atual = "";
  }
  if (atual.includes(`\n- id: ${pedido.pack}\n`) || atual.startsWith(`- id: ${pedido.pack}\n`))
    return;
  const cabeca = atual.trim() ? atual.replace(/\s*$/, "\n\n") : "# Créditos\n\n";
  await writeFile(arquivo, `${cabeca}${blocoCredito(pedido)}`, "utf8");
}

async function baixarPadrao(url: string, limite: number): Promise<Buffer> {
  if (!urlHttps(url)) throw new Error("link recusado");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20_000);
  try {
    const resposta = await fetch(url, { redirect: "follow", signal: ctrl.signal });
    if (!resposta.ok || !resposta.url.startsWith("https:")) throw new Error("download recusado");
    const leitor = resposta.body?.getReader();
    if (!leitor) throw new Error("download vazio");
    const pedacos: Buffer[] = [];
    let total = 0;
    while (true) {
      const passo = await leitor.read();
      if (passo.done) break;
      const bloco = Buffer.from(passo.value);
      total += bloco.length;
      if (total > limite) {
        await leitor.cancel().catch(() => undefined);
        throw new Error("arquivo maior que o limite");
      }
      pedacos.push(bloco);
    }
    return Buffer.concat(pedacos, total);
  } finally {
    clearTimeout(timer);
  }
}

export async function instalarPedidoRemoto(
  ctx: ContextoPacks,
  id: string,
  agora?: () => string,
): Promise<{ ok: boolean; texto: string }> {
  const pedidos = await lerPedidos(ctx.pedidos);
  const pedido = pedidos.find((item) => item.id === id);
  if (!pedido) return { ok: false, texto: "Pedido não encontrado. Nada foi instalado." };
  if (pedido.status === "negado")
    return { ok: false, texto: `Pedido ${pedido.id} foi recusado. Nada foi instalado.` };
  if (pedido.status === "pendente") {
    return {
      ok: false,
      texto: `Pedido ${pedido.id} ainda está pendente. Nada foi baixado. A IA não aprova.`,
    };
  }
  if (pedido.status === "instalado") {
    return {
      ok: true,
      texto: `Pedido ${pedido.id} já estava instalado em ${pedido.destino_final}.`,
    };
  }
  if (pedido.status !== "aprovado")
    return { ok: false, texto: `Pedido ${pedido.id} não está aprovado. Nada foi instalado.` };
  const manifesto = await lerManifesto(ctx.manifesto);
  const pack = manifesto?.packs.find((item) => item.id === pedido.pack);
  if (!pack) return { ok: false, texto: "O pack saiu do manifesto. Nada foi instalado." };
  const recusa = motivoRecusa(pack, ctx.limiteZip);
  if (recusa)
    return { ok: false, texto: recusa.replace("Nada foi baixado.", "Nada foi instalado.") };
  if (
    pack.tamanho !== pedido.tamanho ||
    pack.sha256 !== pedido.sha256 ||
    pack.licenca !== pedido.licenca
  ) {
    return {
      ok: false,
      texto: "O manifesto mudou depois do pedido. Nada foi instalado. Peça de novo.",
    };
  }
  const destino = await resolverDestino(pedido.destino, ctx.projeto);
  if (!destino.ok)
    return { ok: false, texto: destino.texto.replace("Nada foi baixado.", "Nada foi instalado.") };
  const final = pastaDoPack(destino.caminho, pack.id);
  if (final !== pedido.destino_final || !estaDentro(destino.caminho, final)) {
    return { ok: false, texto: "Destino final fora do projeto. Nada foi instalado." };
  }
  try {
    await lstat(final);
    return { ok: false, texto: `Já existe ${final}. Nada foi substituído.` };
  } catch {
    /* ainda não existe */
  }
  let zip: Buffer;
  try {
    const baixar = ctx.baixar ?? baixarPadrao;
    zip = await baixar(pack.url, ctx.limiteZip);
  } catch {
    return { ok: false, texto: "O download falhou. Nada foi instalado." };
  }
  if (zip.length !== pack.tamanho) {
    return { ok: false, texto: "Tamanho baixado não confere com o manifesto. Nada foi instalado." };
  }
  if (!hashConfere(sha256Hex(zip), pack.sha256)) {
    return { ok: false, texto: "sha256 não confere com o manifesto. Nada foi instalado." };
  }
  const extraido = extrairZip(zip, {
    zip: ctx.limiteZip,
    extraido: ctx.limiteExtraido,
    arquivos: ctx.limiteArquivos,
    razao: ctx.limiteRazao,
  });
  if (!extraido.ok) return { ok: false, texto: `${extraido.texto} Nada foi instalado.` };
  const tmp = path.join(destino.caminho, `.pack-${pedido.id}`);
  try {
    await mkdir(tmp);
    const tmpReal = await realpath(tmp);
    if (!estaDentro(destino.caminho, tmpReal)) throw new Error("caminho recusado");
    for (const arquivo of extraido.arquivos) {
      const partes = arquivo.caminho.split("/");
      await escreverArquivo(tmpReal, partes, arquivo.bytes);
    }
    await garantirPasta(destino.caminho, ["assets", "packs"]);
    await rename(tmpReal, final);
    const finalReal = await realpath(final);
    if (!estaDentro(destino.caminho, finalReal)) throw new Error("caminho recusado");
    await atualizarCreditos(destino.caminho, pedido);
  } catch (erro) {
    await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
    await rm(final, { recursive: true, force: true }).catch(() => undefined);
    const detalhe =
      erro instanceof Error && erro.message === "caminho recusado"
        ? "Caminho recusado."
        : "Instalação interrompida.";
    return { ok: false, texto: `${detalhe} Nada foi instalado.` };
  }
  pedido.status = "instalado";
  pedido.instaladoEm = agora ? agora() : new Date().toISOString();
  pedido.motivo = "";
  await gravarPedidos(ctx.pedidos, pedidos);
  return {
    ok: true,
    texto: `Instalado em ${final}. Créditos em ${pedido.creditos_arquivo}.`,
  };
}

async function marcar(
  ctx: ContextoPacks,
  id: string,
  status: StatusPack,
  motivo: string,
  agora?: () => string,
) {
  const pedidos = await lerPedidos(ctx.pedidos);
  const pedido = pedidos.find((item) => item.id === id);
  if (!pedido) return;
  pedido.status = status;
  pedido.motivo = motivo;
  pedido.decididoEm = agora ? agora() : new Date().toISOString();
  await gravarPedidos(ctx.pedidos, pedidos);
}

export async function decidirPackRemoto(
  ctx: ContextoPacks,
  id: string,
  decisao: "aprovar" | "negar",
  agora?: () => string,
): Promise<{ ok: boolean; mensagem: string; pedido?: PedidoPack }> {
  const pedidos = await lerPedidos(ctx.pedidos);
  const pedido = pedidos.find((item) => item.id === id);
  if (!pedido) return { ok: false, mensagem: "Pedido não encontrado." };
  if (pedido.status !== "pendente")
    return { ok: false, mensagem: `Pedido ${id} já está ${pedido.status}.` };
  if (decisao === "negar") {
    pedido.status = "negado";
    pedido.decididoEm = agora ? agora() : new Date().toISOString();
    pedido.motivo = "";
    await gravarPedidos(ctx.pedidos, pedidos);
    return { ok: true, mensagem: `Pedido ${id} recusado. Nada será baixado.`, pedido };
  }
  pedido.status = "aprovado";
  pedido.decididoEm = agora ? agora() : new Date().toISOString();
  await gravarPedidos(ctx.pedidos, pedidos);
  const inst = await instalarPedidoRemoto(ctx, id, agora);
  if (!inst.ok) {
    await marcar(ctx, id, "falhou", inst.texto, agora);
    const atual = (await lerPedidos(ctx.pedidos)).find((item) => item.id === id);
    return { ok: false, mensagem: inst.texto, pedido: atual };
  }
  const atual = (await lerPedidos(ctx.pedidos)).find((item) => item.id === id);
  return { ok: true, mensagem: inst.texto, pedido: atual };
}

export async function listarPedidosPack(arquivo: string): Promise<PedidoPack[]> {
  return lerPedidos(arquivo);
}

export function resumoPack(pack: PackRemoto) {
  return {
    id: pack.id,
    nome: pack.nome,
    tipo: pack.tipo,
    exemplo: pack.exemplo,
    licenca: pack.licenca,
    cor: pack.cor,
    credito: pack.credito,
    credito_obrigatorio: pack.cor === "amarela",
    tamanho: pack.tamanho,
    nota: pack.nota,
    instalavel: motivoRecusa(pack, LIMITE_ZIP_PADRAO) === "",
  };
}

export async function executarFerramentaPacks(
  nome: string,
  args: Record<string, unknown>,
  ctx: ContextoPacks = contextoPacksDoAmbiente(),
  env?: { VERCEL?: string; VERCEL_ENV?: string; VERCEL_URL?: string },
): Promise<{ ok: boolean; texto: string }> {
  if (deployPublico(env)) {
    if (nome === "packs_list") return { ok: true, texto: "Nenhum pack no catálogo." };
    return { ok: false, texto: TEXTO_PUBLICO };
  }
  try {
    if (nome === "packs_list") {
      const manifesto = await lerManifesto(ctx.manifesto);
      if (!manifesto) return { ok: false, texto: "Manifesto ausente ou inválido." };
      const packs = filtrarManifesto(manifesto.packs, {
        tipo: texto(args.tipo, 32),
        busca: texto(args.busca, 80),
        limite: typeof args.limite === "number" ? args.limite : undefined,
      });
      if (!packs.length) return { ok: true, texto: "Nenhum pack com esse filtro." };
      return { ok: true, texto: packs.map(linhaPack).join("\n") };
    }
    if (nome === "install_pack") {
      const r = await pedirPack({
        ctx,
        pack: texto(args.pack, 64) || texto(args.id, 64),
        destino: texto(args.destino, 500),
      });
      return { ok: r.ok, texto: r.texto };
    }
    return { ok: false, texto: `Ferramenta desconhecida: ${nome}` };
  } catch (erro) {
    const detalhe = erro instanceof Error ? erro.message : "falha";
    return { ok: false, texto: `Falha nos packs: ${detalhe}` };
  }
}

export async function tratarPacksHttp(
  request: Request,
  ctx: ContextoPacks,
  env?: { VERCEL?: string; VERCEL_ENV?: string; VERCEL_URL?: string },
): Promise<Response> {
  const metodo = request.method.toUpperCase();
  if (deployPublico(env)) {
    if (metodo === "GET") return Response.json({ pedidos: [], packs: [] });
    return Response.json({ ok: false, mensagem: TEXTO_PUBLICO }, { status: 403 });
  }
  if (metodo === "GET") {
    const pedidos = await lerPedidos(ctx.pedidos);
    const manifesto = await lerManifesto(ctx.manifesto);
    const packs = (manifesto?.packs ?? []).map(resumoPack);
    return Response.json({ pedidos, packs });
  }
  if (metodo !== "POST")
    return Response.json({ ok: false, mensagem: "método não suportado" }, { status: 405 });
  if (!pedidoVeioDaMesa(request)) {
    return Response.json(
      { ok: false, mensagem: "só a pessoa, na mesa, aprova ou recusa" },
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
  const id = texto(data.id, 64);
  const decisao = texto(data.decisao, 16);
  if (decisao !== "aprovar" && decisao !== "negar") {
    return Response.json(
      { ok: false, mensagem: "decisão deve ser aprovar ou negar" },
      { status: 400 },
    );
  }
  const resultado = await decidirPackRemoto(ctx, id, decisao);
  return Response.json(
    { ok: resultado.ok, mensagem: resultado.mensagem, pedido: resultado.pedido ?? null },
    { status: resultado.ok ? 200 : 409 },
  );
}
