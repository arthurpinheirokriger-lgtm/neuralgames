import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { emptyJogo } from "./document.ts";
import { TEXTOS } from "../web/textos.ts";
import {
  ARQUIVOS_CODIGO,
  BOLINHAS_MASCARA,
  HOSTS_IA_PAGA,
  PREFIXOS_CHAVE,
  PREFIXO_BEARER,
  conferirCodigo,
  type AchadoChamada,
  type AchadoChave,
  type ResultadoConferencia,
} from "./conferencia.ts";

const CORPO = "EXEMPLOFALSO1234567890ABCDWXYZ";

function chaveFalsa(prefixo: string, corpo = CORPO): string {
  return `${prefixo}${corpo}`;
}

function forma(resultado: ResultadoConferencia): string {
  return JSON.stringify(resultado);
}

function assertSemSegredo(resultado: ResultadoConferencia, segredo: string) {
  const serial = forma(resultado);
  assert.equal(serial.includes(segredo), false);
  assert.equal(serial.includes(segredo.slice(prefixoDe(segredo).length, -2)), false);
  for (const achado of resultado.chaves) {
    assert.equal(achado.mascara.includes(segredo), false);
    assert.deepEqual(Object.keys(achado).sort(), ["arquivo", "linha", "mascara", "prefixo"]);
  }
  for (const achado of resultado.chamadas) {
    assert.deepEqual(Object.keys(achado).sort(), ["arquivo", "host", "linha"]);
  }
}

function prefixoDe(segredo: string): string {
  const regra = [...PREFIXOS_CHAVE]
    .sort((a, b) => b.prefixo.length - a.prefixo.length)
    .find((item) => segredo.startsWith(item.prefixo));
  return regra?.prefixo ?? "";
}

function assertMascara(achado: AchadoChave, prefixo: string, segredo: string) {
  assert.equal(achado.prefixo, prefixo);
  assert.equal(achado.mascara.startsWith(prefixo), true);
  assert.equal(achado.mascara.endsWith(segredo.slice(-2)), true);
  assert.equal(achado.mascara.includes("•".repeat(BOLINHAS_MASCARA)), true);
  assert.equal(achado.mascara.includes("•".repeat(BOLINHAS_MASCARA + 1)), false);
}

function soJs(texto: string) {
  return conferirCodigo({ javascript: texto, python: "", cpp: "" });
}

