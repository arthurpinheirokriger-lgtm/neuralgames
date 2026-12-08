import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { TEXTOS } from "../web/textos.ts";
import { applyTool } from "./apply.ts";
import { emptyJogo, type Jogo } from "./document.ts";
import { EXAMPLES } from "./examples.ts";
import { MARE, PATIO, PRONTOS } from "./prontos.ts";
import {
  acaoDoPainel,
  acaoQuadro,
  aplicarProposta,
  comecarTeste,
  deixarConsertar,
  enquadrar,
  estadoInicial,
  montarProposta,
  provaDoTexto,
  receberCopia,
  receberProva,
  recusarProposta,
  segundosTexto,
  testarCopia,
  textoMarcador,
  textoResumo,
  vistaPainel,
  type ProvaVista,
} from "./playtest.ts";
import { handleRpc } from "./rpc.ts";
import { resolveTool, TOOLS } from "./schema.ts";
import { provar } from "./sim.ts";

function sala(larguraChao = 140, metaY = 122): Jogo {
  let jogo = applyTool(emptyJogo(), "jogo.definir", {
    titulo: "Travessia",
    genero: "plataforma",
    dimensao: "2d",
    largura: 480,
    altura: 270,
  }).jogo;
  jogo = applyTool(jogo, "entidade.criar", {
    id: "heroi",
    nome: "Herói",
    papel: "jogador",
    x: 24,
    y: 120,
    largura: 16,
    altura: 24,
    cor: "osso",
  }).jogo;
  jogo = applyTool(jogo, "entidade.criar", {
    id: "chao",
    nome: "Chão",
    papel: "cenario",
    x: 0,
    y: 150,
    largura: larguraChao,
    altura: 20,
    solido: true,
    cor: "musgo",
  }).jogo;
  jogo = applyTool(jogo, "entidade.criar", {
    id: "meta",
    nome: "Meta",
    papel: "meta",
    x: 400,
    y: metaY,
    largura: 18,
    altura: 24,
    solido: false,
    cor: "ambar",
  }).jogo;
  return jogo;
}

const propostaChao = {
  segundos: 6,
  causa: "o chão acaba antes do vão",
  proposta: [{ name: "entidade.atualizar", arguments: { id: "chao", largura: 480 } }],
  aplicar: true,
  aprovar: true,
};

