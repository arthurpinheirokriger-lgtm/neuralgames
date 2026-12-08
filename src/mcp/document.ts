import { lerArquivo, type ArquivoAjustes } from "./ajustes.ts";
import { lerOrigem, type ArquivoOrigem } from "./origem.ts";
import { lerEscolhas } from "./sons.ts";

export type Dimensao = "2d" | "3d";

export type Genero =
  | "plataforma"
  | "topdown"
  | "puzzle"
  | "corrida"
  | "direcao"
  | "tiro"
  | "aventura"
  | "tabuleiro"
  | "narrativa"
  | "outro";

export type Papel =
  | "jogador"
  | "obstaculo"
  | "meta"
  | "item"
  | "inimigo"
  | "cenario"
  | "npc"
  | "decoracao";

export type Forma = "retangulo" | "circulo" | "capsula";

export type Entidade = {
  id: string;
  nome: string;
  papel: Papel;
  forma: Forma;
  x: number;
  y: number;
  z: number;
  largura: number;
  altura: number;
  profundidade: number;
  cor: string;
  asset: string;
  solido: boolean;
  notas: string;
  rig: "" | "humano";
};

export type Regra = {
  id: string;
  nome: string;
  quando: string;
  entao: string;
};

export type Fase = {
  id: string;
  nome: string;
  objetivo: string;
  entidades: string[];
};

export type PoseOsso = { osso: string; x: number; y: number; z: number };

export type QuadroRig = { t: number; poses: PoseOsso[] };

export type Clipe = {
  id: string;
  estado: string;
  loop: boolean;
  duracao: number;
  quadros: QuadroRig[];
};

export type Luz = { sol: number; forca: number; reflexo: number };

export type Codigo = { javascript: string; python: string; cpp: string };

export type Mapa = { celula: number; grade: string[]; andares?: string[][] };

export type Cena = "javascript" | "python" | "cpp";

export type Fisica = { gravidade: number; pulo: number };

export type Som = {
  ativo: boolean;
  musica: string;
  musicaVolume?: number;
  efeitoVolume?: number;
  eventos?: Record<string, string>;
};

export type Fundo = { id: string; cor: string; fator: number; y: number; altura: number };

export type Efeito = { id: string; tipo: string; x: number; y: number; z: number; quem: string };

export type PixelArte = { id: string; nome: string; grade: string[] };

export type CameraJogo = { modo: "seguir" | "fixa" | "sala"; zoom: number; folga: number; tremor: number; margem: number };

export type LuzExtra = { id: string; x: number; y: number; z: number; cor: string; raio: number; forca: number };

export type Marco = { id: string; nome: string; x: number; y: number; largura: number; altura: number };

export type MarcaPrevia = {
  id: string;
  x: number;
  y: number;
  frase: string;
  entidadeId: string;
  quadro: number;
  tempo: number;
};

export type PecaPrefab = {
  nome: string;
  papel: Papel;
  x: number;
  y: number;
  z: number;
  largura: number;
  altura: number;
  cor: string;
  asset: string;
  solido: boolean;
};

export type Prefab = { id: string; nome: string; pecas: PecaPrefab[] };

export type ItemDefinido = {
  id: string;
  nome: string;
  dano: number;
  area: number;
  recarga: number;
  evento: string;
  efeito: string;
};

export type Painel = {
  id: string;
  tipo: "texto" | "barra" | "botao";
  texto: string;
  x: number;
  y: number;
  valor: number;
  maximo: number;
};

export type Fala = { id: string; quem: string; texto: string; quando: string };

export type AcaoTeste = "direita" | "esquerda" | "cima" | "baixo" | "pular" | "esperar";

export type PassoTeste = { acao: AcaoTeste; segundos: number };

export type Teste = { id: string; ate: string; segundos: number; passos: PassoTeste[] };