describe("conferência antes de publicar", () => {
  it("detecta cada prefixo documentado e mascara sem guardar a chave", () => {
    for (const regra of PREFIXOS_CHAVE) {
      const corpo = `${"A".repeat(regra.minimo - 2)}9Z`;
      assert.equal(corpo.length, regra.minimo);
      const segredo = chaveFalsa(regra.prefixo, corpo);
      const resultado = soJs(`const chave = "${segredo}";\n`);
      assert.equal(resultado.chaves.length, 1);
      assert.equal(resultado.bloqueia, true);
      assert.equal(resultado.limpo, false);
      const achado = resultado.chaves[0];
      assert.ok(achado);
      assert.equal(achado.arquivo, "codigo/javascript.js");
      assert.equal(achado.linha, 1);
      assertMascara(achado, regra.prefixo, segredo);
      assertSemSegredo(resultado, segredo);
    }
  });

  it("não trata corpo curto como chave", () => {
    const curtos = [
      ["sk-ant-", 19],
      ["sk-", 23],
      ["xai-", 23],
      ["AIza", 29],
      ["gsk_", 23],
      ["hf_", 23],
    ] as const;
    for (const [prefixo, tamanho] of curtos) {
      const curto = chaveFalsa(prefixo, "B".repeat(tamanho));
      const resultado = soJs(`const chave = "${curto}";\n`);
      assert.equal(resultado.chaves.length, 0);
      assert.equal(resultado.bloqueia, false);
      assert.equal(forma(resultado).includes(curto), false);
    }
  });

  it("ignora skill, sk- embutido e Bearer sem token", () => {
    const embutido = `ask-${CORPO}`;
    const texto = [
      'const skill = "skill";',
      "function skill() { return skill; }",
      `const pedido = "${embutido}";`,
      `const meu = "my${chaveFalsa("sk-")}";`,
      'const rotulo = "Bearer";',
      'const vazio = "Bearer curto";',
      "// veja api.openai.com sem esquema",
    ].join("\n");
    const resultado = soJs(texto);
    assert.equal(resultado.limpo, true);
    assert.equal(resultado.bloqueia, false);
    assert.equal(resultado.chaves.length, 0);
    assert.equal(resultado.chamadas.length, 0);
    assertSemSegredo(resultado, chaveFalsa("sk-"));
    assert.equal(forma(resultado).includes(embutido), false);
  });

  it("mascara Bearer literal e não duplica quando o token já é chave", () => {
    const token = CORPO;
    const solto = soJs(`headers = "Bearer ${token}"\n`);
    assert.equal(solto.chaves.length, 1);
    assert.equal(solto.bloqueia, true);
    const bearer = solto.chaves[0];
    assert.ok(bearer);
    assert.equal(bearer.prefixo, PREFIXO_BEARER);
    assert.equal(bearer.mascara.startsWith("Bearer "), true);
    assert.equal(bearer.mascara.endsWith(token.slice(-2)), true);
    assert.equal(forma(solto).includes(token), false);
    assert.equal(forma(solto).includes(token.slice(0, -2)), false);

    const segredo = chaveFalsa("sk-");
    const junto = soJs(`const cabeca = "Bearer ${segredo}";\n`);
    assert.equal(junto.chaves.length, 1);
    assert.equal(junto.chaves[0]?.prefixo, "sk-");
    assert.equal(junto.bloqueia, true);
    assertSemSegredo(junto, segredo);
  });

  it("chave em comentário ainda bloqueia, porque o texto segue no arquivo", () => {
    const segredo = chaveFalsa("gsk_");
    const resultado = soJs(`// const chave = "${segredo}";\n`);
    assert.equal(resultado.bloqueia, true);
    assert.equal(resultado.limpo, false);
    assert.equal(resultado.chaves[0]?.linha, 1);
    assert.equal(resultado.chaves[0]?.prefixo, "gsk_");
    assertSemSegredo(resultado, segredo);
  });

  it("aponta arquivo e linha em python e cpp", () => {
    const segredo = chaveFalsa("xai-");
    const resultado = conferirCodigo({
      javascript: "function tick(api) {}\n",
      python: `# nota\nchave = "${segredo}"\n`,
      cpp: "void tick() {}\n",
    });
    assert.equal(resultado.chaves.length, 1);
    assert.equal(resultado.chaves[0]?.arquivo, "codigo/python.py");
    assert.equal(resultado.chaves[0]?.linha, 2);
    assert.equal(resultado.bloqueia, true);
    assertSemSegredo(resultado, segredo);
  });

  it("detecta chamada de IA paga e não bloqueia só por isso", () => {
    const texto = [
      "// https://api.openai.com/v1/chat/completions",
      'fetch("https://api.openai.com/v1/chat/completions");',
      'pedir("https://api.x.ai/v1/chat");',
      'outro("https://api.anthropic.com/v1/messages");',
      'gemini("https://generativelanguage.googleapis.com/v1beta/models");',
    ].join("\n");
    const resultado = soJs(texto);
    assert.equal(resultado.bloqueia, false);
    assert.equal(resultado.limpo, false);
    assert.equal(resultado.chaves.length, 0);
    const hosts = resultado.chamadas.map((achado: AchadoChamada) => achado.host);
    assert.deepEqual(hosts, [
      "api.openai.com",
      "api.x.ai",
      "api.anthropic.com",
      "generativelanguage.googleapis.com",
    ]);
    assert.deepEqual(
      resultado.chamadas.map((achado) => achado.linha),
      [2, 3, 4, 5],
    );
    assert.equal(forma(resultado).includes("chat/completions"), false);
  });

  it("não copia a URL quando a chave vai na query ou no usuário", () => {
    const segredo = chaveFalsa("sk-");
    const resultado = soJs(
      `fetch("https://${segredo}:segredo@api.openai.com/v1/chat?key=${segredo}");\n`,
    );
    assert.equal(resultado.bloqueia, true);
    assert.equal(resultado.chamadas.length, 1);
    assert.equal(resultado.chamadas[0]?.host, "api.openai.com");
    assertSemSegredo(resultado, segredo);
    assert.equal(forma(resultado).includes("segredo"), false);
    assert.equal(forma(resultado).includes("completions"), false);
  });

  it("ignora comentário, host estranho e nome sem esquema", () => {
    const texto = [
      "# https://api.groq.com/openai/v1/chat",
      "/* https://api.mistral.ai/v1/chat */",
      'const nota = "veja api.openai.com";',
      'fetch("https://evil.test/api.openai.com");',
      'fetch("https://api.openai.com.evil.test/v1");',
      'fetch("https://api.groq.com/openai/v1/chat");',
    ].join("\n");
    const python = conferirCodigo({ javascript: "", python: texto, cpp: "" });
    assert.equal(python.chamadas.length, 1);
    assert.equal(python.chamadas[0]?.host, "api.groq.com");
    assert.equal(python.chamadas[0]?.linha, 6);
    assert.equal(python.bloqueia, false);
  });

  it("estado limpo no código de exemplo e com documento vazio", () => {
    const exemplo = conferirCodigo(emptyJogo().codigo);
    assert.equal(exemplo.limpo, true);
    assert.equal(exemplo.bloqueia, false);
    assert.deepEqual(exemplo.chaves, []);
    assert.deepEqual(exemplo.chamadas, []);
    const vazio = conferirCodigo(null);
    assert.equal(vazio.limpo, true);
    assert.equal(vazio.bloqueia, false);
  });

  it("bloqueia só quando há chave, mesmo com chamada no mesmo jogo", () => {
    const segredo = chaveFalsa("hf_");
    const ambos = soJs(
      `const chave = "${segredo}";\nfetch("https://openrouter.ai/api/v1/chat");\n`,
    );
    assert.equal(ambos.bloqueia, true);
    assert.equal(ambos.limpo, false);
    assert.equal(ambos.chaves.length, 1);
    assert.equal(ambos.chamadas.length, 1);
    assert.equal(ambos.chamadas[0]?.host, "openrouter.ai");
    assertSemSegredo(ambos, segredo);

    const soChamada = soJs('fetch("wss://api.deepseek.com/v1");\n');
    assert.equal(soChamada.bloqueia, false);
    assert.equal(soChamada.chamadas[0]?.host, "api.deepseek.com");
  });

  it("lista os hosts pagos e os arquivos do código do documento", () => {
    for (const host of [
      "api.x.ai",
      "api.openai.com",
      "api.anthropic.com",
      "generativelanguage.googleapis.com",
    ]) {
      assert.equal(HOSTS_IA_PAGA.includes(host as (typeof HOSTS_IA_PAGA)[number]), true);
    }
    assert.deepEqual(
      ARQUIVOS_CODIGO.map((item) => item.arquivo),
      ["codigo/javascript.js", "codigo/python.py", "codigo/cpp.cpp"],
    );
    for (const prefixo of ["xai-", "sk-", "sk-ant-", "AIza", "gsk_", "hf_"]) {
      assert.equal(
        PREFIXOS_CHAVE.some((item) => item.prefixo === prefixo),
        true,
      );
    }
  });

  it("coloca a aba ao lado de Origem e mantém o status montado", () => {
    const mesa = readFileSync(new URL("./Console.tsx", import.meta.url), "utf8");
    const origem = mesa.indexOf("<OrigemPainel");
    const conferencia = mesa.indexOf("<ConferenciaPainel");
    assert.ok(origem > 0);
    assert.ok(conferencia > origem);
    const painel = readFileSync(new URL("./ConferenciaPainel.tsx", import.meta.url), "utf8");
    assert.match(painel, /role="status"/);
    assert.match(painel, /aria-live="polite"/);
    assert.equal(/\bfetch\s*\(/.test(painel), false);
    const fonte = readFileSync(new URL("./conferencia.ts", import.meta.url), "utf8");
    assert.equal(/\bfetch\s*\(/.test(fonte), false);
    assert.equal(TEXTOS.pt.conferencia.estados.bloqueia, "bloqueia");
    assert.equal(TEXTOS.pt.conferencia.estados.aviso, "aviso");
    assert.equal(TEXTOS.pt.conferencia.estados.limpo, "limpo");
    assert.equal(TEXTOS.en.conferencia.estados.bloqueia, "blocks");
    assert.equal(TEXTOS.pt.conferencia.mascaraNota.includes("2"), true);
    assert.equal(TEXTOS.en.conferencia.mascaraNota.includes("2"), true);
    const copia = JSON.stringify(TEXTOS.pt.conferencia) + JSON.stringify(TEXTOS.en.conferencia);
    assert.equal(copia.includes("COLMEIA_"), false);
    assert.equal(copia.includes("R$"), false);
    assert.equal(copia.includes("$"), false);
  });
});
