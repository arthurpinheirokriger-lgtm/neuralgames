import type { Jogo } from "./document.ts";

/**
 * Origem de cada arquivo novo do projeto.
 * O registro vive no documento, como `ajustes`.
 * Arquivo sem registro fica «desconhecida» na lista e nunca vira «feito por você» sozinho.
 * A IA grava o documento em `applyTool` (`src/mcp/apply.ts`): pixel, fala e código novo.
 * Ela não grava png/wav no disco. O instalador de packs grava os arquivos e devolve
 * o mesmo nome e a mesma licença que entram no CREDITOS.md.
 */

export const TIPOS_ARQUIVO = ["arte", "som", "musica", "texto", "fonte", "codigo"] as const;
export type TipoArquivo = (typeof TIPOS_ARQUIVO)[number];

export const CLASSES_ORIGEM = ["voce", "pack", "ia", "desconhecida"] as const;
export type ClasseOrigem = (typeof CLASSES_ORIGEM)[number];
export type OrigemRegistrada = Exclude<ClasseOrigem, "desconhecida">;

export const ICONE_ORIGEM: Record<ClasseOrigem, string> = {
  voce: "●",
  pack: "■",
  ia: "◆",
  desconhecida: "?",
};

/**
 * Teto só dos arquivos de pack. Um zip remoto cabe inteiro
 * (`LIMITE_ARQUIVOS_PADRAO` em packs-remotos.ts é 2000).
 * IA e importado não entram nessa conta: um pack cheio não apaga o registro da IA.
 * O que passar fica de fora, na ordem em que chegou, e `packsOmitidos` avisa na ficha.
 */
export const LIMITE_PACK = 2000;

export type RegistroOrigem = {
  caminho: string;
  tipo: TipoArquivo;
  origem: OrigemRegistrada;
  data: string;
  pack?: string;
  licenca?: string;
  ia?: string;
  modelo?: string;
};

export type ArquivoOrigem = {
  version: 1;
  registros: RegistroOrigem[];
  packsOmitidos?: number;
};

export type LinhaOrigem = {
  caminho: string;
  tipo: TipoArquivo;
  origem: ClasseOrigem;
  data: string;
  pack: string;
  licenca: string;
  ia: string;
  modelo: string;
};

export type ModeloCodigo = { javascript: string; python: string; cpp: string };

export type CopiaOrigem = {
  aba: string;
  titulo: string;
  intro: string;
  filtros: Record<"todos" | ClasseOrigem, string>;
  etiquetas: Record<ClasseOrigem, string>;
  colunas: Record<"arquivo" | "tipo" | "origem" | "detalhe", string>;
  tipos: Record<TipoArquivo, string>;
  tipo: string;
  tipoTodos: string;
  ias: Record<"imagem" | "chat" | "conectada", string>;
  detalhePack: string;
  detalheIa: string;
  detalheIaSemModelo: string;
  detalheVoce: string;
  detalheDesconhecida: string;
  mostrando: string;
  vazio: string;
  nota: string;
  teclas: string;
  importar: string;
  importarNota: string;
  fichaTitulo: string;
  fichaIntro: string;
  fichaCabeca: string;
  fichaSemTitulo: string;
  fichaParteIa: string;
  fichaPartePack: string;
  fichaPartePackUm: string;
  fichaParteVoce: string;
  fichaParteVoceUm: string;
  soVoce: Record<TipoArquivo, string>;
  soIa: Record<TipoArquivo, string>;
  soPack: Record<TipoArquivo, string>;
  fichaTipo: string;
  fichaDesconhecidaUm: string;
  fichaDesconhecida: string;
  fichaPacksOmitidosUm: string;
  fichaPacksOmitidos: string;
  fichaCreditos: string;
  fichaVazia: string;
  copiar: string;
  copiado: string;
  copiarFalha: string;
  salvar: string;
  salvo: string;
  avisoTitulo: string;
  avisoEnvio: string;
  avisoDesconhecidaUm: string;
  avisoDesconhecida: string;
  avisoDesconhecidaZero: string;
  idioma: string;
};

const AUDIO = new Set(["wav", "ogg", "mp3", "flac", "webm"]);
const ARTE = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "obj", "fbx", "glb", "gltf", "blend", "stl", "dae", "hdr", "exr", "mtl", "bin", "usdc"]);
const FONTE = new Set(["ttf", "otf", "woff", "woff2"]);
const TEXTO = new Set(["json", "txt", "md", "csv"]);
const CODIGO = new Set(["js", "mjs", "cjs", "ts", "tsx", "py", "cpp", "cc", "h", "hpp", "c"]);
const EXTENSAO_CODIGO = { javascript: "js", python: "py", cpp: "cpp" } as const;