describe("play_test", () => {
  it("a linha de motor.provar continua igual e a trilha marca a queda", () => {
    const jogo = sala();
    const bruto = provar(jogo, 6);
    const ferramenta = applyTool(jogo, "motor.provar", { segundos: 6 });
    assert.equal(ferramenta.ok, true);
    assert.equal(ferramenta.text, bruto.texto);
    assert.equal(ferramenta.jogo, jogo);
    assert.match(
      ferramenta.text,
      /^prova (derrota|travado|sem_fim) frame=\d+ regra=\S+ entidade=\S+ fase=\S+ anim=\S+ · andou \d+px · tocou \S+ · jogou pulos=\d+ desvios=\d+(?: onde=-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?)?$/,
    );
    assert.equal(ferramenta.prova?.texto, bruto.texto);
    assert.ok(bruto.trilha.length > 2);
    assert.equal(bruto.trilha[0]?.frame, 1);
    assert.equal(bruto.trilha[bruto.trilha.length - 1]?.frame, bruto.frame);
    assert.ok(bruto.falha);
    assert.equal(bruto.falha?.frame, bruto.frame);
    assert.equal(JSON.stringify(jogo), JSON.stringify(ferramenta.jogo));
  });

  it("play_test devolve a prova e a proposta sem gravar, mesmo com aprovar", () => {
    const jogo = sala();
    const foto = JSON.stringify(jogo);
    const saida = applyTool(jogo, "play_test", propostaChao);
    assert.equal(saida.ok, true);
    assert.match(saida.text, /^prova /);
    assert.match(saida.text, /Nada foi gravado/);
    assert.equal(saida.jogo, jogo);
    assert.equal(JSON.stringify(saida.jogo), foto);
    assert.equal(saida.proposta?.causa, "o chão acaba antes do vão");
    assert.equal(saida.proposta?.mudancas.length, 1);
    assert.equal(saida.proposta?.mudancas[0]?.id, "chao");
    assert.equal(saida.proposta?.mudancas[0]?.campo, "largura");
    assert.equal(saida.proposta?.mudancas[0]?.antes, "140");
    assert.equal(saida.proposta?.mudancas[0]?.depois, "480");
    assert.equal(saida.proposta?.contornos.length, 1);
    assert.equal(saida.proposta?.contornos[0]?.novo, false);
    assert.equal(saida.proposta?.contornos[0]?.largura, 480);
    assert.equal(jogo.entidades.find((item) => item.id === "chao")?.largura, 140);
    assert.match(saida.text, /1 mudança\./);
    assert.equal(saida.text.includes("1 mudanças"), false);
  });

  it("uma peça nova entra só no tracejado, e ferramenta fora da lista não grava", () => {
    const jogo = sala();
    const nova = applyTool(jogo, "play_test", {
      proposta: [
        {
          name: "entidade.criar",
          arguments: { id: "chao-novo", nome: "Chão novo", papel: "cenario", x: 160, y: 150, largura: 200, altura: 20, solido: true },
        },
      ],
    });
    assert.equal(nova.ok, true);
    assert.equal(nova.proposta?.contornos.some((item) => item.id === "chao-novo" && item.novo), true);
    assert.equal(jogo.entidades.some((item) => item.id === "chao-novo"), false);
    const ruim = applyTool(jogo, "play_test", {
      proposta: [{ name: "jogo.limpar", arguments: {} }],
    });
    assert.match(ruim.text, /proposta recusada/);
    assert.equal(ruim.proposta, undefined);
    assert.equal(ruim.jogo.titulo, "Travessia");
  });

  it("testar a cópia não mexe no jogo; pôr no jogo muda e dá para desfazer a referência", () => {
    const jogo = sala(480, 122);
    const montada = montarProposta(
      sala(),
      { proposta: [{ name: "peca.mudar", arguments: { id: "meta", campo: "x", valor: 80 } }] },
      applyTool,
    );
    assert.equal(montada.ok, true);
    assert.ok(montada.ok && montada.proposta);
    const foto = JSON.stringify(jogo);
    const copia = testarCopia(jogo, montada.proposta, 6, "", applyTool);
    assert.equal(copia.ok, true);
    assert.equal(JSON.stringify(jogo), foto);
    assert.ok(copia.prova);
    const gravado = aplicarProposta(jogo, montada.proposta, applyTool);
    assert.equal(gravado.ok, true);
    assert.equal(JSON.stringify(jogo), foto);
    assert.equal(gravado.jogo.entidades.find((item) => item.id === "meta")?.x, 80);
  });

  it("o MCP lista play_test e a chamada traz a prova sem trocar o documento", () => {
    assert.equal(resolveTool("playtest"), "play_test");
    assert.equal(TOOLS.some((item) => item.name === "play_test"), true);
    const jogo = sala();
    const lista = handleRpc({ jsonrpc: "2.0", id: 1, method: "tools/list" });
    const ferramentas = (lista as { result?: { tools?: { name: string }[] } }).result?.tools ?? [];
    assert.equal(ferramentas.some((item) => item.name === "play_test"), true);
    const resposta = handleRpc({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "play_test", arguments: propostaChao, jogo },
    });
    const result = (resposta as { result?: { content?: { text?: string }[]; structuredContent?: { jogo?: Jogo; prova?: { resultado?: string; trilha?: unknown[] }; proposta?: { mudancas?: unknown[] } }; isError?: boolean } }).result;
    assert.equal(result?.isError, false);
    assert.match(result?.content?.[0]?.text ?? "", /Nada foi gravado/);
    assert.equal(typeof result?.structuredContent?.prova?.resultado, "string");
    assert.ok((result?.structuredContent?.prova?.trilha?.length ?? 0) > 0);
    assert.equal(result?.structuredContent?.proposta?.mudancas?.length, 1);
    assert.equal(result?.structuredContent?.jogo?.entidades?.find((item) => item.id === "chao")?.largura, 140);
  });

  it("fase ausente não grava e o texto antigo ainda vira prova", () => {
    const jogo = sala();
    const saida = applyTool(jogo, "play_test", { fase: "nao-existe" });
    assert.equal(saida.ok, false);
    assert.equal(saida.text, "fase não encontrada");
    assert.equal(saida.jogo, jogo);
    const lida = provaDoTexto(
      "prova derrota frame=65 regra=padrao entidade=jogador fase=fase-1 anim=cai · andou 275px · tocou nada · jogou pulos=1 desvios=0",
    );
    assert.equal(lida?.resultado, "derrota");
    assert.equal(lida?.frame, 65);
    assert.equal(lida?.segundos, 65 / 60);
    assert.equal(lida?.anim, "cai");
    assert.deepEqual(lida?.tocou, []);
    assert.equal(segundosTexto(65 / 60, "pt"), "1,08");
    assert.equal(segundosTexto(65 / 60, "en"), "1.08");
  });
});

