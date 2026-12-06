import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { TEXTOS } from "./textos.ts";

describe("textos da página", () => {
  it("mantém o título, os quatro passos e a lista de espera", () => {
    assert.equal(TEXTOS.pt.h1, "Um estúdio onde as IAs trabalham juntas.");
    assert.equal(TEXTOS.en.h1, "A studio where AIs work together.");
    assert.deepEqual(
      TEXTOS.pt.passos.map((passo) => passo.titulo),
      ["Escolha as IAs.", "Ligue pacotes de ferramentas.", "Deixe os chats conversarem.", "Crie bots."],
    );
    assert.deepEqual(
      TEXTOS.en.passos.map((passo) => passo.titulo),
      ["Pick your AIs.", "Turn on tool packs.", "Let the chats talk.", "Build bots."],
    );
    assert.equal(TEXTOS.pt.cta, "Entre na lista de espera");
    assert.equal(TEXTOS.en.cta, "Join the waitlist");
    assert.equal(TEXTOS.pt.nota, "o NeuralGames é a primeira parte do NeuralEngine");
    assert.equal(TEXTOS.en.nota, "NeuralGames is the first part of NeuralEngine");
    assert.equal(TEXTOS.pt.baixar, "Baixar · em breve");
    assert.equal(TEXTOS.en.baixar, "Download · coming soon");
    assert.equal(TEXTOS.pt.emBreve, "em breve");
    assert.equal(TEXTOS.pt.play.testar, "Testar o conserto");
    assert.equal(TEXTOS.en.play.testar, "Test the fix");
    assert.equal(TEXTOS.pt.play.porNoJogo, "Pôr no jogo");
    assert.equal(TEXTOS.en.play.porNoJogo, "Put it in the game");
    assert.equal(TEXTOS.pt.play.tracejado.includes("tracejad"), true);
    assert.deepEqual(Object.keys(TEXTOS.pt.play), Object.keys(TEXTOS.en.play));
    const tudo = JSON.stringify(TEXTOS);
    assert.equal(tudo.includes("COLMEIA_"), false);
    assert.equal(tudo.includes("open source"), false);
    assert.equal(tudo.includes("localneuron.ai"), false);
  });

  it("no tema claro o texto de acento é #4f46c8", () => {
    const css = readFileSync(new URL("../styles/tokens.css", import.meta.url), "utf8");
    assert.match(css, /\[data-theme="light"\][\s\S]*--accent-text:\s*#4f46c8/);
    assert.match(css, /prefers-color-scheme:\s*light[\s\S]*--accent-text:\s*#4f46c8/);
  });
});