import type { Mapa } from "./document";
import { ladrilhos, solido, type Ladrilho } from "./mapa";
import type { Actor } from "./sim";

function livre(mapa: Mapa, cx: number, cy: number) {
  const grade = mapa.grade;
  if (!grade.length) return true;
  if (cy < 0 || cx < 0 || cy >= grade.length || cx >= (grade[0]?.length ?? 0)) return false;
  const ch = grade[cy]?.[cx] ?? "#";
  return !solido(ch) && ch !== "*";
}

function rotaAte(mapa: Mapa, ax: number, ay: number, bx: number, by: number): { x: number; y: number } {
  const cel = mapa.celula || 32;
  const sx = Math.floor(ax / cel);
  const sy = Math.floor(ay / cel);
  const gx = Math.floor(bx / cel);
  const gy = Math.floor(by / cel);
  if (!mapa.grade.length || (sx === gx && sy === gy) || Math.abs(sx - gx) + Math.abs(sy - gy) > 22) {
    return { x: bx, y: by };
  }
  const chave = (x: number, y: number) => `${x},${y}`;
  const aberto: { x: number; y: number; g: number; f: number }[] = [{ x: sx, y: sy, g: 0, f: Math.abs(gx - sx) + Math.abs(gy - sy) }];
  const veio = new Map<string, string>();
  const custo = new Map<string, number>([[chave(sx, sy), 0]]);
  const vistos = new Set<string>();
  let achou = false;
  for (let passo = 0; passo < 280 && aberto.length; passo += 1) {
    aberto.sort((a, b) => a.f - b.f);
    const atual = aberto.shift();
    if (!atual) break;
    const id = chave(atual.x, atual.y);
    if (vistos.has(id)) continue;
    vistos.add(id);
    if (atual.x === gx && atual.y === gy) {
      achou = true;
      break;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = atual.x + dx;
      const ny = atual.y + dy;
      if (!livre(mapa, nx, ny)) continue;
      const nid = chave(nx, ny);
      const g = atual.g + 1;
      if (g >= (custo.get(nid) ?? 99)) continue;
      custo.set(nid, g);
      veio.set(nid, id);
      aberto.push({ x: nx, y: ny, g, f: g + Math.abs(gx - nx) + Math.abs(gy - ny) });
    }
  }
  if (!achou) return { x: bx, y: by };
  let cursor = chave(gx, gy);
  let prev = veio.get(cursor);
  let guard = 0;
  while (prev && prev !== chave(sx, sy) && guard < 80) {
    cursor = prev;
    prev = veio.get(cursor);
    guard += 1;
  }
  if (guard >= 80) return { x: bx, y: by };
  const [tx, ty] = cursor.split(",").map(Number);
  return { x: tx * cel + cel / 2, y: ty * cel + cel / 2 };
}

function bate(actor: Actor, paredes: Ladrilho[]) {
  return paredes.some((wall) => actor.x < wall.x + wall.w && actor.x + actor.w > wall.x && actor.y < wall.y + wall.h && actor.y + actor.h > wall.y);
}

export function passoBusca(actors: Actor[], mapa: Mapa, dt: number, busca = 48) {
  const player = actors.find((actor) => actor.papel === "jogador" && !actor.hide);
  if (!player) return;
  for (const actor of actors) {
    if (actor.hide || actor.papel !== "inimigo" || !actor.notas.includes("busca")) continue;
    const alvo = rotaAte(mapa, actor.x + actor.w / 2, actor.y + actor.h / 2, player.x + player.w / 2, player.y + player.h / 2);
    const dx = alvo.x - (actor.x + actor.w / 2);
    const dy = alvo.y - (actor.y + actor.h / 2);
    const mag = Math.hypot(dx, dy) || 1;
    if (mag < 4) {
      actor.vx = 0;
      actor.vy = 0;
      continue;
    }
    actor.vx = (dx / mag) * busca;
    actor.vy = (dy / mag) * busca;
    const antesX = actor.x;
    actor.x += actor.vx * dt;
    if (bate(actor, ladrilhos(mapa, actor.x, actor.y, actor.w, actor.h))) actor.x = antesX;
    const antesY = actor.y;
    actor.y += actor.vy * dt;
    if (bate(actor, ladrilhos(mapa, actor.x, actor.y, actor.w, actor.h))) actor.y = antesY;
  }
}
