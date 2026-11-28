export type Impulso = { x: number; y: number; pulo: boolean; anim: string };

export function passoScript(fonte: string, api: Record<string, unknown>, impulso: Impulso): string | null {
  impulso.x = 0;
  impulso.y = 0;
  impulso.pulo = false;
  impulso.anim = "";
  if (!fonte.trim()) return null;
  try {
    const fn = new Function(
      "api",
      "impulso",
      `"use strict";\n${fonte}\n; if (typeof tick === "function") tick(api);`,
    );
    fn(
      {
        ...api,
        impulso: (x: number, y: number) => {
          if (Number.isFinite(x)) impulso.x += Math.max(-1, Math.min(1, x));
          if (Number.isFinite(y)) impulso.y += Math.max(-1, Math.min(1, y));
        },
        pular: () => {
          impulso.pulo = true;
        },
        animar: (nome: string) => {
          if (/^[a-z0-9-]{1,16}$/.test(nome)) impulso.anim = nome;
        },
      },
      impulso,
    );
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "erro no javascript";
  }
}

import { passoPython } from "./python";
import { passoCpp } from "./cpp";
import type { Jogo } from "./document";

export function passoCena(jogo: Jogo, api: Record<string, unknown>, impulso: Impulso): string | null {
  if (jogo.cena === "python") return passoPython(jogo.codigo.python, api, impulso);
  if (jogo.cena === "cpp") return passoCpp(jogo.codigo.cpp, api, impulso);
  return passoScript(jogo.codigo.javascript, api, impulso);
}

export function rodarJavaScript(fonte: string): { ok: boolean; text: string } {
  const linhas: string[] = [];
  try {
    const fn = new Function(
      "console",
      `"use strict";\n${fonte}\n`,
    );
    fn({
      log: (...partes: unknown[]) => linhas.push(partes.map(String).join(" ")),
    });
    return { ok: true, text: linhas.join("\n") || "javascript ok" };
  } catch (error) {
    return { ok: false, text: error instanceof Error ? error.message : "erro no javascript" };
  }
}
