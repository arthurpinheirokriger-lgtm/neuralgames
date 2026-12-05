/**
 * Conferência local «Antes de publicar».
 * Lê só o código do documento (javascript, python e cpp), no navegador.
 * Não envia o código, não chama rede e não estima valor em dinheiro.
 *
 * O futuro Pacote para a web pode ler `bloqueia`. Hoje não existe pacote:
 * chave de IA deixa `bloqueia` true; chamada de IA paga só avisa.
 *
 * Chaves — o prefixo precisa começar fora de outro identificador
 * (`skill` não conta, e `ask-…` também não, porque o `sk-` fica depois de letra).
 * O corpo tem de 24 a 200 caracteres em [A-Za-z0-9_-]. AIza exige 30.
 *   sk-ant-  Anthropic
 *   sk-      OpenAI e o mesmo formato (sk-proj- e outros)
 *   xai-     xAI
 *   AIza     Google AI / Gemini
 *   gsk_     Groq
 *   hf_      Hugging Face
 *   Bearer   token literal depois da palavra Bearer, com espaço
 * A máscara guarda o prefixo, 12 bolinhas e os 2 últimos caracteres.
 * O resultado não leva a linha de código nem a chave.
 *
 * Chamada paga — URL http(s) ou ws(s) cujo host é, ou termina em, um host da lista.
 * Comentário de linha (`//` ou `#`) não conta. A URL não é copiada: só o host conhecido,
 * para um segredo no caminho ou na query não ir parar na tela.
 */

export const PREFIXOS_CHAVE = [
  { prefixo: "sk-ant-", minimo: 24, provedor: "Anthropic" },
  { prefixo: "sk-", minimo: 24, provedor: "OpenAI" },
  { prefixo: "xai-", minimo: 24, provedor: "xAI" },
  { prefixo: "AIza", minimo: 30, provedor: "Google AI" },
  { prefixo: "gsk_", minimo: 24, provedor: "Groq" },
  { prefixo: "hf_", minimo: 24, provedor: "Hugging Face" },
] as const;

export const PREFIXO_BEARER = "Bearer";
export const MINIMO_BEARER = 24;
export const BOLINHAS_MASCARA = 12;

export const HOSTS_IA_PAGA = [
  "api.x.ai",
  "api.openai.com",
  "api.anthropic.com",
  "generativelanguage.googleapis.com",
  "api.groq.com",
  "api.mistral.ai",
  "api.cohere.ai",
  "api.cohere.com",
  "api.together.xyz",
  "api.together.ai",
  "api.fireworks.ai",
  "api.deepseek.com",
  "api.perplexity.ai",
  "openrouter.ai",
  "api.replicate.com",
  "api-inference.huggingface.co",
] as const;

export const ARQUIVOS_CODIGO = [
  { arquivo: "codigo/javascript.js", campo: "javascript" },
  { arquivo: "codigo/python.py", campo: "python" },
  { arquivo: "codigo/cpp.cpp", campo: "cpp" },
] as const;

export type CampoCodigo = (typeof ARQUIVOS_CODIGO)[number]["campo"];

export type CodigoJogo = Partial<Record<CampoCodigo, string>> | null | undefined;

export type AchadoChave = {
  arquivo: string;
  linha: number;
  prefixo: string;
  mascara: string;
};

export type AchadoChamada = {
  arquivo: string;
  linha: number;
  host: string;
};

export type ResultadoConferencia = {
  bloqueia: boolean;
  limpo: boolean;
  chaves: AchadoChave[];
  chamadas: AchadoChamada[];
};

export type EstadoConferencia = "bloqueia" | "aviso" | "limpo";

export type CopiaConferencia = {
  aba: string;
  titulo: string;
  intro: string;
  idioma: string;
  teclas: string;
  pista: string;
  lista: string;
  estados: Record<EstadoConferencia, string>;
  chave: string;
  chamada: string;
  chaveUm: string;
  chaveVarios: string;
  chamadaUm: string;
  chamadaVarios: string;
  chaveTitulo: string;
  chaveTexto: string;
  chamadaTitulo: string;
  chamadaTexto: string;
  limpoTitulo: string;
  limpoTexto: string;
  chaveLimpo: string;
  chamadaLimpo: string;
  linha: string;
  mascaraNota: string;
  mostrar: string;
  statusBloqueiaUm: string;
  statusBloqueia: string;
  statusAvisoUm: string;
  statusAviso: string;
  statusLimpo: string;
};

const MAXIMO_CORPO = 200;

type Span = { inicio: number; fim: number; prefixo: string; mascara: string };

function mascarar(prefixo: string, segredo: string): string {
  const fim = segredo.slice(-2);
  return `${prefixo}${"•".repeat(BOLINHAS_MASCARA)}${fim}`;
}

function regexChave(): RegExp {
  const grupos = [...PREFIXOS_CHAVE]
    .map((item) => item.prefixo)
    .sort((a, b) => b.length - a.length)
    .join("|");
  return new RegExp(`(?<![A-Za-z0-9_])(${grupos})([A-Za-z0-9_-]{24,${MAXIMO_CORPO}})`, "g");
}

