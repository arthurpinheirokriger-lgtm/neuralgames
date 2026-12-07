import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { linguaGuardada, TITULOS_PAGINA } from "./titulos-pagina.ts";

function canal(valor: number) {
  const s = valor / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminancia(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = canal((n >> 16) & 255);
  const g = canal((n >> 8) & 255);
  const b = canal(n & 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(frente: string, fundo: string) {
  const clara = Math.max(luminancia(frente), luminancia(fundo));
  const escura = Math.min(luminancia(frente), luminancia(fundo));
  return (clara + 0.05) / (escura + 0.05);
}

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const stage = readFileSync(new URL("./Stage.tsx", import.meta.url), "utf8");

describe("correções de uso", () => {
  it("o título da biblioteca tem contraste de pelo menos 4,5 no painel escuro", () => {
    const fg = css.match(/--color-fg:\s*(#[0-9a-fA-F]{6})/)?.[1];
    const bg = css.match(/--color-bg:\s*(#[0-9a-fA-F]{6})/)?.[1];
    assert.equal(fg?.toLowerCase(), "#e6edf3");
    assert.equal(bg?.toLowerCase(), "#0e1114");
    assert.ok(contraste("#161821", "#0e1114") < 4.5);
    assert.ok(contraste(fg ?? "", bg ?? "") >= 4.5);
    assert.match(
      css,
      /\.mcp-doc h1,\s*\.mcp-doc h2,\s*\.mcp-doc h3\s*\{[^}]*color:\s*var\(--color-fg\)/,
    );
  });

  it("a prévia encolhida não cobre o Ajuste fino nem as outras abas", () => {
    assert.match(css, /\.mcp-ver:not\(\.is-on\) \.mcp-previa-corpo\s*\{[^}]*flex-direction:\s*column/);
    assert.match(css, /\.mcp-ver:not\(\.is-on\) \.mcp-stage\s*\{[^}]*overflow:\s*hidden/);
    assert.match(css, /\.mcp-ver:not\(\.is-on\) \.mcp-ajuste\s*\{[^}]*width:\s*auto/);
  });

  it("títulos de Origem, Packs, Sons e do play_test contrastam no painel escuro", () => {
    const fg = "#e6edf3";
    for (const fundo of ["#0e1114", "#171c21", "#141821"]) {
      assert.ok(contraste(fg, fundo) >= 4.5, `${fg} em ${fundo}`);
      assert.ok(contraste("#161821", fundo) < 4.5);
    }
    assert.match(
      css,
      /\.mcp-origem h2,\s*\.mcp-origem h3,\s*\.mcp-packs h2,\s*\.mcp-packs h3,\s*\.mcp-sons h2,\s*\.mcp-sons h3,\s*\.mcp-playtest h2,\s*\.mcp-playtest h3,[\s\S]*?color:\s*var\(--color-fg\)/,
    );
    assert.match(css, /\.mcp-conferencia h2,\s*\.mcp-conferencia h3\s*\{[^}]*color:\s*var\(--color-fg\)/);
  });

  it("Pausa, De novo e Pular têm fundo escuro com contraste de pelo menos 4,5", () => {
    assert.match(css, /\.mcp-stage-ui button,\s*\.mcp-jump\s*\{[^}]*background:\s*#0e1114/);
    assert.match(css, /\.mcp-stage-ui button,\s*\.mcp-jump\s*\{[^}]*color:\s*#e6edf3/);
    assert.ok(contraste("#e6edf3", "#0e1114") >= 4.5);
    assert.ok(contraste("#e6edf3", "#7ec8e3") < 4.5);
  });

  it("o placar de moedas sai do canvas e fica na barra da prévia", () => {
    assert.match(stage, /className="mcp-placar"/);
    assert.match(stage, /rotuloPlacar\(/);
    assert.doesNotMatch(stage, /fillRect\(PLACAR/);
    assert.doesNotMatch(stage, /fillText\(rotuloPlacar/);
  });

  it("Ajuste fino, Código e Mesa usam a tinta clara no título", () => {
    assert.match(
      css,
      /\.mcp-ajuste-topo,\s*\.mcp-ajuste-topo h2,\s*\.mcp-code h2,\s*\.mcp-ia h2\s*\{[^}]*color:\s*var\(--color-fg\)/,
    );
  });

  it("Pixel art, FPS e o link Mesa têm pelo menos 44 px de altura", () => {
    assert.match(css, /\.mcp-previa-controles button\s*\{[^}]*min-height:\s*44px/);
    assert.match(css, /\.mcp-biblioteca \.mcp-alvo-link\s*\{[^}]*min-height:\s*44px/);
  });

  it("assets-pedidos e protocolo têm título de documento e cabeçalho nos dois idiomas", () => {
    assert.equal(linguaGuardada(null), "pt");
    assert.equal(linguaGuardada("en"), "en");
    assert.equal(linguaGuardada("pt"), "pt");
    assert.equal(TITULOS_PAGINA.pedidos.pt.documento, "Packs de assets — Neuron Hub");
    assert.equal(TITULOS_PAGINA.pedidos.en.documento, "Asset packs — Neuron Hub");
    assert.equal(TITULOS_PAGINA.pedidos.pt.cabeca, "Packs de assets");
    assert.equal(TITULOS_PAGINA.pedidos.en.cabeca, "Asset packs");
    assert.equal(TITULOS_PAGINA.protocolo.pt.documento, "Protocolo — Neuron Hub");
    assert.equal(TITULOS_PAGINA.protocolo.en.documento, "Protocol — Neuron Hub");
    assert.equal(TITULOS_PAGINA.protocolo.pt.cabeca, "Protocolo");
    assert.equal(TITULOS_PAGINA.protocolo.en.cabeca, "Protocol");
    const pedidos = readFileSync(new URL("../routes/assets-pedidos.tsx", import.meta.url), "utf8");
    const protocolo = readFileSync(new URL("../routes/protocolo.tsx", import.meta.url), "utf8");
    for (const fonte of [pedidos, protocolo]) {
      assert.match(fonte, /head:\s*\(\)\s*=>/);
      assert.match(fonte, /title: titulo\.documento/);
      assert.match(fonte, /<h1>\{titulo\.cabeca\}<\/h1>/);
      assert.match(fonte, /useTituloPagina\(/);
    }
    const gancho = readFileSync(new URL("./use-titulo-pagina.ts", import.meta.url), "utf8");
    assert.match(gancho, /document\.title = TITULOS_PAGINA\[pagina\]\[proxima\]\.documento/);
  });

  it("o resultado do play_test não espreme o palco", () => {
    assert.match(css, /\.mcp-palco-caixa\s*\{[^}]*display:\s*contents/);
    assert.match(css, /\.mcp-ver\.is-on \.mcp-palco-caixa\s*\{[^}]*position:\s*relative/);
    assert.match(css, /\.mcp-ver\.is-on \.mcp-palco-caixa \.mcp-stage\s*\{[^}]*flex:\s*1 1 auto/);
    assert.match(
      css,
      /\.mcp-ver\.is-on \.mcp-palco-caixa \.mcp-playtest\s*\{[^}]*position:\s*absolute[^}]*overflow:\s*auto/,
    );
    const consoleFonte = readFileSync(new URL("./Console.tsx", import.meta.url), "utf8");
    assert.match(consoleFonte, /className="mcp-palco-caixa"/);
  });

  it("Pausa, Continuar e De novo em /jogar têm 44 px e padding", () => {
    assert.match(
      css,
      /\.mcp-stage-ui button\s*\{[^}]*min-height:\s*44px[^}]*min-width:\s*44px[^}]*padding:\s*[^;]+;/,
    );
  });
});
