/** Faixa do placar na tela. Fica abaixo do rótulo do título, no canto esquerdo. */
export const PLACAR = { x: 8, y: 64, largura: 180, altura: 28 } as const;

/** Área ocupada pelo rótulo do jogo no topo da prévia (o título «Maré», por exemplo). */
export const FAIXA_TITULO = { x: 8, y: 8, largura: 220, altura: 44 } as const;

export function rotuloPlacar(vida: number, moedas: number): string {
  return `vida ${vida}   moedas ${moedas}`;
}

export function faixasSeparadas(
  a: { x: number; y: number; largura: number; altura: number },
  b: { x: number; y: number; largura: number; altura: number },
): boolean {
  return (
    a.x + a.largura <= b.x ||
    b.x + b.largura <= a.x ||
    a.y + a.altura <= b.y ||
    b.y + b.altura <= a.y
  );
}