export function dataLocal(agora = new Date()): string {
  const mes = String(agora.getMonth() + 1).padStart(2, "0");
  const dia = String(agora.getDate()).padStart(2, "0");
  return `${agora.getFullYear()}-${mes}-${dia}`;
}

export function dataDeIso(valor: string): string {
  const dia = /^(\d{4}-\d{2}-\d{2})/.exec(valor.trim());
  return dia?.[1] ?? dataLocal();
}

export function formatarData(iso: string, lingua: "pt" | "en"): string {
  const dia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!dia) return iso;
  return lingua === "en" ? `${dia[1]}-${dia[2]}-${dia[3]}` : `${dia[3]}/${dia[2]}/${dia[1]}`;
}

export function preencher(modelo: string, vars: Record<string, string | number>): string {
  return modelo.replace(/\{(\w+)\}/g, (_, chave: string) => String(vars[chave] ?? ""));
}

function semControle(valor: string): string {
  let saida = "";
  for (const char of valor) {
    if (char.charCodeAt(0) > 31) saida += char;
  }
  return saida;
}

function temControle(valor: string): boolean {
  for (const char of valor) {
    if (char.charCodeAt(0) <= 31) return true;
  }
  return false;
}

export function caminhoLimpo(valor: string): string | null {
  const normal = valor.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!normal || normal.length > 180 || temControle(normal)) return null;
  const partes = normal.split("/");
  if (partes.some((parte) => !parte || parte === "." || parte === "..")) return null;
  return partes.join("/");
}

export function tipoPelaExtensao(caminho: string): TipoArquivo {
  const ext = caminho.split(".").pop()?.toLowerCase() ?? "";
  const baixo = caminho.toLowerCase();
  if (AUDIO.has(ext)) return /(^|\/)musicas?\//.test(baixo) ? "musica" : "som";
  if (FONTE.has(ext)) return "fonte";
  if (TEXTO.has(ext)) return "texto";
  if (CODIGO.has(ext)) return "codigo";
  if (ARTE.has(ext)) return "arte";
  return "texto";
}

export function tipoDePack(categoria: string, caminho: string): TipoArquivo {
  const cat = categoria.toLowerCase();
  if (cat === "musica" || cat === "musicas") return "musica";
  if (cat === "audio" || cat === "sons" || cat === "som") return "som";
  if (cat === "efeitos") {
    const tipo = tipoPelaExtensao(caminho);
    return tipo === "musica" ? "som" : tipo;
  }
  return tipoPelaExtensao(caminho);
}

function registro(valor: unknown): Record<string, unknown> | null {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return null;
  return valor as Record<string, unknown>;
}

function texto(valor: unknown, max: number): string {
  if (typeof valor !== "string") return "";
  return semControle(valor).trim().slice(0, max);
}

function lerRegistro(raw: unknown): RegistroOrigem | null {
  const data = registro(raw);
  if (!data) return null;
  const caminho = caminhoLimpo(texto(data.caminho, 200));
  const tipo = texto(data.tipo, 16);
  const origem = texto(data.origem, 16);
  const dataIso = texto(data.data, 10);
  if (!caminho || !TIPOS_ARQUIVO.includes(tipo as TipoArquivo)) return null;
  if (origem !== "pack" && origem !== "ia" && origem !== "voce") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataIso)) return null;
  const item: RegistroOrigem = { caminho, tipo: tipo as TipoArquivo, origem, data: dataIso };
  if (origem === "pack") {
    const pack = texto(data.pack, 120);
    const licenca = texto(data.licenca, 40);
    if (!pack || !licenca) return null;
    item.pack = pack;
    item.licenca = licenca;
  }
  if (origem === "ia") {
    const ia = texto(data.ia, 80);
    if (!ia) return null;
    item.ia = ia;
    const modelo = texto(data.modelo, 80);
    if (modelo) item.modelo = modelo;
  }
  return item;
}

function inteiro(valor: unknown): number {
  return typeof valor === "number" && Number.isInteger(valor) && valor > 0 && valor < 1_000_000 ? valor : 0;
}

