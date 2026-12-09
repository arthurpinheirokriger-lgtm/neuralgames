import type { Entidade, Jogo } from "./document";
import { resolveTool } from "./schema";
import { provar, type PontoProva, type Prova } from "./sim";

export type ProvaVista = {
  resultado: Prova["resultado"];
  texto: string;
  frame: number;
  segundos: number;
  regra: string;
  entidade: string;
  anim: string;
  andou: number;
  tocou: string[];
  pulos: number;
  desvios: number;
  trilha: PontoProva[];
  falha: PontoProva | null;
  meta: { x: number; y: number } | null;
};

export type Mudanca = {
  id: string;
  campo: string;
  ferramenta: string;
  antes: string;
  depois: string;
  novo: boolean;
  marca?: string;
};

export type Contorno = {
  id: string;
  x: number;
  y: number;
  largura: number;
  altura: number;
  novo: boolean;
};

export type Chamada = { name: string; arguments: Record<string, unknown>; marca?: string };

export type Proposta = {
  causa: string;
  mudancas: Mudanca[];
  contornos: Contorno[];
  calls: Chamada[];
};

export type HistoricoPlay = { resultado: Prova["resultado"]; segundos: number };

export type FasePlay = "vazio" | "rodando" | "erro" | "resultado" | "proposta" | "copia";

export type EstadoPlay = {
  fase: FasePlay;
  segundosPedidos: number;
  mensagem: string;
  prova: ProvaVista | null;
  proposta: Proposta | null;
  copia: ProvaVista | null;
  historico: HistoricoPlay[];
  veioDeConserto: boolean;
  quem: "pessoa" | "ia";
};

export type Sobreposicao = {
  trilha: PontoProva[];
  quadro: number;
  falha: PontoProva | null;
  meta: { x: number; y: number } | null;
  rotuloFalha: string;
  caminho: boolean;
  onde: boolean;
  colisoes: boolean;
  contornos: Contorno[];
  vitoria: boolean;
};

export type Aplicador = (jogo: Jogo, nome: string, args: unknown) => { ok: boolean; text: string; jogo: Jogo };

export type CopiaPlay = {
  idioma: string;
  estadoRodando: string;
  estadoPassou: string;
  estadoFalhou: string;
  estadoProposta: string;
  estadoErro: string;
  nomes: Record<Prova["resultado"], string>;
  vazioTitulo: string;
  vazioTexto: string;
  rodandoTexto: string;
  rodandoTextoIa: string;
  resVitoria: string;
  resCai: string;
  resInimigo: string;
  resDerrota: string;
  resSemFim: string;
  resTravado: string;
  resSemJogador: string;
  corpo: string;
  corpoTravado: string;
  puloZero: string;
  puloUm: string;
  pulo: string;
  fimCaiu: string;
  fimMeta: string;
  fimPego: string;
  fimParado: string;
  fimTempo: string;
  fimDerrota: string;
  fatosResultado: string;
  fatosQuando: string;
  fatosQuem: string;
  fatosTocou: string;
  tocouNada: string;
  detalhe: string;
  copiarLinha: string;
  copiado: string;
  consertar: string;
  consertarAviso: string;
  verDeNovo: string;
  copiarIA: string;
  provarDeNovo: string;
  provar: string;
  propostaRotulo: string;
  propostaResumo: string;
  propostaResumo11: string;
  propostaResumo1p: string;
  propostaResumoN1: string;
  propostaResumoFim: string;
  passoTeste: string;
  passoDecide: string;
  nadaMuda: string;
  tracejado: string;
  tabelaPeca: string;
  tabelaAntes: string;
  tabelaDepois: string;
  novo: string;
  testar: string;
  recusar: string;
  outraIdeia: string;
  porNoJogo: string;
  atalhosProposta: string;
  marcador: string;
  marcadorCaiu: string;
  pedidoCopiado: string;
  verConserto: string;
  salvar: string;
  desfazerConserto: string;
  liveFalhou: string;
  livePassou: string;
  liveProposta: string;
  livePropostaUm: string;
  liveRodando: string;
  liveErro: string;
  liveCopiaPassou: string;
  liveCopiaFalhou: string;
  liveVazio: string;
  copiaNota: string;
  causaRotulo: string;
  caminho: string;
  onde: string;
  colisoes: string;
  linha: string;
  quadroAnterior: string;
  quadroProximo: string;
  tocar: string;
  pausar: string;
  parou: string;
  segue: string;
  atalhosTrilho: string;
  historicoUm: string;
  historico: string;
  semProposta: string;
  pedidoOutra: string;
  so3d: string;
  camadas: string;
};