export type Jogo = {
  version: 1;
  titulo: string;
  genero: Genero;
  dimensao: Dimensao;
  resumo: string;
  tela: { largura: number; altura: number; fundo: string };
  luz: Luz;
  fisica: Fisica;
  ajustes?: ArquivoAjustes;
  origem?: ArquivoOrigem;
  cena: Cena;
  codigo: Codigo;
  entidades: Entidade[];
  regras: Regra[];
  fases: Fase[];
  faseAtual: string;
  mapa: Mapa;
  clipes: Clipe[];
  som: Som;
  efeitos: Efeito[];
  pixels?: PixelArte[];
  itens?: ItemDefinido[];
  camera?: CameraJogo;
  luzes?: LuzExtra[];
  marcos?: Marco[];
  marcas?: MarcaPrevia[];
  prefabs?: Prefab[];
  fundos?: Fundo[];
  paineis: Painel[];
  falas: Fala[];
  testes: Teste[];
  vitoria: string;
  derrota: string;
};

export const GENEROS: Genero[] = [
  "plataforma",
  "topdown",
  "puzzle",
  "corrida",
  "direcao",
  "tiro",
  "aventura",
  "tabuleiro",
  "narrativa",
  "outro",
];

export const PAPEIS: Papel[] = [
  "jogador",
  "obstaculo",
  "meta",
  "item",
  "inimigo",
  "cenario",
  "npc",
  "decoracao",
];

export const CORES: Record<string, string> = {
  pedra: "#3a3833",
  osso: "#e6edf3",
  ambar: "#e4a15a",
  musgo: "#2f6d4f",
  ceu: "#7ea0b8",
  vinho: "#8c3d4a",
  tinta: "#171c21",
};

export function emptyJogo(): Jogo {
  return {
    version: 1,
    titulo: "",
    genero: "outro",
    dimensao: "2d",
    resumo: "",
    tela: { largura: 480, altura: 270, fundo: "#14181d" },
    luz: { sol: 0.22, forca: 0.85, reflexo: 0.55 },
    fisica: { gravidade: 1480, pulo: 440 },
    cena: "javascript",
    codigo: {
      javascript: "function tick(api) {\n  // api.tecla('KeyD')  api.impulso(1, 0)  api.pular()  api.animar('anda')\n}\n",
      python: "def tick(api):\n    if api.tecla('KeyD'):\n        api.impulso(1, 0)\n    if api.tecla('KeyA'):\n        api.impulso(-1, 0)\n    if api.tecla('Space'):\n        api.pular()\n",
      cpp: "#include <iostream>\nint main() {\n  std::cout << \"neuralGAmes\\n\";\n}\n\nvoid tick() {\n  if (tecla(\"KeyD\")) impulso(1, 0);\n  if (tecla(\"KeyA\")) impulso(-1, 0);\n  if (tecla(\"Space\")) pular();\n}\n",
    },
    entidades: [],
    regras: [],
    fases: [],
    faseAtual: "",
    mapa: { celula: 32, grade: [], andares: [] },
    clipes: [],
    som: { ativo: true, musica: "" },
    efeitos: [],
    pixels: [],
    itens: [],
    paineis: [],
    falas: [],
    testes: [],
    vitoria: "",
    derrota: "",
  };
}

export function paint(value: string): string {
  const key = value.trim().toLowerCase();
  if (CORES[key]) return CORES[key];
  if (/^#[0-9a-f]{6}$/i.test(value.trim())) return value.trim();
  return "#8b9aab";
}

function codeClip(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  // Controles C0 saem do código colado; tab, LF e CR ficam (espaço em branco de fonte).
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max);
}

export function lerCodigo(raw: unknown): Codigo {
  const base = emptyJogo().codigo;
  const data = asRecord(raw);
  if (!data) return base;
  return {
    javascript: codeClip(data.javascript, 12000) || base.javascript,
    python: codeClip(data.python, 12000) || base.python,
    cpp: codeClip(data.cpp, 12000) || base.cpp,
  };
}

