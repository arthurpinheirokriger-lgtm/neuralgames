const ativos = new Set<string>();

export function alternarBotao(id: string) {
  if (ativos.has(id)) ativos.delete(id);
  else ativos.add(id);
}

export function botaoApertado(id: string) {
  return ativos.has(id);
}

export function chaveSave(titulo: string) {
  return `neuralgames.save.${titulo || "jogo"}`;
}

export function salvarProgresso(titulo: string, dados: { x: number; y: number; fase: string }) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(chaveSave(titulo), JSON.stringify(dados));
}

export function extrasCena(titulo: string, player: { x: number; y: number }, fase: string) {
  return {
    botao: botaoApertado,
    salvar: () => salvarProgresso(titulo, { x: player.x, y: player.y, fase }),
    carregar: () => {
      const dados = carregarProgresso(titulo);
      if (!dados) return;
      player.x = dados.x;
      player.y = dados.y;
    },
  };
}
export function carregarProgresso(titulo: string): { x: number; y: number; fase: string } | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const cru = localStorage.getItem(chaveSave(titulo));
    if (!cru) return null;
    const dados = JSON.parse(cru) as { x?: number; y?: number; fase?: string };
    if (typeof dados.x !== "number" || typeof dados.y !== "number") return null;
    return { x: dados.x, y: dados.y, fase: typeof dados.fase === "string" ? dados.fase : "" };
  } catch {
    return null;
  }
}
