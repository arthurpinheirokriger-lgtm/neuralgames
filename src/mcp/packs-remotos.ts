/**
 * Packs remotos descritos em data/packs/manifesto.json.
 * install_pack só abre um pedido. O download corre depois que a pessoa
 * aprova na aba Packs do estúdio. A IA não aprova.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { lookup } from "node:dns/promises";
import { lstat, mkdir, readFile, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import os from "node:os";
import path from "node:path";
import { crc32, inflateRawSync } from "node:zlib";
import { estaDentro, formatarBytes } from "./asset-packs.ts";
import { gravarCreditos, gravarSemSeguirLink, mkdirSeguro } from "./creditos.ts";
import { dataDeIso, registrosDePack, type RegistroOrigem } from "./origem.ts";
import { pedidoVeioDaMesa } from "./porta.server.ts";
import { deployPublico, linguaPedida, mensagemBuscaVazia, mensagemCatalogoVazio } from "./publico.ts";

export const TIPOS_PACK = ["sprites", "sons", "musica", "3d", "efeitos", "ceus"] as const;
export type TipoPack = (typeof TIPOS_PACK)[number];
export type CorLicenca = "verde" | "amarela" | "vermelha";
export type LicencaPack = "cc0" | "cc-by" | "indefinida";
export type StatusPack = "pendente" | "baixando" | "aprovado" | "negado" | "instalado" | "falhou";

export const LIMITE_ZIP_PADRAO = 64 * 1024 * 1024;
export const LIMITE_EXTRAIDO_PADRAO = 256 * 1024 * 1024;
export const LIMITE_ARQUIVOS_PADRAO = 2000;
export const LIMITE_RAZAO_PADRAO = 100;
export const LIMITE_PENDENTES = 20;
export const LIMITE_SALTOS = 5;
export const TIMEOUT_DOWNLOAD_MS = 120_000;
export const TIMEOUT_INATIVIDADE_MS = 30_000;
export const HOSTS_PACK_PADRAO = [
  "drive.google.com",
  "drive.usercontent.google.com",
  "github.com",
  "objects.githubusercontent.com",
] as const;
export const MENSAGEM_MUITOS_PEDIDOS =
  "Muitos pedidos pendentes. Decida os que estão na aba Packs.";

const RESERVADO_WINDOWS = /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i;
const STATUS_ABERTO = new Set<StatusPack>(["pendente", "aprovado", "baixando"]);
const travasPedido = new Set<string>();
const travasDestino = new Set<string>();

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
  nota_en: string;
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
  falharRegistro?: boolean;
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
    nota_en: texto(data.nota_en, 400),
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
        `${pack.id} ${pack.nome} ${pack.tipo} ${pack.nota} ${pack.nota_en} ${pack.licenca} ${pack.credito}`,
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
    pack.cor === "amarela"
      ? " | Crédito obrigatório"
      : pack.cor === "vermelha"
        ? " | não instala"
        : "";
  return `${pack.id} | ${pack.nome} | ${pack.tipo} | ${pack.licenca} | ${pack.cor}${credito}${exemplo} | ${tamanho}`;
}

function motivoRecusa(pack: PackRemoto, limiteZip: number): string {
  if (pack.exemplo)
    return "Este item é um exemplo de esquema. O mantenedor ainda não publicou o arquivo. Nada foi baixado.";
  if (pack.cor === "vermelha")
    return "Licença não clara (vermelha). Este pack não pode ser instalado. Nada foi baixado.";
  if (pack.cor === "amarela" && !pack.credito)
    return "Crédito obrigatório sem o texto do crédito. Nada foi baixado.";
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
  if (!lexico.ok && !lexico.texto.startsWith("Destino fora do projeto")) return lexico;
  const caminho = lexico.ok ? lexico.caminho : path.resolve(bruto);
  try {
    const destinoReal = await realpath(caminho);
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
  await gravarSemSeguirLink(destino, corpo);
}

function unicosPorId(pedidos: PedidoPack[]): PedidoPack[] {
  const mapa = new Map<string, PedidoPack>();
  for (const pedido of pedidos) {
    if (pedido?.id) mapa.set(pedido.id, pedido);
  }
  return [...mapa.values()];
}

async function lerPedidos(arquivo: string): Promise<PedidoPack[]> {
  let pedidos: PedidoPack[];
  try {
    const data = JSON.parse(await readFile(arquivo, "utf8")) as { pedidos?: PedidoPack[] };
    if (!data || !Array.isArray(data.pedidos)) return [];
    pedidos = data.pedidos;
  } catch {
    return [];
  }
  let mudou = false;
  for (const pedido of pedidos) {
    if (pedido?.status === "baixando" && !travasPedido.has(pedido.id)) {
      pedido.status = "falhou";
      pedido.motivo = "O download parou antes de terminar.";
      mudou = true;
    }
  }
  if (mudou) await gravarPedidos(arquivo, pedidos);
  return unicosPorId(pedidos);
}

async function gravarPedidos(arquivo: string, pedidos: PedidoPack[]) {
  const unicos = unicosPorId(pedidos);
  const abertos = unicos.filter((p) => STATUS_ABERTO.has(p.status));
  const resto = unicos.filter((p) => !STATUS_ABERTO.has(p.status)).slice(-100);
  await escreverAtomico(arquivo, JSON.stringify({ versao: 1, pedidos: [...resto, ...abertos] }));
}

function pastaDoPack(destino: string, id: string): string {
  return path.join(destino, "assets", "packs", id);
}

function arquivoRecibo(pasta: string): string {
  return path.join(pasta, ".neuralgames-pack.json");
}

async function gravarRecibo(pasta: string, pack: string, sha256: string) {
  const arquivo = arquivoRecibo(pasta);
  if (!estaDentro(pasta, arquivo)) throw new Error("caminho recusado");
  await gravarSemSeguirLink(arquivo, JSON.stringify({ pack, sha256 }));
}

async function lerRecibo(pasta: string): Promise<{ pack?: string; sha256?: string } | null> {
  const arquivo = arquivoRecibo(pasta);
  try {
    const st = await lstat(arquivo);
    if (st.isSymbolicLink() || !st.isFile()) return null;
    const data = JSON.parse(await readFile(arquivo, "utf8")) as { pack?: string; sha256?: string };
    if (!data || typeof data !== "object") return null;
    return data;
  } catch {
    return null;
  }
}

function textoRegistroPendente(alvo: string): string {
  return `Arquivos instalados em ${alvo}. O registro do pedido não foi salvo.`;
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
  const repetido = pedidos.find(
    (item) => item.status === "pendente" && item.pack === pack.id && item.destino_final === final,
  );
  if (repetido) return { ok: true, texto: mensagemPedido(repetido), pedido: repetido };
  const pendentes = pedidos.filter((item) => item.status === "pendente").length;
  if (pendentes >= LIMITE_PENDENTES) return { ok: false, texto: MENSAGEM_MUITOS_PEDIDOS };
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
      (parte) =>
        parte === "." ||
        parte === ".." ||
        parte.includes(":") ||
        parte.length > 180 ||
        parte.endsWith(".") ||
        parte.endsWith(" ") ||
        RESERVADO_WINDOWS.test(parte),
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
  try {
    atual = await mkdirSeguro(path.join(raizReal, ...partes.slice(0, -1)), raizReal);
  } catch (erro) {
    if (erro instanceof Error && erro.message === "pasta recusada")
      throw new Error("caminho recusado");
    throw erro;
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
  try {
    const criado = await mkdirSeguro(path.join(raizReal, ...partes), raizReal);
    if (!estaDentro(raizReal, criado)) throw new Error("caminho recusado");
    return criado;
  } catch (erro) {
    if (erro instanceof Error && erro.message === "pasta recusada")
      throw new Error("caminho recusado");
    throw erro;
  }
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
  await gravarCreditos({
    diretorio: destinoReal,
    bloco: blocoCredito(pedido),
    id: pedido.pack,
  });
}

export function hostsDePacks(env: NodeJS.ProcessEnv = process.env): string[] {
  const custom = env.NEURALGAMES_PACKS_HOSTS;
  if (!custom?.trim()) return [...HOSTS_PACK_PADRAO];
  return [
    ...new Set(
      custom
        .split(",")
        .map((item) => item.trim().toLowerCase().replace(/\.$/, ""))
        .filter(Boolean),
    ),
  ];
}

const LISTA_V4 = new BlockList();
const LISTA_V6 = new BlockList();
for (const [rede, prefixo] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  LISTA_V4.addSubnet(rede, prefixo, "ipv4");
}
for (const [rede, prefixo] of [
  ["::", 128],
  ["::1", 128],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
  ["2001:0::", 32],
  ["2001:db8::", 32],
  ["100::", 64],
  ["64:ff9b:1::", 48],
] as const) {
  LISTA_V6.addSubnet(rede, prefixo, "ipv6");
}

function octetosV4(texto: string): Buffer | null {
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(texto)) return null;
  const partes = texto.split(".").map((n) => Number(n));
  if (partes.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return Buffer.from(partes);
}

function semPonto(endereco: string): string | null {
  const cauda = endereco.match(/^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (!cauda) return endereco;
  const octetos = octetosV4(cauda[2] ?? "");
  if (!octetos) return null;
  const alto = ((octetos[0] ?? 0) << 8) | (octetos[1] ?? 0);
  const baixo = ((octetos[2] ?? 0) << 8) | (octetos[3] ?? 0);
  return `${cauda[1]}${alto.toString(16)}:${baixo.toString(16)}`;
}

function gruposV6(endereco: string): Buffer | null {
  const hex = semPonto(endereco);
  if (hex === null) return null;
  const partes = hex.split("::");
  if (partes.length > 2) return null;
  const ler = (trecho: string) => {
    if (!trecho) return [] as number[];
    return trecho.split(":").map((pedaco) => {
      if (!/^[0-9a-f]{1,4}$/i.test(pedaco)) return Number.NaN;
      return Number.parseInt(pedaco, 16);
    });
  };
  let grupos: number[];
  if (partes.length === 1) {
    grupos = ler(partes[0] ?? "");
    if (grupos.length !== 8) return null;
  } else {
    const esquerda = ler(partes[0] ?? "");
    const direita = ler(partes[1] ?? "");
    if (esquerda.length + direita.length > 7) return null;
    grupos = [...esquerda, ...Array(8 - esquerda.length - direita.length).fill(0), ...direita];
  }
  if (grupos.some((n) => Number.isNaN(n))) return null;
  const bytes = Buffer.alloc(16);
  grupos.forEach((grupo, i) => bytes.writeUInt16BE(grupo, i * 2));
  return bytes;
}

function v4Texto(bytes: Buffer): string {
  return [...bytes.subarray(0, 4)].join(".");
}

function v6Texto(bytes: Buffer): string {
  const grupos: string[] = [];
  for (let i = 0; i < 16; i += 2) grupos.push(bytes.readUInt16BE(i).toString(16));
  return grupos.join(":");
}

function v4Proibido(bytes: Buffer): boolean {
  return LISTA_V4.check(v4Texto(bytes), "ipv4");
}

function zeros(bytes: Buffer, ate: number): boolean {
  for (let i = 0; i < ate; i++) if (bytes[i] !== 0) return false;
  return true;
}

/** IPv4 carregado em mapped, compatible, NAT64, 6to4 ou Teredo. */
function ipv4Embutido(bytes: Buffer): Buffer | null {
  if (zeros(bytes, 10) && bytes[10] === 0xff && bytes[11] === 0xff) return bytes.subarray(12, 16);
  if (zeros(bytes, 12) && !zeros(bytes, 16)) return bytes.subarray(12, 16);
  if (bytes[0] === 0x20 && bytes[1] === 0x02) return bytes.subarray(2, 6);
  if (bytes[0] === 0x20 && bytes[1] === 0x01 && bytes[2] === 0 && bytes[3] === 0) {
    return Buffer.from([
      (bytes[12] ?? 0) ^ 0xff,
      (bytes[13] ?? 0) ^ 0xff,
      (bytes[14] ?? 0) ^ 0xff,
      (bytes[15] ?? 0) ^ 0xff,
    ]);
  }
  if (
    bytes[0] === 0x00 &&
    bytes[1] === 0x64 &&
    bytes[2] === 0xff &&
    bytes[3] === 0x9b &&
    zeros(bytes.subarray(4, 12), 8)
  ) {
    return bytes.subarray(12, 16);
  }
  if (
    bytes[0] === 0x00 &&
    bytes[1] === 0x64 &&
    bytes[2] === 0xff &&
    bytes[3] === 0x9b &&
    bytes[4] === 0x00 &&
    bytes[5] === 0x01
  ) {
    return Buffer.from([bytes[6] ?? 0, bytes[7] ?? 0, bytes[9] ?? 0, bytes[10] ?? 0]);
  }
  return null;
}

