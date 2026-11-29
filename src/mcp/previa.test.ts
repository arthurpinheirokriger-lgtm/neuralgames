import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  atualizarFps,
  bufferDaPrevia,
  frustumSombra,
  gravarPreferenciaPrevia,
  lerAmbienteHdri,
  lerPreferenciaPrevia,
  normalizarQualidade,
  pedidoVisual,
  perfilPrevia,
  pixelRatioEfetivo,
  QUALIDADE_PADRAO,
  registrarAmbienteHdri,
  registrarAssetExterno,
  resetarPrevia,
  suavizarCanvas,
  TETO_PIXEL_RATIO,
  urlAmbienteHdri,
  urlMesmaOrigem,
} from "./previa.ts";

describe("prévia: resolução e qualidade", () => {
  afterEach(() => {
    resetarPrevia();
  });

  it("o padrão é Alta e o teto do pixel ratio é 2", () => {
    assert.equal(QUALIDADE_PADRAO, "alta");
    assert.equal(TETO_PIXEL_RATIO, 2);
    assert.equal(normalizarQualidade("alta"), "alta");
    assert.equal(normalizarQualidade("nao-existe"), "alta");
    assert.equal(normalizarQualidade("Alta"), "alta");
  });

  it("o pixel ratio segue o painel, a qualidade e o teto", () => {
    assert.equal(pixelRatioEfetivo(3, "alta"), 2);
    assert.equal(pixelRatioEfetivo(1.25, "alta"), 1.25);
    assert.equal(pixelRatioEfetivo(2, "media"), 1.5);
    assert.equal(pixelRatioEfetivo(2, "baixa"), 1);
    assert.equal(pixelRatioEfetivo(0, "alta"), 1);
    assert.equal(pixelRatioEfetivo(Number.NaN, "alta"), 1);
    assert.equal(pixelRatioEfetivo(3, "desconhecida"), 2);
  });

  it("o buffer cobre largura e altura do painel", () => {
    assert.deepEqual(bufferDaPrevia(800.4, 600.2, 2), { largura: 1600, altura: 1200 });
    assert.deepEqual(bufferDaPrevia(100.9, 50.2, 1.5), { largura: 151, altura: 75 });
    assert.deepEqual(bufferDaPrevia(0, -4, 2), { largura: 2, altura: 2 });
    assert.deepEqual(bufferDaPrevia(Number.NaN, 40, Number.NaN), { largura: 1, altura: 40 });
  });

  it("os perfis baixam o custo sem desligar a luz", () => {
    const baixa = perfilPrevia("baixa");
    const alta = perfilPrevia("alta");
    assert.equal(baixa.antialias, false);
    assert.equal(baixa.sombras, true);
    assert.equal(baixa.sombraMapa, 512);
    assert.equal(baixa.reflexo, 0);
    assert.equal(alta.antialias, true);
    assert.equal(alta.sombraSuave, true);
    assert.equal(alta.sombraMapa, 2048);
    assert.equal(alta.toneMapping, true);
    assert.equal(alta.mipmaps, true);
    assert.ok(alta.anisotropia > baixa.anisotropia);
  });

  it("a sombra cobre o mundo em pixels da tela", () => {
    assert.deepEqual(frustumSombra(1280, 288), {
      esquerda: -640,
      direita: 640,
      cima: 640,
      baixo: -640,
      perto: 0.5,
      longe: 5120,
    });
    assert.equal(frustumSombra(0, 0).longe, 4);
  });

  it("pixel art é opção: o resto suaviza", () => {
    assert.equal(suavizarCanvas(false), true);
    assert.equal(suavizarCanvas(true), false);
  });

  it("o contador de FPS só fecha a amostra depois de meio segundo", () => {
    assert.deepEqual(atualizarFps(10, 0, 499), { fps: 0, reiniciar: false });
    assert.deepEqual(atualizarFps(30, 1000, 1500), { fps: 60, reiniciar: true });
    assert.deepEqual(atualizarFps(-1, 0, 1000), { fps: 0, reiniciar: false });
  });

  it("a preferência sobrevive à troca de vista e volta ao padrão", () => {
    assert.equal(lerPreferenciaPrevia().qualidade, "alta");
    assert.equal(lerPreferenciaPrevia().fps, false);
    gravarPreferenciaPrevia({ qualidade: "baixa", fps: true, pixelArt: true });
    assert.deepEqual(lerPreferenciaPrevia(), { qualidade: "baixa", fps: true, pixelArt: true });
    gravarPreferenciaPrevia({ qualidade: "outra" as "baixa" });
    assert.equal(lerPreferenciaPrevia().qualidade, "alta");
    assert.equal(lerPreferenciaPrevia().fps, true);
  });
});

