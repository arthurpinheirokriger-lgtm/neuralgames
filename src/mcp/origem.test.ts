import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { emptyJogo, sanitizeJogo, type Jogo } from "./document.ts";
import {
  ICONE_ORIGEM,
  aplicarRegistros,
  arquivoNovoDeCodigo,
  contagens,
  detalheLinha,
  filtrarLinhas,
  gerarFicha,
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
    assert.match(pt, /Arte: 2 de 3 gerados por IA; 1 de packs\./);
    assert.match(pt, /Som: veio de pack\./);
    assert.match(pt, /Música: feita pela pessoa\./);
    assert.match(pt, /1 arquivo com origem desconhecida \(anterior ao registro\)\./);
    assert.match(pt, /Licenças dos packs: ver CREDITOS\.md\./);
    assert.equal(pt.includes("feito por você"), false);
    assert.equal(pt.includes("garante aprovação"), false);
    const descPt = pt.split("\n").find((linha) => linha.includes("desconhecida"));
    assert.equal(descPt?.includes("pela pessoa"), false);

    assert.match(en, /Lumina — AI use \(generated on 2026-12-03\)/);
    assert.match(en, /Art: 2 of 3 generated by AI; 1 from packs\./);
    assert.match(en, /Sound: came from a pack\./);
    assert.match(en, /Music: made by you\./);
    assert.match(en, /1 file with unknown origin \(from before tracking\)\./);
    assert.match(en, /Pack licenses: see CREDITOS\.md\./);
    assert.equal(en.includes("gerados por IA"), false);
    const descEn = en.split("\n").find((linha) => linha.includes("unknown origin"));
    assert.equal(descEn?.includes("made by you"), false);

    const soDesc = listarArquivos(comPixel(emptyJogo(), "velho"), MODELO);
    const ficha = gerarFicha(soDesc, TEXTOS.pt.origem, { titulo: "Velho", data: "2026-12-03", lingua: "pt" });
    assert.match(ficha, /origem desconhecida/);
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

  it("a IA só marca código novo, e o código antigo continua desconhecido", () => {
    const modelo = MODELO.javascript;
    const novo = "function tick(api) {\n  api.impulso(1, 0);\n}\n";
    const antigo = "function tick(api) {\n  api.pular();\n}\n";
    assert.equal(arquivoNovoDeCodigo(modelo, novo, modelo), true);
    assert.equal(arquivoNovoDeCodigo(antigo, novo, modelo), false);
    assert.equal(arquivoNovoDeCodigo("", novo, modelo), true);
    assert.equal(arquivoNovoDeCodigo(modelo, modelo, modelo), false);

    const jogo = registrarIa(
      {
        ...emptyJogo(),
        codigo: { ...MODELO, javascript: antigo },
      },
      [{ caminho: "sprites/pixel/lumina.png", tipo: "arte" }],
      { ia: "imagem", data: "2026-12-02" },
    );
    const criado = registrarIa(emptyJogo(), [{ caminho: "codigo/javascript.js", tipo: "codigo" }], { ia: "Grok", modelo: "grok-4.5", data: "2026-12-03" });
    const codigo = listarArquivos({ ...criado, codigo: { ...MODELO, javascript: novo } }, MODELO).find((linha) => linha.caminho === "codigo/javascript.js");
    assert.equal(codigo?.origem, "ia");
    assert.equal(detalheLinha(codigo!, TEXTOS.pt.origem, "pt"), "Grok · grok-4.5 · 03/12/2026");
    const arte = listarArquivos(jogo, MODELO).find((linha) => linha.caminho.includes("lumina"));
    assert.equal(arte?.origem, "ia");
    assert.equal(detalheLinha(arte!, TEXTOS.pt.origem, "pt"), "IA de imagem conectada · 02/12/2026");
    const chat = registrarIa(emptyJogo(), [{ caminho: "textos/oi.json", tipo: "texto" }], { ia: "chat", data: "2026-12-02" });
    const texto = listarArquivos(chat, MODELO).find((linha) => linha.caminho === "textos/oi.json");
    assert.equal(detalheLinha(texto!, TEXTOS.en.origem, "en"), "Chat · connected AI · 2026-12-02");
    assert.equal(listarArquivos({ ...emptyJogo(), codigo: { ...MODELO, javascript: antigo } }, MODELO).find((linha) => linha.caminho === "codigo/javascript.js")?.origem, "desconhecida");
    assert.equal(aplicarRegistros(emptyJogo(), [{ caminho: "sprites/x.png", tipo: "arte", origem: "voce", data: "2026-12-03" }], "pack").origem, undefined);

    const apply = readFileSync(new URL("./apply.ts", import.meta.url), "utf8");
    assert.match(apply, /arquivoNovoDeCodigo\(anterior, corpo, modelo\)/);
    assert.match(apply, /jaExistia \? base : gravarArquivoIa\(base, `sprites\/\$\{id\}\.png`/);
    assert.match(apply, /jaExistia \? base : gravarArquivoIa\(base, `textos\/\$\{id\}\.json`/);
    assert.match(apply, /ia: "imagem"/);
    assert.match(apply, /ia: "chat"/);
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