/** Recusa endereços que não são um destino público. Endereço ilegível também recusa. */
export function ipProibido(endereco: string): boolean {
  let bruto = endereco.trim().toLowerCase();
  if (bruto.startsWith("[") && bruto.endsWith("]")) bruto = bruto.slice(1, -1);
  const zona = bruto.indexOf("%");
  if (zona >= 0) bruto = bruto.slice(0, zona);
  const v4 = octetosV4(bruto);
  if (v4) return v4Proibido(v4);
  const bytes = gruposV6(bruto);
  if (!bytes) return true;
  if (LISTA_V6.check(v6Texto(bytes), "ipv6")) return true;
  const embutido = ipv4Embutido(bytes);
  if (embutido && v4Proibido(embutido)) return true;
  return false;
}

export type EnderecoFixo = { address: string; family: number };

export async function resolverPublico(host: string): Promise<EnderecoFixo> {
  let achados: Array<{ address: string; family: number }>;
  try {
    achados = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error("link recusado");
  }
  if (!achados.length || achados.some((item) => ipProibido(item.address)))
    throw new Error("link recusado");
  return achados[0]!;
}

function hostPermitido(host: string, hosts: string[]): boolean {
  const nome = host.trim().toLowerCase().replace(/\.$/, "");
  return hosts.some((item) => item === nome);
}

