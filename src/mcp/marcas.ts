import type { Jogo, MarcaPrevia } from "./document";
import { montarProposta, preencher, type Aplicador, type Proposta } from "./playtest";

export const LIMITE_MARCAS = 24;
export const LIMITE_NUVEM = 1200;
export const AVISO_MARCAS_ID = "aviso-marcas-nuvem";
export const IA_SEM_CHAVE = "ia_sem_chave";
export const IA_FALHOU = "ia_falhou";

export type CodigoIa = typeof IA_SEM_CHAVE | typeof IA_FALHOU;

export type CaixaPeca = {
  id: string;
  nome: string;
  papel: string;
  x: number;
  y: number;
  largura: number;
  altura: number;
};

export type CameraMarca = { zoom: number; left: number; top: number };

export type CopiaMarcas = {
  marcar: string;
  marcarAria: string;
  pausado: string;
  alfinete: string;
  apagar: string;
  semArrastar: string;
  atalhos: string;
  lista: string;
  mandar: string;
  mandarUm: string;
  aprovar: string;
  refazer: string;
  anuncio: string;
  quadro: string;
  frase: string;
  escolher: string;
  nenhumaPeca: string;
  soltar: string;
  vazio: string;
  enviando: string;
  passou: string;
  falhouProva: string;
  pedidoCabeca: string;
  pedidoLinha: string;
  pedidoFim: string;
};

export type AcaoMarca =
  | { tipo: "ferramenta"; qual: "alfinete" | "apagar" }
  | { tipo: "foco"; indice: number }
  | { tipo: "editar" }
  | { tipo: "fechar" }
  | { tipo: "mover"; dx: number; dy: number }
  | { tipo: "ignorar" };

export function mudouCena(antes: Jogo, depois: Jogo): boolean {
  if (antes === depois) return false;
  const { marcas: _antes, ...restoAntes } = antes;
  const { marcas: _depois, ...restoDepois } = depois;
  return JSON.stringify(restoAntes) !== JSON.stringify(restoDepois);
}

export function coordenada(valor: number): string {
  if (!Number.isFinite(valor)) return "0";
  const arred = Math.round(valor * 10) / 10;
  return Number.isInteger(arred) ? String(arred) : arred.toFixed(1);
}

/** A última caixa que contém o ponto fica por cima. O círculo da ferramenta não entra aqui. */
export function pecaNoPonto(pecas: CaixaPeca[], x: number, y: number): CaixaPeca | null {
  let achou: CaixaPeca | null = null;
  for (const peca of pecas) {
    const dentro =
      x >= peca.x && y >= peca.y && x <= peca.x + peca.largura && y <= peca.y + peca.altura;
    if (dentro) achou = peca;
  }
  return achou;
}

export function ordenarPecas<T extends { papel: string; y: number }>(pecas: T[], lado: boolean): T[] {
  if (!lado) return [...pecas].sort((a, b) => a.y - b.y);
  const atras = pecas.filter(
    (peca) => peca.papel === "cenario" || peca.papel === "obstaculo" || peca.papel === "decoracao",
  );
  const frente = pecas
    .filter((peca) => peca.papel !== "cenario" && peca.papel !== "obstaculo" && peca.papel !== "decoracao")
    .sort((a, b) => a.y - b.y);
  return [...atras, ...frente];
}

export function pontoDaPeca(peca: { x: number; y: number; largura: number; altura: number }): { x: number; y: number } {
  return { x: peca.x + peca.largura / 2, y: peca.y + peca.altura / 2 };
}

export function rotuloDaMarca(
  marca: { entidadeId: string; quadro: number },
  pecas: { id: string; nome: string; x: number; y: number }[],
  modeloQuadro: string,
): string {
  const peca = pecas.find((item) => item.id === marca.entidadeId);
  if (!peca) return preencher(modeloQuadro, { n: marca.quadro });
  return `${peca.nome} ${peca.id} · ${coordenada(peca.x)}, ${coordenada(peca.y)}`;
}

export function anuncioAlfinete(modelo: string, n: number, total: number, peca: string, frase: string): string {
  return preencher(modelo, { n, total, peca, frase });
}

export function idMarca(existentes: { id: string }[]): string {
  const ids = new Set(existentes.map((item) => item.id));
  let n = existentes.length + 1;
  while (ids.has(`marca-${n}`)) n += 1;
  return `marca-${n}`;
}

export function moverAlfinete(marca: MarcaPrevia, dx: number, dy: number): MarcaPrevia {
  const limite = (valor: number) => Math.max(-200000, Math.min(200000, valor));
  return { ...marca, x: limite(marca.x + dx), y: limite(marca.y + dy) };
}

