import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { TEXTOS } from "../web/textos.ts";
import { TEXTOS_EQUIPE } from "../web/textos-estudio.ts";
import { notaAposRodar } from "./aviso-agentes.ts";
import {
  CODIGOS_AGENTE,
  leituraDoStatus,
  respostaStatusIa,
  statusDaEquipe,
  textoDoCodigo,
} from "./erros-agentes.ts";
import { handleRpc } from "./rpc.ts";
import { PROTOCOLO, TOOLS } from "./schema.ts";

const PROIBIDO =
  /grok|chatgpt|claude|openai|anthropic|gemini|x\.ai|xai|gpt-|claude-|sem mandar isso para a nuvem|without sending this to the cloud/i;

function frasesDe(lingua: "pt" | "en") {
  return { ...TEXTOS[lingua].estudio, ...TEXTOS_EQUIPE[lingua] };
}

describe("código de erro da equipe", () => {
  it("503 sai do código ia_sem_chave, nunca da frase", () => {
    assert.equal(statusDaEquipe({ ok: false, codigo: "ia_sem_chave", agentes: [] }), 503);
    assert.equal(statusDaEquipe({ ok: false, codigo: "ia_falhou", agentes: [{ id: "codigo" }] }), 502);
    assert.equal(statusDaEquipe({ ok: false, codigo: "pedido_vazio", agentes: [] }), 400);
    assert.equal(statusDaEquipe({ ok: false, codigo: "agentes_vazios", agentes: [] }), 400);
    assert.equal(statusDaEquipe({ ok: false, codigo: "json_invalido", agentes: [] }), 400);
    assert.equal(statusDaEquipe({ ok: false, agentes: [] }), 400);
    assert.equal(statusDaEquipe({ ok: true, agentes: [{ id: "codigo" }] }), 200);
  });

  it("monta o texto do código em pt e en, sem nome de modelo", () => {
    for (const lingua of ["pt", "en"] as const) {
      const frases = frasesDe(lingua);
      for (const codigo of CODIGOS_AGENTE) {
        const frase = textoDoCodigo(codigo, lingua);
        assert.equal(frase.length > 0, true, codigo);
        assert.equal(PROIBIDO.test(frase), false, `${lingua} ${codigo}: ${frase}`);
        assert.equal(frase.includes("não está"), false, frase);
      }
      assert.equal(
        notaAposRodar({ status: 503, ok: false, texto: "service unavailable" }, frases),
        frases.semIa,
      );
      assert.equal(
        notaAposRodar({ status: 400, ok: false, texto: "não está disponível", codigo: "ia_sem_chave" }, frases),
        frases.semIa,
      );
      assert.equal(
        notaAposRodar({ status: 502, ok: false, texto: "upstream", codigo: "ia_falhou" }, frases),
        frases.equipeFalhou,
      );
      assert.equal(
        notaAposRodar({ status: 400, ok: false, texto: "Escreva o pedido para a equipe.", codigo: "pedido_vazio" }, frases),
        frases.pedidoAusente,
      );
      assert.equal(
        notaAposRodar({ status: 400, ok: false, texto: "JSON inválido", codigo: "json_invalido" }, frases),
        frases.jsonPedido,
      );
      assert.equal(
        notaAposRodar({ status: 400, ok: false, texto: "documento inválido", codigo: "documento_invalido" }, frases),
        frases.documentoInvalido,
      );
      assert.equal(
        notaAposRodar({ status: 400, ok: false, texto: "Escolha pelo menos um agente.", codigo: "agentes_vazios" }, frases),
        frases.agentesAusentes,
      );
    }
    assert.equal(
      notaAposRodar({ status: 400, ok: false, texto: "não está disponível" }, frasesDe("pt")),
      "não está disponível",
    );
  });

  it("a descrição da ferramenta e a leitura do status vêm dos textos", () => {
    const ferramenta = TOOLS.find((item) => item.name === "agentes.rodar");
    assert.equal(ferramenta?.description, TEXTOS_EQUIPE.pt.agentesRodar);
    assert.equal(PROIBIDO.test(TEXTOS_EQUIPE.pt.agentesRodar), false);
    assert.equal(PROIBIDO.test(TEXTOS_EQUIPE.en.agentesRodar), false);
    assert.equal(TEXTOS.pt.estudio.conectar, "Conecte ChatGPT, Claude ou Grok");
    assert.equal(TEXTOS.en.estudio.conectar, "Connect ChatGPT, Claude or Grok");
  });

  it("GET do status não guarda cache e a falha de leitura não é sem IA", async () => {
    const resposta = respostaStatusIa(false);
    assert.equal(resposta.headers.get("cache-control"), "no-store");
    assert.deepEqual(await resposta.json(), { conectada: false });
    const falha = leituraDoStatus(null);
    assert.equal(falha.leitura, "falha");
    assert.equal(falha.conectada, null);
    const http = leituraDoStatus({ ok: false });
    assert.equal(http.leitura, "falha");
    assert.equal(http.conectada, null);
    const sem = leituraDoStatus({ ok: true, conectada: false });
    assert.equal(sem.leitura, "ok");
    assert.equal(sem.conectada, false);
    const rota = readFileSync(new URL("../routes/api/agentes.ts", import.meta.url), "utf8");
    assert.match(rota, /respostaStatusIa\(iaConectada\(\)\)/);
    assert.match(rota, /linguaDoPedido\(request\.headers\.get\("accept-language"\)\)/);
    assert.match(rota, /statusDaEquipe\(resultado\)/);
    assert.match(rota, /textoDoCodigo\("json_invalido", lingua\)/);
    assert.match(rota, /textoDoCodigo\("documento_invalido", lingua\)/);
    assert.equal(rota.includes("não está"), false);
    assert.equal(rota.includes(".includes("), false);
  });
});