async function prepararUrl(
  url: string,
  hosts: string[],
  resolver: (host: string) => Promise<EnderecoFixo>,
): Promise<{ alvo: URL; endereco: EnderecoFixo }> {
  let alvo: URL;
  try {
    alvo = new URL(url);
  } catch {
    throw new Error("link recusado");
  }
  if (alvo.protocol !== "https:" || alvo.username || alvo.password)
    throw new Error("link recusado");
  if (alvo.port && alvo.port !== "443") throw new Error("link recusado");
  if (!hostPermitido(alvo.hostname, hosts)) throw new Error("link recusado");
  if (isIP(alvo.hostname) && ipProibido(alvo.hostname)) throw new Error("link recusado");
  const endereco = await resolver(alvo.hostname);
  if (ipProibido(endereco.address)) throw new Error("link recusado");
  return { alvo, endereco };
}

type RespostaHttp = { status: number; location: string; body: Buffer };

function consultaDnsFixo(endereco: EnderecoFixo): NonNullable<https.RequestOptions["lookup"]> {
  return ((
    _hostname: string,
    options: unknown,
    callback?: (erro: NodeJS.ErrnoException | null, ...resto: unknown[]) => void,
  ) => {
    const cb = typeof options === "function" ? options : callback;
    if (!cb) return;
    const todos =
      typeof options === "object" && options !== null && "all" in options && Boolean(options.all);
    if (todos) cb(null, [endereco]);
    else cb(null, endereco.address, endereco.family);
  }) as NonNullable<https.RequestOptions["lookup"]>;
}

