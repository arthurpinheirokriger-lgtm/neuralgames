import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = pathToFileURL(fileURLToPath(new URL("../src/", import.meta.url)));

/** @param {string} specifier @param {{ parentURL?: string }} context @param {(specifier: string, context: unknown) => Promise<unknown>} nextResolve */
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    let rel = specifier.slice(2);
    if (!/\.(ts|tsx|js|mjs|cjs|json)$/i.test(rel)) rel += ".ts";
    return nextResolve(new URL(rel, SRC).href, context);
  }
  if (specifier.startsWith(".") && specifier.endsWith(".server") && context.parentURL) {
    return nextResolve(new URL(`${specifier}.ts`, context.parentURL).href, context);
  }
  return nextResolve(specifier, context);
}
