import { fetchAutenticado } from "./cliente.ts";
import { acharRepertorio } from "./repertorio.ts";
import { idResolvido } from "./sons.ts";

type PecaTocar = { arquivo: string; classe: "som" | "musica" };

const pecasPack = new Map<string, PecaTocar>();
let escolhasAtuais: Record<string, string> = {};

export type DestinoSom = {
  arquivo: (url: string, volume: number) => void;
  bipe: () => void;
};

let destino: DestinoSom | null = null;

export function definirEscolhasSom(mapa: Record<string, string> | undefined) {
  escolhasAtuais = mapa ? { ...mapa } : {};
}

export function definirDestinoSom(proximo: DestinoSom | null) {
  destino = proximo;
}

export function registrarPecasPack(
  pecas: Array<{ id: string; arquivo: string; classe: "som" | "musica" }>,
) {
  pecasPack.clear();
  for (const peca of pecas) pecasPack.set(peca.id, peca);
}

let pecasCarregadas: Promise<void> | null = null;

export function garantirPecasPack() {
  if (typeof window === "undefined" || pecasCarregadas) return;
  pecasCarregadas = fetchAutenticado("/api/sons")
    .then(async (resposta) => {
      if (!resposta.ok) return;
      const data = (await resposta.json()) as {
        opcoes?: Array<{ id: string; arquivo: string; classe: "som" | "musica" }>;
      };
      if (!Array.isArray(data.opcoes)) return;
      registrarPecasPack(
        data.opcoes.filter((opcao) => opcao.classe === "som" || opcao.classe === "musica"),
      );
    })
    .catch(() => undefined);
}

function pecaTocavel(id: string): PecaTocar | null {
  const doPack = pecasPack.get(id);
  if (doPack) return doPack;
  const fixa = acharRepertorio(id);
  if (fixa && fixa.classe !== "efeito") return { arquivo: fixa.arquivo, classe: fixa.classe };
  return null;
}

/** 404, HTML da página ou JSON não são áudio. Sem tipo, a decodificação decide. */
export function avisoDeMidia(status: number, contentType: string | null): "ausente" | null {
  if (status < 200 || status >= 300) return "ausente";
  const tipo = (contentType ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (!tipo) return null;
  if (tipo.startsWith("audio/")) return null;
  if (tipo === "application/ogg" || tipo === "application/octet-stream" || tipo === "video/ogg") return null;
  return "ausente";
}

export function textoAvisoOuvir(
  resultado: { ok: true } | { ok: false; aviso: "ausente" },
  copia: { ausente: string },
): string {
  return resultado.ok ? "" : copia.ausente;
}

let volumeMusica = 0.22;
let volumeEfeito = 0.4;

export function definirVolumes(musica: number, efeito: number) {
  volumeMusica = Math.max(0, Math.min(1, musica));
  volumeEfeito = Math.max(0, Math.min(1, efeito));
}

let contexto: AudioContext | null = null;
let musicaId = "";
let musicaFonte: AudioBufferSourceNode | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();

function audio() {
  if (typeof window === "undefined") return null;
  const Contexto = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Contexto) return null;
  if (!contexto) contexto = new Contexto();
  if (contexto.state === "suspended") void contexto.resume();
  return contexto;
}

function buffer(url: string) {
  const ctx = audio();
  if (!ctx) return Promise.resolve(null);
  const existente = buffers.get(url);
  if (existente) return existente;
  const pedido = (url.startsWith("/api/") ? fetchAutenticado(url) : fetch(url))
    .then((resposta) => {
      if (avisoDeMidia(resposta.status, resposta.headers.get("content-type"))) return null;
      return resposta.arrayBuffer();
    })
    .then((dados) => (dados ? ctx.decodeAudioData(dados) : null))
    .catch(() => null);
  buffers.set(url, pedido);
  return pedido;
}

function tocarUrl(url: string, volume: number, loop = false) {
  const ctx = audio();
  if (!ctx) return;
  void buffer(url).then((buf) => {
    if (!buf) return;
    const fonte = ctx.createBufferSource();
    const ganho = ctx.createGain();
    fonte.buffer = buf;
    fonte.loop = loop;
    ganho.gain.value = volume;
    fonte.connect(ganho);
    ganho.connect(ctx.destination);
    fonte.start();
    if (loop) {
      musicaFonte?.stop();
      musicaFonte = fonte;
    }
  });
}

function bipe() {
  if (typeof window === "undefined") return;
  const ctx = audio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const ganho = ctx.createGain();
  osc.type = "square";
  osc.frequency.value = 440;
  ganho.gain.setValueAtTime(0.04, ctx.currentTime);
  ganho.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
  osc.connect(ganho);
  ganho.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.14);
}

function emitir(id: string) {
  const peca = pecaTocavel(id);
  if (peca) {
    const volume = peca.classe === "musica" ? volumeMusica : volumeEfeito;
    if (destino) destino.arquivo(peca.arquivo, volume);
    else tocarUrl(peca.arquivo, volume);
    return;
  }
  if (destino) destino.bipe();
  else bipe();
}

export function tocarSom(tipo: string) {
  emitir(idResolvido(tipo, escolhasAtuais));
}

function tocarBuffer(buf: AudioBuffer, volume: number) {
  const ctx = audio();
  if (!ctx) return;
  const fonte = ctx.createBufferSource();
  const ganho = ctx.createGain();
  fonte.buffer = buf;
  ganho.gain.value = volume;
  fonte.connect(ganho);
  ganho.connect(ctx.destination);
  fonte.start();
}

export async function ouvirRepertorio(id: string): Promise<{ ok: true } | { ok: false; aviso: "ausente" }> {
  const peca = pecaTocavel(id);
  if (!peca || typeof window === "undefined" || typeof fetch !== "function") {
    return { ok: false, aviso: "ausente" };
  }
  let resposta: Response;
  try {
    resposta = peca.arquivo.startsWith("/api/") ? await fetchAutenticado(peca.arquivo) : await fetch(peca.arquivo);
  } catch {
    return { ok: false, aviso: "ausente" };
  }
  if (avisoDeMidia(resposta.status, resposta.headers.get("content-type"))) {
    return { ok: false, aviso: "ausente" };
  }
  const ctx = audio();
  if (!ctx) return { ok: false, aviso: "ausente" };
  try {
    const dados = await resposta.arrayBuffer();
    const buf = await ctx.decodeAudioData(dados.slice(0));
    const volume = peca.classe === "musica" ? volumeMusica : volumeEfeito;
    tocarBuffer(buf, volume);
    return { ok: true };
  } catch {
    return { ok: false, aviso: "ausente" };
  }
}

export function tocarMusica(id: string) {
  if (!id || id === musicaId) return;
  musicaId = id;
  const peca = acharRepertorio(id);
  if (!peca || peca.classe !== "musica") {
    musicaFonte?.stop();
    musicaFonte = null;
    return;
  }
  tocarUrl(peca.arquivo, volumeMusica, true);
}

export function pararMusica() {
  musicaId = "";
  musicaFonte?.stop();
  musicaFonte = null;
}
