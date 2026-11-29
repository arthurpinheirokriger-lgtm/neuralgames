import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emptyJogo } from "./document.ts";
import { guardarJogo, listarGuardados, abrirGuardado } from "./biblioteca-local.ts";
import { textoFerramentaPublica } from "./publico.ts";

function memoria() {
  const mapa = new Map<string, string>();
  return {
    getItem: (chave: string) => mapa.get(chave) ?? null,
    setItem: (chave: string, valor: string) => {
      mapa.set(chave, valor);
    },
  };
}

describe("estúdio no navegador", () => {
  it("guarda e abre o jogo sem servidor", () => {
    const disco = memoria();
    const jogo = emptyJogo();
    jogo.titulo = "Maré";
    const salvo = guardarJogo("Maré", jogo, "", disco);
    assert.notEqual(salvo.id, "mare");
    assert.equal(listarGuardados(disco).length, 1);
    assert.equal(abrirGuardado(salvo.id, disco)?.nome, "Maré");
  });

  it("lista vazia de assets e recusa instalação e IA", () => {
    const lista = textoFerramentaPublica("assets_list_packs");
    assert.equal(lista?.erro, false);
    assert.equal(lista?.texto, "Nenhum pack no catálogo.");
    const instala = textoFerramentaPublica("assets_install");
    assert.equal(instala?.erro, true);
    assert.match(instala?.texto ?? "", /desligada/);
    const agentes = textoFerramentaPublica("agentes.rodar");
    assert.equal(agentes?.erro, true);
    assert.match(agentes?.texto ?? "", /servidor de IA/);
    assert.equal(textoFerramentaPublica("jogo.definir"), null);
  });
});