describe("estado da prévia", () => {
  it("passa de vazio a falha, proposta, cópia e recusa sem gravar", () => {
    const jogo = sala();
    const rodada = applyTool(jogo, "play_test", propostaChao);
    let estado = comecarTeste(estadoInicial(), 6);
    assert.equal(estado.fase, "rodando");
    estado = receberProva(estado, { ok: true, text: rodada.text, prova: rodada.prova, proposta: rodada.proposta });
    assert.equal(estado.fase, "resultado");
    assert.equal(estado.proposta?.contornos[0]?.largura, 480);
    const aberto = deixarConsertar(estado);
    assert.equal(aberto.copiar, null);
    assert.equal(aberto.estado.fase, "proposta");
    const vista = vistaPainel(aberto.estado, TEXTOS.pt.play, "pt", jogo);
    assert.equal(vista.anuncio.includes("Nada foi gravado"), true);
    assert.equal(vista.tom, "aviso");
    const copia = testarCopia(jogo, aberto.estado.proposta!, 6, "", applyTool);
    assert.ok(copia.prova);
    estado = receberCopia(aberto.estado, copia.prova!);
    assert.equal(estado.fase, "copia");
    assert.equal(jogo.entidades.find((item) => item.id === "chao")?.largura, 140);
    const aviso = vistaPainel(estado, TEXTOS.en.play, "en", jogo);
    assert.match(aviso.anuncio, /copy|game did not change|has not changed/i);
    estado = recusarProposta(estado);
    assert.equal(estado.fase, "resultado");
    assert.equal(estado.proposta, null);
    assert.equal(estado.copia, null);
  });

  it("sem proposta, deixar consertar só devolve a linha", () => {
    const jogo = sala();
    const rodada = applyTool(jogo, "play_test", { segundos: 6 });
    const estado = receberProva(comecarTeste(estadoInicial(), 6), {
      ok: true,
      text: rodada.text,
      prova: rodada.prova,
      proposta: null,
    });
    const passo = deixarConsertar(estado);
    assert.equal(passo.estado.fase, "resultado");
    assert.equal(passo.copiar, rodada.text);
    const erro = receberProva(estado, { ok: false, text: "fase não encontrada" });
    assert.equal(erro.fase, "erro");
    assert.equal(vistaPainel(erro, TEXTOS.pt.play, "pt", jogo).anuncio.includes("fase não encontrada"), true);
    const vazio = vistaPainel(estadoInicial(), TEXTOS.pt.play, "pt", jogo);
    assert.equal(vazio.anuncio, TEXTOS.pt.play.liveVazio);
  });

  it("o trilho anda um quadro, um segundo, e F vai até a falha", () => {
    assert.deepEqual(acaoQuadro(10, 120, "ArrowRight", false, 65), { tipo: "quadro", quadro: 11 });
    assert.deepEqual(acaoQuadro(10, 120, "ArrowLeft", true, 65), { tipo: "quadro", quadro: 0 });
    assert.deepEqual(acaoQuadro(10, 120, "ArrowRight", true, 65), { tipo: "quadro", quadro: 70 });
    assert.deepEqual(acaoQuadro(10, 120, "Home", false, 65), { tipo: "quadro", quadro: 0 });
    assert.deepEqual(acaoQuadro(10, 120, "End", false, 65), { tipo: "quadro", quadro: 120 });
    assert.deepEqual(acaoQuadro(10, 120, "f", false, 65), { tipo: "quadro", quadro: 65 });
    assert.deepEqual(acaoQuadro(10, 120, " ", false, 65), { tipo: "alternar" });
    assert.deepEqual(acaoQuadro(10, 120, "KeyD", false, 65), { tipo: "ignorar" });
    const caixa = enquadrar(480, 270, 960, 540);
    assert.equal(caixa.zoom, 2);
    assert.deepEqual(caixa.ponto(100, 50), { x: 200, y: 100 });
  });

  it("Enter no painel da proposta não dispara o conserto", () => {
    assert.equal(acaoDoPainel("proposta", "Enter"), "ignorar");
    assert.equal(acaoDoPainel("copia", "Enter"), "ignorar");
    assert.equal(acaoDoPainel("resultado", "Enter"), "ignorar");
    assert.equal(acaoDoPainel("proposta", "Escape"), "recusar");
    assert.equal(acaoDoPainel("copia", "Escape"), "recusar");
  });

  it("o resumo trata singular e plural, e o marcador só diz caiu na queda", () => {
    assert.equal(textoResumo(1, 1, TEXTOS.pt.play).startsWith("É 1 mudança em 1 peça."), true);
    assert.equal(textoResumo(1, 3, TEXTOS.pt.play).startsWith("É 1 mudança em 3 peças."), true);
    assert.equal(textoResumo(4, 1, TEXTOS.pt.play).startsWith("São 4 mudanças em 1 peça."), true);
    assert.equal(textoResumo(2, 2, TEXTOS.pt.play).startsWith("São 2 mudanças em 2 peças."), true);
    assert.equal(textoResumo(1, 1, TEXTOS.en.play).startsWith("1 change to 1 piece."), true);
    assert.equal(textoResumo(1, 3, TEXTOS.en.play).startsWith("1 change to 3 pieces."), true);
    assert.equal(textoResumo(4, 1, TEXTOS.en.play).startsWith("4 changes to 1 piece."), true);
    assert.equal(textoResumo(2, 2, TEXTOS.en.play).startsWith("2 changes to 2 pieces."), true);
    const jogo = sala();
    const base = provaDoTexto(
      "prova derrota frame=65 regra=padrao entidade=heroi fase=- anim=cai · andou 10px · tocou nada · jogou pulos=1 desvios=0",
    );
    assert.ok(base);
    const comFalha = (parcial: Partial<ProvaVista>): ProvaVista => ({ ...base, falha: { x: 1, y: 2, frame: 65 }, ...parcial });
    assert.equal(textoMarcador(comFalha({}), jogo, TEXTOS.pt.play, "pt").startsWith("Caiu aqui"), true);
    assert.equal(textoMarcador(comFalha({ resultado: "travado", anim: "parado" }), jogo, TEXTOS.pt.play, "pt").startsWith("Falhou aqui"), true);
    assert.equal(textoMarcador(comFalha({ resultado: "sem_fim", anim: "anda" }), jogo, TEXTOS.pt.play, "pt").startsWith("Falhou aqui"), true);
    const comInimigo = applyTool(jogo, "entidade.criar", {
      id: "morcego",
      nome: "Morcego",
      papel: "inimigo",
      x: 80,
      y: 120,
      largura: 16,
      altura: 16,
    }).jogo;
    assert.equal(
      textoMarcador(comFalha({ anim: "ferido", tocou: ["morcego"], entidade: "morcego" }), comInimigo, TEXTOS.pt.play, "pt").startsWith("Falhou aqui"),
      true,
    );
    const rodando = vistaPainel(comecarTeste(estadoInicial(), 6, "pessoa"), TEXTOS.pt.play, "pt", jogo);
    assert.equal(rodando.corpo.includes("A IA chamou"), false);
    const daIa = vistaPainel(comecarTeste(estadoInicial(), 6, "ia"), TEXTOS.pt.play, "pt", jogo);
    assert.equal(daIa.corpo.includes("A IA chamou play_test"), true);
  });

  it("o texto de travado não diz que ele andou", () => {
    const jogo = sala();
    const prova = provaDoTexto(
      "prova travado frame=40 regra=nenhuma entidade=heroi fase=- anim=parado · andou 2px · tocou nada · jogou pulos=0 desvios=0",
    );
    assert.ok(prova);
    const estado = { ...estadoInicial(), fase: "resultado" as const, prova };
    const pt = vistaPainel(estado, TEXTOS.pt.play, "pt", jogo);
    assert.equal(pt.corpo.includes("andou"), false);
    assert.match(pt.corpo, /não pulou/);
    assert.match(pt.corpo, /quase não saiu do lugar/);
    const en = vistaPainel(estado, TEXTOS.en.play, "en", jogo);
    assert.equal(en.corpo.includes("it moved,"), false);
    assert.match(en.corpo, /did not jump/);
    assert.match(en.corpo, /barely moved/);
  });
});