function clip(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  // Campo de texto: nenhum controle C0, inclusive tab e quebra de linha.
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001f]/g, "").trim().slice(0, max);
}

function num(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function slug(value: string): string {
  const base = value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  return base || "entidade";
}

export function uid(seed: string): string {
  return `${slug(seed)}-${Math.random().toString(36).slice(2, 6)}`;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function sanitizeJogo(raw: unknown): Jogo | null {
  const data = asRecord(raw);
  if (!data || data.version !== 1) return null;
  const base = emptyJogo();
  const tela = asRecord(data.tela);
  const genero = GENEROS.includes(data.genero as Genero) ? (data.genero as Genero) : "outro";
  const dimensao = data.dimensao === "3d" ? "3d" : "2d";
  const entidades = Array.isArray(data.entidades) ? data.entidades.slice(0, 1200).map(readEntidade).filter(Boolean) : [];
  const regras = Array.isArray(data.regras) ? data.regras.slice(0, 40).map(readRegra).filter(Boolean) : [];
  const fases = Array.isArray(data.fases) ? data.fases.slice(0, 16).map(readFase).filter(Boolean) : [];
  const luz = asRecord(data.luz);
  const mapa = readMapa(data.mapa);
  const faseAtual = clip(data.faseAtual, 40);
  const eventosSom = lerEscolhas(asRecord(data.som)?.eventos);
  const ajustes = lerArquivo(data.ajustes);
  const origem = lerOrigem(data.origem);
  return {
    ...base,
    titulo: clip(data.titulo, 80),
    genero,
    dimensao,
    resumo: clip(data.resumo, 400),
    tela: {
      largura: num(tela?.largura, 480, 64, 131072),
      altura: num(tela?.altura, 270, 64, 131072),
      fundo: paint(clip(tela?.fundo, 32) || "#14181d"),
    },
    luz: {
      sol: num(luz?.sol, 0.22, 0, 1),
      forca: num(luz?.forca, 0.85, 0, 1),
      reflexo: num(luz?.reflexo, 0.55, 0, 1),
    },
    fisica: {
      gravidade: num(asRecord(data.fisica)?.gravidade, 1480, 200, 4000),
      pulo: num(asRecord(data.fisica)?.pulo, 440, 80, 900),
    },
    ...(ajustes ? { ajustes } : {}),
    ...(origem ? { origem } : {}),
    cena: data.cena === "python" || data.cena === "cpp" ? data.cena : "javascript",
    codigo: lerCodigo(data.codigo),
    entidades: entidades as Entidade[],
    regras: regras as Regra[],
    fases: fases as Fase[],
    faseAtual: (fases as Fase[]).some((fase) => fase.id === faseAtual) ? faseAtual : "",
    mapa,
    clipes: Array.isArray(data.clipes) ? data.clipes.slice(0, 24).map(readClipe).filter((item) => item !== null) : [],
    som: {
      ativo: asRecord(data.som)?.ativo !== false,
      musica: clip(asRecord(data.som)?.musica, 80),
      musicaVolume: num(asRecord(data.som)?.musicaVolume, 0.22, 0, 1),
      efeitoVolume: num(asRecord(data.som)?.efeitoVolume, 0.4, 0, 1),
      ...(eventosSom ? { eventos: eventosSom } : {}),
    },
    efeitos: Array.isArray(data.efeitos) ? data.efeitos.slice(0, 80).map(readEfeito).filter((item) => item !== null) : [],
    pixels: Array.isArray(data.pixels) ? data.pixels.slice(0, 24).map(readPixel).filter((item) => item !== null) : [],
    itens: Array.isArray(data.itens) ? data.itens.slice(0, 24).map(readItem).filter((item) => item !== null) : [],
    camera: readCamera(data.camera),
    luzes: Array.isArray(data.luzes) ? data.luzes.slice(0, 16).map(readLuz).filter((item) => item !== null) : [],
    marcos: Array.isArray(data.marcos) ? data.marcos.slice(0, 32).map(readMarco).filter((item) => item !== null) : [],
    marcas: Array.isArray(data.marcas) ? data.marcas.slice(0, 24).map(readMarca).filter((item) => item !== null) : [],
    prefabs: Array.isArray(data.prefabs) ? data.prefabs.slice(0, 24).map(readPrefab).filter((item) => item !== null) : [],
    fundos: Array.isArray(data.fundos) ? data.fundos.slice(0, 6).map(readFundo).filter((item) => item !== null) : [],
    paineis: Array.isArray(data.paineis) ? data.paineis.slice(0, 16).map(readPainel).filter((item) => item !== null) : [],
    falas: Array.isArray(data.falas) ? data.falas.slice(0, 24).map(readFala).filter((item) => item !== null) : [],
    testes: Array.isArray(data.testes) ? data.testes.slice(0, 16).map(readTeste).filter((item) => item !== null) : [],
    vitoria: clip(data.vitoria, 240),
    derrota: clip(data.derrota, 240),
  };
}

function readEntidade(raw: unknown): Entidade | null {
  const data = asRecord(raw);
  if (!data) return null;
  const nome = clip(data.nome, 60);
  if (!nome) return null;
  const papel = PAPEIS.includes(data.papel as Papel) ? (data.papel as Papel) : "decoracao";
  const forma = data.forma === "circulo" || data.forma === "capsula" ? data.forma : "retangulo";
  return {
    id: clip(data.id, 40) || uid(nome),
    nome,
    papel,
    forma,
    x: num(data.x, 0, -200000, 200000),
    y: num(data.y, 0, -200000, 200000),
    z: num(data.z, 0, -200000, 200000),
    largura: num(data.largura, 32, 2, 2000),
    altura: num(data.altura, 32, 2, 2000),
    profundidade: num(data.profundidade, 32, 2, 2000),
    cor: paint(clip(data.cor, 32) || "osso"),
    asset: clip(data.asset, 80).toLowerCase(),
    solido: typeof data.solido === "boolean" ? data.solido : papel !== "decoracao",
    notas: clip(data.notas, 200),
    rig: data.rig === "humano" ? "humano" : "",
  };
}

function readPainel(raw: unknown): Painel | null {
  const data = asRecord(raw);
  if (!data) return null;
  const id = clip(data.id, 40);
  const texto = clip(data.texto, 80);
  if (!id || !texto) return null;
  const tipo = data.tipo === "barra" || data.tipo === "botao" ? data.tipo : "texto";
  return {
    id,
    tipo,
    texto,
    x: num(data.x, 4, 0, 100),
    y: num(data.y, 4, 0, 100),
    valor: num(data.valor, 0, 0, 9999),
    maximo: num(data.maximo, 1, 1, 9999),
  };
}

function readFala(raw: unknown): Fala | null {
  const data = asRecord(raw);
  if (!data) return null;
  const texto = clip(data.texto, 240);
  const quem = clip(data.quem, 40);
  if (!texto || !quem) return null;
  return { id: clip(data.id, 40) || quem, quem, texto, quando: clip(data.quando, 80) || `toca ${quem}` };
}

function readTeste(raw: unknown): Teste | null {
  const data = asRecord(raw);
  if (!data) return null;
  const id = clip(data.id, 40);
  const ate = clip(data.ate, 40).toLowerCase();
  if (!id || !ate) return null;
  const acoes = new Set(["direita", "esquerda", "cima", "baixo", "pular", "esperar"]);
  const passos = Array.isArray(data.passos)
    ? data.passos.slice(0, 8).flatMap((item) => {
        const passo = asRecord(item);
        if (!passo) return [];
        const acao = clip(passo.acao, 16).toLowerCase();
        if (!acoes.has(acao)) return [];
        return [{ acao: acao as AcaoTeste, segundos: num(passo.segundos, 0.4, 0.1, 4) }];
      })
    : [];
  return { id, ate, segundos: num(data.segundos, 6, 1, 12), passos };
}

function readClipe(raw: unknown): Clipe | null {
  const data = asRecord(raw);
  if (!data) return null;
  const id = clip(data.id, 40);
  const estado = clip(data.estado, 16).toLowerCase();
  if (!id || !estado) return null;
  const quadros = Array.isArray(data.quadros) ? data.quadros.slice(0, 8).map(readQuadro).filter((item) => item !== null) : [];
  if (!quadros.length) return null;
  return {
    id,
    estado,
    loop: data.loop !== false,
    duracao: num(data.duracao, 0.6, 0.05, 8),
    quadros: quadros as QuadroRig[],
  };
}

function readQuadro(raw: unknown): QuadroRig | null {
  const data = asRecord(raw);
  if (!data) return null;
  const poses = Array.isArray(data.poses) ? data.poses.slice(0, 12).map(readPose).filter((item) => item !== null) : [];
  if (!poses.length) return null;
  return { t: num(data.t, 0, 0, 8), poses: poses as PoseOsso[] };
}

function readPose(raw: unknown): PoseOsso | null {
  const data = asRecord(raw);
  if (!data) return null;
  const osso = clip(data.osso, 16).toLowerCase();
  if (!osso) return null;
  return { osso, x: num(data.x, 0, -180, 180), y: num(data.y, 0, -180, 180), z: num(data.z, 0, -180, 180) };
}

function readRegra(raw: unknown): Regra | null {
  const data = asRecord(raw);
  if (!data) return null;
  const quando = clip(data.quando, 240);
  const entao = clip(data.entao, 240);
  if (!quando || !entao) return null;
  const nome = clip(data.nome, 60) || quando.slice(0, 32);
  return { id: clip(data.id, 40) || uid(nome), nome, quando, entao };
}

function readCamera(raw: unknown): CameraJogo | undefined {
  const data = asRecord(raw);
  if (!data) return undefined;
  const modo = data.modo === "fixa" || data.modo === "sala" ? data.modo : "seguir";
  return { modo, zoom: num(data.zoom, 0, 0, 4), folga: num(data.folga, 0.12, 0, 0.6), tremor: num(data.tremor, 5, 0, 24), margem: num(data.margem, 0.18, 0, 0.45) };
}

function readFundo(raw: unknown): Fundo | null {
  const data = asRecord(raw);
  if (!data) return null;
  return {
    id: clip(data.id, 40) || uid("fundo"),
    cor: paint(clip(data.cor, 32) || "ceu"),
    fator: num(data.fator, 0.35, 0, 1),
    y: num(data.y, 40, -400, 2000),
    altura: num(data.altura, 80, 8, 800),
  };
}

function readLuz(raw: unknown): LuzExtra | null {
  const data = asRecord(raw);
  if (!data) return null;
  return {
    id: clip(data.id, 40) || uid("luz"),
    x: num(data.x, 0, -200000, 200000),
    y: num(data.y, 0, -200000, 200000),
    z: num(data.z, 40, -200000, 200000),
    cor: paint(clip(data.cor, 32) || "ambar"),
    raio: num(data.raio, 120, 8, 800),
    forca: num(data.forca, 1, 0, 4),
  };
}

function readMarca(raw: unknown): MarcaPrevia | null {
  const data = asRecord(raw);
  if (!data) return null;
  const id = clip(data.id, 40);
  if (!id) return null;
  return {
    id,
    x: num(data.x, 0, -200000, 200000),
    y: num(data.y, 0, -200000, 200000),
    frase: clip(data.frase, 180),
    entidadeId: clip(data.entidadeId, 40),
    quadro: Math.round(num(data.quadro, 0, 0, 1_000_000)),
    tempo: num(data.tempo, 0, 0, 86_400),
  };
}

function readMarco(raw: unknown): Marco | null {
  const data = asRecord(raw);
  if (!data) return null;
  const nome = clip(data.nome, 40) || "marco";
  return {
    id: clip(data.id, 40) || uid(nome),
    nome,
    x: num(data.x, 0, -200000, 200000),
    y: num(data.y, 0, -200000, 200000),
    largura: num(data.largura, 32, 8, 400),
    altura: num(data.altura, 48, 8, 400),
  };
}

function readPeca(raw: unknown): PecaPrefab | null {
  const data = asRecord(raw);
  if (!data) return null;
  const nome = clip(data.nome, 40);
  if (!nome) return null;
  const papel = PAPEIS.includes(data.papel as Papel) ? (data.papel as Papel) : "decoracao";
  return {
    nome,
    papel,
    x: num(data.x, 0, -2000, 2000),
    y: num(data.y, 0, -2000, 2000),
    z: num(data.z, 0, -2000, 2000),
    largura: num(data.largura, 32, 2, 400),
    altura: num(data.altura, 32, 2, 400),
    cor: paint(clip(data.cor, 32) || "osso"),
    asset: clip(data.asset, 80).toLowerCase(),
    solido: typeof data.solido === "boolean" ? data.solido : papel !== "decoracao",
  };
}

function readPrefab(raw: unknown): Prefab | null {
  const data = asRecord(raw);
  if (!data) return null;
  const nome = clip(data.nome, 40);
  if (!nome) return null;
  const pecas = Array.isArray(data.pecas) ? data.pecas.slice(0, 12).map(readPeca).filter((item) => item !== null) : [];
  if (!pecas.length) return null;
  return { id: clip(data.id, 40) || uid(nome), nome, pecas };
}

function readPixel(raw: unknown): PixelArte | null {
  const data = asRecord(raw);
  if (!data || !Array.isArray(data.grade)) return null;
  const nome = clip(data.nome, 40);
  if (!nome) return null;
  const grade = data.grade
    .map((linha) => (typeof linha === "string" ? linha.toLowerCase().replace(/[^kwrgbyopncesm. ]/g, ".").slice(0, 32) : ""))
    .filter((linha) => linha.length > 0)
    .slice(0, 32);
  if (!grade.length) return null;
  return { id: clip(data.id, 40) || uid(nome), nome, grade };
}

function readItem(raw: unknown): ItemDefinido | null {
  const data = asRecord(raw);
  if (!data) return null;
  const nome = clip(data.nome, 40);
  if (!nome) return null;
  const evento = clip(data.evento, 16).toLowerCase();
  return {
    id: clip(data.id, 40) || uid(nome),
    nome,
    dano: num(data.dano, 1, 0, 99),
    area: num(data.area, 32, 4, 240),
    recarga: num(data.recarga, 0.4, 0.05, 20),
    evento: evento === "toca" || evento === "inimigo" ? evento : "usa",
    efeito: clip(data.efeito, 24).toLowerCase() || "impacto",
  };
}

function readEfeito(raw: unknown): Efeito | null {
  const data = asRecord(raw);
  if (!data) return null;
  const tipo = clip(data.tipo, 24).toLowerCase();
  if (!tipo) return null;
  return {
    id: clip(data.id, 40) || uid(tipo),
    tipo,
    x: num(data.x, 0, -4000, 8000),
    y: num(data.y, 0, -4000, 8000),
    z: num(data.z, 0, -4000, 8000),
    quem: clip(data.quem, 40),
  };
}

function readMapa(raw: unknown): Mapa {
  const data = asRecord(raw);
  if (!data || !Array.isArray(data.grade)) return { celula: 32, grade: [], andares: [] };
  const limpar = (item: unknown) => (typeof item === "string" ? item.replace(/[^#.JIME=^~><*. ]/g, "").slice(0, 4096) : "");
  const grade = data.grade.map(limpar).filter((linha) => linha.length > 0).slice(0, 4096);
  const andares = Array.isArray(data.andares)
    ? data.andares
        .filter((andar) => Array.isArray(andar))
        .slice(0, 8)
        .map((andar) => andar.map(limpar).filter((linha) => linha.length > 0).slice(0, 4096))
    : [];
  return { celula: num(data.celula, 32, 8, 128), grade, andares };
}

function readFase(raw: unknown): Fase | null {
  const data = asRecord(raw);
  if (!data) return null;
  const nome = clip(data.nome, 60);
  if (!nome) return null;
  const entidades = Array.isArray(data.entidades)
    ? data.entidades.filter((item) => typeof item === "string").map((item) => clip(item, 40)).filter(Boolean).slice(0, 40)
    : [];
  return {
    id: clip(data.id, 40) || uid(nome),
    nome,
    objetivo: clip(data.objetivo, 240),
    entidades,
  };
}

export type Issue = { nivel: "erro" | "aviso"; texto: string };

function semAcentoRegra(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

function textoCai(texto: string): boolean {
  return /\bcai/.test(texto) || texto.includes("fora da tela") || texto.includes("buraco");
}

function textoToca(texto: string): boolean {
  return texto.includes("toca") || texto.includes("encost") || texto.includes("pega") || texto.includes("chega") || texto.includes("colid");
}

const ALVOS_REGRA = ["meta", "inimigo", "item", "jogador", "espinho", "npc", "obstaculo", "porta", "chave"];
const RUIDO_REGRA = new Set([
  "o", "a", "os", "as", "um", "uma", "de", "do", "da", "dos", "das", "que", "e", "ou", "se", "em", "no", "na",
  "nos", "nas", "para", "com", "quando", "cada", "mesmo", "nome", "peca", "alvo", "toca", "tocar", "encosta",
  "encostar", "pega", "pegar", "chega", "chegar", "colide", "colidir",
]);

/** A frase cabe no que a cena sabe executar: cai, ou toca mais um alvo. */
export function quandoEntendido(quando: string): boolean {
  const texto = semAcentoRegra(quando);
  if (textoCai(texto)) return true;
  if (!textoToca(texto)) return false;
  if (ALVOS_REGRA.some((alvo) => texto.includes(alvo))) return true;
  return texto.split(/[^a-z0-9_-]+/).some((palavra) => palavra.length >= 2 && !RUIDO_REGRA.has(palavra));
}

/** null quando o efeito não muda o fim da fase. */
export function efeitoEntendido(entao: string): "vitoria" | "derrota" | "proxima" | "esconde" | null {
  const texto = semAcentoRegra(entao);
  if (!texto) return null;
  if (texto.includes("derrot") || texto.includes("perd") || /\bmorre/.test(texto)) return "derrota";
  if (texto.includes("proxim") || texto.includes("avanc")) return "proxima";
  if (texto.includes("escond") || texto.includes("some")) return "esconde";
  if (texto.includes("vitor") || texto.includes("venc") || texto.includes("ganh") || texto.includes("termin")) return "vitoria";
  return null;
}

/** A regra só conta se o efeito existe e o quando alcança um alvo desta cena, ou uma queda. */
export function condicaoDispara(quando: string, entao: string, alvos: string[]): boolean {
  if (!quandoEntendido(quando) || !efeitoEntendido(entao)) return false;
  const texto = semAcentoRegra(quando);
  if (textoCai(texto)) return true;
  if (!textoToca(texto)) return false;
  return alvos.some((alvo) => {
    const nome = semAcentoRegra(alvo);
    if (nome === "jogador" || nome.length < 2) return false;
    return texto.includes(nome);
  });
}

/** Alvos que uma regra pode citar. O papel e o id «jogador» não contam: a frase quase sempre os nomeia. */
export function alvosDaCena(entidades: { id: string; papel: string }[]): string[] {
  const alvos = ["espinho"];
  for (const entidade of entidades) {
    if (entidade.papel === "jogador") continue;
    alvos.push(entidade.id, entidade.papel);
  }
  return alvos;
}

export function validateJogo(jogo: Jogo): Issue[] {
  const issues: Issue[] = [];
  if (!jogo.titulo) issues.push({ nivel: "erro", texto: "Sem título." });
  const ids = new Set<string>();
  for (const entidade of jogo.entidades) {
    if (ids.has(entidade.id)) issues.push({ nivel: "erro", texto: `Id repetido: ${entidade.id}.` });
    ids.add(entidade.id);
    if (entidade.x + entidade.largura < 0 || entidade.y + entidade.altura < 0 || entidade.x > jogo.tela.largura || entidade.y > jogo.tela.altura) {
      issues.push({ nivel: "aviso", texto: `${entidade.nome} está fora da tela.` });
    }
  }
  const jogadores = jogo.entidades.filter((entidade) => entidade.papel === "jogador");
  if (jogadores.length === 0) issues.push({ nivel: "aviso", texto: "Nenhuma entidade com papel jogador." });
  if (jogadores.length > 1) issues.push({ nivel: "aviso", texto: "Mais de um jogador." });
  if (jogo.entidades.length === 0) issues.push({ nivel: "aviso", texto: "Nenhuma entidade." });
  for (const fase of jogo.fases) {
    for (const id of fase.entidades) {
      if (!ids.has(id)) issues.push({ nivel: "erro", texto: `A fase ${fase.nome} cita ${id}, que não existe.` });
    }
    if (fase.entidades.length && !fase.entidades.some((id) => jogo.entidades.some((entidade) => entidade.id === id && entidade.papel === "jogador"))) {
      issues.push({ nivel: "aviso", texto: `A fase ${fase.nome} não tem jogador.` });
    }
  }
  if (jogo.faseAtual && !jogo.fases.some((fase) => fase.id === jogo.faseAtual)) {
    issues.push({ nivel: "erro", texto: "A fase atual não existe." });
  }
  if (!jogo.vitoria) issues.push({ nivel: "aviso", texto: "Vitória não descrita." });
  const alvos = alvosDaCena(jogo.entidades);
  for (const regra of jogo.regras) {
    if (!quandoEntendido(regra.quando)) {
      issues.push({
        nivel: "erro",
        texto: `Regra ${regra.id}: condição não entendida («${regra.quando}»). Use toca meta, toca inimigo, toca item, toca <id> ou cai.`,
      });
      continue;
    }
    if (!efeitoEntendido(regra.entao)) {
      issues.push({
        nivel: "erro",
        texto: `Regra ${regra.id}: efeito não entendido («${regra.entao}»). Use vitoria, derrota, proxima ou esconde.`,
      });
      continue;
    }
    if (!condicaoDispara(regra.quando, regra.entao, alvos)) {
      issues.push({ nivel: "aviso", texto: `Regra ${regra.id} não dispara: o alvo não está na cena.` });
    }
  }
  const disparaveis = jogo.regras.filter((regra) => condicaoDispara(regra.quando, regra.entao, alvos));
  const podeVencer = disparaveis.some((regra) => {
    const feito = efeitoEntendido(regra.entao);
    return feito === "vitoria" || feito === "proxima";
  });
  if (disparaveis.length > 0 && !podeVencer) {
    issues.push({
      nivel: "erro",
      texto: "Nenhuma vitória possível: as regras substituem o toque na meta e nenhuma leva à vitória.",
    });
  }
  if (!jogo.camera) issues.push({ nivel: "aviso", texto: "Câmera no automático. camera.definir fecha o enquadramento." });
  if (!jogo.som.musica) issues.push({ nivel: "aviso", texto: "Sem música." });
  if (!jogo.testes.length) issues.push({ nivel: "aviso", texto: "Sem teste de jogo." });
  if (!(jogo.marcos?.length ?? 0)) issues.push({ nivel: "aviso", texto: "Sem checkpoint." });
  return issues;
}
