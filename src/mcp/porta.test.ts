import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { guardar, responderCredencial, type Acesso } from "./porta.server.ts";

const ACESSO: Acesso = {
  token: "token-de-teste",
  hosts: [],
  origens: [],
  cors: [],
};

function pedido(init: RequestInit & { url?: string; host?: string } = {}): Request {
  const headers = new Headers(init.headers);
  if (init.host) headers.set("host", init.host);
  return new Request(init.url ?? "http://127.0.0.1:8080/api/mcp", {
    method: init.method ?? "POST",
    headers,
    body: init.body,
  });
}

function base(extra: RequestInit & { url?: string; host?: string } = {}): Request {
  const headers = new Headers(extra.headers);
  headers.set("content-type", headers.get("content-type") ?? "application/json");
  headers.set("origin", headers.get("origin") ?? "http://127.0.0.1:8080");
  headers.set("authorization", headers.get("authorization") ?? "Bearer token-de-teste");
  return pedido({ ...extra, headers, host: extra.host ?? "127.0.0.1:8080" });
}

describe("porta do mcp", () => {
  it("sem token devolve 401", async () => {
    const headers = new Headers();
    headers.set("content-type", "application/json");
    headers.set("origin", "http://127.0.0.1:8080");
    const resposta = await guardar(pedido({ headers, host: "127.0.0.1:8080", body: "{}" }), () => Response.json({ ok: true }), {
      acesso: ACESSO,
      sessao: async () => false,
    });
    assert.equal(resposta.status, 401);
    assert.equal(resposta.headers.get("access-control-allow-origin"), null);
    const corpo = (await resposta.json()) as { erro?: string };
    assert.equal(corpo.erro, "token ausente");
  });

  it("token errado devolve 401 e não diz que o token está ausente", async () => {
    const resposta = await guardar(base({ headers: { authorization: "Bearer outro" } }), () => Response.json({ ok: true }), {
      acesso: ACESSO,
      sessao: async () => false,
    });
    assert.equal(resposta.status, 401);
    const corpo = (await resposta.json()) as { erro?: string };
    assert.equal(corpo.erro, "token inválido");
    const ingles = await guardar(
      base({ headers: { authorization: "Bearer outro", "accept-language": "en-US,en;q=0.9" } }),
      () => Response.json({ ok: true }),
      { acesso: ACESSO, sessao: async () => false },
    );
    const corpoEn = (await ingles.json()) as { erro?: string };
    assert.equal(corpoEn.erro, "invalid token");
    const headers = new Headers();
    headers.set("content-type", "application/json");
    headers.set("origin", "http://127.0.0.1:8080");
    headers.set("accept-language", "en");
    const ausente = await guardar(pedido({ headers, host: "127.0.0.1:8080", body: "{}" }), () => Response.json({ ok: true }), {
      acesso: ACESSO,
      sessao: async () => false,
    });
    const corpoAusente = (await ausente.json()) as { erro?: string };
    assert.equal(corpoAusente.erro, "missing token");
  });

  it("sessão válida entra sem bearer", async () => {
    const headers = new Headers();
    headers.set("content-type", "application/json");
    headers.set("origin", "http://127.0.0.1:8080");
    const resposta = await guardar(pedido({ headers, host: "127.0.0.1:8080", body: "{}" }), () => Response.json({ ok: true }), {
      acesso: ACESSO,
      sessao: async () => true,
    });
    assert.equal(resposta.status, 200);
  });

  it("Origin estranha devolve 403", async () => {
    const resposta = await guardar(
      base({ headers: { origin: "https://evil.example" } }),
      () => Response.json({ ok: true }),
      { acesso: ACESSO, sessao: async () => false },
    );
    assert.equal(resposta.status, 403);
    assert.equal(resposta.headers.get("access-control-allow-origin"), null);
  });

  it("Host de rebinding devolve 403", async () => {
    const resposta = await guardar(base({ host: "evil.example" }), () => Response.json({ ok: true }), {
      acesso: ACESSO,
      sessao: async () => false,
    });
    assert.equal(resposta.status, 403);
  });

  it("text/plain devolve 415 e não chama o handler", async () => {
    let chamado = false;
    const resposta = await guardar(
      base({ headers: { "content-type": "text/plain" }, body: "{}" }),
      () => {
        chamado = true;
        return Response.json({ ok: true });
      },
      { acesso: ACESSO, sessao: async () => false },
    );
    assert.equal(resposta.status, 415);
    assert.equal(chamado, false);
  });

  it("application/json com charset passa", async () => {
    const resposta = await guardar(
      base({ headers: { "content-type": "application/json; charset=utf-8" }, body: "{}" }),
      () => Response.json({ ok: true }),
      { acesso: ACESSO, sessao: async () => false },
    );
    assert.equal(resposta.status, 200);
    assert.equal(resposta.headers.get("access-control-allow-origin"), null);
  });

  it("CORS reflete só a origem da allowlist", async () => {
    const resposta = await guardar(base({ body: "{}" }), () => Response.json({ ok: true }), {
      acesso: { ...ACESSO, cors: ["http://127.0.0.1:8080"] },
      sessao: async () => false,
    });
    assert.equal(resposta.headers.get("access-control-allow-origin"), "http://127.0.0.1:8080");
    assert.notEqual(resposta.headers.get("access-control-allow-origin"), "*");
  });

  it("a credencial só sai para a mesa same-origin no loopback", async () => {
    const mesa = responderCredencial(
      pedido({
        method: "GET",
        host: "127.0.0.1:8080",
        headers: { origin: "http://127.0.0.1:8080", "sec-fetch-site": "same-origin" },
      }),
      ACESSO,
    );
    assert.equal(mesa.status, 200);
    assert.equal(mesa.headers.get("access-control-allow-origin"), null);
    const corpo = (await mesa.json()) as { token?: string };
    assert.equal(corpo.token, "token-de-teste");

    const curl = responderCredencial(pedido({ method: "GET", host: "127.0.0.1:8080" }), ACESSO);
    assert.equal(curl.status, 403);
    const navegador = responderCredencial(
      pedido({
        method: "GET",
        host: "127.0.0.1:8080",
        headers: { referer: "http://127.0.0.1:8080/assets-pedidos", "sec-fetch-site": "same-origin" },
      }),
      ACESSO,
    );
    assert.equal(navegador.status, 200);
    const refererEstranho = responderCredencial(
      pedido({
        method: "GET",
        host: "127.0.0.1:8080",
        headers: { referer: "https://evil.example/assets-pedidos", "sec-fetch-site": "same-origin" },
      }),
      ACESSO,
    );
    assert.equal(refererEstranho.status, 403);
    const cruzado = responderCredencial(
      pedido({
        method: "GET",
        host: "127.0.0.1:8080",
        headers: { origin: "http://127.0.0.1:8080", "sec-fetch-site": "cross-site" },
      }),
      ACESSO,
    );
    assert.equal(cruzado.status, 403);
    const ruim = responderCredencial(pedido({ method: "GET", host: "evil.example" }), ACESSO);
    assert.equal(ruim.status, 403);
    const negado = (await ruim.json()) as { token?: string };
    assert.equal(negado.token, undefined);
  });
});