describe("tabela do conserto", () => {
  it("mostra cada campo gravado e recusa chave que a tabela não exibe", () => {
    const jogo = sala();
    const foto = JSON.stringify(jogo);
    const saida = applyTool(jogo, "play_test", {
      proposta: [
        {
          name: "entidade.atualizar",
          arguments: { id: "chao", forma: "circulo", profundidade: 40, asset: "nenhum", notas: "vão", largura: 480 },
        },
        {
          name: "entidade.criar",
          arguments: {
            id: "ponte",
            nome: "Ponte",
            papel: "cenario",
            x: 200,
            y: 150,
            z: 4,
            largura: 80,
            altura: 16,
            forma: "capsula",
            cor: "ambar",
            solido: true,
            notas: "nova",
          },
        },
      ],
    });
    assert.equal(saida.ok, true);
    assert.ok(saida.proposta);
    const campos = (id: string) => saida.proposta?.mudancas.filter((item) => item.id === id).map((item) => item.campo) ?? [];
    for (const campo of ["forma", "profundidade", "asset", "notas", "largura"]) {
      assert.equal(campos("chao").includes(campo), true, campo);
    }
    for (const campo of ["cor", "solido", "z", "forma", "notas", "profundidade", "asset"]) {
      assert.equal(campos("ponte").includes(campo), true, campo);
    }
    assert.equal(JSON.stringify(jogo), foto);
    const oculta = applyTool(jogo, "play_test", {
      proposta: [{ name: "entidade.atualizar", arguments: { id: "chao", largura: 200, oculto: 1 } }],
    });
    assert.equal(oculta.proposta, undefined);
    assert.match(oculta.text, /oculto/);
    assert.equal(jogo.entidades.find((item) => item.id === "chao")?.largura, 140);
    const adulterada = {
      ...saida.proposta,
      calls: [...saida.proposta.calls, { name: "entidade.atualizar", arguments: { id: "meta", y: 10 } }],
    };
    const gravado = aplicarProposta(jogo, adulterada, applyTool);
    assert.equal(gravado.ok, false);
    assert.equal(gravado.jogo, jogo);
    assert.equal(jogo.entidades.find((item) => item.id === "meta")?.y, 122);
    const descricao = TOOLS.find((item) => item.name === "play_test")?.description ?? "";
    assert.equal(descricao.includes("fica pendente"), false);
    assert.equal(descricao.includes("sem ficar guardada"), true);
    const inicio = handleRpc({ jsonrpc: "2.0", id: 7, method: "initialize" });
    const instrucoes = (inicio as { result?: { instructions?: string } }).result?.instructions ?? "";
    assert.equal(instrucoes.includes("fica pendente"), false);
    assert.equal(instrucoes.includes("nem fica guardada"), true);
  });

  it("entidade.criar sem id carimba o id gerado e passa por testar e pôr no jogo", () => {
    const jogo = sala();
    const foto = JSON.stringify(jogo);
    const saida = applyTool(jogo, "play_test", {
      proposta: [{ name: "entidade.criar", arguments: { nome: "Ponte" } }],
    });
    assert.equal(saida.ok, true);
    assert.ok(saida.proposta);
    const id = saida.proposta.calls[0]?.arguments.id;
    assert.equal(typeof id, "string");
    assert.equal(String(id).startsWith("ponte-"), true);
    assert.equal(saida.proposta.mudancas.every((item) => item.id === id), true);
    assert.equal(JSON.stringify(jogo), foto);
    const copia = testarCopia(jogo, saida.proposta, 6, "", applyTool);
    assert.equal(copia.ok, true, copia.text);
    assert.ok(copia.prova);
    assert.equal(JSON.stringify(jogo), foto);
    const gravado = aplicarProposta(jogo, saida.proposta, applyTool);
    assert.equal(gravado.ok, true, gravado.text);
    assert.equal(JSON.stringify(jogo), foto);
    assert.equal(gravado.jogo.entidades.some((item) => item.id === id && item.nome === "Ponte"), true);
    const proposta = saida.proposta;
    const anuncio = (n: number, lingua: "pt" | "en") =>
      vistaPainel(
        { ...estadoInicial(), fase: "proposta", prova: saida.prova ?? null, proposta: { ...proposta, mudancas: proposta.mudancas.slice(0, n) } },
        TEXTOS[lingua].play,
        lingua,
        jogo,
      ).anuncio;
    assert.match(anuncio(1, "pt"), /1 mudança\./);
    assert.equal(anuncio(1, "pt").includes("1 mudanças"), false);
    assert.match(anuncio(2, "pt"), /2 mudanças/);
    assert.match(anuncio(1, "en"), /1 change\./);
    assert.equal(anuncio(1, "en").includes("1 changes"), false);
  });

  it("play_test recusa entidade.criar de um id que já existe", () => {
    const jogo = sala();
    const foto = JSON.stringify(jogo);
    const saida = applyTool(jogo, "play_test", {
      proposta: [{ name: "entidade.criar", arguments: { id: "chao", nome: "Outro chão", x: 8, largura: 200 } }],
    });
    assert.equal(saida.ok, true);
    assert.equal(saida.proposta, undefined);
    assert.match(saida.text, /proposta recusada: id já existe: chao/);
    assert.match(saida.text, /Nada foi gravado/);
    assert.equal(JSON.stringify(jogo), foto);
    assert.equal(jogo.entidades.find((item) => item.id === "chao")?.largura, 140);
  });

  it("play_test recusa lote na proposta", () => {
    const jogo = sala();
    const foto = JSON.stringify(jogo);
    const saida = applyTool(jogo, "play_test", {
      proposta: [
        {
          name: "lote",
          arguments: { calls: [{ name: "entidade.atualizar", arguments: { id: "chao", largura: 400 } }] },
        },
      ],
    });
    assert.equal(saida.ok, true);
    assert.equal(saida.proposta, undefined);
    assert.match(saida.text, /proposta recusada: lote não entra no conserto/);
    assert.match(saida.text, /Nada foi gravado/);
    assert.equal(JSON.stringify(jogo), foto);
    assert.equal(jogo.entidades.find((item) => item.id === "chao")?.largura, 140);
  });
});

