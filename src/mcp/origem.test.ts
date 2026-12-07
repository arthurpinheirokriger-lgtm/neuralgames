import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { applyTool } from "./apply.ts";
import { emptyJogo, sanitizeJogo, type Jogo } from "./document.ts";
import {
  ICONE_ORIGEM,
  LIMITE_PACK,
  aplicarRegistros,
  contagens,
  detalheLinha,
  filtrarLinhas,
  gerarFicha,
  lerOrigem,
  limitarRegistros,
  listarArquivos,
  registrosDePack,
  registrarIa,
  registrarImportado,
  registrarPack,
} from "./origem.ts";
import { TEXTOS } from "../web/textos.ts";

const MODELO = emptyJogo().codigo;

function comPixel(jogo: Jogo, id: string): Jogo {
  return {
    ...jogo,
    pixels: [...(jogo.pixels ?? []), { id, nome: id, grade: ["k"] }],
  };
}

describe("registro de origem", () => {
  it("anota pack, IA e importado, e deixa o arquivo antigo como desconhecido", () => {
    let jogo = comPixel({ ...emptyJogo(), titulo: "Lumina" }, "velho");
    jogo = registrarPack(
      jogo,
      [
        { caminho: "tiles/chao.png", tipo: "arte" },
        { caminho: "sons/pulo.wav", tipo: "som" },
      ],
      { nome: "Floresta 16px", licenca: "CC0" },
      "2026-12-01",
    );
    jogo = registrarIa(
      jogo,
      [
        { caminho: "sprites/a.png", tipo: "arte" },
        { caminho: "sprites/b.png", tipo: "arte" },
      ],
      { ia: "imagem", data: "2026-12-02" },
    );
    jogo = registrarImportado(jogo, [{ caminho: "musica/fase1.ogg", tipo: "musica" }], "2026-11-29");
    jogo = {
      ...jogo,
      falas: [{ id: "oi", quem: "npc", texto: "Oi", quando: "toca npc" }],
    };

    const linhas = listarArquivos(jogo, MODELO);
    assert.equal(linhas.find((linha) => linha.caminho === "tiles/chao.png")?.origem, "pack");
    assert.equal(linhas.find((linha) => linha.caminho === "sprites/a.png")?.origem, "ia");
    assert.equal(linhas.find((linha) => linha.caminho === "musica/fase1.ogg")?.origem, "voce");
    assert.equal(linhas.find((linha) => linha.caminho === "sprites/velho.png")?.origem, "desconhecida");
    assert.equal(linhas.find((linha) => linha.caminho === "textos/oi.json")?.origem, "desconhecida");
    assert.equal(
      linhas.filter((linha) => linha.caminho === "sprites/velho.png" || linha.caminho === "textos/oi.json").every((linha) => linha.origem !== "voce"),
      true,
    );

    const deNovo = registrarImportado(jogo, [{ caminho: "tiles/chao.png", tipo: "arte" }, { caminho: "sprites/velho.png", tipo: "arte" }], "2026-12-03");
    const relidas = listarArquivos(deNovo, MODELO);
    assert.equal(relidas.find((linha) => linha.caminho === "tiles/chao.png")?.origem, "pack");
    assert.equal(relidas.find((linha) => linha.caminho === "sprites/velho.png")?.origem, "voce");
    assert.equal(relidas.find((linha) => linha.caminho === "textos/oi.json")?.origem, "desconhecida");

    const salvo = sanitizeJogo(JSON.parse(JSON.stringify(jogo)));
    assert.equal(salvo?.origem?.registros.find((item) => item.caminho === "tiles/chao.png")?.licenca, "CC0");
    assert.equal(sanitizeJogo({ ...emptyJogo(), origem: { version: 2, registros: [] } })?.origem, undefined);
    assert.equal(
      sanitizeJogo({
        ...emptyJogo(),
        origem: {
          version: 1,
          registros: [{ caminho: "../segredo.png", tipo: "arte", origem: "voce", data: "2026-12-03" }],
        },
      })?.origem,
      undefined,
    );
    const forjado = sanitizeJogo({
      ...comPixel(emptyJogo(), "velho"),
      origem: {
        version: 1,
        registros: [{ caminho: "sprites/velho.png", tipo: "arte", origem: "desconhecida", data: "2026-12-03" }],
      },
    });
    assert.equal(forjado?.origem, undefined);
    assert.equal(listarArquivos(forjado!, MODELO)[0]?.origem, "desconhecida");
    const repertorio = { ...emptyJogo(), som: { ativo: true, musica: "musica/jingles_SAX00" } };
    assert.equal(listarArquivos(repertorio, MODELO).length, 0);
  });

  it("usa o nome e a licença que o CREDITOS.md também grava", () => {
    const remotos = registrosDePack({
      nome: "Herói",
      licenca: "CC-BY 4.0",
      categoria: "sprites",
      caminhos: ["assets/packs/heroi/heroi.png", "assets/packs/heroi/notas/leia.txt", "../x.png"],
      data: "2026-12-03T00:00:00.000Z",
    });
    assert.equal(remotos.find((item) => item.caminho.endsWith("heroi.png"))?.tipo, "arte");
    assert.equal(remotos.find((item) => item.caminho.endsWith("leia.txt"))?.tipo, "texto");
    assert.equal(remotos.find((item) => item.caminho.endsWith("heroi.png"))?.licenca, "CC-BY 4.0");
    assert.equal(remotos.some((item) => item.caminho.includes("..")), false);
    assert.equal(
      registrosDePack({ nome: "Básicos", licenca: "CC0", categoria: "audio", caminhos: ["assets/a.wav"], data: "2026-12-03" })[0]?.tipo,
      "som",
    );
    assert.equal(
      registrosDePack({ nome: "Faixa", licenca: "CC-BY-4.0", categoria: "musica", caminhos: ["assets/a.ogg"], data: "2026-12-03" })[0]?.tipo,
      "musica",
    );
  });

  it("conta e filtra sem transformar desconhecido em feito por você", () => {
    let jogo = registrarIa(emptyJogo(), [{ caminho: "sprites/a.png", tipo: "arte" }, { caminho: "sprites/b.png", tipo: "arte" }], { ia: "imagem", data: "2026-12-02" });
    jogo = registrarPack(jogo, [{ caminho: "tiles/chao.png", tipo: "arte" }, { caminho: "sons/pulo.wav", tipo: "som" }], { nome: "Floresta", licenca: "CC0" }, "2026-12-01");
    jogo = registrarImportado(jogo, [{ caminho: "musica/fase1.ogg", tipo: "musica" }], "2026-11-29");
    jogo = { ...jogo, falas: [{ id: "oi", quem: "npc", texto: "Oi", quando: "toca npc" }] };
    const linhas = listarArquivos(jogo, MODELO);
    const nums = contagens(linhas);
    assert.deepEqual(nums, { todos: 6, voce: 1, pack: 2, ia: 2, desconhecida: 1 });
    assert.equal(filtrarLinhas(linhas, "pack", "todos").length, 2);
    assert.equal(filtrarLinhas(linhas, "todos", "arte").length, 3);
    assert.equal(filtrarLinhas(linhas, "ia", "som").length, 0);
    assert.equal(filtrarLinhas(linhas, "voce", "todos").every((linha) => linha.origem === "voce"), true);
    const porArte = contagens(filtrarLinhas(linhas, "todos", "arte"));
    assert.equal(porArte.ia, 2);
    assert.equal(porArte.pack, 1);
    assert.equal(porArte.voce, 0);
    assert.equal(porArte.desconhecida, 0);
    assert.equal(detalheLinha(linhas.find((linha) => linha.caminho === "tiles/chao.png")!, TEXTOS.pt.origem, "pt"), "Pack «Floresta» · CC0");
  });

  it("monta a ficha em português e em inglês, e o desconhecido não vira feito por você", () => {
    let jogo = { ...emptyJogo(), titulo: "Lumina" };
    jogo = registrarIa(jogo, [{ caminho: "sprites/a.png", tipo: "arte" }, { caminho: "sprites/b.png", tipo: "arte" }], { ia: "imagem", data: "2026-12-02" });
    jogo = registrarPack(jogo, [{ caminho: "tiles/chao.png", tipo: "arte" }, { caminho: "sons/pulo.wav", tipo: "som" }], { nome: "Floresta 16px", licenca: "CC0" }, "2026-12-01");
    jogo = registrarImportado(jogo, [{ caminho: "musica/fase1.ogg", tipo: "musica" }], "2026-11-29");
    jogo = { ...jogo, falas: [{ id: "oi", quem: "npc", texto: "Oi", quando: "toca npc" }] };
    const linhas = listarArquivos(jogo, MODELO);
    const pt = gerarFicha(linhas, TEXTOS.pt.origem, { titulo: jogo.titulo, data: "2026-12-03", lingua: "pt" });
    const en = gerarFicha(linhas, TEXTOS.en.origem, { titulo: jogo.titulo, data: "2026-12-03", lingua: "en" });
    assert.match(pt, /Lumina — uso de IA \(gerado em 03\/12\/2026\)/);
    assert.match(pt, /Arte: 2 de 3 gerados por IA; 1 veio de pack\./);
    assert.match(pt, /Som: veio de pack\./);
    assert.match(pt, /Música: feita pela pessoa\./);
    assert.match(pt, /1 arquivo sem registro de origem\./);
    assert.match(pt, /Licenças dos packs: ver CREDITOS\.md\./);
    assert.equal(pt.includes("feito por você"), false);
    assert.equal(pt.includes("garante aprovação"), false);
    const descPt = pt.split("\n").find((linha) => linha.includes("sem registro de origem"));
    assert.equal(descPt?.includes("pela pessoa"), false);

    assert.match(en, /Lumina — AI use \(generated on 2026-12-03\)/);
    assert.match(en, /Art: 2 of 3 generated by AI; 1 from a pack\./);
    assert.match(en, /Sound: came from a pack\./);
    assert.match(en, /Music: made by you\./);
    assert.match(en, /1 file with no origin record\./);
    assert.match(en, /Pack licenses: see CREDITOS\.md\./);
    assert.equal(en.includes("gerados por IA"), false);
    const descEn = en.split("\n").find((linha) => linha.includes("no origin record"));
    assert.equal(descEn?.includes("made by you"), false);

    const soDesc = listarArquivos(comPixel(emptyJogo(), "velho"), MODELO);
    const ficha = gerarFicha(soDesc, TEXTOS.pt.origem, { titulo: "Velho", data: "2026-12-03", lingua: "pt" });
    assert.match(ficha, /sem registro de origem/);
    assert.equal(ficha.includes("pela pessoa"), false);
    assert.equal(ficha.includes("CREDITOS.md"), false);
    assert.match(TEXTOS.pt.origem.avisoTitulo, /não garante/);
    assert.match(TEXTOS.pt.origem.avisoEnvio, /não envia/);
    assert.match(TEXTOS.en.origem.avisoTitulo, /does not guarantee/);
    assert.match(TEXTOS.en.origem.avisoEnvio, /sends nothing/);
    assert.equal(TEXTOS.pt.origem.salvar, "Salvar como USO-DE-IA.md");
    assert.equal(TEXTOS.en.origem.salvar, "Save as USO-DE-IA.md");
  });

  it("a etiqueta tem ícone e texto, nos dois idiomas", () => {
    const icones = new Set(Object.values(ICONE_ORIGEM));
    assert.equal(icones.size, 4);
    for (const lingua of ["pt", "en"] as const) {
      const etiquetas = new Set(Object.values(TEXTOS[lingua].origem.etiquetas));
      assert.equal(etiquetas.size, 4);
      for (const classe of ["voce", "pack", "ia", "desconhecida"] as const) {
        assert.ok(ICONE_ORIGEM[classe]);
        assert.notEqual(TEXTOS[lingua].origem.etiquetas[classe], ICONE_ORIGEM[classe]);
        assert.ok(TEXTOS[lingua].origem.etiquetas[classe].length > 2);
      }
    }
  });

  it("applyTool marca só o arquivo novo, e o 25º pixel ou fala não entra na ficha", () => {
    const pixel = applyTool(emptyJogo(), "pixel.criar", { id: "pixel/lumina", nome: "Lumina", grade: ["k"] }, { data: "2026-12-02" });
    const arte = listarArquivos(pixel.jogo, MODELO).find((linha) => linha.caminho.includes("lumina"));
    assert.equal(arte?.origem, "ia");
    assert.equal(detalheLinha(arte!, TEXTOS.pt.origem, "pt"), "IA de imagem conectada · 02/12/2026");

    const fala = applyTool(emptyJogo(), "fala.criar", { id: "oi", quem: "npc", texto: "A meta fica à direita." }, { data: "2026-12-02" });
    const texto = listarArquivos(fala.jogo, MODELO).find((linha) => linha.caminho === "textos/oi.json");
    assert.equal(texto?.origem, "ia");
    assert.equal(detalheLinha(texto!, TEXTOS.en.origem, "en"), "Chat · connected AI · 2026-12-02");

    const novo = "function tick(api) {\n  api.impulso(1, 0);\n}\n";
    const antigo = "function tick(api) {\n  api.pular();\n}\n";
    const criado = applyTool(emptyJogo(), "codigo.escrever", { linguagem: "javascript", texto: novo }, { ia: "Grok", modelo: "grok-4.5", data: "2026-12-03" });
    const codigo = listarArquivos(criado.jogo, MODELO).find((linha) => linha.caminho === "codigo/javascript.js");
    assert.equal(codigo?.origem, "ia");
    assert.equal(detalheLinha(codigo!, TEXTOS.pt.origem, "pt"), "Grok · grok-4.5 · 03/12/2026");

    const sala = { ...emptyJogo(), codigo: { ...MODELO, javascript: antigo } };
    const reescrito = applyTool(sala, "codigo.escrever", { linguagem: "javascript", texto: novo }, { ia: "Grok", modelo: "grok-4.5", data: "2026-12-03" });
    assert.equal(listarArquivos(reescrito.jogo, MODELO).find((linha) => linha.caminho === "codigo/javascript.js")?.origem, "desconhecida");
    assert.equal(reescrito.jogo.origem, undefined);
    assert.equal(detalheLinha(listarArquivos(reescrito.jogo, MODELO)[0]!, TEXTOS.pt.origem, "pt"), "Sem registro de origem");
    assert.equal(detalheLinha(listarArquivos(reescrito.jogo, MODELO)[0]!, TEXTOS.en.origem, "en"), "No origin record");

    let cheio = emptyJogo();
    for (let i = 0; i < 25; i += 1) {
      cheio = applyTool(cheio, "pixel.criar", { id: `pixel/p${i}`, nome: `P${i}`, grade: ["k"] }).jogo;
    }
    assert.equal(cheio.pixels?.length, 24);
    assert.equal(cheio.origem?.registros.length, 24);
    assert.equal(cheio.origem?.registros.some((item) => item.caminho.includes("p24")), false);
    assert.equal(contagens(listarArquivos(cheio, MODELO)).ia, 24);

    let falas = emptyJogo();
    for (let i = 0; i < 25; i += 1) {
      falas = applyTool(falas, "fala.criar", { id: `fala-${i}`, quem: "npc", texto: "Oi" }).jogo;
    }
    assert.equal(falas.falas.length, 24);
    assert.equal(falas.origem?.registros.length, 24);
    assert.equal(falas.origem?.registros.some((item) => item.caminho.includes("fala-24")), false);
  });

  it("um pack de 450 não esconde o pixel.criar, e o teto de pack avisa em vez de cortar a IA", () => {
    const arquivos = Array.from({ length: 450 }, (_, i) => ({ caminho: `assets/packs/grande/${i}.png`, tipo: "arte" as const }));
    const comPack = registrarPack(emptyJogo(), arquivos, { nome: "Grande", licenca: "CC0" }, "2026-12-01");
    const pixel = applyTool(comPack, "pixel.criar", { id: "pixel/lumina", nome: "Lumina", grade: ["k"] }, { data: "2026-12-02" });
    const linhas = listarArquivos(pixel.jogo, MODELO);
    const nums = contagens(linhas);
    assert.equal(nums.pack, 450);
    assert.equal(nums.ia, 1);
    assert.equal(nums.desconhecida, 0);
    assert.equal(linhas.find((linha) => linha.caminho.includes("lumina"))?.origem, "ia");

    const demais = Array.from({ length: LIMITE_PACK + 1 }, (_, i) => ({
      caminho: `assets/packs/cheio/f${String(i).padStart(4, "0")}.png`,
      tipo: "arte" as const,
      origem: "pack" as const,
      data: "2026-12-01",
      pack: "Cheio",
      licenca: "CC0",
    }));
    const iaNoFim = { caminho: "sprites/pixel/depois.png", tipo: "arte" as const, origem: "ia" as const, data: "2026-12-02", ia: "imagem" };
    const lido = lerOrigem({ version: 1, registros: [...demais, iaNoFim] });
    assert.equal(lido?.registros.filter((item) => item.origem === "pack").length, LIMITE_PACK);
    assert.equal(lido?.registros.some((item) => item.origem === "ia" && item.caminho.includes("depois")), true);
    assert.equal(lido?.packsOmitidos, 1);
    const limitado = limitarRegistros(demais);
    assert.equal(limitado.cortados, 1);
    assert.equal(limitado.registros.some((item) => item.origem === "ia"), false);

    let estourado = registrarPack(emptyJogo(), demais, { nome: "Cheio", licenca: "CC0" }, "2026-12-01");
    estourado = applyTool(estourado, "pixel.criar", { id: "pixel/ainda", nome: "Ainda", grade: ["k"] }).jogo;
    const depois = listarArquivos(estourado, MODELO);
    assert.equal(depois.find((linha) => linha.caminho.includes("ainda"))?.origem, "ia");
    assert.equal(contagens(depois).ia, 1);
    assert.equal(estourado.origem?.packsOmitidos, 1);
    const ficha = gerarFicha(depois, TEXTOS.pt.origem, {
      titulo: "Cheio",
      data: "2026-12-03",
      lingua: "pt",
      packsOmitidos: estourado.origem?.packsOmitidos,
    });
    assert.match(ficha, /1 arquivo de pack passou do teto/);
    assert.match(ficha, /gerados por IA/);
    assert.equal(aplicarRegistros(emptyJogo(), [{ caminho: "sprites/x.png", tipo: "arte", origem: "voce", data: "2026-12-03" }], "pack").origem, undefined);
  });

  it("liga a gravação da IA e a instalação do pack ao documento", () => {
    const agentes = readFileSync(new URL("./agentes.server.ts", import.meta.url), "utf8");
    assert.match(agentes, /modelo:\s*MODELO_GROK/);
    const mcp = readFileSync(new URL("../routes/api/mcp.ts", import.meta.url), "utf8");
    assert.match(mcp, /aplicarRegistros\(jogo, saida\.origens, "pack"\)/);
    const mesa = readFileSync(new URL("./Console.tsx", import.meta.url), "utf8");
    assert.match(mesa, /OrigemPainel/);
    assert.match(mesa, /registrarImportado/);
  });
});
