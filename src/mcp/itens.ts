import type { ItemDefinido } from "./document";
import type { Actor } from "./sim";

export function codigoDoItem(item: ItemDefinido): string {
  const cond = item.evento === "usa" ? "api.tecla('KeyF')" : `api.evento('${item.evento}')`;
  return `function tick(api) {\n  // ${item.nome}: dano ${item.dano}, area ${item.area}, recarga ${item.recarga}s, efeito ${item.efeito}, evento ${item.evento}\n  if (${cond}) api.golpe('${item.id}');\n}\n`;
}

export function aplicarItens(actors: Actor[], itens: ItemDefinido[], usar: boolean, dt: number): { tipo: string; x: number; y: number }[] {
  const player = actors.find((actor) => actor.papel === "jogador" && !actor.hide);
  if (!player || !itens.length) return [];
  const faixas: { tipo: string; x: number; y: number }[] = [];
  const cx = player.x + player.w / 2;
  const cy = player.y + player.h / 2;
  for (const item of itens) {
    player.cargas[item.id] = Math.max(0, (player.cargas[item.id] ?? 0) - dt);
    const pedido = item.evento === "usa" ? usar : item.evento === "toca" || item.evento === "inimigo";
    if (!pedido || player.cargas[item.id] > 0) continue;
    let acertou = false;
    if (item.efeito === "cura") {
      player.vida = Math.min(9, player.vida + Math.max(1, Math.round(item.dano)));
      acertou = true;
      faixas.push({ tipo: item.efeito, x: cx, y: cy });
    } else {
      for (const outro of actors) {
        if (outro === player || outro.hide || outro.papel !== "inimigo") continue;
        const dx = outro.x + outro.w / 2 - cx;
        const dy = outro.y + outro.h / 2 - cy;
        if (Math.hypot(dx, dy) > item.area) continue;
        outro.vida -= item.dano;
        outro.golpe = 0.2;
        acertou = true;
        if (outro.vida <= 0) outro.hide = true;
        faixas.push({ tipo: item.efeito, x: outro.x + outro.w / 2, y: outro.y + outro.h / 2 });
      }
      if (item.evento === "usa") faixas.push({ tipo: item.efeito, x: cx + Math.cos(player.angulo) * 16, y: cy + Math.sin(player.angulo) * 16 });
    }
    if (acertou || item.evento === "usa") player.cargas[item.id] = item.recarga;
  }
  return faixas;
}
