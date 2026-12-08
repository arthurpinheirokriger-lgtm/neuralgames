import assert from "node:assert/strict";
import { register } from "node:module";
import { after, before, describe, it } from "node:test";
import { emptyJogo } from "./document.ts";
import { statusDaEquipe } from "./erros-agentes.ts";

const CHAVES = ["VERCEL", "VERCEL_ENV", "VERCEL_URL", "DATABASE_URL", "XAI_API_KEY"] as const;

describe("rede e timeout da equipe", () => {
  const antes = new Map(CHAVES.map((chave) => [chave, process.env[chave]]));
  const fetchOriginal = globalThis.fetch;
  let rodarAgentes: (typeof import("./agentes.server.ts"))["rodarAgentes"];

  before(async () => {
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    delete process.env.VERCEL_URL;
    if (!process.env.DATABASE_URL?.trim()) process.env.DATABASE_URL = "postgres://127.0.0.1:9/nao-conectado";
    process.env.XAI_API_KEY = "presente";
    await register(new URL("../../scripts/agentes-rede-resolve.mjs", import.meta.url));
    ({ rodarAgentes } = await import("./agentes.server.ts"));
  });

  after(() => {
    globalThis.fetch = fetchOriginal;
    for (const [chave, valor] of antes) {
      if (valor === undefined) delete process.env[chave];
      else process.env[chave] = valor;
    }
  });

  async function falhaCom(fetchSimulado: typeof fetch, segredo: string) {
    let chamadas = 0;
    globalThis.fetch = (async (entrada, init) => {
      chamadas += 1;
      return fetchSimulado(entrada, init);
    }) as typeof fetch;
    const resultado = await rodarAgentes("uma fase curta", ["codigo"], emptyJogo());
    assert.equal(chamadas, 1);
    assert.equal(resultado.ok, false);
    assert.equal(resultado.codigo, "ia_falhou");
    assert.equal(resultado.texto, "");
    assert.equal(resultado.agentes[0]?.codigo, "ia_falhou");
    assert.equal(resultado.agentes[0]?.texto, "");
    assert.equal(statusDaEquipe(resultado), 502);
    const cru = JSON.stringify(resultado);
    assert.equal(cru.includes(segredo), false);
    assert.equal(cru.toLowerCase().includes("grok"), false);
    assert.equal(cru.includes("presente"), false);
  }

  it("fetch que rejeita na rede devolve 502 com ia_falhou e sem a mensagem", async () => {
    const segredo = "detalhe-rede-que-nao-pode-sair";
    await falhaCom(async () => {
      throw new TypeError(`rede ${segredo}`);
    }, segredo);
  });

  it("fetch que aborta no timeout devolve 502 com ia_falhou e sem a mensagem", async () => {
    const segredo = "detalhe-timeout-que-nao-pode-sair";
    await falhaCom(async (_entrada, init) => {
      assert.ok(init?.signal);
      assert.equal(init.signal?.aborted, false);
      throw new DOMException(`timeout ${segredo}`, "TimeoutError");
    }, segredo);
  });
});
