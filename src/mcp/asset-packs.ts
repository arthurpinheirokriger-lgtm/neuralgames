/**
 * Packs de assets locais. O SSD (por exemplo /Volumes/NeuralGroup/Assets)
 * nunca entra no repositório: o indexador só lê a raiz indicada e grava o
 * catálogo fora do repo. A instalação só corre depois que a pessoa aprova.
 */
import { createReadStream } from "node:fs";
import { deployPublico, linguaPedida, mensagemBuscaVazia, mensagemCatalogoVazio } from "./publico.ts";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";
import {
  copyFile,
  lstat,
  mkdir,
  opendir,
  readFile,
  realpath,
  rm,
  stat,
  symlink,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { gravarCreditos, gravarSemSeguirLink, mkdirSeguro } from "./creditos.ts";
import { dataDeIso, registrosDePack, type RegistroOrigem } from "./origem.ts";
import { pedidoVeioDaMesa } from "./porta.server.ts";

const EXTENSOES = new Set([
  "png",
  "jpg",
  "jpeg",
  "svg",
  "gif",
  "obj",
  "fbx",
  "mtl",
  "glb",
  "gltf",
  "bin",
  "blend",
  "usdc",
  "dae",
  "stl",
  "wav",
  "ogg",
  "mp3",
  "flac",
  "hdr",
  "exr",
]);

const PARAR_TAG = new Set([
  "2d",
  "3d",
  "audio",
  "efeitos",
  "sonoros",
  "musicas",
  "cc0",
  "cc",
  "by",
  "highpoly",
  "modelos",
  "kits",
  "diversos",
  "escaneamentos",
  "classica",
  "realistas",
  "lowpoly",
]);

const MIUDAS = new Set(["e", "de", "da", "do", "das", "dos", "os", "as"]);

const FONTES_CC0 = new Set([
  "Kenney",
  "Poly Haven",
  "ambientCG",
  "Smithsonian",
  "OpenGameArt",
  "Objaverse",
]);

export const LIMITE_BYTES_PADRAO = 256 * 1024 * 1024;

export const FERRAMENTAS_ASSETS = [
  "assets_list_packs",
  "assets_search",
  "assets_request_install",
  "assets_install",
] as const;

export type Categoria = "2d" | "3d" | "audio" | "musica" | "textura" | "hdri" | "outro";
export type Licenca = "CC0" | "CC-BY-4.0" | "dominio-publico" | "desconhecida";
export type ModoInstalacao = "copiar" | "link";
export type StatusPedido = "pendente" | "aprovado" | "negado" | "instalado";

export type MetaLicenca = {
  categoria: Categoria;
  fonte: string;
  licenca: Licenca;
  credito_obrigatorio: boolean;
  revisar_ip: boolean;
  aviso: string;
};

export type Pack = {
  id: string;
  nome: string;
  categoria: Categoria;
  tags: string[];
  efeito: string;
  fonte: string;
  licenca: Licenca;
  credito_obrigatorio: boolean;
  revisar_ip: boolean;
  arquivos: number;
  tamanho: number;
  extensoes: string[];
  caminho: string;
  aviso: string;
  creditos: string[];
};

export type Catalogo = {
  versao: 1;
  raiz: string;
  geradoEm: string;
  packs: Pack[];
};

export type Pedido = {
  id: string;
  pack: string;
  nome: string;
  destino: string;
  modo: ModoInstalacao;
  status: StatusPedido;
  licenca: string;
  fonte: string;
  credito_obrigatorio: boolean;
  revisar_ip: boolean;
  creditos: string[];
  aviso: string;
  tamanho: number;
  limite: number;
  excede: boolean;
  aceita_tamanho: boolean;
  criadoEm: string;
  decididoEm?: string;
  instaladoEm?: string;
  destino_final?: string;
};

export type ContextoAssets = {
  catalogo: string;
  pedidos: string;
  limiteBytes: number;
  projeto: string;
  raiz: string;
  falharRegistro?: boolean;
};

type CacheDir = {
  mtimeMs: number;
  csvMtimeMs: number;
  arquivos: number;
  bytes: number;
  extensoes: string[];
};

type MapaCredito = {
  proprio: Map<string, string[]>;
  pai: MapaCredito | null;
};

type EstadoIndex = {
  completo: boolean;
  silencio: boolean;
  antigos: Map<string, Pack>;
  cacheAntigo: Record<string, CacheDir>;
  cacheNovo: Record<string, CacheDir>;
  packs: Pack[];
  ids: Set<string>;
  lidos: number;
  reusados: number;
  dirs: number;
};

export type RelatorioIndex = {
  saida: string;
  packs: number;
  arquivos: number;
  bytes: number;
  lidos: number;
  reusados: number;
};

const AVISO_NASA = "Domínio público. Não use o logo da NASA para sugerir apoio ou endosso.";

export function creditoIncompetech(nome: string): string {
  return `"${nome}" Kevin MacLeod (incompetech.com) — Licensed under Creative Commons: By Attribution 4.0`;
}

export function creditoObjaverse(nome: string, autor: string, link: string): string {
  return `"${nome}" por ${autor} (${link}) — CC-BY 4.0`;
}

export function ehFerramentaAsset(nome: string): boolean {
  return (FERRAMENTAS_ASSETS as readonly string[]).includes(nome);
}

export function caminhoCatalogoPadrao(
  env: NodeJS.ProcessEnv = process.env,
  home = os.homedir(),
): string {
  const custom = env.NEURALGAMES_ASSETS_CATALOG?.trim();
  if (custom) return path.resolve(custom);
  return path.join(home, ".neuralgames", "assets-catalog.json");
}

export function caminhoPedidosPadrao(
  env: NodeJS.ProcessEnv = process.env,
  home = os.homedir(),
): string {
  const custom = env.NEURALGAMES_ASSETS_PEDIDOS?.trim();
  if (custom) return path.resolve(custom);
  return path.join(home, ".neuralgames", "assets-pedidos.json");
}

export function caminhoCache(saida: string): string {
  if (saida.endsWith(".json")) return `${saida.slice(0, -5)}.cache.json`;
  return `${saida}.cache.json`;
}

function numeroPositivo(valor: string | undefined): number | null {
  if (!valor?.trim()) return null;
  const n = Number(valor);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.floor(n);
}

export function contextoDoAmbiente(env: NodeJS.ProcessEnv = process.env): ContextoAssets {
  return {
    catalogo: caminhoCatalogoPadrao(env),
    pedidos: caminhoPedidosPadrao(env),
    limiteBytes: numeroPositivo(env.NEURALGAMES_ASSETS_MAX_BYTES) ?? LIMITE_BYTES_PADRAO,
    projeto: env.NEURALGAMES_PROJETO?.trim() ? path.resolve(env.NEURALGAMES_PROJETO.trim()) : "",
    raiz: env.NEURALGAMES_ASSETS_ROOT?.trim()
      ? path.resolve(env.NEURALGAMES_ASSETS_ROOT.trim())
      : "",
  };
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

function chaveNome(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export function nomeLegivel(segmento: string): string {
  const partes = segmento.replace(/[_-]+/g, " ").trim().split(/\s+/).filter(Boolean);
  return partes
    .map((parte, i) => {
      const baixo = parte.toLocaleLowerCase("pt-BR");
      if (i > 0 && MIUDAS.has(baixo)) return baixo;
      return baixo.charAt(0).toLocaleUpperCase("pt-BR") + baixo.slice(1);
    })
    .join(" ");
}

export function idDoCaminho(rel: string): string {
  return rel
    .split("/")
    .filter(Boolean)
    .map((seg) =>
      seg
        .toLowerCase()
        .replace(/[^a-z0-9._-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, ""),
    )
    .filter(Boolean)
    .join("/");
}

function extensao(nome: string): string {
  const i = nome.lastIndexOf(".");
  if (i <= 0) return "";
  return nome.slice(i + 1).toLowerCase();
}

function ignorarArquivo(nome: string): boolean {
  if (nome.startsWith(".")) return true;
  const ext = extensao(nome);
  return ext === "ok" || ext === "feito";
}

function ehCsvCredito(nome: string): boolean {
  const n = nome.toLowerCase();
  return n === "_creditos.csv" || n === "_creditos_obrigatorios.csv";
}

function raizDoSistema(alvo: string): boolean {
  return path.resolve(alvo) === path.parse(path.resolve(alvo)).root;
}

export function estaDentro(raiz: string, alvo: string): boolean {
  const rel = path.relative(path.resolve(raiz), path.resolve(alvo));
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

export function segmentosSeguros(valor: string): string[] | null {
  if (!valor || valor.includes("\0")) return null;
  const norm = valor.replace(/\\/g, "/");
  if (norm.startsWith("/") || /^[a-zA-Z]:/.test(norm)) return null;
  const partes = norm.split("/").filter((p) => p !== "" && p !== ".");
  if (!partes.length || partes.some((p) => p === "..")) return null;
  return partes;
}

function partesDe(rel: string): string[] {
  return rel
    .split("/")
    .filter(Boolean)
    .map((p) => p.toLowerCase());
}

function fonteConhecida(texto: string): string {
  if (/objaverse/.test(texto)) return "Objaverse";
  if (/incompetech|kevinmacleod|kevin_macleod/.test(texto)) return "Incompetech";
  if (/kenney/.test(texto)) return "Kenney";
  if (/polyhaven|poly_haven|poly-haven/.test(texto)) return "Poly Haven";
  if (/ambientcg|ambient_cg/.test(texto)) return "ambientCG";
  if (/smithsonian/.test(texto)) return "Smithsonian";
  if (/(^|\/|_)nasa(_|\/|$)/.test(texto) || texto.includes("nasa_")) return "NASA";
  if (/musopen/.test(texto)) return "Musopen";
  if (/opengameart|open_game_art/.test(texto)) return "OpenGameArt";
  if (/texturas_pbr|texturas-pbr/.test(texto)) return "ambientCG";
  return "";
}

export function classificarCaminho(rel: string): MetaLicenca {
  const originais = rel.split("/").filter(Boolean);
  const partes = originais.map((p) => p.toLowerCase());
  const junto = partes.join("/");
  let categoria: Categoria = "outro";
  if (junto.includes("hdri")) categoria = "hdri";
  else if (
    junto.includes("texturas_pbr") ||
    junto.includes("texturas-pbr") ||
    junto.includes("ambientcg") ||
    junto.includes("ambient_cg")
  )
    categoria = "textura";
  else if (partes.includes("musicas")) categoria = "musica";
  else if (partes[0] === "audio") categoria = "audio";
  else if (partes[0] === "2d") categoria = "2d";
  else if (partes[0] === "3d") categoria = "3d";

  let fonte = fonteConhecida(junto);
  if (!fonte) {
    const i = partes.findIndex((p) => p === "efeitos_sonoros" || p === "efeitos-sonoros");
    if (i >= 0 && originais[i + 1]) fonte = nomeLegivel(originais[i + 1]);
    else fonte = "desconhecida";
  }

  const ccbyObjaverse = fonte === "Objaverse" && /cc-by|cc_by|ccby/.test(junto);
  if (ccbyObjaverse) {
    return {
      categoria,
      fonte,
      licenca: "CC-BY-4.0",
      credito_obrigatorio: true,
      revisar_ip: true,
      aviso: "",
    };
  }
  if (fonte === "Incompetech") {
    return {
      categoria,
      fonte,
      licenca: "CC-BY-4.0",
      credito_obrigatorio: true,
      revisar_ip: false,
      aviso: "",
    };
  }
  if (fonte === "NASA") {
    return {
      categoria,
      fonte,
      licenca: "dominio-publico",
      credito_obrigatorio: false,
      revisar_ip: false,
      aviso: AVISO_NASA,
    };
  }
  if (fonte === "Musopen") {
    return {
      categoria,
      fonte,
      licenca: "dominio-publico",
      credito_obrigatorio: false,
      revisar_ip: false,
      aviso: "",
    };
  }
  if (FONTES_CC0.has(fonte)) {
    return {
      categoria,
      fonte,
      licenca: "CC0",
      credito_obrigatorio: false,
      revisar_ip: false,
      aviso: "",
    };
  }
  return {
    categoria,
    fonte,
    licenca: "desconhecida",
    credito_obrigatorio: false,
    revisar_ip: true,
    aviso: "Licença não reconhecida nesta pasta. Revise antes de usar.",
  };
}

export function efeitoDe(rel: string): string {
  const partes = partesDe(rel);
  const fx = partes.findIndex((p) => p === "efeitos_sonoros" || p === "efeitos-sonoros");
  if (fx >= 0 && partes[fx + 2]) return partes[fx + 2];
  const mus = partes.indexOf("musicas");
  if (mus >= 0 && partes[mus + 1] === "opengameart" && partes[mus + 2]) return partes[mus + 2];
  return partes[partes.length - 1] ?? "";
}

export function tagsDe(rel: string, efeito = efeitoDe(rel)): string[] {
  const tags = new Set<string>();
  for (const parte of partesDe(rel)) {
    for (const pedaco of parte.split(/[^a-z0-9]+/)) {
      if (pedaco.length < 3 || PARAR_TAG.has(pedaco)) continue;
      tags.add(pedaco);
    }
  }
  if (efeito && !PARAR_TAG.has(efeito)) tags.add(efeito);
  return [...tags];
}

function parseLinhaCsv(linha: string): string[] {
  const out: string[] = [];
  let cur = "";
  let aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (aspas) {
      if (c === '"') {
        if (linha[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else aspas = false;
      } else cur += c;
    } else if (c === '"') aspas = true;
    else if (c === ",") {
      out.push(cur.trim());
      cur = "";
    } else cur += c;
  }
  out.push(cur.trim());
  return out;
}

async function lerCreditosCsv(
  abs: string,
  formato: "incompetech" | "objaverse",
): Promise<Map<string, string[]>> {
  const mapa = new Map<string, string[]>();
  const rl = createInterface({
    input: createReadStream(abs, { encoding: "utf8" }),
    crlfDelay: Infinity,
  });
  let idxNome = 0;
  let idxAutor = 1;
  let idxLink = 2;
  let primeira = true;
  for await (const bruta of rl) {
    const linha = bruta.replace(/^\uFEFF/, "").trim();
    if (!linha) continue;
    const cols = parseLinhaCsv(linha);
    if (primeira) {
      primeira = false;
      const nomes = cols.map((c) => chaveNome(c));
      const achar = (opcoes: string[]) => nomes.findIndex((n) => opcoes.includes(n));
      const n = achar(["nome", "name", "titulo", "title", "faixa", "track", "musica"]);
      const a = achar(["autor", "author", "artista", "artist"]);
      const l = achar(["link", "url", "href"]);
      if (n >= 0 || a >= 0 || l >= 0) {
        if (n >= 0) idxNome = n;
        if (a >= 0) idxAutor = a;
        if (l >= 0) idxLink = l;
        continue;
      }
    }
    const nome = (cols[idxNome] ?? "").trim();
    if (!nome) continue;
    const autor = (cols[idxAutor] ?? "").trim();
    const link = (cols[idxLink] ?? "").trim();
    const texto =
      formato === "incompetech"
        ? creditoIncompetech(nome)
        : creditoObjaverse(nome, autor || "autor desconhecido", link || "sem link");
    const ch = chaveNome(nome);
    const lista = mapa.get(ch) ?? [];
    lista.push(texto);
    mapa.set(ch, lista);
  }
  return mapa;
}

function buscarCredito(mapa: MapaCredito | null, chave: string): string[] {
  const achados: string[] = [];
  const vistos = new Set<string>();
  let atual = mapa;
  while (atual) {
    const hit = atual.proprio.get(chave);
    if (hit) {
      for (const linha of hit) {
        if (!vistos.has(linha)) {
          vistos.add(linha);
          achados.push(linha);
        }
      }
    }
    atual = atual.pai;
  }
  return achados;
}

function juntarCreditos(mapa: MapaCredito | null, nomes: string[]): string[] {
  const vistos = new Set<string>();
  const linhas: string[] = [];
  for (const nome of nomes) {
    for (const linha of buscarCredito(mapa, chaveNome(nome))) {
      if (!vistos.has(linha)) {
        vistos.add(linha);
        linhas.push(linha);
      }
    }
  }
  return linhas;
}

function montarPack(
  rel: string,
  arquivos: number,
  bytes: number,
  exts: Set<string>,
  creditos: string[],
): Pack {
  const meta = classificarCaminho(rel);
  const efeito = efeitoDe(rel);
  let linhas = creditos;
  if (meta.credito_obrigatorio && linhas.length === 0) {
    const nome = nomeLegivel(path.posix.basename(rel));
    linhas = [
      meta.fonte === "Incompetech"
        ? creditoIncompetech(nome)
        : creditoObjaverse(nome, "autor desconhecido", "sem link"),
    ];
  }
  return {
    id: idDoCaminho(rel),
    nome: nomeLegivel(path.posix.basename(rel)),
    categoria: meta.categoria,
    tags: tagsDe(rel, efeito),
    efeito,
    fonte: meta.fonte,
    licenca: meta.licenca,
    credito_obrigatorio: meta.credito_obrigatorio,
    revisar_ip: meta.revisar_ip,
    arquivos,
    tamanho: bytes,
    extensoes: [...exts].sort(),
    caminho: rel,
    aviso: meta.aviso,
    creditos: linhas,
  };
}

async function varrer(
  abs: string,
  rel: string,
  herdado: MapaCredito | null,
  csvMtime: number,
  estado: EstadoIndex,
): Promise<void> {
  let st;
  try {
    st = await lstat(abs);
  } catch {
    return;
  }
  if (!st.isDirectory()) return;
  estado.dirs += 1;
  if (!estado.silencio && estado.dirs % 2000 === 0) {
    process.stderr.write(`\rindexando ${estado.dirs} pastas...`);
  }
  const dirMtime = Math.round(st.mtimeMs);
  const subdirs: string[] = [];
  let csvNome = "";
  const dir = await opendir(abs);
  try {
    for await (const ent of dir) {
      if (ent.isSymbolicLink()) continue;
      if (ent.isDirectory()) {
        subdirs.push(ent.name);
        continue;
      }
      if (ent.isFile() && ehCsvCredito(ent.name)) csvNome = ent.name;
    }
  } finally {
    await dir.close().catch(() => undefined);
  }

  let mapa = herdado;
  let csvAtual = csvMtime;
  if (csvNome) {
    const csvAbs = path.join(abs, csvNome);
    try {
      const stCsv = await stat(csvAbs);
      csvAtual = Math.max(csvAtual, Math.round(stCsv.mtimeMs));
      const meta = classificarCaminho(rel || path.basename(abs));
      const formato = meta.fonte === "Incompetech" ? "incompetech" : "objaverse";
      mapa = { proprio: await lerCreditosCsv(csvAbs, formato), pai: herdado };
    } catch {
      csvNome = "";
    }
  }

  const id = rel ? idDoCaminho(rel) : "";
  const cacheAntigo = estado.cacheAntigo[rel];
  const antigo = id ? estado.antigos.get(id) : undefined;
  const podeReusar =
    !estado.completo &&
    cacheAntigo !== undefined &&
    cacheAntigo.mtimeMs === dirMtime &&
    cacheAntigo.csvMtimeMs === csvAtual &&
    (cacheAntigo.arquivos === 0 || Boolean(antigo));

  if (podeReusar && cacheAntigo) {
    estado.cacheNovo[rel] = cacheAntigo;
    estado.reusados += cacheAntigo.arquivos;
    if (antigo && antigo.arquivos > 0) {
      const livre = estado.ids.has(antigo.id) ? `${antigo.id}-${estado.ids.size}` : antigo.id;
      estado.ids.add(livre);
      estado.packs.push(livre === antigo.id ? antigo : { ...antigo, id: livre });
    }
  } else if (rel) {
    let arquivos = 0;
    let bytes = 0;
    const exts = new Set<string>();
    const nomesCredito: string[] = [path.posix.basename(rel)];
    const dir2 = await opendir(abs);
    try {
      for await (const ent of dir2) {
        if (!ent.isFile() || ent.isSymbolicLink()) continue;
        if (ehCsvCredito(ent.name) || ignorarArquivo(ent.name)) continue;
        const ext = extensao(ent.name);
        if (!EXTENSOES.has(ext)) continue;
        const stf = await stat(path.join(abs, ent.name));
        if (!stf.isFile()) continue;
        arquivos += 1;
        bytes += stf.size;
        exts.add(ext);
        estado.lidos += 1;
        nomesCredito.push(ent.name, ent.name.slice(0, ent.name.length - ext.length - 1));
      }
    } finally {
      await dir2.close().catch(() => undefined);
    }
    estado.cacheNovo[rel] = {
      mtimeMs: dirMtime,
      csvMtimeMs: csvAtual,
      arquivos,
      bytes,
      extensoes: [...exts].sort(),
    };
    if (arquivos > 0) {
      const meta = classificarCaminho(rel);
      const creditos = meta.credito_obrigatorio ? juntarCreditos(mapa, nomesCredito) : [];
      const pack = montarPack(rel, arquivos, bytes, exts, creditos);
      if (estado.ids.has(pack.id)) pack.id = `${pack.id}-${estado.ids.size}`;
      estado.ids.add(pack.id);
      estado.packs.push(pack);
    }
  } else {
    estado.cacheNovo[rel] = {
      mtimeMs: dirMtime,
      csvMtimeMs: csvAtual,
      arquivos: 0,
      bytes: 0,
      extensoes: [],
    };
  }

  for (const nome of subdirs) {
    const filho = rel ? `${rel}/${nome}` : nome;
    await varrer(path.join(abs, nome), filho, mapa, csvAtual, estado);
  }
}

async function escreverAtomico(destino: string, corpo: string) {
  await gravarSemSeguirLink(destino, corpo);
}

export async function indexarAssets(opcoes: {
  raiz: string;
  saida: string;
  completo?: boolean;
  silencio?: boolean;
  agora?: () => string;
}): Promise<RelatorioIndex> {
  if (!opcoes.raiz?.trim()) throw new Error("Falta a raiz. Use --root ou NEURALGAMES_ASSETS_ROOT.");
  const raiz = await realpath(path.resolve(opcoes.raiz));
  const info = await stat(raiz);
  if (!info.isDirectory()) throw new Error("A raiz dos assets não é uma pasta.");
  if (raizDoSistema(raiz))
    throw new Error("A raiz dos assets não pode ser a raiz do sistema de arquivos.");
  const saida = path.resolve(opcoes.saida);
  const cacheArq = caminhoCache(saida);
  let antigos = new Map<string, Pack>();
  let cacheAntigo: Record<string, CacheDir> = {};
  if (!opcoes.completo) {
    const anterior = await lerCatalogo(saida);
    if (anterior && (await mesmoCaminho(anterior.raiz, raiz))) {
      antigos = new Map(anterior.packs.map((p) => [p.id, p]));
      cacheAntigo = await lerCache(cacheArq);
    }
  }
  const estado: EstadoIndex = {
    completo: Boolean(opcoes.completo),
    silencio: opcoes.silencio !== false,
    antigos,
    cacheAntigo,
    cacheNovo: {},
    packs: [],
    ids: new Set(),
    lidos: 0,
    reusados: 0,
    dirs: 0,
  };
  await varrer(raiz, "", null, 0, estado);
  if (!opcoes.silencio && estado.dirs >= 2000) process.stderr.write("\n");
  estado.packs.sort((a, b) => (a.caminho < b.caminho ? -1 : a.caminho > b.caminho ? 1 : 0));
  const catalogo: Catalogo = {
    versao: 1,
    raiz,
    geradoEm: opcoes.agora ? opcoes.agora() : new Date().toISOString(),
    packs: estado.packs,
  };
  await escreverAtomico(saida, JSON.stringify(catalogo));
  await escreverAtomico(cacheArq, JSON.stringify(estado.cacheNovo));
  const arquivos = estado.packs.reduce((n, p) => n + p.arquivos, 0);
  const bytes = estado.packs.reduce((n, p) => n + p.tamanho, 0);
  return {
    saida,
    packs: estado.packs.length,
    arquivos,
    bytes,
    lidos: estado.lidos,
    reusados: estado.reusados,
  };
}

async function mesmoCaminho(a: string, b: string): Promise<boolean> {
  try {
    return (await realpath(a)) === (await realpath(b));
  } catch {
    return path.resolve(a) === path.resolve(b);
  }
}

export async function lerCatalogo(arquivo: string): Promise<Catalogo | null> {
  try {
    const data = JSON.parse(await readFile(arquivo, "utf8")) as Catalogo;
    if (!data || data.versao !== 1 || typeof data.raiz !== "string" || !Array.isArray(data.packs))
      return null;
    return data;
  } catch {
    return null;
  }
}

async function lerCache(arquivo: string): Promise<Record<string, CacheDir>> {
  try {
    const data = JSON.parse(await readFile(arquivo, "utf8")) as Record<string, CacheDir>;
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    return data;
  } catch {
    return {};
  }
}

function licencaCombina(licenca: string, filtro: string): boolean {
  if (!filtro) return true;
  const b = filtro
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  const a = licenca.toLowerCase();
  if (b === "cc0" || b === "cc-0") return a === "cc0";
  if (b === "cc-by" || b === "cc-by-4.0" || b === "ccby" || b === "cc by 4.0")
    return a === "cc-by-4.0";
  if (
    b === "dominio-publico" ||
    b === "dominio publico" ||
    b === "publico" ||
    b === "public-domain"
  )
    return a === "dominio-publico";
  return a === b;
}

export async function filtrarPacks(
  arquivo: string,
  filtro: { categoria?: string; tag?: string; licenca?: string; busca?: string; limite?: number },
): Promise<{ total: number; packs: Pack[]; erro: string }> {
  const catalogo = await lerCatalogo(arquivo);
  if (!catalogo)
    return {
      total: 0,
      packs: [],
      erro: "Catálogo ausente. Rode npm run assets:index no Mac, com o SSD montado.",
    };
  const categoria = (filtro.categoria ?? "").toLowerCase();
  const tag = (filtro.tag ?? "").toLowerCase();
  const busca = (filtro.busca ?? "").toLowerCase();
  const achados = catalogo.packs.filter((pack) => {
    if (categoria && pack.categoria !== categoria) return false;
    if (filtro.licenca && !licencaCombina(pack.licenca, filtro.licenca)) return false;
    if (tag && !pack.tags.some((t) => t.includes(tag)) && !pack.efeito.includes(tag)) return false;
    if (busca) {
      const bolo =
        `${pack.id} ${pack.nome} ${pack.tags.join(" ")} ${pack.efeito} ${pack.fonte} ${pack.caminho} ${pack.licenca}`.toLowerCase();
      if (!bolo.includes(busca)) return false;
    }
    return true;
  });
  const limite = Math.max(1, Math.min(80, filtro.limite || 30));
  return { total: achados.length, packs: achados.slice(0, limite), erro: "" };
}

export function formatarBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function linhaPack(pack: Pack): string {
  const extra = `${pack.credito_obrigatorio ? " credito_obrigatorio" : ""}${pack.revisar_ip ? " revisar_ip" : ""}`;
  return `${pack.id} | ${pack.nome} | ${pack.categoria} | ${pack.efeito} | ${pack.fonte} | ${pack.licenca}${extra} | ${pack.arquivos} arquivos | ${formatarBytes(pack.tamanho)} | ${pack.extensoes.join(",")}`;
}

function formatarLista(total: number, packs: Pack[], lingua: "pt" | "en" = "pt"): string {
  if (!packs.length) return total ? "Nenhum pack com esse filtro." : mensagemCatalogoVazio(lingua);
  const resto =
    total > packs.length
      ? `\n… ${packs.length} de ${total}. Afine o filtro.`
      : `\n${total} pack${total === 1 ? "" : "s"}.`;
  return `${packs.map(linhaPack).join("\n")}${resto}`;
}

async function lerPedidos(arquivo: string): Promise<Pedido[]> {
  try {
    const data = JSON.parse(await readFile(arquivo, "utf8")) as {
      versao?: number;
      pedidos?: Pedido[];
    };
    if (!data || !Array.isArray(data.pedidos)) return [];
    return data.pedidos;
  } catch {
    return [];
  }
}

function arquivoRecibo(pasta: string, aoLado: boolean): string {
  if (!aoLado) return path.join(pasta, ".neuralgames-pack.json");
  return path.join(path.dirname(pasta), `.${path.basename(pasta)}.neuralgames-pack.json`);
}

async function gravarRecibo(pasta: string, pack: string, tamanho: number, aoLado: boolean) {
  const arquivo = arquivoRecibo(pasta, aoLado);
  const base = path.dirname(arquivo);
  if (!estaDentro(base, arquivo)) throw new Error("pasta recusada");
  await gravarSemSeguirLink(arquivo, JSON.stringify({ pack, tamanho }));
}

async function lerRecibo(
  pasta: string,
  aoLado: boolean,
): Promise<{ pack?: string; tamanho?: number } | null> {
  const arquivo = arquivoRecibo(pasta, aoLado);
  try {
    const st = await lstat(arquivo);
    if (st.isSymbolicLink() || !st.isFile()) return null;
    const data = JSON.parse(await readFile(arquivo, "utf8")) as { pack?: string; tamanho?: number };
    if (!data || typeof data !== "object") return null;
    return data;
  } catch {
    return null;
  }
}

function textoRegistroPendente(alvo: string): string {
  return `Arquivos instalados em ${alvo}. O registro do pedido não foi salvo.`;
}

async function gravarPedidos(arquivo: string, pedidos: Pedido[]) {
  const pendentes = pedidos.filter((p) => p.status === "pendente" || p.status === "aprovado");
  const resto = pedidos
    .filter((p) => p.status === "negado" || p.status === "instalado")
    .slice(-100);
  await escreverAtomico(arquivo, JSON.stringify({ versao: 1, pedidos: [...resto, ...pendentes] }));
}

function mensagemPedido(pedido: Pedido): string {
  const creditos = pedido.creditos.length
    ? pedido.creditos.map((l) => `Crédito: ${l}`).join("\n")
    : "Crédito: (nenhuma linha no CSV)";
  const ip = pedido.revisar_ip
    ? "\nRevisão de IP: este pack pode copiar marcas ou personagens. Confira antes de usar."
    : "";
  const avisoLicenca = pedido.aviso ? `\n${pedido.aviso}` : "";
  const tamanho = pedido.excede
    ? `\nAviso de tamanho: o pack tem ${formatarBytes(pedido.tamanho)} e o limite configurado é ${formatarBytes(pedido.limite)}. A cópia só acontece se você aprovar mesmo assim.`
    : `\nTamanho: ${formatarBytes(pedido.tamanho)} (limite ${formatarBytes(pedido.limite)}).`;
  return [
    `Pedido pendente: ${pedido.id}.`,
    `Pack: ${pedido.nome} (${pedido.pack}).`,
    `Licença: ${pedido.licenca}. Fonte: ${pedido.fonte}. ${pedido.credito_obrigatorio ? "Crédito obrigatório." : "Crédito não obrigatório."}`,
    creditos + ip + avisoLicenca + tamanho,
    `Destino previsto: ${pedido.destino}/assets/${pedido.pack}. Modo: ${pedido.modo}.`,
    "Nada foi copiado. A IA não pode aprovar este pedido.",
    "Autorize ou recuse em /assets-pedidos, ou no terminal:",
    `npm run assets:pedidos -- aprovar ${pedido.id}`,
    `npm run assets:pedidos -- negar ${pedido.id}`,
  ].join("\n");
}

export async function pedirInstalacao(opcoes: {
  catalogo: string;
  pedidos: string;
  pack: string;
  destino: string;
  modo?: string;
  limiteBytes: number;
  projeto?: string;
  agora?: () => string;
}): Promise<{ ok: boolean; texto: string; pedido?: Pedido }> {
  const catalogo = await lerCatalogo(opcoes.catalogo);
  if (!catalogo)
    return {
      ok: false,
      texto: "Catálogo ausente. Rode npm run assets:index antes de pedir a instalação.",
    };
  const idPack = texto(opcoes.pack, 240);
  const pack = catalogo.packs.find((p) => p.id === idPack || p.caminho === idPack);
  if (!pack) return { ok: false, texto: `Pack não encontrado: ${idPack}` };
  if (!segmentosSeguros(pack.caminho))
    return { ok: false, texto: "Caminho do pack recusado. Nada foi copiado." };
  const destino = await resolverDestino(opcoes.destino, opcoes.projeto ?? "");
  if (!destino.ok) return { ok: false, texto: destino.texto };
  try {
    const raizReal = await realpath(catalogo.raiz);
    if (raizDoSistema(raizReal))
      return { ok: false, texto: "Raiz do catálogo recusada. Nada foi copiado." };
    if (estaDentro(raizReal, destino.caminho))
      return { ok: false, texto: "O destino está dentro do SSD de assets. Nada foi copiado." };
  } catch {
    return { ok: false, texto: "Destino inexistente. Nada foi copiado." };
  }
  const modo: ModoInstalacao = opcoes.modo === "link" ? "link" : "copiar";
  const pedido: Pedido = {
    id: randomBytes(8).toString("hex"),
    pack: pack.id,
    nome: pack.nome,
    destino: destino.caminho,
    modo,
    status: "pendente",
    licenca: pack.licenca,
    fonte: pack.fonte,
    credito_obrigatorio: pack.credito_obrigatorio,
    revisar_ip: pack.revisar_ip,
    creditos: pack.creditos,
    aviso: pack.aviso,
    tamanho: pack.tamanho,
    limite: opcoes.limiteBytes,
    excede: pack.tamanho > opcoes.limiteBytes,
    aceita_tamanho: false,
    criadoEm: opcoes.agora ? opcoes.agora() : new Date().toISOString(),
  };
  const pedidos = await lerPedidos(opcoes.pedidos);
  pedidos.push(pedido);
  await gravarPedidos(opcoes.pedidos, pedidos);
  return { ok: true, texto: mensagemPedido(pedido), pedido };
}

function validarDestino(
  bruto: string,
  projeto: string,
): { ok: true; caminho: string } | { ok: false; texto: string } {
  if (!bruto || bruto.includes("\0") || bruto.split(/[\\/]/).includes("..")) {
    return { ok: false, texto: "Destino recusado: caminho fora do projeto. Nada foi copiado." };
  }
  const abs = path.resolve(bruto);
  if (raizDoSistema(abs))
    return { ok: false, texto: "Destino recusado: raiz do sistema. Nada foi copiado." };
  if (projeto) {
    const base = path.resolve(projeto);
    if (!estaDentro(base, abs))
      return { ok: false, texto: "Destino fora de NEURALGAMES_PROJETO. Nada foi copiado." };
  }
  return { ok: true, caminho: abs };
}

/** Confere o caminho lexico e de novo o realpath, para um symlink nao sair do projeto. */
async function resolverDestino(
  bruto: string,
  projeto: string,
): Promise<{ ok: true; caminho: string } | { ok: false; texto: string }> {
  const lexico = validarDestino(bruto, projeto);
  if (!lexico.ok && !lexico.texto.startsWith("Destino fora de NEURALGAMES_PROJETO")) return lexico;
  const caminho = lexico.ok ? lexico.caminho : path.resolve(bruto);
  let destinoReal = "";
  let projetoReal = "";
  try {
    destinoReal = await realpath(caminho);
    const info = await stat(destinoReal);
    if (!info.isDirectory())
      return { ok: false, texto: "O destino não é uma pasta. Nada foi copiado." };
    if (projeto) projetoReal = await realpath(projeto);
  } catch {
    return { ok: false, texto: "Destino inexistente. Nada foi copiado." };
  }
  const deNovo = validarDestino(destinoReal, projetoReal);
  if (!deNovo.ok) return deNovo;
  return { ok: true, caminho: destinoReal };
}

/** Cria os pais que faltam so depois de recusar um symlink que saia do projeto. */
async function paiSeguro(destinoReal: string, destinoFinal: string): Promise<string | null> {
  const rel = path.relative(destinoReal, path.dirname(destinoFinal));
  if (rel.startsWith("..") || path.isAbsolute(rel)) return null;
  try {
    const criado = await mkdirSeguro(path.dirname(destinoFinal), destinoReal);
    if (!estaDentro(destinoReal, criado)) return null;
    return criado;
  } catch (erro) {
    if (erro instanceof Error && erro.message === "pasta recusada") return null;
    throw erro;
  }
}

export async function decidirPedido(
  arquivo: string,
  id: string,
  decisao: "aprovar" | "negar",
  agora?: () => string,
): Promise<{ ok: boolean; mensagem: string; pedido?: Pedido }> {
  const pedidos = await lerPedidos(arquivo);
  const pedido = pedidos.find((p) => p.id === id);
  if (!pedido) return { ok: false, mensagem: "Pedido não encontrado." };
  if (pedido.status !== "pendente")
    return { ok: false, mensagem: `Pedido ${id} já está ${pedido.status}.` };
  pedido.status = decisao === "aprovar" ? "aprovado" : "negado";
  pedido.decididoEm = agora ? agora() : new Date().toISOString();
  if (decisao === "aprovar") pedido.aceita_tamanho = true;
  await gravarPedidos(arquivo, pedidos);
  const mensagem =
    decisao === "aprovar"
      ? `Pedido ${id} aprovado. A instalação ainda não correu: chame assets_install com este id.`
      : `Pedido ${id} negado. Nada será copiado.`;
  return { ok: true, mensagem, pedido };
}

function creditsMd(pack: Pack): string {
  const linhas = (pack.creditos.length ? pack.creditos : [pack.nome])
    .map((l) => `- ${l}`)
    .join("\n");
  return [
    `## ${pack.nome}`,
    "",
    `- id: ${pack.id}`,
    `- fonte: ${pack.fonte}`,
    `- licença: ${pack.licenca}`,
    "",
    linhas,
    "",
  ].join("\n");
}

async function arquivoSeguro(
  raizReal: string,
  origemReal: string,
  nome: string,
): Promise<string | null> {
  if (
    !nome ||
    nome === "." ||
    nome === ".." ||
    nome.includes("/") ||
    nome.includes("\\") ||
    path.isAbsolute(nome)
  )
    return "";
  if (ignorarArquivo(nome) || ehCsvCredito(nome)) return null;
  const ext = extensao(nome);
  if (!EXTENSOES.has(ext)) return null;
  const bruto = path.join(origemReal, nome);
  let st;
  try {
    st = await lstat(bruto);
  } catch {
    return null;
  }
  if (!st.isFile()) return null;
  const real = await realpath(bruto);
  if (!estaDentro(origemReal, real) || !estaDentro(raizReal, real)) return "";
  return real;
}

async function nomesCopiaveis(raizReal: string, origemReal: string): Promise<string[]> {
  const nomes: string[] = [];
  let dir: Awaited<ReturnType<typeof opendir>>;
  try {
    dir = await opendir(origemReal);
  } catch {
    return nomes;
  }
  try {
    for await (const ent of dir) {
      const seguro = await arquivoSeguro(raizReal, origemReal, ent.name);
      if (seguro) nomes.push(ent.name);
    }
  } catch {
    return nomes;
  } finally {
    await dir.close().catch(() => undefined);
  }
  return nomes;
}

export async function instalarPedido(opcoes: {
  catalogo: string;
  pedidos: string;
  id: string;
  raizEsperada?: string;
  projeto?: string;
  agora?: () => string;
  falharRegistro?: boolean;
}): Promise<{ ok: boolean; texto: string; origens?: RegistroOrigem[] }> {
  const pedidos = await lerPedidos(opcoes.pedidos);
  const pedido = pedidos.find((p) => p.id === opcoes.id);
  if (!pedido) return { ok: false, texto: "Pedido não encontrado. Nada foi copiado." };
  if (pedido.status === "negado")
    return { ok: false, texto: `Pedido ${pedido.id} foi negado. Nada foi copiado.` };
  if (pedido.status === "pendente") {
    return {
      ok: false,
      texto: `Pedido ${pedido.id} ainda está pendente. Nada foi copiado. A IA não aprova. Use /assets-pedidos ou: npm run assets:pedidos -- aprovar ${pedido.id}`,
    };
  }
  if (pedido.status === "instalado") {
    return {
      ok: true,
      texto: `Pedido ${pedido.id} já estava instalado em ${pedido.destino_final ?? pedido.destino}.`,
    };
  }
  if (pedido.excede && !pedido.aceita_tamanho) {
    return {
      ok: false,
      texto: `Pack acima do limite (${formatarBytes(pedido.tamanho)} > ${formatarBytes(pedido.limite)}). Nada foi copiado. A pessoa precisa aprovar o tamanho.`,
    };
  }
  if (!opcoes.raizEsperada?.trim()) {
    return {
      ok: false,
      texto: "NEURALGAMES_ASSETS_ROOT não está definido. Nada foi copiado.",
    };
  }
  const catalogo = await lerCatalogo(opcoes.catalogo);
  if (!catalogo) return { ok: false, texto: "Catálogo ausente. Nada foi copiado." };
  const pack = catalogo.packs.find((p) => p.id === pedido.pack);
  if (!pack) return { ok: false, texto: "O pack saiu do catálogo. Nada foi copiado." };
  const partes = segmentosSeguros(pack.caminho);
  if (!partes) return { ok: false, texto: "Caminho do pack recusado. Nada foi copiado." };
  let raizReal: string;
  let origemReal: string;
  let destinoReal: string;
  try {
    raizReal = await realpath(catalogo.raiz);
    if (raizDoSistema(raizReal))
      return { ok: false, texto: "Raiz do catálogo recusada. Nada foi copiado." };
    if (opcoes.raizEsperada) {
      const esperada = await realpath(opcoes.raizEsperada);
      if (!estaDentro(esperada, raizReal))
        return {
          ok: false,
          texto: "O catálogo não aponta para NEURALGAMES_ASSETS_ROOT. Nada foi copiado.",
        };
    }
    origemReal = await realpath(path.resolve(raizReal, ...partes));
    if (!estaDentro(raizReal, origemReal))
      return { ok: false, texto: "Origem fora da raiz do catálogo. Nada foi copiado." };
    const destino = await resolverDestino(pedido.destino, opcoes.projeto ?? "");
    if (!destino.ok) return destino;
    destinoReal = destino.caminho;
    if (estaDentro(raizReal, destinoReal))
      return { ok: false, texto: "O destino está dentro do SSD de assets. Nada foi copiado." };
  } catch {
    return { ok: false, texto: "Não foi possível resolver origem ou destino. Nada foi copiado." };
  }
  const destinoFinal = path.resolve(destinoReal, "assets", ...partes);
  if (!estaDentro(destinoReal, destinoFinal) || estaDentro(raizReal, destinoFinal)) {
    return { ok: false, texto: "Destino final fora do projeto. Nada foi copiado." };
  }
  let pai: string | null;
  try {
    pai = await paiSeguro(destinoReal, destinoFinal);
  } catch (erro) {
    const detalhe = erro instanceof Error ? erro.message : "falha";
    return { ok: false, texto: `Instalação interrompida. ${detalhe}` };
  }
  if (!pai) return { ok: false, texto: "A pasta assets sai do projeto. Nada foi copiado." };
  const folha = path.join(pai, path.basename(destinoFinal));
  if (!estaDentro(destinoReal, folha)) {
    return { ok: false, texto: "Destino final fora do projeto. Nada foi copiado." };
  }
  const aoLado = pedido.modo === "link";
  const anotados: string[] = [];
  let ocupado = false;
  try {
    await lstat(folha);
    ocupado = true;
  } catch (erro) {
    const codigo = erro && typeof erro === "object" && "code" in erro ? String(erro.code) : "";
    if (codigo !== "ENOENT")
      return { ok: false, texto: `Já existe ${folha}. Nada foi substituído.` };
  }
  if (ocupado) {
    const recibo = await lerRecibo(folha, aoLado);
    if (recibo?.pack === pedido.pack && recibo.tamanho === pedido.tamanho) {
      pedido.status = "instalado";
      pedido.instaladoEm = opcoes.agora ? opcoes.agora() : new Date().toISOString();
      pedido.destino_final = folha;
      try {
        if (opcoes.falharRegistro) throw Object.assign(new Error("ENOSPC"), { code: "ENOSPC" });
        await gravarPedidos(opcoes.pedidos, pedidos);
      } catch {
        return { ok: false, texto: textoRegistroPendente(folha) };
      }
      return { ok: true, texto: `Arquivos já estavam em ${folha}. Registro do pedido reparado.` };
    }
    return { ok: false, texto: `Já existe ${folha}. Nada foi substituído.` };
  }
  try {
    if (pedido.modo === "link") {
      await symlink(origemReal, folha, "dir");
      if (pack.credito_obrigatorio) {
        const nomeAviso = `${path.basename(folha)}.CREDITOS.md`;
        const aviso = path.join(pai, nomeAviso);
        if (!estaDentro(destinoReal, aviso)) {
          await rm(folha, { force: true });
          return { ok: false, texto: "CREDITOS.md sairia do projeto. O link foi removido." };
        }
        await gravarCreditos({
          diretorio: pai,
          nome: nomeAviso,
          bloco: creditsMd(pack),
          id: pack.id,
        });
        const gravado = await lstat(aviso);
        if (gravado.isSymbolicLink() || !gravado.isFile())
          throw new Error("CREDITOS.md não foi gravado");
      }
      await gravarRecibo(folha, pack.id, pack.tamanho, true);
    } else {
      await mkdir(folha);
      const criado = await realpath(folha);
      if (!estaDentro(destinoReal, criado)) {
        await rm(folha, { recursive: true, force: true });
        return { ok: false, texto: "A pasta criada saiu do projeto. Nada foi mantido." };
      }
      const dir = await opendir(origemReal);
      try {
        for await (const ent of dir) {
          const seguro = await arquivoSeguro(raizReal, origemReal, ent.name);
          if (seguro === null) continue;
          if (seguro === "") {
            await rm(folha, { recursive: true, force: true });
            return { ok: false, texto: "Arquivo fora da raiz do catálogo. Nada foi mantido." };
          }
          await copyFile(seguro, path.join(folha, ent.name));
          anotados.push(ent.name);
        }
      } finally {
        await dir.close().catch(() => undefined);
      }
      if (pack.credito_obrigatorio) {
        const creditos = path.join(folha, "CREDITOS.md");
        await gravarCreditos({
          diretorio: folha,
          bloco: creditsMd(pack),
          id: pack.id,
        });
        const gravado = await lstat(creditos);
        if (gravado.isSymbolicLink() || !gravado.isFile())
          throw new Error("CREDITOS.md não foi gravado");
      }
      await gravarRecibo(folha, pack.id, pack.tamanho, false);
    }
  } catch (erro) {
    await rm(folha, { recursive: true, force: true }).catch(() => undefined);
    const detalhe = erro instanceof Error ? erro.message : "falha";
    return { ok: false, texto: `Instalação interrompida. ${detalhe}` };
  }
  const nomes = pedido.modo === "link" ? await nomesCopiaveis(raizReal, origemReal) : anotados;
  const base = ["assets", ...partes].join("/");
  const origens = registrosDePack({
    nome: pack.nome,
    licenca: pack.licenca,
    categoria: pack.categoria,
    caminhos: nomes.map((nome) => `${base}/${nome}`),
    data: dataDeIso(opcoes.agora ? opcoes.agora() : ""),
  });
  pedido.status = "instalado";
  pedido.instaladoEm = opcoes.agora ? opcoes.agora() : new Date().toISOString();
  pedido.destino_final = folha;
  try {
    if (opcoes.falharRegistro) throw Object.assign(new Error("ENOSPC"), { code: "ENOSPC" });
    await gravarPedidos(opcoes.pedidos, pedidos);
  } catch {
    return { ok: false, texto: textoRegistroPendente(folha), origens };
  }
  const cred = pack.credito_obrigatorio
    ? " CREDITOS.md gravado no projeto, sem alterar o SSD."
    : "";
  return {
    ok: true,
    texto: `Instalado em ${folha} (${pack.arquivos} arquivos, modo ${pedido.modo}).${cred}`,
    origens,
  };
}

export async function listarPedidos(arquivo: string): Promise<Pedido[]> {
  return lerPedidos(arquivo);
}

export async function executarFerramentaAssets(
  nome: string,
  args: Record<string, unknown>,
  ctx: ContextoAssets = contextoDoAmbiente(),
): Promise<{ ok: boolean; texto: string; origens?: RegistroOrigem[] }> {
  if (deployPublico()) {
    const lingua = linguaPedida(args.lingua);
    if (nome === "assets_search") return { ok: true, texto: mensagemBuscaVazia(lingua) };
    if (nome === "assets_list_packs") return { ok: true, texto: mensagemCatalogoVazio(lingua) };
    return { ok: false, texto: "Instalação de assets desligada neste endereço. Nada foi copiado." };
  }
  try {
    if (nome === "assets_list_packs") {
      const lingua = linguaPedida(args.lingua);
      const r = await filtrarPacks(ctx.catalogo, {
        categoria: texto(args.categoria, 32),
        tag: texto(args.tag, 64),
        licenca: texto(args.licenca, 40),
        limite: typeof args.limite === "number" ? args.limite : undefined,
      });
      if (r.erro) return { ok: false, texto: r.erro };
      return { ok: true, texto: formatarLista(r.total, r.packs, lingua) };
    }
    if (nome === "assets_search") {
      const lingua = linguaPedida(args.lingua);
      const busca = texto(args.busca, 80) || texto(args.q, 80);
      if (busca.length < 2) return { ok: false, texto: lingua === "en" ? "Enter a search of at least 2 letters." : "Informe busca com pelo menos 2 letras." };
      const r = await filtrarPacks(ctx.catalogo, {
        busca,
        limite: typeof args.limite === "number" ? args.limite : 30,
      });
      if (r.erro) return { ok: false, texto: r.erro };
      if (!r.packs.length) return { ok: true, texto: mensagemBuscaVazia(lingua) };
      return { ok: true, texto: formatarLista(r.total, r.packs, lingua) };
    }
    if (nome === "assets_request_install") {
      const r = await pedirInstalacao({
        catalogo: ctx.catalogo,
        pedidos: ctx.pedidos,
        pack: texto(args.pack, 240) || texto(args.id, 240),
        destino: texto(args.destino, 500),
        modo: texto(args.modo, 16),
        limiteBytes: ctx.limiteBytes,
        projeto: ctx.projeto,
      });
      return { ok: r.ok, texto: r.texto };
    }
    if (nome === "assets_install") {
      const r = await instalarPedido({
        catalogo: ctx.catalogo,
        pedidos: ctx.pedidos,
        id: texto(args.pedido, 64) || texto(args.id, 64),
        raizEsperada: ctx.raiz,
        projeto: ctx.projeto,
      });
      return { ok: r.ok, texto: r.texto, origens: r.origens };
    }
    return { ok: false, texto: `Ferramenta desconhecida: ${nome}` };
  } catch (erro) {
    const detalhe = erro instanceof Error ? erro.message : "falha";
    return { ok: false, texto: `Falha nos packs: ${detalhe}` };
  }
}

async function responderPedidosHttp(request: Request, ctx: ContextoAssets): Promise<Response> {
  const metodo = request.method.toUpperCase();
  if (deployPublico()) {
    if (metodo === "GET") return Response.json({ pedidos: [] });
    return Response.json(
      { ok: false, mensagem: "Instalação de assets desligada neste endereço." },
      { status: 403 },
    );
  }
  if (metodo === "GET") {
    const pedidos = await lerPedidos(ctx.pedidos);
    return Response.json({ pedidos });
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
  const resultado = await decidirPedido(ctx.pedidos, id, decisao);
  return Response.json(
    { ok: resultado.ok, mensagem: resultado.mensagem, pedido: resultado.pedido ?? null },
    { status: resultado.ok ? 200 : 409 },
  );
}

export async function tratarPedidosHttp(request: Request, ctx: ContextoAssets): Promise<Response> {
  try {
    return await responderPedidosHttp(request, ctx);
  } catch (erro) {
    const detalhe = erro instanceof Error ? erro.message : "falha";
    return Response.json({ ok: false, mensagem: `Falha nos packs: ${detalhe}` }, { status: 500 });
  }
}
