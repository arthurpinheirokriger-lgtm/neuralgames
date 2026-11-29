import { acharRepertorio } from "./repertorio";

const ATALHO: Record<string, string> = {
  pulo: "som/impactSoft_medium_000",
  passo: "som/footstep_concrete_000",
  moeda: "som/dropLeather",
  vitoria: "musica/jingles_HIT00",
  derrota: "som/impactPunch_heavy_000",
};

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
  const pedido = fetch(url)
    .then((resposta) => resposta.arrayBuffer())
    .then((dados) => ctx.decodeAudioData(dados))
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

export function tocarSom(tipo: string) {
  const id = ATALHO[tipo] ?? tipo;
  const peca = acharRepertorio(id);
  if (peca && peca.classe !== "efeito") {
    tocarUrl(peca.arquivo, peca.classe === "musica" ? volumeMusica : volumeEfeito);
    return;
  }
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
