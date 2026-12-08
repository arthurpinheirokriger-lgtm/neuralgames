/**
 * Só a presença da variável que `rodarAgentes` já lê para chamar a nuvem.
 * Não devolve o valor e não muda essa leitura.
 */
export function iaConectada(env: { XAI_API_KEY?: string } = process.env): boolean {
  return Boolean(env.XAI_API_KEY);
}