function aventura(comInimigo: boolean): Jogo {
  let jogo = applyTool(emptyJogo(), "jogo.definir", {
    titulo: "Trilha",
    genero: "aventura",
    dimensao: "2d",
    largura: 640,
    altura: 360,
    vitoria: "Chegar à meta.",
  }).jogo;
  jogo = applyTool(jogo, "entidade.criar", {
    id: "heroi",
    nome: "Herói",
    papel: "jogador",
    x: 40,
    y: 160,
    largura: 20,
    altura: 20,
  }).jogo;
  jogo = applyTool(jogo, "entidade.criar", {
    id: "meta",
    nome: "Meta",
    papel: "meta",
    x: comInimigo ? 560 : 120,
    y: 160,
    largura: 20,
    altura: 20,
    solido: false,
  }).jogo;
  if (comInimigo) {
    jogo = applyTool(jogo, "entidade.criar", {
      id: "bicho",
      nome: "Bicho",
      papel: "inimigo",
      x: 220,
      y: 150,
      largura: 36,
      altura: 36,
    }).jogo;
  }
  return jogo;
}

describe("correções das ferramentas", () => {
  it("regra.criar recusa condição inválida e ela não desliga a vitória", () => {
    const jogo = aventura(false);
    const recusa = applyTool(jogo, "regra.criar", { id: "nunca", quando: "quando o sol se põe", entao: "vitoria" });
    assert.equal(recusa.ok, false);
    assert.match(recusa.text, /condição não entendida/);
    assert.equal(recusa.text.includes("gravada"), true);
    assert.equal(recusa.jogo.regras.length, 0);
    const efeito = applyTool(jogo, "regra.criar", { id: "fecha", quando: "toca meta", entao: "o puzzle fecha" });
    assert.equal(efeito.ok, false);
    assert.match(efeito.text, /efeito não entendido/);
    const boa = applyTool(jogo, "regra.criar", { id: "vencer", quando: "o jogador toca a meta", entao: "a fase termina" });
    assert.equal(boa.ok, true);
    const sujo = {
      ...jogo,
      regras: [{ id: "nunca", nome: "Nunca", quando: "quando o sol se põe", entao: "vitoria" }],
    };
    const prova = applyTool(sujo, "motor.provar", { segundos: 3 });
    assert.equal(prova.ok, true);
    assert.equal(prova.prova?.resultado, "vitoria");
    assert.equal(prova.prova?.regra, "padrao");
    const valido = applyTool(sujo, "jogo.validar", {});
    assert.equal(valido.ok, false);
    assert.match(valido.text, /Regra nunca: condição não entendida/);
    const semVitoria = {
      ...jogo,
      regras: [{ id: "morte", nome: "Morte", quando: "toca inimigo", entao: "derrota" }],
      entidades: [
        ...jogo.entidades,
        {
          ...jogo.entidades[0],
          id: "bicho",
          nome: "Bicho",
          papel: "inimigo" as const,
          x: 300,
          y: 160,
        },
      ],
    };
    const aviso = applyTool(semVitoria, "jogo.validar", {});
    assert.equal(aviso.ok, false);
    assert.match(aviso.text, /Nenhuma vitória possível/);
  });

  it("play_test recusa segundos zero, negativo, não numérico e acima de 12", () => {
    const jogo = sala();
    for (const segundos of [-1, 0, "abc", null, 12.01, 99]) {
      const saida = applyTool(jogo, "play_test", { segundos });
      assert.equal(saida.ok, false, String(segundos));
      assert.match(saida.text, /segundos inválido/);
      assert.equal(saida.text.includes("12"), true);
      const motor = applyTool(jogo, "motor.provar", { segundos });
      assert.equal(motor.ok, false);
    }
    const noTeto = applyTool(jogo, "play_test", { segundos: 12 });
    assert.equal(noTeto.ok, true);
    const curto = applyTool(jogo, "motor.provar", { segundos: 1 });
    assert.equal(curto.ok, true);
    assert.ok((curto.prova?.frame ?? 99) <= 60);
  });

  it("o jogador toca a bandeira avisa e não desliga a vitória", () => {
    const jogo = aventura(false);
    const criado = applyTool(jogo, "regra.criar", {
      id: "bandeira",
      quando: "o jogador toca a bandeira",
      entao: "vitoria",
    });
    assert.equal(criado.ok, true);
    assert.match(criado.text, /aviso: a peça citada não está na cena/);
    assert.equal(criado.jogo.regras[0]?.quando, "o jogador toca a bandeira");
    assert.equal(criado.jogo.regras[0]?.entao, "vitoria");
    const prova = applyTool(criado.jogo, "motor.provar", { segundos: 4 });
    assert.equal(prova.prova?.resultado, "vitoria");
    assert.equal(prova.prova?.regra, "padrao");
    const valido = applyTool(criado.jogo, "jogo.validar", {});
    assert.equal(valido.ok, true);
    assert.match(valido.text, /aviso: Regra bandeira não dispara/);
    const lote = applyTool(jogo, "lote", {
      calls: [
        { name: "regra.criar", arguments: { id: "bandeira", quando: "o jogador toca a bandeira", entao: "vitoria" } },
        { name: "entidade.criar", arguments: { id: "bandeira", nome: "Bandeira", papel: "meta", x: 200, y: 160, largura: 20, altura: 20, solido: false } },
      ],
    });
    assert.equal(lote.ok, true);
    assert.equal(lote.jogo.regras.length, 1);
    assert.equal(lote.jogo.entidades.some((item) => item.id === "bandeira"), true);
  });

  it("lote sobre o jogo aberto atualiza o id que já existe e segue", () => {
    const exemplo = EXAMPLES.find((item) => item.id === "plataforma");
    assert.ok(exemplo);
    const primeiro = applyTool(emptyJogo(), "lote", exemplo.arguments);
    assert.equal(primeiro.ok, true);
    const repetido = applyTool(primeiro.jogo, "lote", exemplo.arguments);
    assert.equal(repetido.ok, true);
    assert.equal(repetido.text.includes("id já existe"), false);
    assert.match(repetido.text, /entidade jogador atualizada/);
    assert.equal(repetido.jogo.entidades.filter((item) => item.id === "jogador").length, 1);
    assert.equal(repetido.jogo.entidades.find((item) => item.id === "jogador")?.x, 36);

    const sobreMare = applyTool(MARE, "lote", exemplo.arguments);
    assert.equal(sobreMare.ok, true);
    assert.match(sobreMare.text, /entidade jogador atualizada/);
    assert.equal(sobreMare.jogo.entidades.filter((item) => item.id === "jogador").length, 1);
    assert.equal(sobreMare.jogo.entidades.find((item) => item.id === "jogador")?.nome, "Jogador");
    assert.equal(sobreMare.jogo.entidades.some((item) => item.id === "item-10-3"), true);
    assert.equal(sobreMare.jogo.entidades.some((item) => item.id === "meta"), true);

    const direto = applyTool(primeiro.jogo, "entidade.criar", {
      id: "jogador",
      nome: "Outro",
      papel: "jogador",
    });
    assert.equal(direto.ok, false);
    assert.equal(direto.text, "id já existe: jogador");
    assert.equal(direto.jogo.entidades.find((item) => item.id === "jogador")?.nome, "Jogador");

    const invalido = applyTool(primeiro.jogo, "lote", {
      calls: [{ name: "entidade.criar", arguments: { id: "jogador", nome: "X", forma: "triangulo" } }],
    });
    assert.equal(invalido.ok, false);
    assert.match(invalido.text, /forma inválida/);
    assert.equal(invalido.jogo.entidades.find((item) => item.id === "jogador")?.nome, "Jogador");
  });

  it("no teto de 1200, o lote ainda atualiza a peça que já existe", () => {
    const base = sala();
    const modelo = base.entidades.find((item) => item.id === "chao");
    if (!modelo) throw new Error("chão ausente");
    const cheio: Jogo = {
      ...base,
      entidades: Array.from({ length: 1200 }, (_, indice) => ({
        ...modelo,
        id: indice === 0 ? "chao" : `lotado-${indice}`,
        nome: indice === 0 ? "Chão" : `Peça ${indice}`,
      })),
    };
    const novo = applyTool(cheio, "lote", {
      calls: [{ name: "entidade.criar", arguments: { id: "nova", nome: "Nova", papel: "decoracao" } }],
    });
    assert.equal(novo.ok, false);
    assert.match(novo.text, /limite de 1200 entidades/);
    assert.equal(novo.jogo.entidades.length, 1200);
    assert.equal(novo.jogo.entidades.some((item) => item.id === "nova"), false);

    const atualizado = applyTool(cheio, "lote", {
      calls: [{ name: "entidade.criar", arguments: { id: "chao", nome: "Chão largo", x: 40, largura: 80 } }],
    });
    assert.equal(atualizado.ok, true, atualizado.text);
    assert.match(atualizado.text, /entidade chao atualizada/);
    assert.equal(atualizado.jogo.entidades.length, 1200);
    assert.equal(atualizado.jogo.entidades.find((item) => item.id === "chao")?.nome, "Chão largo");
    assert.equal(atualizado.jogo.entidades.find((item) => item.id === "chao")?.x, 40);
    assert.equal(atualizado.jogo.entidades.find((item) => item.id === "chao")?.largura, 80);
    assert.equal(cheio.entidades.find((item) => item.id === "chao")?.nome, "Chão");

    const direto = applyTool(cheio, "entidade.criar", { id: "chao", nome: "Direto", papel: "cenario" });
    assert.equal(direto.ok, false);
    assert.equal(direto.text, "id já existe: chao");
    assert.equal(direto.jogo.entidades.length, 1200);
  });

  it("a prova de aventura com inimigo no caminho termina e diz onde", () => {
    const livre = aventura(false);
    const aberta = applyTool(livre, "play_test", { segundos: 4 });
    assert.equal(aberta.ok, true);
    assert.equal(aberta.prova?.resultado, "vitoria");
    const jogo = aventura(true);
    const inicio = Date.now();
    const saida = applyTool(jogo, "play_test", { segundos: 6 });
    const motor = applyTool(jogo, "motor.provar", { segundos: 6 });
    assert.ok(Date.now() - inicio < 2000);
    assert.equal(saida.ok, true);
    assert.equal(motor.ok, true);
    assert.match(saida.prova?.resultado ?? "", /^(travado|sem_fim)$/);
    assert.match(motor.prova?.resultado ?? "", /^(travado|sem_fim)$/);
    assert.ok((saida.prova?.frame ?? 9999) <= 12 * 60);
    assert.ok((motor.prova?.frame ?? 9999) <= 12 * 60);
    assert.ok(saida.prova?.falha);
    assert.match(saida.text, /onde=/);
    assert.match(motor.text, /onde=/);
    assert.equal(saida.jogo, jogo);
  });

  it("peca.mudar com valor inválido não diz que atualizou", () => {
    const jogo = sala();
    const antes = jogo.entidades.find((item) => item.id === "heroi")?.x;
    const ruim = applyTool(jogo, "peca.mudar", { id: "heroi", campo: "x", valor: "nao" });
    assert.equal(ruim.ok, false);
    assert.match(ruim.text, /valor inválido para x/);
    assert.match(ruim.text, /Nada foi mudado/);
    assert.equal(ruim.jogo.entidades.find((item) => item.id === "heroi")?.x, antes);
    const solido = applyTool(jogo, "peca.mudar", { id: "heroi", campo: "solido", valor: "sim" });
    assert.equal(solido.ok, false);
    assert.match(solido.text, /solido/);
    const certo = applyTool(jogo, "peca.mudar", { id: "heroi", campo: "x", valor: 80 });
    assert.equal(certo.ok, true);
    assert.equal(certo.jogo.entidades.find((item) => item.id === "heroi")?.x, 80);
  });

  it("o roteiro esperar de 1 a 5 s corre o tempo pedido", () => {
    const jogo = aventura(true);
    for (const segundos of [1, 2, 3, 4, 5]) {
      const prova = provar(jogo, 6, "", [{ acao: "esperar", segundos }]);
      assert.equal(prova.frame, Math.round(segundos * 60), `esperar ${segundos}s`);
      assert.notEqual(prova.frame, 90);
    }
  });

  it("a aventura com inimigo ao lado ainda vence, e o bloqueio de verdade trava", () => {
    let jogo = applyTool(emptyJogo(), "jogo.definir", {
      titulo: "Contorno",
      genero: "aventura",
      dimensao: "2d",
      largura: 800,
      altura: 480,
      vitoria: "Chegar à meta.",
    }).jogo;
    jogo = applyTool(jogo, "entidade.criar", {
      id: "heroi", nome: "Herói", papel: "jogador", x: 40, y: 80, largura: 20, altura: 24,
    }).jogo;
    jogo = applyTool(jogo, "entidade.criar", {
      id: "meta", nome: "Meta", papel: "meta", x: 620, y: 300, largura: 24, altura: 24, solido: false,
    }).jogo;
    jogo = applyTool(jogo, "entidade.criar", {
      id: "bicho", nome: "Bicho", papel: "inimigo", x: 180, y: 240, largura: 28, altura: 28,
    }).jogo;
    const vence = applyTool(jogo, "motor.provar", { segundos: 8 });
    assert.equal(vence.prova?.resultado, "vitoria");
    assert.ok((vence.prova?.desvios ?? 0) > 0);
    const preso = applyTool(aventura(true), "play_test", { segundos: 8 });
    assert.equal(preso.prova?.resultado, "travado");
    assert.ok((preso.prova?.frame ?? 0) > 150);
    assert.ok((preso.prova?.frame ?? 9999) < 12 * 60);
    assert.match(preso.text, /onde=/);
  });

  it("jogo.validar do Maré, do Pátio, dos prontos e dos exemplos continua ok", () => {
    const jogos = [
      ["Maré", MARE],
      ["Pátio", PATIO],
      ...PRONTOS.map((item) => [item.nome, item.jogo] as const),
    ] as const;
    for (const [nome, jogo] of jogos) {
      const saida = applyTool(jogo, "jogo.validar", {});
      assert.equal(saida.ok, true, `${nome}: ${saida.text}`);
      const lido = applyTool(jogo, "jogo.ler", {});
      assert.equal(lido.text.includes("não dispara"), false, nome);
    }
    const mare = applyTool(MARE, "jogo.validar", {});
    assert.match(mare.text, /aviso: Regra perde não dispara/);
    assert.equal(mare.text.includes("erro:"), false);
    for (const exemplo of EXAMPLES) {
      const feito = applyTool(emptyJogo(), exemplo.tool, exemplo.arguments);
      assert.equal(feito.ok, true, exemplo.id);
      const saida = applyTool(feito.jogo, "jogo.validar", {});
      assert.equal(saida.ok, true, `${exemplo.id}: ${saida.text}`);
    }
  });
});