export function mundoParaTela(camera: CameraMarca, x: number, y: number): { x: number; y: number } {
  const zoom = camera.zoom > 0 ? camera.zoom : 1;
  return { x: (x - camera.left) * zoom, y: (y - camera.top) * zoom };
}

export function telaParaMundo(camera: CameraMarca, px: number, py: number): { x: number; y: number } {
  const zoom = camera.zoom > 0 ? camera.zoom : 1;
  return { x: camera.left + px / zoom, y: camera.top + py / zoom };
}

/**
 * Atalhos de uma letra (A) só valem com o palco em foco e com os atalhos ligados.
 * Del apaga com o palco em foco. Esc fecha o balão; quem chama não apaga a frase.
 */
export function acaoMarca(entrada: {
  tecla: string;
  shift: boolean;
  focoPalco: boolean;
  atalhos: boolean;
  editando: boolean;
  indice: number;
  total: number;
}): AcaoMarca {
  if (entrada.editando && entrada.tecla === "Escape") return { tipo: "fechar" };
  if (!entrada.focoPalco || entrada.editando) return { tipo: "ignorar" };
  if ((entrada.tecla === "a" || entrada.tecla === "A") && entrada.atalhos) return { tipo: "ferramenta", qual: "alfinete" };
  if ((entrada.tecla === "Delete" || entrada.tecla === "Del") && entrada.indice >= 0) {
    return { tipo: "ferramenta", qual: "apagar" };
  }
  if (entrada.tecla === "Tab" && entrada.total > 0 && entrada.indice >= 0) {
    const ultimo = entrada.total - 1;
    if (!entrada.shift && entrada.indice >= ultimo) return { tipo: "ignorar" };
    if (entrada.shift && entrada.indice <= 0) return { tipo: "ignorar" };
    return { tipo: "foco", indice: entrada.indice + (entrada.shift ? -1 : 1) };
  }
  if (entrada.tecla === "Enter" && entrada.indice >= 0) return { tipo: "editar" };
  if (entrada.indice < 0) return { tipo: "ignorar" };
  const passo = entrada.shift ? 10 : 1;
  if (entrada.tecla === "ArrowLeft") return { tipo: "mover", dx: -passo, dy: 0 };
  if (entrada.tecla === "ArrowRight") return { tipo: "mover", dx: passo, dy: 0 };
  if (entrada.tecla === "ArrowUp") return { tipo: "mover", dx: 0, dy: -passo };
  if (entrada.tecla === "ArrowDown") return { tipo: "mover", dx: 0, dy: passo };
  return { tipo: "ignorar" };
}

export function montarPedido(
  marcas: MarcaPrevia[],
  rotuloDe: (marca: MarcaPrevia) => string,
  copia: Pick<CopiaMarcas, "pedidoCabeca" | "pedidoLinha" | "pedidoFim">,
): string {
  const linhas = marcas.map((marca, indice) =>
    preencher(copia.pedidoLinha, {
      n: indice + 1,
      id: marca.id,
      peca: rotuloDe(marca),
      x: coordenada(marca.x),
      y: coordenada(marca.y),
      frase: marca.frase,
    }),
  );
  return [copia.pedidoCabeca, ...linhas, copia.pedidoFim].join("\n");
}

/** O texto que vai para a nuvem cabe no limite do aviso. O sistema entra na conta. */
export function cortarParaNuvem(sistema: string, pedido: string, limite = LIMITE_NUVEM): { sistema: string; pedido: string } {
  const sistemaCorto = sistema.slice(0, Math.max(0, limite));
  const pedidoCorto = pedido.slice(0, Math.max(0, limite - sistemaCorto.length));
  return { sistema: sistemaCorto, pedido: pedidoCorto };
}

export function pontoDentro(
  rect: { left: number; top: number; right: number; bottom: number },
  x: number,
  y: number,
): boolean {
  return x >= rect.left && y >= rect.top && x <= rect.right && y <= rect.bottom;
}

export function propostaJaNoJogo(jogo: { entidades: { id: string }[] }, proposta: Proposta): boolean {
  if (!proposta.mudancas.length) return false;
  return proposta.mudancas.every((mudanca) => {
    const entidade = jogo.entidades.find((item) => item.id === mudanca.id) as Record<string, unknown> | undefined;
    if (!entidade) return false;
    return String(entidade[mudanca.campo] ?? "") === mudanca.depois;
  });
}

export function statusDasMarcas(resultado: { ok: boolean; codigo?: string }): number {
  if (resultado.ok) return 200;
  return resultado.codigo === IA_SEM_CHAVE ? 503 : 502;
}