/** IA e importado entram sempre. Só o pack tem teto, e o excedente fica contado. */
export function limitarRegistros(lista: RegistroOrigem[]): { registros: RegistroOrigem[]; cortados: number } {
  const packs: RegistroOrigem[] = [];
  const outros: RegistroOrigem[] = [];
  for (const item of lista) {
    if (item.origem === "pack") packs.push(item);
    else outros.push(item);
  }
  const cortados = Math.max(0, packs.length - LIMITE_PACK);
  const registros = [...outros, ...packs.slice(0, LIMITE_PACK)];
  registros.sort((a, b) => a.caminho.localeCompare(b.caminho, "pt"));
  return { registros, cortados };
}

export function lerOrigem(raw: unknown): ArquivoOrigem | undefined {
  const data = registro(raw);
  if (!data || data.version !== 1 || !Array.isArray(data.registros)) return undefined;
  const vistos = new Set<string>();
  const lidos: RegistroOrigem[] = [];
  for (const item of data.registros) {
    const registroItem = lerRegistro(item);
    if (!registroItem || vistos.has(registroItem.caminho)) continue;
    vistos.add(registroItem.caminho);
    lidos.push(registroItem);
  }
  if (!lidos.length && !inteiro(data.packsOmitidos)) return undefined;
  const limitado = limitarRegistros(lidos);
  const packsOmitidos = inteiro(data.packsOmitidos) + limitado.cortados;
  if (!limitado.registros.length) return undefined;
  return {
    version: 1,
    registros: limitado.registros,
    ...(packsOmitidos ? { packsOmitidos } : {}),
  };
}

function incluir(jogo: Jogo, novos: RegistroOrigem[]): Jogo {
  const atuais = jogo.origem?.registros ?? [];
  const omitidosAntes = jogo.origem?.packsOmitidos ?? 0;
  const vistos = new Set(atuais.map((item) => item.caminho));
  const registros = [...atuais];
  let acrescentou = false;
  for (const item of novos) {
    if (vistos.has(item.caminho)) continue;
    vistos.add(item.caminho);
    registros.push(item);
    acrescentou = true;
  }
  const limitado = limitarRegistros(registros);
  const packsOmitidos = omitidosAntes + limitado.cortados;
  if (!acrescentou && packsOmitidos === omitidosAntes) return jogo;
  return {
    ...jogo,
    origem: {
      version: 1,
      registros: limitado.registros,
      ...(packsOmitidos ? { packsOmitidos } : {}),
    },
  };
}

function lerLista(raw: unknown): RegistroOrigem[] {
  if (!Array.isArray(raw)) return [];
  const vistos = new Set<string>();
  const lidos: RegistroOrigem[] = [];
  for (const item of raw) {
    const registroItem = lerRegistro(item);
    if (!registroItem || vistos.has(registroItem.caminho)) continue;
    vistos.add(registroItem.caminho);
    lidos.push(registroItem);
  }
  return lidos;
}

export function aplicarRegistros(jogo: Jogo, raw: unknown, somente?: OrigemRegistrada): Jogo {
  const lidos = lerLista(raw);
  const registros = somente ? lidos.filter((item) => item.origem === somente) : lidos;
  if (!registros.length) return jogo;
  return incluir(jogo, registros);
}

export function registrosDePack(entrada: {
  nome: string;
  licenca: string;
  categoria: string;
  caminhos: string[];
  data: string;
}): RegistroOrigem[] {
  const nome = texto(entrada.nome, 120);
  const licenca = texto(entrada.licenca, 40);
  const data = dataDeIso(entrada.data);
  if (!nome || !licenca) return [];
  const registros: RegistroOrigem[] = [];
  const vistos = new Set<string>();
  for (const bruto of entrada.caminhos) {
    const caminho = caminhoLimpo(bruto);
    if (!caminho || vistos.has(caminho)) continue;
    vistos.add(caminho);
    registros.push({
      caminho,
      tipo: tipoDePack(entrada.categoria, caminho),
      origem: "pack",
      data,
      pack: nome,
      licenca,
    });
  }
  return registros;
}

export function registrarPack(
  jogo: Jogo,
  arquivos: Array<{ caminho: string; tipo?: TipoArquivo }>,
  pack: { nome: string; licenca: string },
  data: string,
): Jogo {
  const nome = texto(pack.nome, 120);
  const licenca = texto(pack.licenca, 40);
  const dia = dataDeIso(data);
  if (!nome || !licenca) return jogo;
  const registros: RegistroOrigem[] = [];
  for (const arquivo of arquivos) {
    const caminho = caminhoLimpo(arquivo.caminho);
    if (!caminho) continue;
    const tipo =
      arquivo.tipo && TIPOS_ARQUIVO.includes(arquivo.tipo) ? arquivo.tipo : tipoPelaExtensao(caminho);
    registros.push({ caminho, tipo, origem: "pack", data: dia, pack: nome, licenca });
  }
  return incluir(jogo, registros);
}

