import type { Fisica, Jogo } from "./document";

/** Constantes que o motor já usava. O arquivo de ajustes só se afasta delas quando a pessoa mexe. */
export const MOTOR = {
  gravidade: 1480,
  pulo: 440,
  andar: 156,
  correr: 214,
  ronda: 34,
  busca: 48,
  danoToque: 1,
  vidas: 3,
  tempoFase: 0,
} as const;

export const CAMPOS = [
  "alturaPulo",
  "gravidade",
  "velocidade",
  "velocidadeInimigo",
  "danoToque",
  "vidas",
  "tempoFase",
] as const;

export type Campo = (typeof CAMPOS)[number];

export const GRUPOS = [
  { id: "personagem", campos: ["alturaPulo", "gravidade", "velocidade"] },
  { id: "inimigos", campos: ["velocidadeInimigo", "danoToque"] },
  { id: "fase", campos: ["vidas", "tempoFase"] },
] as const;

export type GrupoAjuste = (typeof GRUPOS)[number]["id"];

type Limite = { min: number; max: number; passo: number; maior: number };

export const LIMITES: Record<Campo, Limite> = {
  alturaPulo: { min: 0.6, max: 6, passo: 0.1, maior: 0.5 },
  gravidade: { min: 0.6, max: 1.4, passo: 0.05, maior: 0.2 },
  velocidade: { min: 1, max: 12, passo: 0.1, maior: 0.5 },
  velocidadeInimigo: { min: 0.3, max: 8, passo: 0.1, maior: 0.5 },
  danoToque: { min: 0, max: 5, passo: 1, maior: 1 },
  vidas: { min: 1, max: 9, passo: 1, maior: 1 },
  tempoFase: { min: 0, max: 180, passo: 15, maior: 30 },
};

const ACEITA: Record<Campo, { min: number; max: number }> = {
  alturaPulo: { min: 0.2, max: 40 },
  gravidade: { min: 0.1, max: 3 },
  velocidade: { min: 0.2, max: 40 },
  velocidadeInimigo: { min: 0.05, max: 40 },
  danoToque: { min: 0, max: 30 },
  vidas: { min: 1, max: 30 },
  tempoFase: { min: 0, max: 3600 },
};

const FOLGA: Record<Campo, number> = {
  alturaPulo: 0.051,
  gravidade: 0.026,
  velocidade: 0.051,
  velocidadeInimigo: 0.051,
  danoToque: 0.01,
  vidas: 0.01,
  tempoFase: 0.01,
};

const HISTORICO = 40;

export type ValoresAjuste = Record<Campo, number>;

export type ArquivoAjustes = {
  version: 1;
  ia: ValoresAjuste;
  padrao: ValoresAjuste;
};

export type SessaoAjuste = {
  arquivo: ArquivoAjustes;
  vivo: ValoresAjuste;
  historico: ValoresAjuste[];
};

export type Sentir = {
  fisica: Fisica;
  andar: number;
  correr: number;
  ronda: number;
  busca: number;
  danoToque: number;
  vidas: number;
  tempoFase: number;
};

export type Sensacao = Pick<Sentir, "andar" | "correr" | "ronda" | "busca" | "danoToque">;

export const SENSACAO_MOTOR: Sensacao = {
  andar: MOTOR.andar,
  correr: MOTOR.correr,
  ronda: MOTOR.ronda,
  busca: MOTOR.busca,
  danoToque: MOTOR.danoToque,
};

export type ArcoPrevia = {
  pulo: number;
  gravidade: number;
  andar: number;
  rotulo: string;
};

export type FaixaCampo = Limite;

export type CopiaAjuste = {
  campos: Record<Campo, string>;
  frases: Record<Campo, string>;
  semLimite: string;
  normal: string;
  normalMais: string;
  normalMenos: string;
  lenta: string;
  media: string;
  rapida: string;
  coracao: string;
  coracoes: string;
  semDano: string;
  blocos: string;
  porSegundo: string;
  segundos: string;
  inimigoValor: string;
  arco: string;
  nenhum: string;
  contagemUm: string;
  contagem: string;
  desdeUm: string;
  desde: string;
  voltouUm: string;
  voltou: string;
  e: string;
};

export type AcaoAjuste =
  | { tipo: "passo"; direcao: -1 | 1; maior: boolean }
  | { tipo: "ia" }
  | { tipo: "desfazer" }
  | { tipo: "ignorar" };