function baixarHttps(
  alvo: URL,
  endereco: EnderecoFixo,
  limite: number,
  signal: AbortSignal,
): Promise<RespostaHttp> {
  return new Promise((resolve, reject) => {
    let inatividade: ReturnType<typeof setTimeout> | undefined;
    const req = https.request(
      {
        hostname: alvo.hostname,
        servername: alvo.hostname,
        port: 443,
        path: `${alvo.pathname}${alvo.search}` || "/",
        method: "GET",
        headers: { accept: "application/octet-stream", "user-agent": "neuralgames" },
        lookup: consultaDnsFixo(endereco),
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const location = String(res.headers.location ?? "");
        if (status >= 300 && status < 400) {
          res.resume();
          terminar();
          resolve({ status, location, body: Buffer.alloc(0) });
          return;
        }
        const pedacos: Buffer[] = [];
        let total = 0;
        res.on("data", (chunk: Buffer) => {
          armar();
          total += chunk.length;
          if (total > limite) {
            res.destroy();
            reject(new Error("arquivo maior que o limite"));
            return;
          }
          pedacos.push(chunk);
        });
        res.on("end", () => {
          terminar();
          resolve({ status, location: "", body: Buffer.concat(pedacos, total) });
        });
        res.on("error", (erro) => {
          terminar();
          reject(erro);
        });
      },
    );
    const armar = () => {
      clearTimeout(inatividade);
      inatividade = setTimeout(() => req.destroy(new Error("inatividade")), TIMEOUT_INATIVIDADE_MS);
    };
    armar();
    const abortar = () => req.destroy(new Error("timeout"));
    const soltar = () => signal.removeEventListener("abort", abortar);
    if (signal.aborted) abortar();
    else signal.addEventListener("abort", abortar);
    const terminar = () => {
      clearTimeout(inatividade);
      soltar();
    };
    req.on("close", terminar);
    req.on("error", (erro) => {
      terminar();
      reject(erro);
    });
    req.end();
  });
}