describe("prévia: extensão de glTF, textura e HDRI", () => {
  afterEach(() => {
    resetarPrevia();
  });

  it("sem arquivo o pedido fica ausente e o bloco permanece", () => {
    assert.deepEqual(pedidoVisual("jogador", null), { id: "jogador", url: null, kind: "ausente" });
    assert.deepEqual(pedidoVisual("  ", ""), { id: "", url: null, kind: "ausente" });
    assert.equal(pedidoVisual("caixa", "/assets/cc0/caixa.bin").kind, "ausente");
  });

  it("reconhece glTF e textura do catálogo", () => {
    assert.deepEqual(pedidoVisual("carro/sedan", "/assets/cc0/carro/sedan.glb"), {
      id: "carro/sedan",
      url: "/assets/cc0/carro/sedan.glb",
      kind: "gltf",
    });
    assert.equal(pedidoVisual("novo/bee", "/assets/cc0/novo/bee_rest.png").kind, "textura");
    assert.equal(pedidoVisual("foto", "/assets/cc0/foto.jpg").kind, "textura");
    assert.equal(pedidoVisual("foto", "/assets/cc0/foto.webp?v=2").kind, "textura");
  });

  it("um registro externo substitui o catálogo e pode ser retirado", () => {
    registrarAssetExterno("pessoa/player_stand", "/packs/heroi.glb");
    const pedido = pedidoVisual("pessoa/player_stand", "/assets/cc0/pessoa/player_stand.png");
    assert.equal(pedido.kind, "gltf");
    assert.equal(pedido.url, "/packs/heroi.glb");
    registrarAssetExterno("pessoa/player_stand", null);
    assert.equal(pedidoVisual("pessoa/player_stand", "/assets/cc0/pessoa/player_stand.png").kind, "textura");
    registrarAssetExterno("  ", "/packs/nada.glb");
    assert.equal(externosVazios(), true);
  });

  it("HDRI só entra com caminho da mesma origem", () => {
    assert.equal(urlAmbienteHdri(null), null);
    assert.equal(urlAmbienteHdri("estudio.hdr"), null);
    assert.equal(urlAmbienteHdri("/ambientes/estudio.png"), null);
    assert.equal(urlAmbienteHdri("/ambientes/estudio.hdr"), "/ambientes/estudio.hdr");
    assert.equal(urlAmbienteHdri("https://exemplo.com/luz.exr?v=1"), null);
    assert.equal(urlAmbienteHdri("//evil.com/luz.hdr"), null);
    assert.equal(urlAmbienteHdri("file:///tmp/luz.hdr"), null);
    assert.equal(urlAmbienteHdri("javascript:alert(1)"), null);
    assert.equal(urlAmbienteHdri("data:application/octet-stream,aa"), null);
    registrarAmbienteHdri("relativo.hdr");
    assert.equal(lerAmbienteHdri(), null);
    registrarAmbienteHdri("https://exemplo.com/luz.exr");
    assert.equal(lerAmbienteHdri(), null);
    registrarAmbienteHdri("//evil.com/luz.hdr");
    assert.equal(lerAmbienteHdri(), null);
    registrarAmbienteHdri("file:///tmp/luz.hdr");
    assert.equal(lerAmbienteHdri(), null);
    registrarAmbienteHdri("/luz/sala.hdr");
    assert.equal(lerAmbienteHdri(), "/luz/sala.hdr");
    registrarAmbienteHdri(null);
    assert.equal(lerAmbienteHdri(), null);
  });

  it("glTF e textura recusam outro host, //host e file:", () => {
    assert.equal(urlMesmaOrigem("https://exemplo.com/a.glb"), null);
    assert.equal(urlMesmaOrigem("//evil.com/a.png"), null);
    assert.equal(urlMesmaOrigem("file:///tmp/a.png"), null);
    assert.equal(urlMesmaOrigem("javascript:alert(1)"), null);
    assert.equal(urlMesmaOrigem("data:image/png,xx"), null);
    assert.equal(pedidoVisual("remoto", "https://exemplo.com/a.png").kind, "ausente");
    assert.equal(pedidoVisual("remoto", "//cdn.exemplo.com/a.webp").kind, "ausente");
    assert.equal(pedidoVisual("remoto", "file:///tmp/a.glb").kind, "ausente");
    registrarAssetExterno("carro/sedan", "https://exemplo.com/carro.glb");
    assert.equal(pedidoVisual("carro/sedan", "/assets/cc0/carro/sedan.glb").url, "/assets/cc0/carro/sedan.glb");
    registrarAssetExterno("extra", "//evil.com/a.png");
    assert.equal(pedidoVisual("extra", null).kind, "ausente");
    registrarAssetExterno("extra", "file:///tmp/a.png");
    assert.equal(pedidoVisual("extra", null).kind, "ausente");
  });
});

function externosVazios(): boolean {
  registrarAssetExterno("x", "/x.glb");
  registrarAssetExterno("x", "  ");
  return pedidoVisual("x", null).kind === "ausente";
}
