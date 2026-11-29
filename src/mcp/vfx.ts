import type { Efeito } from "./document";

const SPRITE: Record<string, string> = {
  explosao: "muzzle_01.png",
  fogo: "fire_01.png",
  fumaca: "smoke_01.png",
  faisca: "spark_01.png",
  magia: "magic_01.png",
  poeira: "dirt_01.png",
  estrela: "star_01.png",
  luz: "light_01.png",
  impacto: "circle_05.png",
  cura: "twirl_01.png",
};

export const TIPOS_EFEITO = Object.keys(SPRITE);

export function spriteEfeito(tipo: string) {
  return `/repertorio/efeito/${SPRITE[tipo] ?? "flare_01.png"}`;
}

export type Grao = { x: number; y: number; z: number; tamanho: number; alpha: number };

export function graos(tipo: string, tempo: number, origem: { x: number; y: number; z: number }): Grao[] {
  const n = tipo === "chuva" ? 10 : 7;
  const saida: Grao[] = [];
  for (let i = 0; i < n; i += 1) {
    const fase = tempo * (0.8 + (i % 3) * 0.25) + i;
    const angulo = fase * 1.7 + i;
    const raio = 6 + ((fase * 18) % 28);
    const sobe = tipo === "fogo" || tipo === "fumaca" || tipo === "magia" || tipo === "cura";
    saida.push({
      x: origem.x + Math.cos(angulo) * raio,
      y: origem.y + (sobe ? -((fase * 22) % 40) : Math.sin(angulo) * raio * 0.45),
      z: origem.z + Math.sin(angulo) * raio * 0.35,
      tamanho: tipo === "explosao" ? 18 + (i % 4) * 6 : 10 + (i % 3) * 4,
      alpha: 0.35 + (Math.sin(fase * 3) + 1) * 0.25,
    });
  }
  return saida;
}

export function origemEfeito(efeito: Efeito, atores: Array<{ id: string; x: number; y: number; z?: number; w: number; h: number }>) {
  if (efeito.quem) {
    const ator = atores.find((item) => item.id === efeito.quem);
    if (ator) return { x: ator.x + ator.w / 2, y: ator.y + ator.h / 2, z: ator.z ?? efeito.z };
  }
  return { x: efeito.x, y: efeito.y, z: efeito.z };
}
