import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, it } from "node:test";
import { executar, execucaoLigada } from "./run.server.ts";
import { acessoDoAmbiente, guardar, responderCredencial, type Acesso } from "./porta.server.ts";
import { executarFerramentaAssets, tratarPedidosHttp, type ContextoAssets } from "./asset-packs.ts";
import { ausenteNoPublico, deployPublico, hostsPublicos, recusarAgentesPublicos, textoFerramentaPublica } from "./publico.ts";

const anterior = new Map<string, string | undefined>();
const CHAVES = ["VERCEL", "VERCEL_ENV", "VERCEL_URL", "NEURALGAMES_LOCAL", "NEURALGAMES_EXEC_ENABLED", "XAI_API_KEY"] as const;

function guardarEnv() {
  for (const chave of CHAVES) anterior.set(chave, process.env[chave]);
}

function restaurarEnv() {
  if (anterior.size === 0) return;
  for (const chave of CHAVES) {
    const valor = anterior.get(chave);
    if (valor === undefined) delete process.env[chave];
    else process.env[chave] = valor;
  }
  anterior.clear();
}

const ACESSO: Acesso = { token: "token-de-teste", hosts: ["neuralgames-abc.vercel.app"], origens: [], cors: [] };

function pedido(host: string, init: RequestInit = {}): Request {
  const headers = new Headers(init.headers);
  headers.set("host", host);
  return new Request(`http://${host}/api/mcp`, { method: init.method ?? "POST", headers, body: init.body ?? null });
}