export function extrairJson(texto: string): unknown | null {
  const limpo = texto.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  try {
    return JSON.parse(limpo) as unknown;
  } catch {
    const inicio = limpo.indexOf("{");
    const fim = limpo.lastIndexOf("}");
    if (inicio < 0 || fim <= inicio) return null;
    try {
      return JSON.parse(limpo.slice(inicio, fim + 1)) as unknown;
    } catch {
      return null;
    }
  }
}

function registro(valor: unknown): Record<string, unknown> | null {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) return null;
  return valor as Record<string, unknown>;
}

type CallBruto = { marca: string; name: string; arguments: Record<string, unknown> };

function chamadaBruta(item: unknown): CallBruto | null {
  const data = registro(item);
  if (!data) return null;
  const name = typeof data.name === "string" ? data.name : typeof data.ferramenta === "string" ? data.ferramenta : "";
  const args = registro(data.arguments ?? data.argumentos ?? data.args);
  if (!name || !args) return null;
  const marca = typeof data.marca === "string" ? data.marca : "";
  return { marca, name, arguments: args };
}

function nucleo(bruto: unknown): Record<string, unknown> | null {
  const data = registro(bruto);
  if (!data) return null;
  if ((data.name === "play_test" || data.ferramenta === "play_test") && registro(data.arguments ?? data.argumentos)) {
    return registro(data.arguments ?? data.argumentos);
  }
  return data;
}

function casar(calls: CallBruto[], marcas: MarcaPrevia[]): CallBruto[] | null {
  if (calls.length !== marcas.length || !calls.length) return null;
  const marcadas = calls.filter((call) => call.marca).length;
  if (marcadas !== 0 && marcadas !== calls.length) return null;
  if (!marcadas) return calls;
  const usados = new Set<number>();
  const saida: CallBruto[] = [];
  for (const marca of marcas) {
    const indice = calls.findIndex((call, i) => !usados.has(i) && call.marca === marca.id);
    if (indice < 0) return null;
    usados.add(indice);
    saida.push(calls[indice]);
  }
  return saida;
}

export function propostaDaMarca(proposta: Proposta, marcaId: string): Proposta | null {
  const calls = proposta.calls.filter((call) => call.marca === marcaId);
  const mudancas = proposta.mudancas.filter((mudanca) => mudanca.marca === marcaId);
  if (!calls.length || !mudancas.length) return null;
  const ids = new Set(mudancas.map((mudanca) => mudanca.id));
  return {
    causa: proposta.causa,
    calls,
    mudancas,
    contornos: proposta.contornos.filter((contorno) => ids.has(contorno.id)),
  };
}

export function mapearRespostaMarcas(
  texto: string,
  marcas: MarcaPrevia[],
  jogo: Parameters<Aplicador>[0],
  aplicar: Aplicador,
): { ok: true; proposta: Proposta } | { ok: false; codigo: typeof IA_FALHOU; erro: string } {
  const bruto = nucleo(extrairJson(texto));
  const lista = bruto && Array.isArray(bruto.proposta) ? bruto.proposta : null;
  if (!bruto || !lista) return { ok: false, codigo: IA_FALHOU, erro: "resposta sem proposta" };
  const calls = lista.map(chamadaBruta);
  if (calls.some((call) => !call)) return { ok: false, codigo: IA_FALHOU, erro: "chamada inválida" };
  const pares = casar(calls as CallBruto[], marcas);
  if (!pares) return { ok: false, codigo: IA_FALHOU, erro: "uma chamada por alfinete" };
  const causa = typeof bruto.causa === "string" ? bruto.causa : "";
  const porMarca: Proposta[] = [];
  for (let i = 0; i < marcas.length; i += 1) {
    const marca = marcas[i];
    const call = pares[i];
    const uma = montarProposta(jogo, { causa, proposta: [{ name: call.name, arguments: call.arguments }] }, aplicar);
    if (!uma.ok) return { ok: false, codigo: IA_FALHOU, erro: uma.erro };
    if (!uma.proposta) return { ok: false, codigo: IA_FALHOU, erro: "proposta vazia" };
    const carimbada: Proposta = {
      causa: uma.proposta.causa,
      mudancas: uma.proposta.mudancas.map((mudanca) => ({ ...mudanca, marca: marca.id })),
      contornos: uma.proposta.contornos,
      calls: uma.proposta.calls.map((item) => ({ ...item, marca: marca.id })),
    };
    porMarca.push(carimbada);
  }
  const proposta: Proposta = {
    causa: porMarca[0]?.causa ?? "",
    mudancas: porMarca.flatMap((item) => item.mudancas),
    contornos: porMarca.flatMap((item) => item.contornos),
    calls: porMarca.flatMap((item) => item.calls),
  };
  return { ok: true, proposta };
}
