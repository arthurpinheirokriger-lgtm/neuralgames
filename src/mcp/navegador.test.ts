import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { emptyJogo } from "./document.ts";
import {
  abrirGuardado,
  escolherIdGuardado,
  guardarAviso,
  guardarJogo,
  lerAviso,
  listarGuardados,
  textoConfirmacao,
} from "./biblioteca-local.ts";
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

  it("guardar de novo o mesmo projeto atualiza o registro e não duplica", () => {
    const disco = memoria();
    const jogo = emptyJogo();
    jogo.titulo = "Maré";
    jogo.resumo = "primeira";
    const primeiro = guardarJogo("Maré", jogo, "", disco);
    assert.equal(escolherIdGuardado("Maré", "", []), "mare-2");
    assert.equal(primeiro.id, "mare-2");
    assert.equal(listarGuardados(disco).filter((item) => item.nome === "Maré").length, 1);

    jogo.resumo = "segunda";
    const segundo = guardarJogo("Maré", jogo, "", disco);
    assert.equal(segundo.id, primeiro.id);
    assert.equal(listarGuardados(disco).length, 1);
    assert.equal(abrirGuardado(primeiro.id, disco)?.jogo.resumo, "segunda");
    assert.ok(segundo.atualizado);
    assert.equal(Number.isNaN(Date.parse(segundo.atualizado ?? "")), false);

    const outro = emptyJogo();
    outro.titulo = "Pátio";
    const patio = guardarJogo("Pátio", outro, "", disco);
    assert.notEqual(patio.id, "patio");
    assert.notEqual(patio.id, primeiro.id);
    assert.equal(listarGuardados(disco).length, 2);
    assert.equal(listarGuardados(disco).filter((item) => item.nome === "Maré").length, 1);
  });

  it("a confirmação de guardar cita o jogo e a data", () => {
    const quando = "2026-12-06T15:00:00.000Z";
    const texto = textoConfirmacao("Maré", quando);
    assert.match(texto, /Maré guardado na biblioteca em /);
    assert.match(texto, /2026/);
    const disco = memoria();
    guardarAviso({ id: "mare-2", texto }, disco);
    assert.deepEqual(lerAviso(disco), { id: "mare-2", texto });
  });

  it("o salvar do servidor reusa o mesmo id que a biblioteca local", () => {
    const fonte = readFileSync(new URL("./projetos.server.ts", import.meta.url), "utf8");
    assert.match(fonte, /escolherIdGuardado\(nome, idPedido, existentes\)/);
    const maisNovo = escolherIdGuardado("Maré", "", [
      { id: "mare-3", nome: "Maré" },
      { id: "mare-2", nome: "Maré" },
    ]);
    assert.equal(maisNovo, "mare-3");
    assert.equal(escolherIdGuardado("Maré", "mare", [{ id: "mare-2", nome: "Maré" }]), "mare");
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

  it("busca de pack sem resultado não diz que o catálogo está vazio", () => {
    const pt = textoFerramentaPublica("assets_search", { busca: "zzzz-nenhum" });
    assert.equal(pt?.erro, false);
    assert.equal(pt?.texto, "Nenhum pack corresponde à busca.");
    const en = textoFerramentaPublica("assets_search", { busca: "zzzz-nenhum", lingua: "en" });
    assert.equal(en?.texto, "No pack matches the search.");
    const lista = textoFerramentaPublica("packs_list", { busca: "zzzz-nenhum", lingua: "en" });
    assert.equal(lista?.texto, "No pack matches the search.");
    assert.equal(textoFerramentaPublica("assets_list_packs")?.texto, "Nenhum pack no catálogo.");
    assert.equal(textoFerramentaPublica("assets_list_packs", { lingua: "en" })?.texto, "No packs in the catalog.");
  });
});
