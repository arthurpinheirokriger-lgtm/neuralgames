import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { TEXTOS } from "../web/textos.ts";
import { applyTool } from "./apply.ts";
import { emptyJogo, sanitizeJogo, type Jogo, type MarcaPrevia } from "./document.ts";
import {
  IA_FALHOU,
  IA_SEM_CHAVE,
  acaoMarca,
  anuncioAlfinete,
  mapearRespostaMarcas,
  cortarParaNuvem,
  montarPedido,
  moverAlfinete,
  mudouCena,
  mundoParaTela,
  ordenarPecas,
  pecaNoPonto,
  pontoDaPeca,
  pontoDentro,
  propostaDaMarca,
  propostaJaNoJogo,
  rotuloDaMarca,
  telaParaMundo,
  LIMITE_NUVEM,
  type CaixaPeca,
} from "./marcas.ts";
import { pedirConsertoMarcas, respostaDasMarcas } from "./marcas-pedido.ts";
import { abrirProposta, aplicarProposta, estadoInicial } from "./playtest.ts";

function caixa(parcial: Partial<CaixaPeca> & Pick<CaixaPeca, "id" | "nome">): CaixaPeca {
  return {
    papel: "cenario",
    x: 0,
    y: 0,
    largura: 40,
    altura: 20,
    ...parcial,
  };
}

function marca(parcial: Partial<MarcaPrevia> & Pick<MarcaPrevia, "id">): MarcaPrevia {
  return {
    x: 0,
    y: 0,
    frase: "",
    entidadeId: "",
    quadro: 12,
    tempo: 0.2,
    ...parcial,
  };
}

function sala(): Jogo {
  let jogo = applyTool(emptyJogo(), "jogo.definir", {
    titulo: "Travessia",
    genero: "plataforma",
    dimensao: "2d",
    largura: 480,
    altura: 270,
  }).jogo;
  jogo = applyTool(jogo, "entidade.criar", {
    id: "alta_3",
    nome: "plataforma",
    papel: "cenario",
    x: 40,
    y: 80,
    largura: 120,
    altura: 16,
    solido: true,
  }).jogo;
  jogo = applyTool(jogo, "entidade.criar", {
    id: "heroi",
    nome: "Herói",
    papel: "jogador",
    x: 48,
    y: 50,
    largura: 16,
    altura: 24,
  }).jogo;
  return jogo;
}

describe("hit-test 2D das marcas", () => {
  const plataforma = caixa({ id: "alta_3", nome: "plataforma", x: 40, y: 80, largura: 120, altura: 16 });
  const heroi = caixa({ id: "heroi", nome: "Herói", papel: "jogador", x: 48, y: 72, largura: 16, altura: 24 });

  it("acha a peça sob o ponto e a borda conta", () => {
    assert.equal(pecaNoPonto([plataforma], 40, 80)?.id, "alta_3");
    assert.equal(pecaNoPonto([plataforma], 160, 96)?.id, "alta_3");
    assert.equal(pecaNoPonto([plataforma], 39, 80), null);
    assert.equal(pecaNoPonto([plataforma], 10, 10), null);
  });

  it("a última peça da ordem fica por cima", () => {
    const ordem = ordenarPecas([heroi, plataforma], true);
    assert.deepEqual(ordem.map((peca) => peca.id), ["alta_3", "heroi"]);
    const ponto = pontoDaPeca(heroi);
    assert.equal(pecaNoPonto(ordem, ponto.x, ponto.y)?.id, "heroi");
  });

  it("o rótulo usa o nome da peça ou o quadro", () => {
    const pecas = [{ id: "alta_3", nome: "plataforma", x: 40, y: 80 }];
    assert.equal(rotuloDaMarca({ entidadeId: "alta_3", quadro: 12 }, pecas, TEXTOS.pt.marcas.quadro), "plataforma alta_3 · 40, 80");
    assert.equal(rotuloDaMarca({ entidadeId: "", quadro: 12 }, pecas, TEXTOS.pt.marcas.quadro), "quadro 12");
  });
});