export type ResumoAjuste = { n: number; titulo: string; detalhe: string };

function registro(valor: unknown): Record<string, unknown> | null {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return null;
  return valor as Record<string, unknown>;
}

function numero(valor: unknown): number | null {
  if (valor === "") return 0;
  const n = typeof valor === "number" ? valor : typeof valor === "string" ? Number(valor) : NaN;
  return Number.isFinite(n) ? n : null;
}

export function celulaDe(jogo: Jogo): number {
  return jogo.mapa.celula || 32;
}

export function parteFisica(
  fisica: Fisica,
  celula: number,
): { alturaPulo: number; gravidade: number } {
  const alturaPx = (fisica.pulo * fisica.pulo) / (2 * fisica.gravidade);
  const alturaPulo = Number((alturaPx / celula).toFixed(1));
  const ratio = fisica.gravidade / MOTOR.gravidade;
  const gravidade = Number((Math.round(ratio / 0.05) * 0.05).toFixed(2));
  return { alturaPulo, gravidade };
}

export function fisicaDe(alturaBlocos: number, ratio: number, celula: number): Fisica {
  const gravidade = Math.max(200, Math.min(4000, Math.round(ratio * MOTOR.gravidade)));
  const alturaPx = Math.max(1, alturaBlocos * Math.max(1, celula));
  const pulo = Math.max(80, Math.min(900, Math.round(Math.sqrt(2 * gravidade * alturaPx))));
  return { gravidade, pulo };
}

export function valoresDe(jogo: Jogo): ValoresAjuste {
  const celula = celulaDe(jogo);
  const parte = parteFisica(jogo.fisica, celula);
  return {
    alturaPulo: parte.alturaPulo,
    gravidade: parte.gravidade,
    velocidade: Number((MOTOR.andar / celula).toFixed(1)),
    velocidadeInimigo: Number((MOTOR.ronda / celula).toFixed(1)),
    danoToque: MOTOR.danoToque,
    vidas: MOTOR.vidas,
    tempoFase: MOTOR.tempoFase,
  };
}

export function arquivoDe(jogo: Jogo): ArquivoAjustes {
  const valores = valoresDe(jogo);
  return { version: 1, ia: valores, padrao: { ...valores } };
}

function lerValores(raw: unknown): ValoresAjuste | null {
  const data = registro(raw);
  if (!data) return null;
  const saida = {} as ValoresAjuste;
  for (const campo of CAMPOS) {
    const n = numero(data[campo]);
    const faixa = ACEITA[campo];
    if (n === null || n < faixa.min || n > faixa.max) return null;
    saida[campo] = n;
  }
  return saida;
}

export function lerArquivo(raw: unknown): ArquivoAjustes | undefined {
  const data = registro(raw);
  if (!data || data.version !== 1) return undefined;
  const ia = lerValores(data.ia);
  const padrao = lerValores(data.padrao);
  if (!ia || !padrao) return undefined;
  return { version: 1, ia, padrao };
}

export function abrirSessao(jogo: Jogo): SessaoAjuste {
  const arquivo = jogo.ajustes ?? arquivoDe(jogo);
  return { arquivo, vivo: { ...arquivo.padrao }, historico: [] };
}

function perto(a: number, b: number, campo: Campo): boolean {
  return Math.abs(a - b) <= FOLGA[campo];
}

export function iguais(a: ValoresAjuste, b: ValoresAjuste): boolean {
  return CAMPOS.every((campo) => perto(a[campo], b[campo], campo));
}

export function camposDiferentes(a: ValoresAjuste, b: ValoresAjuste): Campo[] {
  return CAMPOS.filter((campo) => !perto(a[campo], b[campo], campo));
}

function alturaMaxima(ratio: number, celula: number): number {
  const g = Math.min(4000, Math.max(200, ratio * MOTOR.gravidade));
  const blocos = (900 * 900) / (2 * g) / Math.max(1, celula);
  return Math.floor(blocos * 10) / 10;
}

function gravidadeMaxima(altura: number, celula: number): number {
  const px = Math.max(1, altura * Math.max(1, celula));
  const g = (900 * 900) / (2 * px);
  const ratio = g / MOTOR.gravidade;
  return Number((Math.floor(ratio / 0.05) * 0.05).toFixed(2));
}

