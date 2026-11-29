export type Qualidade = "baixa" | "media" | "alta";

export const QUALIDADES: readonly Qualidade[] = ["baixa", "media", "alta"];

export const ROTULO_QUALIDADE: Record<Qualidade, string> = {
  baixa: "Baixa",
  media: "Média",
  alta: "Alta",
};

export const QUALIDADE_PADRAO: Qualidade = "alta";

/** Teto absoluto do devicePixelRatio. A qualidade pode pedir menos. */
export const TETO_PIXEL_RATIO = 2;

export type PerfilPrevia = {
  id: Qualidade;
  pixelRatioMax: number;
  antialias: boolean;
  sombras: boolean;
  sombraMapa: number;
  sombraSuave: boolean;
  anisotropia: number;
  mipmaps: boolean;
  reflexo: number;
  toneMapping: boolean;
};

const PERFIS: Record<Qualidade, PerfilPrevia> = {
  baixa: {
    id: "baixa",
    pixelRatioMax: 1,
    antialias: false,
    sombras: true,
    sombraMapa: 512,
    sombraSuave: false,
    anisotropia: 1,
    mipmaps: true,
    reflexo: 0,
    toneMapping: true,
  },
  media: {
    id: "media",
    pixelRatioMax: 1.5,
    antialias: true,
    sombras: true,
    sombraMapa: 1024,
    sombraSuave: true,
    anisotropia: 4,
    mipmaps: true,
    reflexo: 512,
    toneMapping: true,
  },
  alta: {
    id: "alta",
    pixelRatioMax: TETO_PIXEL_RATIO,
    antialias: true,
    sombras: true,
    sombraMapa: 2048,
    sombraSuave: true,
    anisotropia: 8,
    mipmaps: true,
    reflexo: 1024,
    toneMapping: true,
  },
};

export type PreferenciaPrevia = {
  qualidade: Qualidade;
  fps: boolean;
  pixelArt: boolean;
};

const PREFERENCIA_INICIAL: PreferenciaPrevia = {
  qualidade: QUALIDADE_PADRAO,
  fps: false,
  pixelArt: false,
};

let memoria: PreferenciaPrevia = { ...PREFERENCIA_INICIAL };
const externos = new Map<string, string>();
let ambienteHdri: string | null = null;

export function normalizarQualidade(valor: unknown): Qualidade {
  return valor === "baixa" || valor === "media" || valor === "alta" ? valor : QUALIDADE_PADRAO;
}

export function perfilPrevia(qualidade: unknown): PerfilPrevia {
  return PERFIS[normalizarQualidade(qualidade)];
}

export function pixelRatioEfetivo(devicePixelRatio: number, qualidade: unknown): number {
  const pedido = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const teto = Math.min(TETO_PIXEL_RATIO, perfilPrevia(qualidade).pixelRatioMax);
  return Math.min(pedido, teto);
}

export function bufferDaPrevia(
  cssLargura: number,
  cssAltura: number,
  pixelRatio: number,
): { largura: number; altura: number } {
  const largura = Number.isFinite(cssLargura) && cssLargura > 0 ? cssLargura : 1;
  const altura = Number.isFinite(cssAltura) && cssAltura > 0 ? cssAltura : 1;
  const ratio = Number.isFinite(pixelRatio) && pixelRatio > 0 ? pixelRatio : 1;
  return {
    largura: Math.max(1, Math.floor(largura * ratio)),
    altura: Math.max(1, Math.floor(altura * ratio)),
  };
}

/** Pixel art declarado fica nítido. O resto da prévia 2D é suavizado. */
export function suavizarCanvas(pixelArt: boolean): boolean {
  return !pixelArt;
}

export type FrustumSombra = {
  esquerda: number;
  direita: number;
  cima: number;
  baixo: number;
  perto: number;
  longe: number;
};

export function frustumSombra(largura: number, altura: number): FrustumSombra {
  const alcance = Math.max(1, Number.isFinite(largura) ? largura : 1, Number.isFinite(altura) ? altura : 1);
  const meia = alcance / 2;
  return { esquerda: -meia, direita: meia, cima: meia, baixo: -meia, perto: 0.5, longe: alcance * 4 };
}