const FERRAMENTAS = new Set(["entidade.atualizar", "entidade.criar", "peca.mudar"]);
const CAMPOS = ["nome", "papel", "forma", "x", "y", "z", "largura", "altura", "profundidade", "cor", "asset", "solido", "notas", "rig"] as const;
const CHAVES_PECA = new Set(["id", "campo", "valor"]);

export function preencher(modelo: string, vars: Record<string, string | number>): string {
  return modelo.replace(/\{(\w+)\}/g, (_, chave: string) => (chave in vars ? String(vars[chave]) : ""));
}

export function segundosTexto(valor: number, lingua: "pt" | "en"): string {
  const n = Number.isFinite(valor) ? valor : 0;
  return new Intl.NumberFormat(lingua === "pt" ? "pt-BR" : "en", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export function vistaDaProva(prova: Prova): ProvaVista {
  return {
    resultado: prova.resultado,
    texto: prova.texto,
    frame: prova.frame,
    segundos: prova.frame / 60,
    regra: prova.regra,
    entidade: prova.entidade,
    anim: prova.anim,
    andou: prova.andou,
    tocou: prova.tocou,
    pulos: prova.pulos,
    desvios: prova.desvios,
    trilha: prova.trilha,
    falha: prova.falha,
    meta: prova.meta,
  };
}

export function provaDoTexto(texto: string): ProvaVista | null {
  const casa = texto.match(
    /^prova (vitoria|derrota|sem_fim|sem_jogador|travado) frame=(\d+) regra=(\S+) entidade=(\S+) fase=\S+ anim=(\S+) · andou (\d+)px · tocou (\S+) · jogou pulos=(\d+) desvios=(\d+)/,
  );
  if (!casa) return null;
  const frame = Number(casa[2]);
  const tocou = casa[7] === "nada" ? [] : casa[7].split(",").filter(Boolean);
  return {
    resultado: casa[1] as Prova["resultado"],
    texto: casa[0],
    frame,
    segundos: frame / 60,
    regra: casa[3],
    entidade: casa[4],
    anim: casa[5],
    andou: Number(casa[6]),
    tocou,
    pulos: Number(casa[8]),
    desvios: Number(casa[9]),
    trilha: [],
    falha: null,
    meta: null,
  };
}

export function enquadrar(mundoLargura: number, mundoAltura: number, vistaLargura: number, vistaAltura: number) {
  const largura = Math.max(1, mundoLargura);
  const altura = Math.max(1, mundoAltura);
  const vistaW = Math.max(1, vistaLargura);
  const vistaH = Math.max(1, vistaAltura);
  const zoom = Math.min(vistaW / largura, vistaH / altura);
  const left = (largura - vistaW / zoom) / 2;
  const top = (altura - vistaH / zoom) / 2;
  return {
    zoom,
    ponto(x: number, y: number) {
      return { x: (x - left) * zoom, y: (y - top) * zoom };
    },
  };
}

export function estadoInicial(): EstadoPlay {
  return {
    fase: "vazio",
    segundosPedidos: 6,
    mensagem: "",
    prova: null,
    proposta: null,
    copia: null,
    historico: [],
    veioDeConserto: false,
    quem: "pessoa",
  };
}

export function comecarTeste(estado: EstadoPlay, segundos: number, quem: EstadoPlay["quem"] = "pessoa"): EstadoPlay {
  const pedido = Number.isFinite(segundos) ? segundos : 6;
  return {
    ...estado,
    fase: "rodando",
    segundosPedidos: pedido,
    mensagem: "",
    prova: null,
    proposta: null,
    copia: null,
    quem,
  };
}

export function abrirProposta(estado: EstadoPlay, proposta: Proposta): EstadoPlay {
  return { ...estado, fase: "proposta", mensagem: "", proposta, copia: null, quem: "ia" };
}

export function receberProva(
  estado: EstadoPlay,
  entrada: { ok: boolean; text: string; prova?: ProvaVista | null; proposta?: Proposta | null },
): EstadoPlay {
  if (!entrada.ok || !entrada.prova) {
    return { ...estado, fase: "erro", mensagem: entrada.text, prova: null, proposta: null, copia: null };
  }
  const item = { resultado: entrada.prova.resultado, segundos: entrada.prova.segundos };
  return {
    ...estado,
    fase: "resultado",
    mensagem: "",
    prova: entrada.prova,
    proposta: entrada.proposta ?? null,
    copia: null,
    historico: [...estado.historico, item].slice(-8),
  };
}

export function deixarConsertar(estado: EstadoPlay): { estado: EstadoPlay; copiar: string | null } {
  if (estado.fase === "resultado" && estado.proposta && estado.proposta.mudancas.length > 0) {
    return { estado: { ...estado, fase: "proposta" }, copiar: null };
  }
  return { estado, copiar: estado.prova?.texto ?? "" };
}

export function recusarProposta(estado: EstadoPlay): EstadoPlay {
  if (!estado.prova) return { ...estado, fase: estado.fase === "vazio" ? "vazio" : "resultado", proposta: null, copia: null };
  return { ...estado, fase: "resultado", proposta: null, copia: null };
}

export function receberCopia(estado: EstadoPlay, copia: ProvaVista): EstadoPlay {
  const item = { resultado: copia.resultado, segundos: copia.segundos };
  return { ...estado, fase: "copia", copia, historico: [...estado.historico, item].slice(-8) };
}

export function aposGuardar(estado: EstadoPlay): EstadoPlay {
  return { ...estado, fase: "rodando", proposta: null, copia: null, veioDeConserto: true, mensagem: "", quem: "pessoa" };
}

export function acaoDoPainel(fase: FasePlay, tecla: string): "recusar" | "ignorar" {
  if (fase !== "proposta" && fase !== "copia") return "ignorar";
  if (tecla === "Escape") return "recusar";
  return "ignorar";
}

export function quadroDaProva(prova: ProvaVista | null): number {
  if (!prova) return 0;
  return prova.falha?.frame ?? prova.frame;
}

export type AcaoQuadro = { tipo: "quadro"; quadro: number } | { tipo: "alternar" } | { tipo: "ignorar" };

export function acaoQuadro(quadro: number, total: number, tecla: string, shift: boolean, falha: number | null): AcaoQuadro {
  const fim = Math.max(0, total);
  const atual = Math.max(0, Math.min(fim, quadro));
  if (tecla === "Home") return { tipo: "quadro", quadro: 0 };
  if (tecla === "End") return { tipo: "quadro", quadro: fim };
  if (tecla === "f" || tecla === "F") return { tipo: "quadro", quadro: falha ?? fim };
  if (tecla === " ") return { tipo: "alternar" };
  if (tecla === "ArrowLeft") return { tipo: "quadro", quadro: Math.max(0, atual - (shift ? 60 : 1)) };
  if (tecla === "ArrowRight") return { tipo: "quadro", quadro: Math.min(fim, atual + (shift ? 60 : 1)) };
  return { tipo: "ignorar" };
}

function registro(valor: unknown): Record<string, unknown> | null {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return null;
  return valor as Record<string, unknown>;
}

function textoCurto(valor: unknown, max: number): string {
  if (typeof valor !== "string") return "";
  let limpo = "";
  for (const char of valor) {
    if (char.charCodeAt(0) >= 32) limpo += char;
  }
  return limpo.trim().slice(0, max);
}

function normalizarChamadas(bruto: unknown): Chamada[] | null {
  if (bruto === undefined) return [];
  if (!Array.isArray(bruto)) return null;
  const saida: Chamada[] = [];
  for (const item of bruto.slice(0, 12)) {
    const data = registro(item);
    if (!data) return null;
    const name = textoCurto(data.name ?? data.ferramenta, 40);
    const arguments_ = registro(data.arguments ?? data.argumentos ?? data.args) ?? {};
    if (!name) return null;
    saida.push({ name, arguments: arguments_ });
  }
  return saida;
}

function valorCampo(entidade: Entidade, campo: (typeof CAMPOS)[number]): string {
  return String(entidade[campo]);
}

function linhasDa(antes: Entidade | undefined, depois: Entidade, ferramenta: string): Mudanca[] {
  const saida: Mudanca[] = [];
  for (const campo of CAMPOS) {
    const novo = !antes;
    const valorAntes = antes ? valorCampo(antes, campo) : "—";
    const valorDepois = valorCampo(depois, campo);
    if (!novo && valorAntes === valorDepois) continue;
    saida.push({ id: depois.id, campo, ferramenta, antes: valorAntes, depois: valorDepois, novo });
  }
  return saida;
}

function chaveForaDaTabela(nome: string, args: Record<string, unknown>): string | null {
  if (nome === "peca.mudar") {
    for (const chave of Object.keys(args)) {
      if (!CHAVES_PECA.has(chave)) return chave;
    }
    const campo = textoCurto(args.campo, 40);
    if (campo && !(CAMPOS as readonly string[]).includes(campo)) return campo;
    return null;
  }
  for (const chave of Object.keys(args)) {
    if (chave === "id") continue;
    if (!(CAMPOS as readonly string[]).includes(chave)) return chave;
  }
  return null;
}

function diferencasGravadas(antes: Jogo, depois: Jogo): { id: string; campo: string; depois: string }[] {
  const saida: { id: string; campo: string; depois: string }[] = [];
  for (const entidade of depois.entidades) {
    const origem = antes.entidades.find((item) => item.id === entidade.id);
    for (const campo of CAMPOS) {
      const valorDepois = String(entidade[campo]);
      if (!origem || String(origem[campo]) !== valorDepois) saida.push({ id: entidade.id, campo, depois: valorDepois });
    }
  }
  for (const origem of antes.entidades) {
    if (!depois.entidades.some((entidade) => entidade.id === origem.id)) saida.push({ id: origem.id, campo: "removida", depois: "" });
  }
  return saida;
}

function tabelaCobre(mudancas: Mudanca[], diffs: { id: string; campo: string; depois: string }[]): boolean {
  return diffs.every((item) => mudancas.some((mudanca) => mudanca.id === item.id && mudanca.campo === item.campo && mudanca.depois === item.depois));
}

function idDaChamada(call: Chamada, antes: Jogo, depois: Jogo): string {
  const pedido = textoCurto(call.arguments.id, 40);
  if (pedido) return pedido;
  const nova = depois.entidades.find((entidade) => !antes.entidades.some((item) => item.id === entidade.id));
  return nova?.id ?? "";
}

function contornosDe(antes: Jogo, depois: Jogo): Contorno[] {
  const saida: Contorno[] = [];
  for (const entidade of depois.entidades) {
    const origem = antes.entidades.find((item) => item.id === entidade.id);
    if (!origem) {
      saida.push({ id: entidade.id, x: entidade.x, y: entidade.y, largura: entidade.largura, altura: entidade.altura, novo: true });
      continue;
    }
    if (origem.x !== entidade.x || origem.y !== entidade.y || origem.largura !== entidade.largura || origem.altura !== entidade.altura) {
      saida.push({ id: entidade.id, x: entidade.x, y: entidade.y, largura: entidade.largura, altura: entidade.altura, novo: false });
    }
  }
  return saida;
}

export function montarProposta(
  jogo: Jogo,
  args: Record<string, unknown>,
  aplicar: Aplicador,
): { ok: true; proposta: Proposta | null } | { ok: false; erro: string } {
  const calls = normalizarChamadas(args.proposta);
  if (!calls) return { ok: false, erro: "proposta inválida." };
  if (!calls.length) return { ok: true, proposta: null };
  let cursor = jogo;
  const mudancas: Mudanca[] = [];
  const gravadas: Chamada[] = [];
  for (const call of calls) {
    const nome = resolveTool(call.name);
    if (!FERRAMENTAS.has(nome)) return { ok: false, erro: `proposta recusada: ${nome} não entra no conserto.` };
    const oculta = chaveForaDaTabela(nome, call.arguments);
    if (oculta) return { ok: false, erro: `proposta recusada: ${oculta} não entra na tabela.` };
    const passo = aplicar(cursor, nome, call.arguments);
    if (!passo.ok) return { ok: false, erro: `proposta recusada: ${passo.text}` };
    const id = idDaChamada({ name: nome, arguments: call.arguments }, cursor, passo.jogo);
    const origem = cursor.entidades.find((entidade) => entidade.id === id);
    const destino = passo.jogo.entidades.find((entidade) => entidade.id === id);
    if (destino) mudancas.push(...linhasDa(origem, destino, nome));
    gravadas.push({ name: nome, arguments: { ...call.arguments, ...(id ? { id } : {}) } });
    cursor = passo.jogo;
  }
  if (!mudancas.length) return { ok: false, erro: "proposta não muda nada." };
  const causa = textoCurto(args.causa, 240);
  return { ok: true, proposta: { causa, mudancas, contornos: contornosDe(jogo, cursor), calls: gravadas } };
}

export function aplicarProposta(jogo: Jogo, proposta: Proposta, aplicar: Aplicador): { ok: boolean; text: string; jogo: Jogo } {
  let cursor = jogo;
  const linhas: string[] = [];
  for (const call of proposta.calls) {
    const oculta = chaveForaDaTabela(call.name, call.arguments);
    if (oculta) return { ok: false, text: `proposta recusada: ${oculta} não entra na tabela.`, jogo };
    const passo = aplicar(cursor, call.name, call.arguments);
    linhas.push(passo.text);
    if (!passo.ok) return { ok: false, text: linhas.join(" · "), jogo };
    cursor = passo.jogo;
  }
  if (!tabelaCobre(proposta.mudancas, diferencasGravadas(jogo, cursor))) {
    return { ok: false, text: "proposta recusada: a tabela não mostra tudo o que seria gravado.", jogo };
  }
  return { ok: true, text: linhas.join(" · "), jogo: cursor };
}

export function testarCopia(
  jogo: Jogo,
  proposta: Proposta,
  segundos: number,
  fase: string,
  aplicar: Aplicador,
): { ok: boolean; text: string; prova: ProvaVista | null } {
  const aplicado = aplicarProposta(jogo, proposta, aplicar);
  if (!aplicado.ok) return { ok: false, text: aplicado.text, prova: null };
  const prova = vistaDaProva(provar(aplicado.jogo, segundos, fase));
  return { ok: true, text: prova.texto, prova };
}

export type ClasseResultado = "vitoria" | "cai" | "inimigo" | "derrota" | "sem_fim" | "travado" | "sem_jogador";

export function classeResultado(prova: ProvaVista, jogo: Jogo): ClasseResultado {
  if (prova.resultado !== "derrota") return prova.resultado;
  if (prova.anim === "cai" && prova.tocou.length === 0) return "cai";
  const inimigo = (id: string) => jogo.entidades.find((entidade) => entidade.id === id)?.papel === "inimigo";
  if (inimigo(prova.entidade) || prova.tocou.some(inimigo)) return "inimigo";
  return "derrota";
}

function tituloDe(classe: ClasseResultado, prova: ProvaVista, copia: CopiaPlay): string {
  if (classe === "vitoria") return copia.resVitoria;
  if (classe === "cai") return copia.resCai;
  if (classe === "inimigo") return copia.resInimigo;
  if (classe === "derrota") return preencher(copia.resDerrota, { regra: prova.regra });
  if (classe === "sem_fim") return copia.resSemFim;
  if (classe === "travado") return copia.resTravado;
  return copia.resSemJogador;
}

function fimDe(classe: ClasseResultado, copia: CopiaPlay): string {
  if (classe === "cai") return copia.fimCaiu;
  if (classe === "vitoria") return copia.fimMeta;
  if (classe === "inimigo") return copia.fimPego;
  if (classe === "travado") return copia.fimParado;
  if (classe === "sem_fim") return copia.fimTempo;
  return copia.fimDerrota;
}

function puloDe(pulos: number, copia: CopiaPlay): string {
  if (pulos <= 0) return copia.puloZero;
  if (pulos === 1) return copia.puloUm;
  return preencher(copia.pulo, { n: pulos });
}

export type VistaPainel = {
  pilula: string;
  icone: string;
  tom: "neutro" | "roda" | "ok" | "perigo" | "aviso";
  titulo: string;
  corpo: string;
  anuncio: string;
  causa: string;
  mostrada: ProvaVista | null;
};

export function vistaPainel(estado: EstadoPlay, copia: CopiaPlay, lingua: "pt" | "en", jogo: Jogo): VistaPainel {
  const vazia: VistaPainel = {
    pilula: "",
    icone: "",
    tom: "neutro",
    titulo: copia.vazioTitulo,
    corpo: copia.vazioTexto,
    anuncio: copia.liveVazio,
    causa: "",
    mostrada: null,
  };
  if (estado.fase === "vazio") return vazia;
  if (estado.fase === "rodando") {
    return {
      ...vazia,
      pilula: copia.estadoRodando,
      icone: "↻",
      tom: "roda",
      titulo: copia.estadoRodando,
      corpo: preencher(estado.quem === "ia" ? copia.rodandoTextoIa : copia.rodandoTexto, { s: estado.segundosPedidos }),
      anuncio: copia.liveRodando,
    };
  }
  if (estado.fase === "erro") {
    return {
      ...vazia,
      pilula: copia.estadoErro,
      icone: "⚠",
      tom: "aviso",
      titulo: copia.estadoErro,
      corpo: estado.mensagem,
      anuncio: preencher(copia.liveErro, { mensagem: estado.mensagem }),
    };
  }
  const mostrada = estado.fase === "copia" && estado.copia ? estado.copia : estado.prova;
  if (!mostrada) return vazia;
  const classe = classeResultado(mostrada, jogo);
  const titulo = tituloDe(classe, mostrada, copia);
  const t = segundosTexto(mostrada.segundos, lingua);
  const tocou = mostrada.tocou.length ? mostrada.tocou.join(", ") : copia.tocouNada;
  const modelo = classe === "travado" ? copia.corpoTravado : copia.corpo;
  const corpo = preencher(modelo, { t, pulo: puloDe(mostrada.pulos, copia), fim: fimDe(classe, copia), tocou });
  const nome = copia.nomes[mostrada.resultado];
  if (estado.fase === "proposta") {
    const n = estado.proposta?.mudancas.length ?? 0;
    return {
      pilula: copia.estadoProposta,
      icone: "◆",
      tom: "aviso",
      titulo,
      corpo,
      anuncio: n === 1 ? copia.livePropostaUm : preencher(copia.liveProposta, { n }),
      causa: estado.proposta?.causa ?? "",
      mostrada,
    };
  }
  if (estado.fase === "copia") {
    const passou = mostrada.resultado === "vitoria";
    return {
      pilula: passou ? copia.estadoPassou : preencher(copia.estadoFalhou, { resultado: nome }),
      icone: passou ? "✓" : "✕",
      tom: passou ? "ok" : "perigo",
      titulo,
      corpo: `${corpo} ${copia.copiaNota}`,
      anuncio: preencher(passou ? copia.liveCopiaPassou : copia.liveCopiaFalhou, { t }),
      causa: estado.proposta?.causa ?? "",
      mostrada,
    };
  }
  const passou = mostrada.resultado === "vitoria";
  return {
    pilula: passou ? copia.estadoPassou : preencher(copia.estadoFalhou, { resultado: nome }),
    icone: passou ? "✓" : "✕",
    tom: passou ? "ok" : "perigo",
    titulo,
    corpo,
    anuncio: preencher(passou ? copia.livePassou : copia.liveFalhou, { titulo, t }),
    causa: "",
    mostrada,
  };
}

export function pecasDa(proposta: Proposta): number {
  return new Set(proposta.mudancas.map((mudanca) => mudanca.id)).size;
}

export function textoResumo(n: number, p: number, copia: CopiaPlay): string {
  const nucleo =
    n === 1 && p === 1
      ? copia.propostaResumo11
      : n === 1
        ? preencher(copia.propostaResumo1p, { p })
        : p === 1
          ? preencher(copia.propostaResumoN1, { n })
          : preencher(copia.propostaResumo, { n, p });
  return `${nucleo}${copia.propostaResumoFim}`;
}

export function textoMarcador(prova: ProvaVista, jogo: Jogo, copia: CopiaPlay, lingua: "pt" | "en"): string {
  if (!prova.falha) return "";
  const modelo = classeResultado(prova, jogo) === "cai" ? copia.marcadorCaiu : copia.marcador;
  return preencher(modelo, { t: segundosTexto(prova.falha.frame / 60, lingua) });
}