describe("o servidor da equipe não devolve o nome do modelo", () => {
  it("troca as frases por código e continua lendo a chave do ambiente", () => {
    const fonte = readFileSync(new URL("./agentes.server.ts", import.meta.url), "utf8");
    assert.match(fonte, /const chave = process\.env\.XAI_API_KEY;/);
    assert.match(fonte, /codigo: "ia_sem_chave"/);
    assert.match(fonte, /codigo: "ia_falhou"/);
    assert.match(fonte, /codigo: "pedido_vazio"/);
    assert.match(fonte, /codigo: "agentes_vazios"/);
    assert.equal(fonte.includes("Grok recusou"), false);
    assert.equal(fonte.includes("O Grok não está"), false);
    assert.equal(fonte.includes("não está"), false);
    const mcp = readFileSync(new URL("../routes/api/mcp.ts", import.meta.url), "utf8");
    assert.match(mcp, /textoDoCodigo\(equipe\.codigo, linguaMensagem\)/);
    assert.match(mcp, /textoDoCodigo\("json_invalido", lingua\)/);
    assert.match(mcp, /textoDoCodigo\("documento_invalido", lingua\)/);
  });
});

describe("versão única do protocolo", () => {
  it("initialize e o anúncio usam PROTOCOLO 1.2.0, sem 1.1.0 e sem Grok", () => {
    assert.equal(PROTOCOLO, "1.2.0");
    const inicio = handleRpc({ jsonrpc: "2.0", id: 1, method: "initialize" });
    const result = (inicio as { result: { serverInfo: { name: string; version: string; title: string }; instructions: string } }).result;
    assert.equal(result.serverInfo.version, PROTOCOLO);
    assert.equal(result.serverInfo.version, "1.2.0");
    assert.equal(result.serverInfo.title, "NeuralGames");
    assert.equal(result.serverInfo.name, "neuralgames-mcp");
    assert.equal(result.instructions.includes("1.1.0"), false);
    assert.equal(result.instructions.includes("Grok"), false);
    assert.equal(result.instructions.includes(`NeuralGames ${PROTOCOLO}`), true);
    assert.equal(result.instructions.includes("IA conectada"), true);
    const mcp = readFileSync(new URL("../routes/api/mcp.ts", import.meta.url), "utf8");
    assert.match(mcp, /protocol: PROTOCOLO/);
    assert.equal(mcp.includes("1.1.0"), false);
    assert.equal(mcp.includes("ao Grok"), false);
    const rpc = readFileSync(new URL("./rpc.ts", import.meta.url), "utf8");
    assert.equal(rpc.includes("1.1.0"), false);
    const readme = readFileSync(new URL("../../README.md", import.meta.url), "utf8");
    assert.equal(readme.startsWith("# NeuralGames"), true);
    assert.equal(readme.includes("neuralGAmes"), false);
  });
});
