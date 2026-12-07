export function rotuloPlacar(
  vida: number,
  moedas: number,
  rotulos?: { vida: string; moedas: string },
): string {
  const vidaRotulo = rotulos?.vida ?? "vida";
  const moedasRotulo = rotulos?.moedas ?? "moedas";
  return `${vidaRotulo} ${vida}   ${moedasRotulo} ${moedas}`;
}