describe("deploy público", () => {
  afterEach(() => {
    restaurarEnv();
  });

  it("sem variável da Vercel o modo público fica desligado", () => {
    guardarEnv();
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    delete process.env.VERCEL_URL;
    assert.equal(deployPublico({}), false);
    assert.equal(deployPublico({ VERCEL: "  ", VERCEL_ENV: "", VERCEL_URL: "" }), false);
    assert.equal(deployPublico({ NEURALGAMES_LOCAL: "1" }), false);
    assert.deepEqual(hostsPublicos({}), []);
    assert.equal(execucaoLigada({ NEURALGAMES_EXEC_ENABLED: "true" } as NodeJS.ProcessEnv), true);
    assert.equal(ausenteNoPublico(), null);
  });

  it("VERCEL, VERCEL_ENV ou VERCEL_URL ligam o modo público e NEURALGAMES_LOCAL não desliga", () => {
    assert.equal(deployPublico({ VERCEL: "1" }), true);
    assert.equal(deployPublico({ VERCEL: "0" }), true);
    assert.equal(deployPublico({ VERCEL_ENV: "preview" }), true);
    assert.equal(deployPublico({ VERCEL_URL: "app.vercel.app" }), true);
    assert.equal(deployPublico({ VERCEL: "1", NEURALGAMES_LOCAL: "1" }), true);
    assert.equal(deployPublico({ VERCEL_ENV: "production", NEURALGAMES_LOCAL: "1" }), true);
    assert.equal(deployPublico({ VERCEL_URL: "app.vercel.app", NEURALGAMES_LOCAL: "1" }), true);
    assert.equal(
      execucaoLigada({
        VERCEL_ENV: "production",
        NEURALGAMES_LOCAL: "1",
        NEURALGAMES_EXEC_ENABLED: "true",
      } as NodeJS.ProcessEnv),
      false,
    );
  });

  it("no deploy a execução fica desligada mesmo com a flag", async () => {
    guardarEnv();
    process.env.VERCEL = "1";
    process.env.NEURALGAMES_EXEC_ENABLED = "true";
    assert.equal(execucaoLigada(), false);
    const saida = await executar("javascript", "console.log('nao-deve-rodar')");
    assert.equal(saida.ok, false);
    assert.equal(saida.text, "execução de código desligada");
    assert.doesNotMatch(saida.text, /nao-deve-rodar/);
  });

  it("o MCP no deploy exige o token e a sessão não entra", async () => {
    guardarEnv();
    process.env.VERCEL = "1";
    const headers = new Headers();
    headers.set("content-type", "application/json");
    headers.set("origin", "https://neuralgames-abc.vercel.app");
    const semToken = await guardar(pedido("neuralgames-abc.vercel.app", { headers, body: "{}" }), () => Response.json({ ok: true }), {
      acesso: ACESSO,
      sessao: async () => true,
    });
    assert.equal(semToken.status, 401);
    const comToken = await guardar(
      pedido("neuralgames-abc.vercel.app", {
        headers: { "content-type": "application/json", origin: "https://neuralgames-abc.vercel.app", authorization: "Bearer token-de-teste" },
        body: "{}",
      }),
      () => Response.json({ ok: true }),
      { acesso: ACESSO, sessao: async () => false },
    );
    assert.equal(comToken.status, 200);
  });

  it("os hosts do deploy entram na porta e o loopback local não ganha host da Vercel", () => {
    const acesso = acessoDoAmbiente({
      VERCEL: "1",
      VERCEL_URL: "https://neuralgames-abc.vercel.app/caminho",
      NEURALGAMES_MCP_TOKEN: "token-de-teste",
    } as NodeJS.ProcessEnv);
    assert.equal(acesso.hosts.includes("neuralgames-abc.vercel.app"), true);
    assert.equal(acesso.token, "token-de-teste");
    const local = acessoDoAmbiente({ NEURALGAMES_MCP_TOKEN: "outro" } as NodeJS.ProcessEnv);
    assert.equal(local.hosts.includes("neuralgames-abc.vercel.app"), false);
  });

  it("a credencial no deploy público responde 404 e não devolve token", async () => {
    guardarEnv();
    process.env.VERCEL_URL = "neuralgames-abc.vercel.app";
    process.env.NEURALGAMES_LOCAL = "1";
    const resposta = responderCredencial(
      pedido("neuralgames-abc.vercel.app", {
        method: "GET",
        headers: { origin: "https://neuralgames-abc.vercel.app", "sec-fetch-site": "same-origin" },
      }),
      ACESSO,
    );
    assert.equal(resposta.status, 404);
    assert.equal(await resposta.text(), "");
    assert.equal(ausenteNoPublico()?.status, 404);
  });

  it("assets no deploy não leem o catálogo e a instalação responde 403", async () => {
    guardarEnv();
    const dir = await mkdtemp(join(tmpdir(), "ng-publico-"));
    try {
      const catalogo = join(dir, "catalogo.json");
      const pedidos = join(dir, "pedidos.json");
      await writeFile(catalogo, JSON.stringify({ packs: [{ id: "pack-secreto-do-ssd", nome: "secreto" }] }));
      await writeFile(pedidos, JSON.stringify({ versao: 1, pedidos: [{ id: "p1", nome: "pedido-do-ssd" }] }));
      const ctx: ContextoAssets = { catalogo, pedidos, limiteBytes: 10, projeto: "", raiz: "" };
      process.env.VERCEL = "1";
      const lista = await executarFerramentaAssets("assets_list_packs", {}, ctx);
      assert.equal(lista.ok, true);
      assert.equal(lista.texto, "Nenhum pack no catálogo.");
      assert.doesNotMatch(lista.texto, /pack-secreto-do-ssd/);
      const instala = await executarFerramentaAssets("assets_install", { id: "p1" }, ctx);
      assert.equal(instala.ok, false);
      assert.match(instala.texto, /desligada/);
      const http = await tratarPedidosHttp(new Request("http://neuralgames-abc.vercel.app/api/assets-pedidos"), ctx);
      assert.equal(http.status, 200);
      const corpo = (await http.json()) as { pedidos: unknown[] };
      assert.deepEqual(corpo.pedidos, []);
      const post = await tratarPedidosHttp(
        new Request("http://neuralgames-abc.vercel.app/api/assets-pedidos", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id: "p1", decisao: "aprovar" }),
        }),
        ctx,
      );
      assert.equal(post.status, 403);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("a equipe no deploy responde 403 e não descreve um token", async () => {
    guardarEnv();
    assert.equal(recusarAgentesPublicos(), null);
    process.env.VERCEL = "1";
    process.env.XAI_API_KEY = "chave-que-nao-pode-sair";
    const resposta = recusarAgentesPublicos();
    assert.ok(resposta);
    assert.equal(resposta?.status, 403);
    const corpo = (await resposta?.json()) as { erro?: string };
    assert.match(corpo.erro ?? "", /não chama um servidor de IA/);
    assert.doesNotMatch(corpo.erro ?? "", /chave-que-nao-pode-sair/);
    const ferramenta = textoFerramentaPublica("agentes.rodar");
    assert.equal(ferramenta?.erro, true);
    assert.match(ferramenta?.texto ?? "", /não chama um servidor de IA/);
  });
});
