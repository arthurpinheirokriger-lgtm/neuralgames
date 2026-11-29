import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LISTA_ESPERA, TEXTOS } from "./textos.ts";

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
    assert.equal(TEXTOS.pt.breve, "Em breve");
    assert.equal(LISTA_ESPERA, "https://localneuron.ai/neuralgames.html");
    const tudo = JSON.stringify(TEXTOS);
    assert.equal(tudo.includes("COLMEIA_"), false);
    assert.equal(tudo.includes("open source"), false);
  });
});