export async function baixarUrlSegura(opcoes: {
  url: string;
  limite: number;
  hosts: string[];
  resolver?: (host: string) => Promise<EnderecoFixo>;
  pedir?: (alvo: URL, endereco: EnderecoFixo, signal: AbortSignal) => Promise<RespostaHttp>;
  timeoutMs?: number;
}): Promise<Buffer> {
  const resolver = opcoes.resolver ?? resolverPublico;
  const pedir =
    opcoes.pedir ??
    ((alvo, endereco, signal) => baixarHttps(alvo, endereco, opcoes.limite, signal));
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opcoes.timeoutMs ?? TIMEOUT_DOWNLOAD_MS);
  const limitado = <T>(trabalho: Promise<T>) =>
    new Promise<T>((resolve, reject) => {
      const parar = () => reject(new Error("timeout"));
      if (ctrl.signal.aborted) {
        parar();
        return;
      }
      ctrl.signal.addEventListener("abort", parar, { once: true });
      trabalho.then(
        (valor) => {
          ctrl.signal.removeEventListener("abort", parar);
          resolve(valor);
        },
        (erro) => {
          ctrl.signal.removeEventListener("abort", parar);
          reject(erro);
        },
      );
    });
  let atual = opcoes.url;
  try {
    for (let salto = 0; salto <= LIMITE_SALTOS; salto++) {
      const pronto = await limitado(prepararUrl(atual, opcoes.hosts, resolver));
      const resposta = await limitado(pedir(pronto.alvo, pronto.endereco, ctrl.signal));
      if (ctrl.signal.aborted) throw new Error("timeout");
      if (resposta.status >= 300 && resposta.status < 400) {
        if (salto === LIMITE_SALTOS || !resposta.location) throw new Error("link recusado");
        atual = new URL(resposta.location, pronto.alvo).href;
        continue;
      }
      if (resposta.status !== 200) throw new Error("download recusado");
      if (resposta.body.length > opcoes.limite) throw new Error("arquivo maior que o limite");
      return resposta.body;
    }
    throw new Error("link recusado");
  } finally {
    clearTimeout(timer);
  }
}

async function baixarPadrao(url: string, limite: number): Promise<Buffer> {
  return baixarUrlSegura({ url, limite, hosts: hostsDePacks() });
}