export function atualizarFps(quadros: number, desde: number, agora: number): { fps: number; reiniciar: boolean } {
  const decorrido = agora - desde;
  if (!Number.isFinite(decorrido) || decorrido < 500 || quadros < 0) return { fps: 0, reiniciar: false };
  return { fps: Math.round((quadros * 1000) / decorrido), reiniciar: true };
}

export function lerPreferenciaPrevia(): PreferenciaPrevia {
  return { ...memoria };
}

export function gravarPreferenciaPrevia(parcial: Partial<PreferenciaPrevia>): PreferenciaPrevia {
  memoria = {
    qualidade: parcial.qualidade === undefined ? memoria.qualidade : normalizarQualidade(parcial.qualidade),
    fps: parcial.fps === undefined ? memoria.fps : parcial.fps,
    pixelArt: parcial.pixelArt === undefined ? memoria.pixelArt : parcial.pixelArt,
  };
  return lerPreferenciaPrevia();
}

export type KindVisual = "gltf" | "textura" | "ausente";

export type PedidoVisual = { id: string; url: string | null; kind: KindVisual };

function paginaAtual(): { href: string; origin: string } {
  if (typeof location !== "undefined" && location?.href && location.origin) {
    return { href: location.href, origin: location.origin };
  }
  return { href: "http://127.0.0.1/", origin: "http://127.0.0.1" };
}

/**
 * Caminho do mesmo site. Aceita `/arquivo` (não `//host`) ou uma URL http(s)
 * cuja origem é a da página. Recusa outro host, `file:`, `data:` e `javascript:`.
 */
export function urlMesmaOrigem(entrada: string | null | undefined): string | null {
  if (!entrada) return null;
  const texto = entrada.trim();
  if (!texto || texto.startsWith("//")) return null;
  const pagina = paginaAtual();
  let parsed: URL;
  try {
    parsed = new URL(texto, pagina.href);
  } catch {
    return null;
  }
  if (parsed.origin !== pagina.origin) return null;
  if (parsed.protocol === "file:" || parsed.protocol === "data:" || parsed.protocol === "javascript:") return null;
  const caminho = texto.startsWith("/");
  const httpMesmaOrigem = /^https?:\/\//i.test(texto);
  if (!caminho && !httpMesmaOrigem) return null;
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/**
 * Ponto de extensão para um glTF ou uma textura que ainda não estão no
 * repositório. O catálogo continua a fonte padrão. Um pack futuro registra
 * a URL real aqui; se o arquivo não carregar, a prévia mantém o bloco.
 * Só entra caminho da mesma origem.
 */
export function registrarAssetExterno(id: string, url: string | null): void {
  const chave = id.trim();
  if (!chave) return;
  if (!url || !url.trim()) {
    externos.delete(chave);
    return;
  }
  const segura = urlMesmaOrigem(url);
  if (!segura) return;
  externos.set(chave, segura);
}

export function pedidoVisual(id: string, arquivoCatalogo: string | null | undefined): PedidoVisual {
  const chave = id.trim();
  const bruto = externos.get(chave) ?? arquivoCatalogo ?? "";
  const url = urlMesmaOrigem(bruto);
  if (!url) return { id: chave, url: null, kind: "ausente" };
  if (/\.(gltf|glb)(\?|#|$)/i.test(url)) return { id: chave, url, kind: "gltf" };
  if (/\.(png|jpe?g|webp)(\?|#|$)/i.test(url)) return { id: chave, url, kind: "textura" };
  return { id: chave, url: null, kind: "ausente" };
}

export function urlAmbienteHdri(url: string | null | undefined): string | null {
  const texto = urlMesmaOrigem(url);
  if (!texto || !/\.(hdr|exr)(\?|#|$)/i.test(texto)) return null;
  return texto;
}

/** HDRI equiretangular. Sem URL válida, a prévia usa o ambiente de sala. */
export function registrarAmbienteHdri(url: string | null): void {
  ambienteHdri = urlAmbienteHdri(url);
}

export function lerAmbienteHdri(): string | null {
  return ambienteHdri;
}

export function resetarPrevia(): void {
  externos.clear();
  ambienteHdri = null;
  memoria = { ...PREFERENCIA_INICIAL };
}
