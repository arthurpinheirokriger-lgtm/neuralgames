import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { TEXTOS } from "../web/textos.ts";
import {
  MOTOR,
  abrirSessao,
  acaoDoAjuste,
  aplicar,
  aplicarDoJogo,
  avancarRelogio,
  comValor,
  desfazer,
  faseDoArco,
  formatarValor,
  gravarFisicaDaIa,
  lerArquivo,
  passoTecla,
  pontosDoArco,
  reconciliar,
  rotuloArco,
  salvarPadrao,
  textoFaixa,
  valoresDe,
  vidaAoMudar,
  voltarIa,
} from "./ajustes.ts";
import { emptyJogo, sanitizeJogo } from "./document.ts";
import { MARE } from "./prontos.ts";

const mapa = { celula: 32, grade: [] as string[], andares: [] as string[][] };

describe("arquivo de ajustes", () => {
  it("deriva o documento atual sem mudar pulo, gravidade, passo, ronda, vidas ou dano", () => {
    for (const jogo of [emptyJogo(), MARE]) {
      const sentido = aplicar(jogo, valoresDe(jogo));
      assert.equal(sentido.fisica.pulo, jogo.fisica.pulo);
      assert.equal(sentido.fisica.gravidade, jogo.fisica.gravidade);
      assert.equal(sentido.andar, MOTOR.andar);
      assert.equal(sentido.correr, MOTOR.correr);
      assert.equal(sentido.ronda, MOTOR.ronda);
      assert.equal(sentido.busca, MOTOR.busca);
      assert.equal(sentido.danoToque, 1);
      assert.equal(sentido.vidas, 3);
      assert.equal(sentido.tempoFase, 0);
      assert.equal(jogo.ajustes, undefined);
    }
  });

  it("guarda e relê o arquivo, e ignora um arquivo inválido", () => {
    const jogo = { ...emptyJogo(), titulo: "Sala" };
    const sessao = comValor(abrirSessao(jogo), "vidas", 5, 32, true);
    const salvo = salvarPadrao(jogo, sessao);
    const lido = sanitizeJogo(JSON.parse(JSON.stringify(salvo.jogo)));
    assert.equal(lido?.ajustes?.padrao.vidas, 5);
    assert.equal(lido?.ajustes?.ia.vidas, sessao.arquivo.ia.vidas);
    assert.equal(sanitizeJogo({ ...salvo.jogo, ajustes: { version: 2 } })?.ajustes, undefined);
    assert.equal(lerArquivo({ version: 1, ia: { vidas: 0 } }), undefined);
    const base = valoresDe(emptyJogo());
    const comVazio = { ...base, danoToque: "", tempoFase: "" };
    const lidoVazio = lerArquivo({ version: 1, ia: comVazio, padrao: comVazio });
    assert.equal(lidoVazio?.padrao.danoToque, 0);
    assert.equal(lidoVazio?.ia.tempoFase, 0);
  });

  it("a IA grava pulo e gravidade no arquivo e preserva o padrão que a pessoa já salvou", () => {
    const jogo = { ...emptyJogo(), titulo: "Sala", fisica: { gravidade: 1480, pulo: 560 } };
    const definido = gravarFisicaDaIa(jogo);
    assert.equal(definido.fisica.pulo, 560);
    assert.equal(definido.ajustes?.ia.alturaPulo, definido.ajustes?.padrao.alturaPulo);

    const pessoal = salvarPadrao(jogo, comValor(abrirSessao(jogo), "alturaPulo", 4, 32, true));
    const deNovo = gravarFisicaDaIa({ ...pessoal.jogo, fisica: { gravidade: 1480, pulo: 700 } });
    assert.equal(deNovo.ajustes?.padrao.alturaPulo, pessoal.sessao.vivo.alturaPulo);
    assert.notEqual(deNovo.ajustes?.ia.alturaPulo, deNovo.ajustes?.padrao.alturaPulo);
    assert.equal(deNovo.fisica.pulo, 700);
    const apply = readFileSync(new URL("./apply.ts", import.meta.url), "utf8");
    assert.equal(apply.includes("gravarFisicaDaIa(next)"), true);
    assert.equal(apply.includes("gravarFisicaDaIa(doc.jogo)"), true);
  });
});