describe("salvar e carregar marcas", () => {
  it("um projeto antigo sem o campo continua válido", () => {
    const antigo = emptyJogo();
    const cru = JSON.parse(JSON.stringify(antigo)) as Record<string, unknown>;
    delete cru.marcas;
    const lido = sanitizeJogo(cru);
    assert.ok(lido);
    assert.deepEqual(lido?.marcas, []);
    assert.equal("marcas" in cru, false);
  });

  it("grava a frase como foi escrita e relê", () => {
    const frase = "o vão está largo — keep this";
    const jogo = sanitizeJogo({
      ...emptyJogo(),
      titulo: "Sala",
      marcas: [marca({ id: "marca-1", entidadeId: "alta_3", x: 40, y: 80, frase, quadro: 30, tempo: 1.5 })],
    });
    assert.equal(jogo?.marcas?.[0]?.frase, frase);
    const deNovo = sanitizeJogo(JSON.parse(JSON.stringify(jogo)));
    assert.equal(deNovo?.marcas?.[0]?.frase, frase);
    assert.equal(deNovo?.marcas?.[0]?.entidadeId, "alta_3");
    assert.equal(deNovo?.marcas?.[0]?.quadro, 30);
  });

  it("descarta marca sem id e não muda o resto da cena", () => {
    const base = sala();
    const lido = sanitizeJogo({ ...base, marcas: [{ frase: "sem id" }, marca({ id: "marca-1", frase: "fica" })] });
    assert.equal(lido?.marcas?.length, 1);
    assert.equal(lido?.entidades.length, base.entidades.length);
    assert.equal(mudouCena(base, { ...base, marcas: lido?.marcas }), false);
  });
});

describe("pedido único e proposta por alfinete", () => {
  const jogo = sala();
  const pecas = jogo.entidades.map((entidade) => ({ id: entidade.id, nome: entidade.nome, x: entidade.x, y: entidade.y }));
  const marcas = [
    marca({ id: "marca-1", entidadeId: "alta_3", frase: "sobe demais", x: 80, y: 88 }),
    marca({ id: "marca-2", entidadeId: "", frase: "para aqui", quadro: 40 }),
  ];
  const copia = TEXTOS.pt.marcas;

  it("monta um pedido só e mantém as frases", () => {
    const pedido = montarPedido(marcas, (item) => rotuloDaMarca(item, pecas, copia.quadro), copia);
    assert.equal(pedido.split(copia.pedidoCabeca).length, 2);
    assert.equal(pedido.includes("sobe demais"), true);
    assert.equal(pedido.includes("para aqui"), true);
    assert.equal(pedido.includes("marca-1"), true);
    assert.equal(pedido.includes("marca-2"), true);
    assert.equal(pedido.includes("plataforma alta_3 · 40, 80"), true);
    assert.equal(pedido.includes("· 80, 88:"), true);
    const en = montarPedido(marcas, (item) => rotuloDaMarca(item, pecas, TEXTOS.en.marcas.quadro), TEXTOS.en.marcas);
    assert.equal(en.includes("sobe demais"), true);
    assert.equal(en.includes("para aqui"), true);
  });

  it("mapeia a resposta numa proposta por alfinete e não grava o jogo", () => {
    const antes = jogo.entidades.find((entidade) => entidade.id === "alta_3")?.largura;
    const texto = JSON.stringify({
      causa: "a plataforma cabe no vão",
      proposta: [
        { marca: "marca-2", name: "entidade.atualizar", arguments: { id: "heroi", y: 40 } },
        { marca: "marca-1", name: "entidade.atualizar", arguments: { id: "alta_3", largura: 200 } },
      ],
    });
    const saida = mapearRespostaMarcas(texto, marcas, jogo, applyTool);
    assert.equal(saida.ok, true);
    if (!saida.ok) return;
    assert.equal(jogo.entidades.find((entidade) => entidade.id === "alta_3")?.largura, antes);
    assert.equal(saida.proposta.calls.length, 2);
    assert.equal(saida.proposta.calls[0]?.marca, "marca-1");
    assert.equal(saida.proposta.calls[1]?.marca, "marca-2");
    const uma = propostaDaMarca(saida.proposta, "marca-1");
    const outra = propostaDaMarca(saida.proposta, "marca-2");
    assert.equal(uma?.mudancas.every((mudanca) => mudanca.marca === "marca-1" && mudanca.id === "alta_3"), true);
    assert.equal(outra?.calls[0]?.arguments.id, "heroi");
    const aberta = abrirProposta(estadoInicial(), saida.proposta);
    assert.equal(aberta.fase, "proposta");
    assert.equal(aberta.proposta?.mudancas.length, saida.proposta.mudancas.length);
  });

  it("resposta torta vira ia_falhou e a ausência de chave tem o outro código", () => {
    const ruim = mapearRespostaMarcas("não é json", marcas, jogo, applyTool);
    assert.equal(ruim.ok, false);
    if (ruim.ok) return;
    assert.equal(ruim.codigo, IA_FALHOU);
    const falta = mapearRespostaMarcas(
      JSON.stringify({
        proposta: [{ marca: "marca-1", name: "entidade.atualizar", arguments: { id: "alta_3", largura: 200 } }],
      }),
      marcas,
      jogo,
      applyTool,
    );
    assert.equal(falta.ok, false);
    assert.equal(IA_SEM_CHAVE, "ia_sem_chave");
  });
});