export function limitesDo(campo: Campo, valores: ValoresAjuste, celula: number): FaixaCampo {
  const tabela = LIMITES[campo];
  let max = tabela.max;
  let min = tabela.min;
  if (campo === "alturaPulo") max = Math.min(tabela.max, alturaMaxima(valores.gravidade, celula));
  if (campo === "gravidade")
    max = Math.min(tabela.max, gravidadeMaxima(valores.alturaPulo, celula));
  if (!Number.isFinite(max) || max < min) max = min;
  const atual = valores[campo];
  if (Number.isFinite(atual) && atual > max) max = atual;
  if (Number.isFinite(atual) && atual < min) min = atual;
  return { min, max, passo: tabela.passo, maior: tabela.maior };
}

function casasDe(passo: number): number {
  if (passo >= 1) return 0;
  if (passo >= 0.1) return 1;
  return 2;
}

export function encaixar(
  campo: Campo,
  valor: number,
  contexto: ValoresAjuste,
  celula: number,
): number {
  const faixa = limitesDo(campo, contexto, celula);
  const passos = Math.round((valor - faixa.min) / faixa.passo);
  const solto = faixa.min + passos * faixa.passo;
  const preso = Math.min(faixa.max, Math.max(faixa.min, solto));
  return Number(preso.toFixed(casasDe(faixa.passo)));
}

export function normalizar(valores: ValoresAjuste, celula: number): ValoresAjuste {
  const saida = { ...valores };
  for (const campo of CAMPOS) saida[campo] = encaixar(campo, saida[campo], saida, celula);
  saida.gravidade = encaixar("gravidade", saida.gravidade, saida, celula);
  saida.alturaPulo = encaixar("alturaPulo", saida.alturaPulo, saida, celula);
  return saida;
}

export function comValor(
  sessao: SessaoAjuste,
  campo: Campo,
  valor: number,
  celula: number,
  guardar: boolean,
): SessaoAjuste {
  const vivo = normalizar({ ...sessao.vivo, [campo]: valor }, celula);
  if (iguais(vivo, sessao.vivo)) return sessao;
  if (!guardar) return { ...sessao, vivo };
  return { ...sessao, vivo, historico: [...sessao.historico, sessao.vivo].slice(-HISTORICO) };
}

export function confirmarHistorico(
  sessao: SessaoAjuste,
  antes: ValoresAjuste | null,
): SessaoAjuste {
  if (!antes || iguais(antes, sessao.vivo)) return sessao;
  return { ...sessao, historico: [...sessao.historico, antes].slice(-HISTORICO) };
}

export function desfazer(sessao: SessaoAjuste): SessaoAjuste {
  const anterior = sessao.historico[sessao.historico.length - 1];
  if (!anterior) return sessao;
  return { ...sessao, vivo: { ...anterior }, historico: sessao.historico.slice(0, -1) };
}

export function voltarCampo(sessao: SessaoAjuste, campo: Campo, celula: number): SessaoAjuste {
  return comValor(sessao, campo, sessao.arquivo.ia[campo], celula, true);
}

export function voltarIa(sessao: SessaoAjuste): SessaoAjuste {
  if (iguais(sessao.vivo, sessao.arquivo.ia)) return sessao;
  return {
    ...sessao,
    vivo: { ...sessao.arquivo.ia },
    historico: [...sessao.historico, sessao.vivo].slice(-HISTORICO),
  };
}

function pxDe(blocos: number, celula: number, padrao: number): number {
  if (Math.abs(blocos * celula - padrao) <= celula * 0.051 + 0.6) return padrao;
  return blocos * celula;
}

function fisicaCoerente(jogo: Jogo, vivo: ValoresAjuste): Fisica {
  const parte = parteFisica(jogo.fisica, celulaDe(jogo));
  if (
    perto(vivo.alturaPulo, parte.alturaPulo, "alturaPulo") &&
    perto(vivo.gravidade, parte.gravidade, "gravidade")
  ) {
    return jogo.fisica;
  }
  return fisicaDe(vivo.alturaPulo, vivo.gravidade, celulaDe(jogo));
}

export function aplicar(jogo: Jogo, vivo: ValoresAjuste): Sentir {
  const celula = celulaDe(jogo);
  const pronto = normalizar(vivo, celula);
  const andar = pxDe(pronto.velocidade, celula, MOTOR.andar);
  const correr = andar === MOTOR.andar ? MOTOR.correr : andar * (MOTOR.correr / MOTOR.andar);
  const ronda = pxDe(pronto.velocidadeInimigo, celula, MOTOR.ronda);
  const busca = ronda === MOTOR.ronda ? MOTOR.busca : ronda * (MOTOR.busca / MOTOR.ronda);
  return {
    fisica: fisicaCoerente(jogo, pronto),
    andar,
    correr,
    ronda,
    busca,
    danoToque: pronto.danoToque,
    vidas: pronto.vidas,
    tempoFase: pronto.tempoFase,
  };
}

