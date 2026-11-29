import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { listaAberta, tratarLista, zerarLimiteLista } from "./lista.server.ts";

const ENV = {
  SUPABASE_URL: "https://exemplo.supabase.co",
  SUPABASE_ANON_KEY: "chave-anon-de-teste",
} as NodeJS.ProcessEnv;

function pedido(email: string, extra: Record<string, unknown> = {}, ip = "203.0.113.8") {
  return new Request("http://127.0.0.1:8080/api/lista", {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": ip },
    body: JSON.stringify({ email, lang: "pt-BR", ...extra }),
  });
}

describe("lista de espera", { concurrency: false }, () => {
  afterEach(() => {
    zerarLimiteLista();
  });

  it("sem ambiente a lista diz que não está aberta", async () => {
    assert.equal(listaAberta({} as NodeJS.ProcessEnv), false);
    let chamou = false;
    const resposta = await tratarLista(pedido("pessoa@exemplo.com"), {} as NodeJS.ProcessEnv, async () => {
      chamou = true;
      return new Response(null, { status: 201 });
    });
    assert.equal(chamou, false);
    assert.equal(resposta.status, 503);
    const corpo = (await resposta.json()) as { aberto?: boolean; ok?: boolean };
    assert.equal(corpo.aberto, false);
    assert.equal(corpo.ok, undefined);
  });

  it("grava com POST e não coloca o e-mail na URL", async () => {
    let url = "";
    let metodo = "";
    let corpo = "";
    const resposta = await tratarLista(pedido("Pessoa@Exemplo.com"), ENV, async (entrada, init) => {
      url = String(entrada);
      metodo = init?.method ?? "";
      corpo = String(init?.body ?? "");
      return new Response(null, { status: 201 });
    });
    assert.equal(resposta.status, 200);
    assert.equal(metodo, "POST");
    assert.equal(url.includes("Pessoa"), false);
    assert.equal(url.includes("pessoa@exemplo.com"), false);
    assert.equal(url, "https://exemplo.supabase.co/rest/v1/neuralgames_waitlist");
    assert.match(corpo, /pessoa@exemplo.com/);
    const json = (await resposta.json()) as { ok?: boolean };
    assert.equal(json.ok, true);
    assert.equal(JSON.stringify(json).includes("pessoa@exemplo.com"), false);
  });

  it("e-mail repetido recebe a mesma resposta de quem entra agora", async () => {
    const novo = await tratarLista(pedido("pessoa@exemplo.com", {}, "203.0.113.9"), ENV, async () => new Response(null, { status: 201 }));
    const repetido = await tratarLista(
      pedido("pessoa@exemplo.com", {}, "203.0.113.10"),
      ENV,
      async () => new Response(JSON.stringify({ code: "23505" }), { status: 409, headers: { "content-type": "application/json" } }),
    );
    assert.equal(novo.status, repetido.status);
    assert.deepEqual(await novo.clone().json(), await repetido.json());
  });

  it("honeypot não grava e responde como sucesso", async () => {
    let chamou = false;
    const resposta = await tratarLista(pedido("bot@exemplo.com", { empresa: "spam" }, "203.0.113.11"), ENV, async () => {
      chamou = true;
      return new Response(null, { status: 201 });
    });
    assert.equal(chamou, false);
    assert.equal(resposta.status, 200);
    assert.equal(((await resposta.json()) as { ok?: boolean }).ok, true);
  });

  it("passa do limite sem devolver o e-mail", async () => {
    const buscar = async () => new Response(null, { status: 201 });
    for (let i = 0; i < 5; i += 1) {
      const ok = await tratarLista(pedido("pessoa@exemplo.com", {}, "203.0.113.12"), ENV, buscar);
      assert.equal(ok.status, 200);
    }
    const bloqueio = await tratarLista(pedido("pessoa@exemplo.com", {}, "203.0.113.12"), ENV, buscar);
    assert.equal(bloqueio.status, 429);
    const texto = await bloqueio.text();
    assert.equal(texto.includes("pessoa@exemplo.com"), false);
  });
});
