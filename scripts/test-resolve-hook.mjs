import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SEM_EXTENSAO = /^\.{1,2}\//;

export async function resolve(specifier, context, nextResolve) {
  if (SEM_EXTENSAO.test(specifier) && !/\.[a-z0-9]+$/i.test(specifier) && context.parentURL) {
    for (const ext of [".ts", ".tsx", ".js", ".mjs"]) {
      const candidato = new URL(`${specifier}${ext}`, context.parentURL);
      if (existsSync(fileURLToPath(candidato))) return nextResolve(candidato.href, context);
    }
  }
  return nextResolve(specifier, context);
}