export function aplicarDoJogo(jogo: Jogo): Sentir {
  const vivo = jogo.ajustes?.padrao ?? valoresDe(jogo);
  return aplicar(jogo, vivo);
}

export function salvarPadrao(
  jogo: Jogo,
  sessao: SessaoAjuste,
): { jogo: Jogo; sessao: SessaoAjuste } {
  const vivo = normalizar(sessao.vivo, celulaDe(jogo));
  const arquivo: ArquivoAjustes = { version: 1, ia: { ...sessao.arquivo.ia }, padrao: { ...vivo } };
  const sessaoNova: SessaoAjuste = { arquivo, vivo: { ...vivo }, historico: [] };
  return {
    jogo: { ...jogo, fisica: fisicaCoerente(jogo, vivo), ajustes: arquivo },
    sessao: sessaoNova,
  };
}

export function gravarFisicaDaIa(jogo: Jogo): Jogo {
  const parte = parteFisica(jogo.fisica, celulaDe(jogo));
  const base = jogo.ajustes ?? arquivoDe(jogo);
  const ia = { ...base.ia, alturaPulo: parte.alturaPulo, gravidade: parte.gravidade };
  const padrao = { ...base.padrao };
  if (perto(base.padrao.alturaPulo, base.ia.alturaPulo, "alturaPulo"))
    padrao.alturaPulo = parte.alturaPulo;
  if (perto(base.padrao.gravidade, base.ia.gravidade, "gravidade"))
    padrao.gravidade = parte.gravidade;
  return { ...jogo, ajustes: { version: 1, ia, padrao } };
}

export function reconciliar(sessao: SessaoAjuste, anterior: Jogo, proximo: Jogo): SessaoAjuste {
  if (anterior.titulo !== proximo.titulo) return abrirSessao(proximo);
  const sujo = sessao.historico.length > 0 || !iguais(sessao.vivo, sessao.arquivo.padrao);
  if (!sujo) return abrirSessao(proximo);
  const arquivo = proximo.ajustes ?? arquivoDe(proximo);
  return {
    arquivo: { version: 1, ia: arquivo.ia, padrao: sessao.arquivo.padrao },
    vivo: sessao.vivo,
    historico: sessao.historico,
  };
}

export function vidaAoMudar(vida: number, de: number, para: number): number {
  if (de === para || vida <= 0) return vida;
  return Math.max(1, Math.min(para, vida + (para - de)));
}

export function avancarRelogio(
  corrido: number,
  dt: number,
  limite: number,
  limiteAntes: number,
): { corrido: number; acabou: boolean } {
  const base = limite !== limiteAntes ? 0 : corrido;
  if (limite <= 0) return { corrido: base, acabou: false };
  const proximo = base + Math.max(0, dt);
  return { corrido: proximo, acabou: proximo >= limite };
}

export function pontosDoArco(
  pe: { x: number; y: number },
  pulo: number,
  gravidade: number,
  andar: number,
  amostras = 18,
): { x: number; y: number }[] {
  const tempo = (2 * pulo) / Math.max(1, gravidade);
  const pontos: { x: number; y: number }[] = [];
  for (let i = 0; i <= amostras; i += 1) {
    const t = (tempo * i) / amostras;
    const sobe = pulo * t - 0.5 * gravidade * t * t;
    pontos.push({ x: pe.x + andar * t, y: pe.y - sobe });
  }
  return pontos;
}

export function faseDoArco(segundos: number, reduzido: boolean): number {
  if (reduzido) return 0;
  const t = segundos % 1;
  return t < 0 ? t + 1 : t;
}

export function formatarNumero(n: number, casas: number, lingua: "pt" | "en"): string {
  return new Intl.NumberFormat(lingua === "pt" ? "pt-BR" : "en", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  }).format(n);
}