describe("teclado e acessibilidade das marcas", () => {
  const base = {
    shift: false,
    focoPalco: true,
    atalhos: true,
    editando: false,
    indice: 0,
    total: 3,
  };

  it("A só vale com o palco em foco e com os atalhos ligados", () => {
    assert.equal(acaoMarca({ ...base, tecla: "a" }).tipo, "ferramenta");
    assert.equal(acaoMarca({ ...base, tecla: "A", focoPalco: false }).tipo, "ignorar");
    assert.equal(acaoMarca({ ...base, tecla: "a", atalhos: false }).tipo, "ignorar");
    assert.deepEqual(acaoMarca({ ...base, tecla: "Delete" }), { tipo: "ferramenta", qual: "apagar" });
  });

  it("Tab percorre, Enter edita, setas movem e Esc não apaga a frase", () => {
    assert.deepEqual(acaoMarca({ ...base, tecla: "Tab", indice: 1 }), { tipo: "foco", indice: 2 });
    assert.equal(acaoMarca({ ...base, tecla: "Tab", indice: 2 }).tipo, "ignorar");
    assert.equal(acaoMarca({ ...base, tecla: "Tab", shift: true, indice: 0 }).tipo, "ignorar");
    assert.deepEqual(acaoMarca({ ...base, tecla: "Tab", shift: true, indice: 2 }), { tipo: "foco", indice: 1 });
    assert.equal(acaoMarca({ ...base, tecla: "Enter" }).tipo, "editar");
    assert.deepEqual(acaoMarca({ ...base, tecla: "ArrowRight" }), { tipo: "mover", dx: 1, dy: 0 });
    assert.deepEqual(acaoMarca({ ...base, tecla: "ArrowUp", shift: true }), { tipo: "mover", dx: 0, dy: -10 });
    assert.equal(acaoMarca({ ...base, tecla: "Escape", editando: true }).tipo, "fechar");
    const atual = marca({ id: "marca-1", frase: "não perde" });
    const movida = moverAlfinete(atual, 10, 0);
    assert.equal(movida.frase, "não perde");
    assert.equal(movida.x, 10);
  });

  it("o anúncio, os 44 px, o foco parado e o espelho RTL estão no componente", () => {
    const frase = "sobe demais";
    assert.equal(
      anuncioAlfinete(TEXTOS.pt.marcas.anuncio, 1, 3, "plataforma alta_3 · 40, 80", frase),
      "Alfinete 1 de 3, plataforma alta_3 · 40, 80: sobe demais",
    );
    assert.equal(
      anuncioAlfinete(TEXTOS.en.marcas.anuncio, 1, 3, "plataforma alta_3 · 40, 80", frase),
      "Pin 1 of 3, plataforma alta_3 · 40, 80: sobe demais",
    );
    assert.deepEqual(Object.keys(TEXTOS.pt.marcas), Object.keys(TEXTOS.en.marcas));
    const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
    const camada = readFileSync(new URL("./MarcasCamada.tsx", import.meta.url), "utf8");
    const rota = readFileSync(new URL("../routes/api/agentes.ts", import.meta.url), "utf8");
    assert.match(css, /\.mcp-marcas-barra button,\s*\.mcp-marcas-lista button,\s*\.mcp-marca-alfinete,\s*\.mcp-marcas-opcao\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px/);
    assert.match(css, /\.mcp-marca-selo\s*\{[^}]*animation:\s*none/);
    assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)\s*\{[^}]*\.mcp-marca-alfinete:focus-visible\s*\{[^}]*animation:\s*none/);
    assert.match(css, /\.mcp-marcas-lista\s*\{[^}]*inset-inline-end:\s*0\.5rem/);
    assert.match(css, /\.mcp-marcas-barra\s*\{[^}]*inset-inline-start:\s*0\.5rem/);
    assert.match(css, /\.mcp-marca-pins\s*\{[^}]*direction:\s*ltr/);
    assert.match(css, /\.mcp-marca-num\s*\{[^}]*direction:\s*ltr/);
    assert.match(camada, /aria-label=\{anuncio\}/);
    assert.match(camada, /marcas: true/);
    assert.match(camada, /estudio\.avisoNuvem/);
    assert.match(camada, /aria-describedby=\{avisoNuvem \? AVISO_MARCAS_ID : undefined\}/);
    assert.match(camada, /pointercancel/);
    assert.match(rota, /respostaDasMarcas\(data\)/);
    const pedido = readFileSync(new URL("./marcas-pedido.ts", import.meta.url), "utf8");
    assert.match(pedido, /data\.marcas !== true/);
    assert.match(pedido, /cortarParaNuvem/);
    assert.equal(camada.includes("circulo"), false);
  });
});