export function arquivoNovoDeCodigo(anterior: string, corpo: string, modelo: string): boolean {
  return (anterior === modelo || !anterior.trim()) && corpo.trim() !== "" && corpo !== modelo;
}

export function registrarIa(
  jogo: Jogo,
  arquivos: Array<{ caminho: string; tipo: TipoArquivo }>,
  autor: { ia: string; modelo?: string; data?: string },
): Jogo {
  const ia = texto(autor.ia, 80);
  const modelo = texto(autor.modelo, 80);
  const data = dataDeIso(autor.data ?? "");
  if (!ia) return jogo;
  const registros: RegistroOrigem[] = [];
  for (const arquivo of arquivos) {
    const caminho = caminhoLimpo(arquivo.caminho);
    if (!caminho || !TIPOS_ARQUIVO.includes(arquivo.tipo)) continue;
    const item: RegistroOrigem = { caminho, tipo: arquivo.tipo, origem: "ia", data, ia };
    if (modelo) item.modelo = modelo;
    registros.push(item);
  }
  return incluir(jogo, registros);
}

export function registrarImportado(
  jogo: Jogo,
  arquivos: Array<{ caminho: string; tipo: TipoArquivo }>,
  data: string,
): Jogo {
  const dia = dataDeIso(data);
  const registros: RegistroOrigem[] = [];
  for (const arquivo of arquivos) {
    const caminho = caminhoLimpo(arquivo.caminho);
    if (!caminho || !TIPOS_ARQUIVO.includes(arquivo.tipo)) continue;
    registros.push({ caminho, tipo: arquivo.tipo, origem: "voce", data: dia });
  }
  return incluir(jogo, registros);
}

function linhaDe(registroItem: RegistroOrigem): LinhaOrigem {
  return {
    caminho: registroItem.caminho,
    tipo: registroItem.tipo,
    origem: registroItem.origem,
    data: registroItem.data,
    pack: registroItem.pack ?? "",
    licenca: registroItem.licenca ?? "",
    ia: registroItem.ia ?? "",
    modelo: registroItem.modelo ?? "",
  };
}

function desconhecida(caminho: string, tipo: TipoArquivo): LinhaOrigem {
  return { caminho, tipo, origem: "desconhecida", data: "", pack: "", licenca: "", ia: "", modelo: "" };
}

export function listarArquivos(jogo: Jogo, modelo?: ModeloCodigo): LinhaOrigem[] {
  const linhas = (jogo.origem?.registros ?? []).map(linhaDe);
  const vistos = new Set(linhas.map((linha) => linha.caminho));
  function por(caminhoBruto: string, tipo: TipoArquivo) {
    const caminho = caminhoLimpo(caminhoBruto);
    if (!caminho || vistos.has(caminho)) return;
    vistos.add(caminho);
    linhas.push(desconhecida(caminho, tipo));
  }
  for (const pixel of jogo.pixels ?? []) por(`sprites/${pixel.id}.png`, "arte");
  for (const fala of jogo.falas ?? []) por(`textos/${fala.id}.json`, "texto");
  for (const entidade of jogo.entidades) {
    if (!entidade.asset) continue;
    if (!entidade.asset.includes("/") && !/\.[a-z0-9]{1,5}$/i.test(entidade.asset)) continue;
    por(entidade.asset, tipoPelaExtensao(entidade.asset));
  }
  if (modelo) {
    for (const lingua of ["javascript", "python", "cpp"] as const) {
      const corpo = jogo.codigo?.[lingua] ?? "";
      if (!corpo.trim() || corpo === modelo[lingua]) continue;
      por(`codigo/${lingua}.${EXTENSAO_CODIGO[lingua]}`, "codigo");
    }
  }
  const musica = jogo.som?.musica ?? "";
  if (musica && (/\.[a-z0-9]{1,5}$/i.test(musica) || musica.startsWith("assets/"))) {
    por(musica, "musica");
  }
  linhas.sort((a, b) => a.caminho.localeCompare(b.caminho, "pt"));
  return linhas;
}

export function contagens(linhas: LinhaOrigem[]): Record<"todos" | ClasseOrigem, number> {
  const saida = { todos: linhas.length, voce: 0, pack: 0, ia: 0, desconhecida: 0 };
  for (const linha of linhas) saida[linha.origem] += 1;
  return saida;
}

