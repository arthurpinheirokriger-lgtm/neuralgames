import { paint, type Entidade, type Jogo, type Mapa, type Papel } from "./document";

const LIMITE = 4000;
const MUNDO = 131072;
const LETRAS = /[^#.JIME=^~><*. ]/g;

function peca(id: string, nome: string, papel: Papel, x: number, y: number, largura: number, altura: number, cor: string, asset: string, solido: boolean, notas = "mapa"): Entidade {
  return {
    id,
    nome,
    papel,
    forma: "retangulo",
    x,
    y,
    z: 0,
    largura,
    altura,
    profundidade: largura,
    cor: paint(cor),
    asset,
    solido,
    notas,
    rig: "",
  };
}

export type Ladrilho = { x: number; y: number; w: number; h: number; notas: string };

export function solido(ch: string) {
  return ch === "#" || ch === "=" || ch === "^" || ch === ">" || ch === "<";
}

export function desenho(ch: string, acima: boolean): string {
  if (ch === "=") return acima ? "redux/grass" : "redux/grasscenter";
  if (ch === "#") return acima ? "redux/stonemid" : "redux/grasscenter";
  if (ch === "^" || ch === ">" || ch === "<" || ch === "~") return "novo/block_planks";
  if (ch === ".") return "novo/bush";
  if (ch === "*") return "novo/block_spikes";
  return "";
}

export function pilha(mapa: Mapa, x: number, y: number): number {
  const celula = mapa.celula || 32;
  const cx = Math.floor(x / celula);
  const cy = Math.floor(y / celula);
  const camadas = [mapa.grade, ...(mapa.andares ?? [])];
  let n = 0;
  for (const grade of camadas) {
    const ch = grade[cy]?.[cx];
    if (!ch || !solido(ch)) break;
    n += 1;
  }
  return n;
}

export function ladrilhos(mapa: Mapa, x: number, y: number, w: number, h: number): Ladrilho[] {
  const grade = mapa.grade;
  const celula = mapa.celula || 32;
  if (!grade.length) return [];
  const x0 = Math.floor(x / celula) - 1;
  const x1 = Math.floor((x + w) / celula) + 1;
  const y0 = Math.floor(y / celula) - 1;
  const y1 = Math.floor((y + h) / celula) + 2;
  const saida: Ladrilho[] = [];
  for (let cy = y0; cy <= y1; cy++) {
    const linha = grade[cy];
    if (!linha) continue;
    for (let cx = x0; cx <= x1; cx++) {
      const ch = linha[cx];
      if (!solido(ch)) continue;
      const notas = ch === "^" ? "mapa cima" : ch === ">" ? "mapa sobe" : ch === "<" ? "mapa desce" : "mapa";
      saida.push({ x: cx * celula, y: cy * celula, w: celula, h: celula, notas });
    }
  }
  return saida;
}

export function tocaEspinho(mapa: Mapa, x: number, y: number, w: number, h: number) {
  const grade = mapa.grade;
  const celula = mapa.celula || 32;
  if (!grade.length) return false;
  const x0 = Math.floor(x / celula);
  const x1 = Math.floor((x + w) / celula);
  const y0 = Math.floor(y / celula);
  const y1 = Math.floor((y + h) / celula);
  for (let cy = y0; cy <= y1; cy++) {
    const linha = grade[cy];
    if (!linha) continue;
    for (let cx = x0; cx <= x1; cx++) if (linha[cx] === "*") return true;
  }
  return false;
}

export function aplicarMapa(jogo: Jogo, linhas: string[], celulaBruta?: number, andaresBrutos?: string[][]): { ok: boolean; text: string; jogo: Jogo } {
  const celula = Math.max(8, Math.min(64, celulaBruta && Number.isFinite(celulaBruta) ? celulaBruta : 32));
  const maximo = Math.floor(MUNDO / celula);
  const limpar = (linha: string) => linha.replace(LETRAS, "").slice(0, maximo);
  const grade = linhas.map(limpar).filter((linha) => linha.length > 0).slice(0, maximo);
  const andares = (andaresBrutos ?? [])
    .filter((andar) => Array.isArray(andar))
    .slice(0, 8)
    .map((andar) => andar.map(limpar).filter((linha) => linha.length > 0).slice(0, maximo));
  if (!grade.length) return { ok: false, text: "grade vazia. = grama, # pedra, ^ mão única, * espinho, . mato, J I M E", jogo };
  const manter = jogo.entidades.filter((entidade) => !entidade.notas.startsWith("mapa")).map((entidade) => ({ ...entidade }));
  const novas: Entidade[] = [];
  const cols = Math.max(...grade.map((linha) => linha.length));
  for (let y = 0; y < grade.length; y++) {
    const linha = grade[y].padEnd(cols, " ");
    for (let x = 0; x < linha.length; x++) {
      const ch = linha[x];
      const px = x * celula;
      const py = y * celula;
      if (ch === "J") {
        const index = manter.findIndex((entidade) => entidade.papel === "jogador");
        const corpo = peca("jogador", "Jogador", "jogador", px + 4, py + 2, Math.round(celula * 0.7), Math.round(celula * 0.9), "osso", "aventureiro", true);
        if (index >= 0) manter[index] = { ...manter[index], x: corpo.x, y: corpo.y, largura: corpo.largura, altura: corpo.altura };
        else novas.push(corpo);
      } else if (ch === "~") novas.push(peca(`vai-${x}-${y}`, "Plataforma", "obstaculo", px, py, celula, Math.round(celula * 0.45), "ceu", "caixa", true, "mapa vai"));
      else if (ch === "I") novas.push(peca(`item-${x}-${y}`, "Moeda", "item", px + 6, py + 6, Math.round(celula * 0.55), Math.round(celula * 0.55), "ambar", "moeda", false));
      else if (ch === "M") novas.push(peca(`meta-${x}-${y}`, "Meta", "meta", px + 4, py, Math.round(celula * 0.7), celula, "ambar", "bandeira", false));
      else if (ch === "E") novas.push(peca(`inimigo-${x}-${y}`, "Inimigo", "inimigo", px + 2, py + 4, Math.round(celula * 0.8), Math.round(celula * 0.75), "musgo", "slime", false, "mapa ronda"));
    }
  }
  const entidades = [...manter, ...novas];
  if (entidades.length > LIMITE) return { ok: false, text: `mapa passa de ${LIMITE} peças`, jogo };
  const next: Jogo = {
    ...jogo,
    tela: {
      ...jogo.tela,
      largura: Math.min(MUNDO, cols * celula),
      altura: Math.min(MUNDO, grade.length * celula),
    },
    mapa: { celula, grade: grade.map((linha) => linha.padEnd(cols, " ")), andares },
    entidades,
  };
  return { ok: true, text: `sala ${cols}x${grade.length} ladrilho ${celula} atores ${novas.length}${andares.length ? ` andares ${andares.length}` : ""}`, jogo: next };
}