function regexBearer(): RegExp {
  return new RegExp(
    `(?<![A-Za-z0-9_])${PREFIXO_BEARER}[ \\t]+([A-Za-z0-9._~+/-]{${MINIMO_BEARER},${MAXIMO_CORPO}})`,
    "g",
  );
}

function varrerChaves(arquivo: string, texto: string): AchadoChave[] {
  const achados: AchadoChave[] = [];
  const linhas = texto.split("\n");
  for (let i = 0; i < linhas.length; i += 1) {
    const linha = linhas[i]?.replace(/\r$/, "") ?? "";
    const chaveRe = regexChave();
    const bearerRe = regexBearer();
    const spans: Span[] = [];
    for (const match of linha.matchAll(chaveRe)) {
      const prefixo = match[1] ?? "";
      const corpo = match[2] ?? "";
      const regra = PREFIXOS_CHAVE.find((item) => item.prefixo === prefixo);
      if (!regra || corpo.length < regra.minimo) continue;
      const inicio = match.index ?? 0;
      const bruto = match[0] ?? "";
      spans.push({
        inicio,
        fim: inicio + bruto.length,
        prefixo,
        mascara: mascarar(prefixo, bruto),
      });
    }
    for (const match of linha.matchAll(bearerRe)) {
      const token = match[1] ?? "";
      if (token.length < MINIMO_BEARER) continue;
      const inicio = match.index ?? 0;
      const fim = inicio + (match[0]?.length ?? 0);
      const coberto = spans.some((span) => span.inicio >= inicio && span.fim <= fim);
      if (coberto) continue;
      spans.push({
        inicio,
        fim,
        prefixo: PREFIXO_BEARER,
        mascara: mascarar(`${PREFIXO_BEARER} `, token),
      });
    }
    spans.sort((a, b) => a.inicio - b.inicio);
    for (const span of spans) {
      achados.push({ arquivo, linha: i + 1, prefixo: span.prefixo, mascara: span.mascara });
    }
  }
  return achados;
}

function trechoExecutavel(linha: string): string {
  const semBloco = linha.replace(/\/\*.*?\*\//g, " ");
  let saida = "";
  let aspas: "'" | '"' | "`" | null = null;
  for (let i = 0; i < semBloco.length; i += 1) {
    const c = semBloco[i] ?? "";
    if (aspas) {
      saida += c;
      if (c === "\\") {
        const prox = semBloco[i + 1];
        if (prox) {
          saida += prox;
          i += 1;
        }
        continue;
      }
      if (c === aspas) aspas = null;
      continue;
    }
    if (c === "'" || c === '"' || c === "`") {
      aspas = c;
      saida += c;
      continue;
    }
    if (c === "/" && semBloco[i + 1] === "/") break;
    if (c === "#" && (i === 0 || /\s/.test(semBloco[i - 1] ?? ""))) break;
    saida += c;
  }
  return saida;
}

function hostConhecido(url: string): string | null {
  const semEsquema = url.replace(/^[a-z0-9]+:\/\//i, "");
  const antesDoCaminho = semEsquema.split(/[/?#]/)[0] ?? "";
  const hostPorta = antesDoCaminho.split("@").pop() ?? "";
  const host = hostPorta.replace(/:\d+$/, "").replace(/\.$/, "").toLowerCase();
  if (!host) return null;
  for (const conhecido of HOSTS_IA_PAGA) {
    if (host === conhecido || host.endsWith(`.${conhecido}`)) return conhecido;
  }
  return null;
}

function varrerChamadas(arquivo: string, texto: string): AchadoChamada[] {
  const achados: AchadoChamada[] = [];
  const linhas = texto.split("\n");
  const urlRe = /(?<![A-Za-z0-9])(?:https?|wss?):\/\/[^\s"'`<>\\)]+/gi;
  for (let i = 0; i < linhas.length; i += 1) {
    const executavel = trechoExecutavel(linhas[i]?.replace(/\r$/, "") ?? "");
    for (const match of executavel.matchAll(urlRe)) {
      const host = hostConhecido(match[0] ?? "");
      if (!host) continue;
      achados.push({ arquivo, linha: i + 1, host });
    }
  }
  return achados;
}

export function linguaDoArquivo(arquivo: string): CampoCodigo | null {
  const item = ARQUIVOS_CODIGO.find((candidato) => candidato.arquivo === arquivo);
  return item ? item.campo : null;
}

export function conferirCodigo(codigo: CodigoJogo): ResultadoConferencia {
  const fonte = codigo ?? {};
  const chaves: AchadoChave[] = [];
  const chamadas: AchadoChamada[] = [];
  for (const item of ARQUIVOS_CODIGO) {
    const texto = fonte[item.campo] ?? "";
    chaves.push(...varrerChaves(item.arquivo, texto));
    chamadas.push(...varrerChamadas(item.arquivo, texto));
  }
  return {
    bloqueia: chaves.length > 0,
    limpo: chaves.length === 0 && chamadas.length === 0,
    chaves,
    chamadas,
  };
}