export function filtrarLinhas(
  linhas: LinhaOrigem[],
  origem: "todos" | ClasseOrigem,
  tipo: "todos" | TipoArquivo,
): LinhaOrigem[] {
  return linhas.filter(
    (linha) => (origem === "todos" || linha.origem === origem) && (tipo === "todos" || linha.tipo === tipo),
  );
}

function rotuloIa(ia: string, copia: CopiaOrigem): string {
  if (ia === "imagem" || ia === "chat" || ia === "conectada") return copia.ias[ia];
  return ia;
}

export function detalheLinha(linha: LinhaOrigem, copia: CopiaOrigem, lingua: "pt" | "en"): string {
  const data = linha.data ? formatarData(linha.data, lingua) : "";
  if (linha.origem === "pack") return preencher(copia.detalhePack, { pack: linha.pack, licenca: linha.licenca });
  if (linha.origem === "ia") {
    const ia = rotuloIa(linha.ia, copia);
    if (linha.modelo) return preencher(copia.detalheIa, { ia, modelo: linha.modelo, data });
    return preencher(copia.detalheIaSemModelo, { ia, data });
  }
  if (linha.origem === "voce") return preencher(copia.detalheVoce, { data });
  return copia.detalheDesconhecida;
}

function linhaDaFicha(tipo: TipoArquivo, linhas: LinhaOrigem[], copia: CopiaOrigem): string {
  const doTipo = linhas.filter((linha) => linha.tipo === tipo);
  const ia = doTipo.filter((linha) => linha.origem === "ia").length;
  const pack = doTipo.filter((linha) => linha.origem === "pack").length;
  const voce = doTipo.filter((linha) => linha.origem === "voce").length;
  const desc = doTipo.filter((linha) => linha.origem === "desconhecida").length;
  const conhecidos = ia + pack + voce;
  if (!conhecidos) return "";
  const total = conhecidos + desc;
  const unico = [ia, pack, voce].filter((n) => n > 0).length === 1 && desc === 0;
  if (unico && total === 1) {
    const texto = ia ? copia.soIa[tipo] : pack ? copia.soPack[tipo] : copia.soVoce[tipo];
    return preencher(copia.fichaTipo, { tipo: copia.tipos[tipo], texto });
  }
  const partes: string[] = [];
  if (ia) partes.push(preencher(copia.fichaParteIa, { n: ia, total }));
  if (pack) partes.push(preencher(pack === 1 ? copia.fichaPartePackUm : copia.fichaPartePack, { n: pack }));
  if (voce) partes.push(preencher(voce === 1 ? copia.fichaParteVoceUm : copia.fichaParteVoce, { n: voce }));
  return preencher(copia.fichaTipo, { tipo: copia.tipos[tipo], texto: partes.join("; ") });
}

export function gerarFicha(
  linhas: LinhaOrigem[],
  copia: CopiaOrigem,
  opcoes: { titulo: string; data: string; lingua: "pt" | "en"; packsOmitidos?: number },
): string {
  const titulo = opcoes.titulo.trim() || copia.fichaSemTitulo;
  const cabeca = preencher(copia.fichaCabeca, { titulo, data: formatarData(dataDeIso(opcoes.data), opcoes.lingua) });
  const omitidos = opcoes.packsOmitidos ?? 0;
  const avisoPack =
    omitidos === 1 ? copia.fichaPacksOmitidosUm : omitidos > 1 ? preencher(copia.fichaPacksOmitidos, { n: omitidos }) : "";
  if (!linhas.length) {
    const vazio = [cabeca, "", copia.fichaVazia];
    if (avisoPack) vazio.push("", avisoPack);
    return vazio.join("\n");
  }
  const blocos = TIPOS_ARQUIVO.map((tipo) => linhaDaFicha(tipo, linhas, copia)).filter(Boolean);
  const desc = linhas.filter((linha) => linha.origem === "desconhecida").length;
  if (desc === 1) blocos.push(copia.fichaDesconhecidaUm);
  else if (desc > 1) blocos.push(preencher(copia.fichaDesconhecida, { n: desc }));
  if (avisoPack) blocos.push(avisoPack);
  const corpo = [cabeca, "", ...blocos.map((bloco) => `• ${bloco}`)];
  if (linhas.some((linha) => linha.origem === "pack")) corpo.push("", copia.fichaCreditos);
  return corpo.join("\n");
}