describe("aplicar na prévia", () => {
  it("altura e gravidade viram o pulo do motor, e o passo escala a corrida", () => {
    const jogo = { ...emptyJogo(), titulo: "Sala", mapa };
    const vivo = { ...valoresDe(jogo), alturaPulo: 4, gravidade: 1.1, velocidade: 6 };
    const sentido = aplicar(jogo, vivo);
    const g = Math.round(1.1 * MOTOR.gravidade);
    assert.equal(sentido.fisica.gravidade, g);
    assert.equal(sentido.fisica.pulo, Math.round(Math.sqrt(2 * g * 4 * 32)));
    assert.equal(sentido.andar, 192);
    assert.ok(Math.abs(sentido.correr - 192 * (MOTOR.correr / MOTOR.andar)) < 0.001);
  });

  it("vidas e o relógio só mudam o que o arquivo pede", () => {
    const jogo = { ...emptyJogo(), titulo: "Sala", mapa };
    const sentido = aplicar(jogo, { ...valoresDe(jogo), vidas: 5, tempoFase: 45, danoToque: 2 });
    assert.equal(sentido.vidas, 5);
    assert.equal(sentido.tempoFase, 45);
    assert.equal(sentido.danoToque, 2);
    assert.equal(sentido.andar, MOTOR.andar);
    assert.equal(vidaAoMudar(3, 3, 5), 5);
    assert.equal(vidaAoMudar(2, 3, 5), 4);
    assert.equal(vidaAoMudar(0, 3, 5), 0);
    assert.equal(avancarRelogio(10, 1, 0, 0).acabou, false);
    assert.equal(avancarRelogio(0, 10, 30, 0).acabou, false);
    assert.equal(avancarRelogio(29, 2, 30, 30).acabou, true);
    assert.equal(avancarRelogio(20, 1, 15, 30).corrido, 1);
    const quase = avancarRelogio(28, 1, 30, 30);
    assert.equal(quase.acabou, false);
    assert.equal(avancarRelogio(quase.corrido, 2, 30, 30).acabou, true);
    const novaFase = avancarRelogio(0, 2, 30, 30);
    assert.equal(novaFase.corrido, 2);
    assert.equal(novaFase.acabou, false);
    for (const arquivo of ["Stage.tsx", "Stage3D.tsx"]) {
      const fonte = readFileSync(new URL(`./${arquivo}`, import.meta.url), "utf8");
      assert.match(
        fonte,
        /if \(seguido\.actors\) \{\n\s+faseRef\.current = seguido\.faseId;\n\s+actorsRef\.current = seguido\.actors;\n\s+relogioRef\.current = 0;/,
      );
    }
    const motor = readFileSync(new URL("./sim.ts", import.meta.url), "utf8");
    assert.equal(motor.includes("sensacao.andar"), true);
    assert.equal(motor.includes("sensacao.correr"), true);
    assert.equal(motor.includes("sensacao.ronda"), true);
    assert.equal(motor.includes("sensacao.danoToque"), true);
    assert.equal(motor.includes("vidasJogador"), true);
  });
});

describe("desfazer, salvar e voltar ao da IA", () => {
  it("desfaz um passo por vez, salva o padrão e volta ao que a IA fez", () => {
    const jogo = { ...emptyJogo(), titulo: "Sala", mapa };
    let sessao = abrirSessao(jogo);
    const ia = sessao.arquivo.ia.alturaPulo;
    sessao = comValor(sessao, "alturaPulo", ia + 0.4, 32, true);
    sessao = comValor(sessao, "gravidade", 1.2, 32, true);
    sessao = comValor(sessao, "velocidadeInimigo", 2.5, 32, true);
    assert.equal(textoFaixa(sessao, TEXTOS.pt.ajuste).n, 3);
    sessao = desfazer(sessao);
    assert.equal(sessao.vivo.velocidadeInimigo, sessao.arquivo.ia.velocidadeInimigo);
    assert.notEqual(sessao.vivo.gravidade, sessao.arquivo.ia.gravidade);
    sessao = desfazer(sessao);
    sessao = desfazer(sessao);
    assert.equal(sessao.historico.length, 0);
    assert.equal(sessao.vivo.alturaPulo, ia);
    assert.equal(desfazer(sessao), sessao);

    sessao = comValor(sessao, "vidas", 7, 32, true);
    const salvo = salvarPadrao(jogo, sessao);
    assert.equal(salvo.sessao.historico.length, 0);
    assert.equal(salvo.jogo.ajustes?.padrao.vidas, 7);
    assert.equal(salvo.jogo.ajustes?.ia.vidas, 3);
    assert.equal(textoFaixa(salvo.sessao, TEXTOS.pt.ajuste).n, 0);
    assert.equal(aplicarDoJogo(salvo.jogo).vidas, 7);

    const voltou = voltarIa(salvo.sessao);
    assert.equal(voltou.vivo.vidas, 3);
    assert.equal(voltou.arquivo.padrao.vidas, 7);
    assert.equal(textoFaixa(voltou, TEXTOS.pt.ajuste).titulo, "1 ajuste não salvo");
    assert.match(textoFaixa(voltou, TEXTOS.pt.ajuste).detalhe, /Vidas voltou ao que a IA fez/);
  });

  it("trocar o título do projeto abre a sessão dele e um ajuste sujo sobrevive a uma física nova", () => {
    const sala = { ...emptyJogo(), titulo: "Sala" };
    const mare = { ...MARE };
    const suja = comValor(abrirSessao(sala), "vidas", 8, 32, true);
    const outra = reconciliar(suja, sala, mare);
    assert.equal(outra.vivo.vidas, outra.arquivo.padrao.vidas);
    const mesma = reconciliar(
      suja,
      sala,
      gravarFisicaDaIa({ ...sala, fisica: { gravidade: 1480, pulo: 700 } }),
    );
    assert.equal(mesma.vivo.vidas, 8);
    assert.notEqual(mesma.arquivo.ia.alturaPulo, suja.arquivo.ia.alturaPulo);
  });
});

describe("painel", () => {
  it("fala o valor em texto, nas duas línguas, e o teclado tem passo maior e volta à IA", () => {
    const pt = TEXTOS.pt.ajuste;
    const en = TEXTOS.en.ajuste;
    assert.equal(formatarValor("alturaPulo", 3.2, pt, "pt"), "3,2 blocos");
    assert.equal(formatarValor("alturaPulo", 3.2, en, "en"), "3.2 blocks");
    assert.equal(formatarValor("gravidade", 1, pt, "pt"), "normal");
    assert.equal(formatarValor("gravidade", 1.1, pt, "pt"), "normal +10%");
    assert.equal(formatarValor("gravidade", 0.9, en, "en"), "normal −10%");
    assert.equal(formatarValor("velocidade", 6, pt, "pt"), "6,0 blocos/s");
    assert.equal(formatarValor("velocidadeInimigo", 2.5, pt, "pt"), "média → 2,5/s");
    assert.equal(formatarValor("danoToque", 1, pt, "pt"), "1 coração");
    assert.equal(formatarValor("danoToque", 0, en, "en"), "no damage");
    assert.equal(formatarValor("tempoFase", 0, pt, "pt"), "sem limite");
    assert.equal(formatarValor("vidas", 3, en, "en"), "3");
    assert.equal(rotuloArco(3.2, pt, "pt"), "altura do pulo: 3,2 blocos");
    assert.equal(
      `${pt.campos.alturaPulo}, ${formatarValor("alturaPulo", 3.2, pt, "pt")}`,
      "Altura do pulo, 3,2 blocos",
    );

    const jogo = { ...emptyJogo(), titulo: "Sala", mapa };
    const sessao = abrirSessao(jogo);
    assert.equal(
      passoTecla(sessao.vivo.alturaPulo, "alturaPulo", 1, false, sessao.vivo, 32),
      Number((sessao.vivo.alturaPulo + 0.1).toFixed(1)),
    );
    assert.equal(
      passoTecla(sessao.vivo.alturaPulo, "alturaPulo", 1, true, sessao.vivo, 32),
      Number((sessao.vivo.alturaPulo + 0.5).toFixed(1)),
    );
    assert.equal(
      passoTecla(2, "alturaPulo", 1, false, { ...sessao.vivo, alturaPulo: 2 }, 32, -1),
      1.9,
    );
    assert.deepEqual(acaoDoAjuste({ key: "ArrowRight", shiftKey: true }), {
      tipo: "passo",
      direcao: 1,
      maior: true,
    });
    assert.deepEqual(acaoDoAjuste({ key: "r" }), { tipo: "ia" });
    assert.deepEqual(acaoDoAjuste({ key: "z", ctrlKey: true }), { tipo: "desfazer" });
    assert.equal(acaoDoAjuste({ key: "ArrowLeft", altKey: true }).tipo, "ignorar");

    const suja = comValor(sessao, "alturaPulo", sessao.vivo.alturaPulo + 0.4, 32, true);
    const faixa = textoFaixa(suja, pt);
    assert.equal(faixa.titulo, "1 ajuste não salvo");
    assert.equal(faixa.detalhe, "Altura do pulo mudou desde o que a IA fez.");
    assert.equal(textoFaixa(suja, en).detalhe, "Jump height changed from what the AI did.");
    assert.equal(Object.keys(pt.campos).join(), Object.keys(en.campos).join());
    assert.notEqual(pt.frases.velocidade, pt.frases.velocidadeInimigo);
    assert.notEqual(en.frases.velocidade, en.frases.velocidadeInimigo);
  });

  it("o arco fica estático com movimento reduzido e a altura bate com o pulo", () => {
    assert.equal(faseDoArco(1.4, true), 0);
    assert.ok(Math.abs(faseDoArco(1.4, false) - 0.4) < 1e-9);
    const pontos = pontosDoArco({ x: 10, y: 80 }, 400, 800, 100, 8);
    const topo = pontos.reduce((a, b) => (a.y < b.y ? a : b));
    assert.ok(Math.abs(80 - topo.y - (400 * 400) / (2 * 800)) < 1);
    assert.ok(pontos[pontos.length - 1].x > pontos[0].x);
  });
});
