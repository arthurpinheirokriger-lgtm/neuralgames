import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { ambienteDoFilho, chavesDoFilho, executar, execucaoLigada } from "./run.server.ts";

const CHAVES = ["NEURALGAMES_EXEC_ENABLED", "XAI_API_KEY", "DATABASE_URL", "BETTER_AUTH_SECRET", "LD_PRELOAD"] as const;
const anterior = new Map<string, string | undefined>();

function guardarEnv() {
  for (const chave of CHAVES) anterior.set(chave, process.env[chave]);
}

function restaurarEnv() {
  for (const chave of CHAVES) {
    const valor = anterior.get(chave);
    if (valor === undefined) delete process.env[chave];
    else process.env[chave] = valor;
  }
}

describe("execução de código", () => {
  afterEach(() => {
    restaurarEnv();
  });

  it("fica desligada por padrão", async () => {
    guardarEnv();
    delete process.env.NEURALGAMES_EXEC_ENABLED;
    assert.equal(execucaoLigada(), false);
    const saida = await executar("javascript", "console.log('nao-deve-rodar')");
    assert.equal(saida.ok, false);
    assert.equal(saida.text, "execução de código desligada");
    assert.doesNotMatch(saida.text, /nao-deve-rodar/);
  });

  it("o processo filho não herda segredos", async () => {
    guardarEnv();
    process.env.XAI_API_KEY = "chave-nao-pode-vazar";
    process.env.DATABASE_URL = "postgres://usuario:senha@localhost/db";
    process.env.BETTER_AUTH_SECRET = "segredo-auth";
    process.env.LD_PRELOAD = "/tmp/evil.so";
    assert.deepEqual(Object.keys(ambienteDoFilho()), ["PATH"]);
    assert.equal(ambienteDoFilho().PATH, "/usr/bin:/bin");
    const chaves = await chavesDoFilho();
    assert.deepEqual(chaves, ["PATH"]);
    assert.equal(chaves.includes("XAI_API_KEY"), false);
    assert.equal(chaves.includes("DATABASE_URL"), false);
    assert.equal(chaves.includes("BETTER_AUTH_SECRET"), false);
    assert.equal(chaves.includes("LD_PRELOAD"), false);
  });

  it("com a flag, o javascript roda isolado e não vê o processo", async () => {
    guardarEnv();
    process.env.NEURALGAMES_EXEC_ENABLED = "true";
    process.env.XAI_API_KEY = "chave-nao-pode-vazar";
    process.env.DATABASE_URL = "postgres://usuario:senha@localhost/db";
    process.env.BETTER_AUTH_SECRET = "segredo-auth";
    const saida = await executar(
      "javascript",
      "console.log(typeof process === 'undefined' ? 'sem-processo' : 'tem-processo')",
    );
    assert.equal(saida.ok, true, saida.text);
    assert.match(saida.text, /sem-processo/);
    assert.doesNotMatch(saida.text, /chave-nao-pode-vazar|senha|segredo-auth/);
  });
});