export async function instalarPedidoRemoto(
  ctx: ContextoPacks,
  id: string,
  agora?: () => string,
): Promise<{ ok: boolean; texto: string; origens?: RegistroOrigem[] }> {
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
  if (pedido.status !== "aprovado" && pedido.status !== "baixando")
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
  let ocupado = false;
  try {
    await lstat(final);
    ocupado = true;
  } catch (erro) {
    const codigo = erro && typeof erro === "object" && "code" in erro ? String(erro.code) : "";
    if (codigo !== "ENOENT")
      return { ok: false, texto: `Já existe ${final}. Nada foi substituído.` };
  }
  if (ocupado) {
    const recibo = await lerRecibo(final);
    if (
      recibo?.sha256 &&
      hashConfere(recibo.sha256, pedido.sha256) &&
      hashConfere(recibo.sha256, pack.sha256)
    ) {
      pedido.status = "instalado";
      pedido.instaladoEm = agora ? agora() : new Date().toISOString();
      pedido.motivo = "";
      try {
        if (ctx.falharRegistro) throw Object.assign(new Error("ENOSPC"), { code: "ENOSPC" });
        await gravarPedidos(ctx.pedidos, pedidos);
      } catch {
        return { ok: false, texto: textoRegistroPendente(final) };
      }
      return { ok: true, texto: `Arquivos já estavam em ${final}. Registro do pedido reparado.` };
    }
    return { ok: false, texto: `Já existe ${final}. Nada foi substituído.` };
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
  let renomeado = false;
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
    renomeado = true;
    const finalReal = await realpath(final);
    if (!estaDentro(destino.caminho, finalReal)) throw new Error("caminho recusado");
    await atualizarCreditos(destino.caminho, pedido);
    const gravado = await lstat(pedido.creditos_arquivo);
    if (gravado.isSymbolicLink() || !gravado.isFile())
      throw new Error("CREDITOS.md não foi gravado");
    await gravarRecibo(finalReal, pack.id, pack.sha256);
  } catch (erro) {
    await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
    if (renomeado) await rm(final, { recursive: true, force: true }).catch(() => undefined);
    const detalhe =
      erro instanceof Error && erro.message === "caminho recusado"
        ? "Caminho recusado."
        : "Instalação interrompida.";
    return { ok: false, texto: `${detalhe} Nada foi instalado.` };
  }
  const licencaCredito = pedido.cor === "verde" ? "CC0" : "CC-BY 4.0";
  const origens = registrosDePack({
    nome: pedido.nome,
    licenca: licencaCredito,
    categoria: pedido.tipo,
    caminhos: extraido.arquivos.map((arquivo) => `assets/packs/${pedido.pack}/${arquivo.caminho}`),
    data: dataDeIso(agora ? agora() : ""),
  });
  pedido.status = "instalado";
  pedido.instaladoEm = agora ? agora() : new Date().toISOString();
  pedido.motivo = "";
  try {
    if (ctx.falharRegistro) throw Object.assign(new Error("ENOSPC"), { code: "ENOSPC" });
    await gravarPedidos(ctx.pedidos, pedidos);
  } catch {
    return { ok: false, texto: textoRegistroPendente(final), origens };
  }
  return {
    ok: true,
    texto: `Instalado em ${final}. Créditos em ${pedido.creditos_arquivo}.`,
    origens,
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
): Promise<{ ok: boolean; mensagem: string; pedido?: PedidoPack; origens?: RegistroOrigem[] }> {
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
  if (travasPedido.has(pedido.id) || travasDestino.has(pedido.destino_final)) {
    return { ok: false, mensagem: `Pedido ${id} já está baixando. Nada foi baixado de novo.` };
  }
  travasPedido.add(pedido.id);
  travasDestino.add(pedido.destino_final);
  try {
    pedido.status = "baixando";
    pedido.decididoEm = agora ? agora() : new Date().toISOString();
    await gravarPedidos(ctx.pedidos, pedidos);
    const inst = await instalarPedidoRemoto(ctx, id, agora);
    if (!inst.ok) {
      try {
        await marcar(ctx, id, "falhou", inst.texto, agora);
      } catch {
        /* os arquivos podem já estar no disco; o registro é que falhou */
      }
      const atual = (await lerPedidos(ctx.pedidos)).find((item) => item.id === id);
      return { ok: false, mensagem: inst.texto, pedido: atual };
    }
    const atual = (await lerPedidos(ctx.pedidos)).find((item) => item.id === id);
    return { ok: true, mensagem: inst.texto, pedido: atual, origens: inst.origens };
  } finally {
    travasPedido.delete(pedido.id);
    travasDestino.delete(pedido.destino_final);
  }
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
    nota_en: pack.nota_en,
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
    if (nome === "packs_list") {
      const lingua = linguaPedida(args.lingua);
      const busca = texto(args.busca, 80);
      return { ok: true, texto: busca ? mensagemBuscaVazia(lingua) : mensagemCatalogoVazio(lingua) };
    }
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
      if (!packs.length) {
        const busca = texto(args.busca, 80);
        if (busca) return { ok: true, texto: mensagemBuscaVazia(linguaPedida(args.lingua)) };
        return { ok: true, texto: "Nenhum pack com esse filtro." };
      }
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

async function responderPacksHttp(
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
    {
      ok: resultado.ok,
      mensagem: resultado.mensagem,
      pedido: resultado.pedido ?? null,
      origens: resultado.origens ?? [],
    },
    { status: resultado.ok ? 200 : 409 },
  );
}

export async function tratarPacksHttp(
  request: Request,
  ctx: ContextoPacks,
  env?: { VERCEL?: string; VERCEL_ENV?: string; VERCEL_URL?: string },
): Promise<Response> {
  try {
    return await responderPacksHttp(request, ctx, env);
  } catch (erro) {
    const detalhe = erro instanceof Error ? erro.message : "falha";
    return Response.json({ ok: false, mensagem: `Falha nos packs: ${detalhe}` }, { status: 500 });
  }
}