export function formatarValor(
  campo: Campo,
  valor: number,
  copia: CopiaAjuste,
  lingua: "pt" | "en",
): string {
  if (campo === "gravidade") {
    const pct = Math.round((valor - 1) * 100);
    if (pct === 0) return copia.normal;
    if (pct > 0) return copia.normalMais.replace("{n}", String(pct));
    return copia.normalMenos.replace("{n}", String(Math.abs(pct)));
  }
  if (campo === "velocidadeInimigo") {
    const qual = valor < 1.6 ? copia.lenta : valor < 3.2 ? copia.media : copia.rapida;
    return copia.inimigoValor
      .replace("{qual}", qual)
      .replace("{n}", formatarNumero(valor, 1, lingua));
  }
  if (campo === "danoToque") {
    if (valor <= 0) return copia.semDano;
    if (Math.round(valor) === 1) return copia.coracao.replace("{n}", "1");
    return copia.coracoes.replace("{n}", String(Math.round(valor)));
  }
  if (campo === "tempoFase") {
    if (valor <= 0) return copia.semLimite;
    return copia.segundos.replace("{n}", String(Math.round(valor)));
  }
  if (campo === "alturaPulo") return copia.blocos.replace("{n}", formatarNumero(valor, 1, lingua));
  if (campo === "velocidade")
    return copia.porSegundo.replace("{n}", formatarNumero(valor, 1, lingua));
  return formatarNumero(valor, 0, lingua);
}

export function rotuloArco(altura: number, copia: CopiaAjuste, lingua: "pt" | "en"): string {
  return copia.arco.replace("{n}", formatarNumero(altura, 1, lingua));
}

function juntar(nomes: string[], conjuncao: string): string {
  if (nomes.length <= 1) return nomes[0] ?? "";
  if (nomes.length === 2) return `${nomes[0]} ${conjuncao} ${nomes[1]}`;
  return `${nomes.slice(0, -1).join(", ")} ${conjuncao} ${nomes[nomes.length - 1]}`;
}

export function textoFaixa(sessao: SessaoAjuste, copia: CopiaAjuste): ResumoAjuste {
  const naoSalvos = camposDiferentes(sessao.vivo, sessao.arquivo.padrao);
  const desde = naoSalvos.filter(
    (campo) => !perto(sessao.vivo[campo], sessao.arquivo.ia[campo], campo),
  );
  const voltou = naoSalvos.filter((campo) =>
    perto(sessao.vivo[campo], sessao.arquivo.ia[campo], campo),
  );
  const titulo =
    naoSalvos.length === 0
      ? copia.nenhum
      : naoSalvos.length === 1
        ? copia.contagemUm
        : copia.contagem.replace("{n}", String(naoSalvos.length));
  const frases: string[] = [];
  const nome = (campo: Campo) => copia.frases[campo];
  if (desde.length === 1) frases.push(copia.desdeUm.replace("{lista}", nome(desde[0])));
  if (desde.length > 1)
    frases.push(copia.desde.replace("{lista}", juntar(desde.map(nome), copia.e)));
  if (voltou.length === 1) frases.push(copia.voltouUm.replace("{lista}", nome(voltou[0])));
  if (voltou.length > 1)
    frases.push(copia.voltou.replace("{lista}", juntar(voltou.map(nome), copia.e)));
  return { n: naoSalvos.length, titulo, detalhe: frases.join(" ") };
}

export function acaoDoAjuste(tecla: {
  key: string;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}): AcaoAjuste {
  if (tecla.altKey) return { tipo: "ignorar" };
  const key = tecla.key;
  if ((tecla.ctrlKey || tecla.metaKey) && !tecla.shiftKey && key.toLowerCase() === "z")
    return { tipo: "desfazer" };
  if (tecla.ctrlKey || tecla.metaKey) return { tipo: "ignorar" };
  if (key === "ArrowLeft") return { tipo: "passo", direcao: -1, maior: Boolean(tecla.shiftKey) };
  if (key === "ArrowRight") return { tipo: "passo", direcao: 1, maior: Boolean(tecla.shiftKey) };
  if (key === "r" || key === "R") return { tipo: "ia" };
  return { tipo: "ignorar" };
}

export function passoTecla(
  atual: number,
  campo: Campo,
  direcao: -1 | 1,
  maior: boolean,
  contexto: ValoresAjuste,
  celula: number,
  leitura: 1 | -1 = 1,
): number {
  const faixa = limitesDo(campo, contexto, celula);
  const quantia = (maior ? faixa.maior : faixa.passo) * direcao * leitura;
  return encaixar(campo, atual + quantia, contexto, celula);
}
