import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { TEXTOS } from "../web/textos.ts";
import { TEXTOS_EQUIPE } from "../web/textos-estudio.ts";
import { AVISO_RODAR_ID, blocoDoBotao, notaAposRodar, situacaoDoBotao } from "./aviso-agentes.ts";
import { iaConectada } from "./ia-conectada.ts";

const PROIBIDO =
  /grok|chatgpt|claude|openai|anthropic|gemini|x\.ai|xai|gpt-|claude-|sem mandar isso para a nuvem|without sending this to the cloud/i;

function canal(valor: number) {
  const s = valor / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminancia(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = canal((n >> 16) & 255);
  const g = canal((n >> 8) & 255);
  const b = canal(n & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(frente: string, fundo: string) {
  const clara = Math.max(luminancia(frente), luminancia(fundo));
  const escura = Math.min(luminancia(frente), luminancia(fundo));
  return (clara + 0.05) / (escura + 0.05);
}

const mesa = readFileSync(new URL("./Console.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const agentes = readFileSync(new URL("./agentes.server.ts", import.meta.url), "utf8");
const rota = readFileSync(new URL("../routes/api/agentes.ts", import.meta.url), "utf8");

describe("aviso de Rodar agentes", () => {
  it("com IA conectada o aviso aparece e fica ligado ao botão", () => {
    const situacao = situacaoDoBotao({ publico: false, conectada: true });
    const bloco = blocoDoBotao(situacao);
    assert.equal(situacao, "aviso");
    assert.equal(bloco.aviso, true);
    assert.equal(bloco.botao, true);
    assert.equal(bloco.semIa, false);
    assert.equal(bloco.describedBy, AVISO_RODAR_ID);
    assert.match(mesa, /\{bloco\.aviso \? \(\s*<p id=\{AVISO_RODAR_ID\}[^>]*>\s*\{frases\.avisoNuvem\}/);
    assert.match(mesa, /aria-describedby=\{AVISO_RODAR_ID\}/);
    const descrito = mesa.match(/aria-describedby=\{(\w+)\}/);
    const alvo = mesa.match(/<p id=\{(\w+)\} className="mcp-aviso-nuvem"/);
    assert.equal(descrito?.[1], alvo?.[1]);
    assert.equal(descrito?.[1], "AVISO_RODAR_ID");
  });

  it("sem IA o aviso não aparece e entra a frase Sem IA", () => {
    const bloco = blocoDoBotao(situacaoDoBotao({ publico: false, conectada: false }));
    assert.equal(bloco.aviso, false);
    assert.equal(bloco.botao, false);
    assert.equal(bloco.describedBy, null);
    assert.equal(bloco.semIa, true);
    assert.match(mesa, /\{bloco\.semIa \? <p className="mcp-aviso-nuvem">\{frases\.semIa\}<\/p>/);
    assert.equal(TEXTOS.pt.estudio.semIa, "Nenhuma IA está conectada. Conecte uma em Conectar, ou use o Ajuste fino.");
  });

  it("no site público o aviso não aparece, mesmo com IA no ambiente", () => {
    for (const conectada of [true, false, null]) {
      const situacao = situacaoDoBotao({ publico: true, conectada });
      const bloco = blocoDoBotao(situacao);
      assert.equal(situacao, "publico");
      assert.equal(bloco.aviso, false);
      assert.equal(bloco.semIa, false);
      assert.equal(bloco.botao, false);
    }
    assert.match(mesa, /situacao === "publico" \? \([\s\S]*?frases\.notaEquipeWeb/);
    assert.equal(mesa.includes("frases.avisoNuvem"), true);
    const publico = mesa.slice(mesa.indexOf('situacao === "publico"'), mesa.indexOf("bloco.aviso"));
    assert.equal(publico.includes("avisoNuvem"), false);
    assert.equal(publico.includes("semIa"), false);
  });

  it("enquanto não se sabe se há IA, o aviso e a frase Sem IA ficam de fora", () => {
    const bloco = blocoDoBotao(situacaoDoBotao({ publico: false, conectada: null }));
    assert.equal(bloco.aviso, false);
    assert.equal(bloco.semIa, false);
    assert.equal(bloco.botao, false);
    assert.equal(bloco.leitura, false);
  });

  it("falha ao ler o status não vira Sem IA", () => {
    const situacao = situacaoDoBotao({ publico: false, conectada: false, leitura: "falha" });
    const bloco = blocoDoBotao(situacao);
    assert.equal(situacao, "leitura");
    assert.equal(bloco.semIa, false);
    assert.equal(bloco.aviso, false);
    assert.equal(bloco.leitura, true);
    assert.match(mesa, /leituraDoStatus\(null\)/);
    assert.match(mesa, /\{bloco\.leitura \? <p className="mcp-aviso-nuvem">\{frasesNota\.leituraIa\}<\/p>/);
    assert.equal(mesa.includes("setConectada(false)"), false);
    assert.equal(TEXTOS_EQUIPE.pt.leituraIa, "Não deu para saber se há uma IA conectada.");
    assert.equal(TEXTOS_EQUIPE.en.leituraIa, "Couldn't tell whether an AI is connected.");
  });

  it("a frase de erro aparece quando a IA não responde", () => {
    const pt = TEXTOS.pt.estudio;
    const en = TEXTOS.en.estudio;
    assert.equal(
      notaAposRodar({ status: 0, ok: false, texto: "Grok recusou (500). detalhe" }, pt),
      pt.equipeFalhou,
    );
    assert.equal(
      notaAposRodar({ status: 502, ok: false, texto: "Grok recusou (401). detalhe" }, pt),
      pt.equipeFalhou,
    );
    assert.equal(notaAposRodar({ status: 502, ok: false, texto: "Couldn't reach Grok." }, en), en.equipeFalhou);
    assert.equal(pt.equipeFalhou, "A IA conectada não respondeu. Tente de novo ou use o Ajuste fino.");
    assert.equal(en.equipeFalhou, "The connected AI didn't respond. Try again or use Fine tuning.");
    assert.match(mesa, /notaAposRodar\(\{ status: 0, ok: false, texto: "" \}, frasesRef\.current\)/);
    assert.match(mesa, /resposta\.status === 502/);
    assert.equal(notaAposRodar({ status: 400, ok: false, texto: "Escreva o pedido para a equipe." }, pt), "Escreva o pedido para a equipe.");
  });
});

describe("textos do aviso nos dois idiomas", () => {
  it("usa o texto aprovado e o rótulo real de Conectar e de Fine tuning", () => {
    assert.equal(TEXTOS.en.nav.conectar, "Connect");
    assert.equal(TEXTOS.en.ajuste.titulo, "Fine tuning");
    assert.equal(TEXTOS.pt.nav.conectar, "Conectar");
    assert.equal(TEXTOS.pt.ajuste.titulo, "Ajuste fino");
    assert.equal(
      TEXTOS.pt.estudio.avisoNuvem,
      "Este botão envia o seu pedido e um resumo do seu jogo (até 1.200 caracteres) para a IA conectada, na nuvem. A sua chave fica neste computador. O Ajuste fino roda no seu computador.",
    );
    assert.equal(
      TEXTOS.en.estudio.avisoNuvem,
      "This button sends your request and a summary of your game (up to 1,200 characters) to the connected AI, in the cloud. Your key stays on this computer. Fine tuning runs on your computer.",
    );
    assert.equal(
      TEXTOS.en.estudio.semIa,
      `No AI is connected. Connect one in ${TEXTOS.en.nav.conectar}, or use ${TEXTOS.en.ajuste.titulo}.`,
    );
    assert.equal(
      TEXTOS.pt.estudio.semIa,
      `Nenhuma IA está conectada. Conecte uma em ${TEXTOS.pt.nav.conectar}, ou use o ${TEXTOS.pt.ajuste.titulo}.`,
    );
    const frases = [
      TEXTOS.pt.estudio.avisoNuvem,
      TEXTOS.en.estudio.avisoNuvem,
      TEXTOS.pt.estudio.equipeFalhou,
      TEXTOS.en.estudio.equipeFalhou,
      TEXTOS.pt.estudio.semIa,
      TEXTOS.en.estudio.semIa,
      ...Object.values(TEXTOS_EQUIPE.pt),
      ...Object.values(TEXTOS_EQUIPE.en),
    ];
    for (const frase of frases) {
      assert.equal(PROIBIDO.test(frase), false, frase);
    }
    assert.equal(TEXTOS.en.estudio.avisoNuvem.includes("Fine tuning"), true);
    assert.equal(TEXTOS.pt.estudio.avisoNuvem.includes("1.200"), true);
    assert.equal(TEXTOS.en.estudio.avisoNuvem.includes("1,200"), true);
  });

  it("o corte da leitura continua em 1200", () => {
    const corte = agentes.match(/leitura\(jogo\)\.slice\(0,\s*(\d+)\)/);
    assert.equal(corte?.[1], "1200");
    assert.match(agentes, /const chave = process\.env\.XAI_API_KEY;/);
  });

  it("o aviso tem contraste de pelo menos 4,5 no painel da Mesa", () => {
    assert.match(css, /\.mcp-aviso-nuvem\s*\{[^}]*color:\s*var\(--color-fg\)/);
    assert.match(css, /\.mcp-ia\{[^}]*background:var\(--color-surface\)/);
    const fg = css.match(/--color-fg:\s*(#[0-9a-fA-F]{6})/)?.[1] ?? "";
    const fundo = css.match(/--color-surface:\s*(#[0-9a-fA-F]{6})/)?.[1] ?? "";
    assert.equal(fg.toLowerCase(), "#e6edf3");
    assert.equal(fundo.toLowerCase(), "#171c21");
    assert.ok(contraste(fg, fundo) >= 4.5);
  });
});

describe("presença da IA", () => {
  it("responde só sim ou não e não devolve o valor da chave", () => {
    const segredo = "valor-que-nao-pode-sair";
    assert.equal(iaConectada({ XAI_API_KEY: segredo }), true);
    assert.equal(iaConectada({}), false);
    assert.equal(iaConectada({ XAI_API_KEY: "" }), false);
    const corpo = JSON.stringify({ conectada: iaConectada({ XAI_API_KEY: segredo }) });
    assert.equal(corpo, '{"conectada":true}');
    assert.equal(corpo.includes(segredo), false);
    assert.match(rota, /GET: async \(\{ request \}\) => \{[\s\S]*?recusarAgentesPublicos\(\)[\s\S]*?iaConectada\(\)/);
    assert.match(rota, /respostaStatusIa\(iaConectada\(\)\)/);
    assert.equal(rota.includes("não está"), false);
    assert.equal(mesa.includes("XAI_API_KEY"), false);
    assert.equal(mesa.includes("ia-conectada"), false);
  });
});