describe("nuvem, coordenadas e aprovar de novo", () => {
  it("converte o mundo para a tela e recusa ponto fora do palco", () => {
    const camera = { zoom: 2, left: 10, top: 5 };
    assert.deepEqual(mundoParaTela(camera, 30, 15), { x: 40, y: 20 });
    assert.deepEqual(telaParaMundo(camera, 40, 20), { x: 30, y: 15 });
    const palco = { left: 0, top: 0, right: 100, bottom: 80 };
    assert.equal(pontoDentro(palco, 100, 80), true);
    assert.equal(pontoDentro(palco, 101, 80), false);
  });

  it("o texto enviado cabe em 1.200 caracteres", () => {
    const sistema = "instrução";
    const pedido = "a".repeat(4000);
    const enviado = cortarParaNuvem(sistema, pedido);
    assert.equal(enviado.sistema.length + enviado.pedido.length, LIMITE_NUVEM);
    assert.equal(enviado.sistema, sistema);
    assert.equal(enviado.pedido.startsWith("a"), true);
  });

  it("Aprovar de novo não muda a peça que já está no valor", () => {
    const jogo = sala();
    const marcas = [marca({ id: "marca-1", entidadeId: "alta_3", frase: "alarga", x: 80, y: 88 })];
    const saida = mapearRespostaMarcas(
      JSON.stringify({
        causa: "alargar",
        proposta: [{ marca: "marca-1", name: "entidade.atualizar", arguments: { id: "alta_3", largura: 200 } }],
      }),
      marcas,
      jogo,
      applyTool,
    );
    assert.equal(saida.ok, true);
    if (!saida.ok) return;
    const uma = propostaDaMarca(saida.proposta, "marca-1");
    assert.ok(uma);
    assert.equal(propostaJaNoJogo(jogo, uma), false);
    const aplicado = aplicarProposta(jogo, uma, applyTool);
    assert.equal(aplicado.ok, true);
    assert.equal(propostaJaNoJogo(aplicado.jogo, uma), true);
    assert.equal(aplicado.jogo.entidades.find((entidade) => entidade.id === "alta_3")?.largura, 200);
  });

  it("sem chave a rota de marcas devolve ia_sem_chave e com chave o pedido cabe no limite", async () => {
    const jogo = {
      ...sala(),
      marcas: Array.from({ length: 12 }, (_, indice) =>
        marca({ id: `marca-${indice + 1}`, entidadeId: "alta_3", frase: "vão ".repeat(40), x: indice, y: indice }),
      ),
    };
    const anterior = process.env.XAI_API_KEY;
    delete process.env.XAI_API_KEY;
    const fetchOriginal = globalThis.fetch;
    try {
      const vazio = await respostaDasMarcas({ jogo: sala() });
      assert.equal(vazio, null);
      const semChave = await respostaDasMarcas({ marcas: true, lingua: "pt", jogo });
      assert.ok(semChave);
      assert.equal(semChave.status, 503);
      const corpoSem = (await semChave.json()) as { codigo?: string; proposta?: unknown };
      assert.equal(corpoSem.codigo, "ia_sem_chave");
      assert.equal(corpoSem.proposta, undefined);
      process.env.XAI_API_KEY = "chave-de-teste";
      let tamanho = 0;
      let sistema = "";
      globalThis.fetch = async (_url, init) => {
        const body = JSON.parse(String(init?.body)) as { messages: { content: string }[] };
        sistema = body.messages[0]?.content ?? "";
        const pedido = body.messages[1]?.content ?? "";
        tamanho = sistema.length + pedido.length;
        const proposta = jogo.marcas.map((item) => ({
          marca: item.id,
          name: "entidade.atualizar",
          arguments: { id: "alta_3", largura: 180 },
        }));
        return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ causa: "ok", proposta }) } }] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      };
      const comChave = await pedirConsertoMarcas(jogo, "en");
      assert.equal(comChave.ok, true);
      assert.ok(tamanho <= LIMITE_NUVEM);
      assert.equal(sistema.startsWith("Reply with JSON only"), true);
      assert.equal(jogo.entidades.find((entidade) => entidade.id === "alta_3")?.largura, 120);
    } finally {
      globalThis.fetch = fetchOriginal;
      if (anterior === undefined) delete process.env.XAI_API_KEY;
      else process.env.XAI_API_KEY = anterior;
    }
  });
});
