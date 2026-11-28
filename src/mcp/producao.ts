import { paint, uid, type Entidade, type Jogo, type PecaPrefab } from "./document";

export function fichaProducao(jogo: Jogo): string {
  const temJogador = jogo.entidades.some((entidade) => entidade.papel === "jogador");
  const temMapa = jogo.mapa.grade.length > 0 || jogo.entidades.length > 3;
  const linhas = [
    [temJogador, "jogador"],
    [Boolean(jogo.vitoria), "objetivo"],
    [temMapa, "cena"],
    [Boolean(jogo.camera), "camera"],
    [Boolean(jogo.som?.musica), "som"],
    [(jogo.luzes?.length ?? 0) > 0 || jogo.dimensao === "2d", "luz"],
    [(jogo.marcos?.length ?? 0) > 0, "checkpoint"],
    [(jogo.itens?.length ?? 0) > 0 || jogo.regras.length > 0, "regra"],
    [jogo.testes.length > 0, "teste"],
  ] as const;
  const pronto = linhas.filter((item) => item[0]).map((item) => item[1]);
  const falta = linhas.filter((item) => !item[0]).map((item) => item[1]);
  return `producao ${pronto.length}/${linhas.length} pronto: ${pronto.join(", ") || "-"} falta: ${falta.join(", ") || "nada"}`;
}

export function carimbar(pecas: PecaPrefab[], x: number, y: number, usados: Set<string>): Entidade[] {
  return pecas.map((peca) => {
    let id = uid(peca.nome);
    while (usados.has(id)) id = uid(peca.nome);
    usados.add(id);
    return {
      id,
      nome: peca.nome,
      papel: peca.papel,
      forma: "retangulo" as const,
      x: x + peca.x,
      y: y + peca.y,
      z: peca.z,
      largura: peca.largura,
      altura: peca.altura,
      profundidade: peca.altura,
      cor: paint(peca.cor || "osso"),
      asset: peca.asset,
      solido: peca.solido,
      notas: "prefab",
      rig: "" as const,
    };
  });
}
