import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");

function diretiva(csp, nome) {
  return csp
    .split(";")
    .map((parte) => parte.trim())
    .find((parte) => parte.startsWith(`${nome} `) || parte === nome);
}

describe("CSP da prévia", () => {
  it("permite new Function e não abre o Supabase no navegador", () => {
    const vercel = JSON.parse(readFileSync(join(raiz, "vercel.json"), "utf8"));
    const csp = vercel.headers
      .flatMap((bloco) => bloco.headers)
      .find((item) => item.key === "Content-Security-Policy").value;
    const previa = readFileSync(join(raiz, "src/mcp/script.ts"), "utf8");
    assert.match(previa, /new Function\s*\(/);
    const scripts = diretiva(csp, "script-src");
    assert.match(scripts, /'unsafe-eval'/);
    assert.match(scripts, /'unsafe-inline'/);
    assert.match(scripts, /https:\/\/grok\.com/);
    const conexoes = diretiva(csp, "connect-src");
    assert.match(conexoes, /'self'/);
    assert.equal(conexoes.includes("supabase"), false);
  });
});
