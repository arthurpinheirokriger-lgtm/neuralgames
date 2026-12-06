import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { describe, it, before, after } from "node:test";
import { chromium, type Browser, type Page } from "playwright";

const ORIGEM = "http://127.0.0.1:8080";
const LARGURAS = [1280, 375, 320] as const;
const ALTURA = 800;

function cruza(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

async function servidorNoAr() {
  try {
    const resposta = await fetch(`${ORIGEM}/jogar/mare`);
    return resposta.ok;
  } catch {
    return false;
  }
}

async function esperarServidor() {
  const prazo = Date.now() + 40_000;
  while (Date.now() < prazo) {
    if (await servidorNoAr()) return;
    await new Promise((resolver) => setTimeout(resolver, 250));
  }
  throw new Error("o servidor de desenvolvimento não respondeu");
}

describe("placar no jogo", () => {
  let browser: Browser;
  let filho: ChildProcess | null = null;

  before(async () => {
    if (!(await servidorNoAr())) {
      filho = spawn("npm", ["run", "dev"], { stdio: "ignore" });
      await esperarServidor();
    }
    const chrome = ["/usr/local/bin/google-chrome", "/usr/bin/google-chrome"].find((caminho) => existsSync(caminho));
    browser = await chromium.launch({
      headless: true,
      executablePath: chrome,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });
  });

  after(async () => {
    await browser?.close();
    filho?.kill();
  });

  async function pausaEDeNovo(pagina: Page) {
    const pausa = pagina.locator(".mcp-stage-ui button", { hasText: "Pausa" }).first();
    await pausa.waitFor({ timeout: 8000 });
    const clicavel = await pagina.evaluate(() => {
      const botao = [...document.querySelectorAll(".mcp-stage-ui button")].find((item) => item.textContent?.trim() === "Pausa");
      if (!(botao instanceof HTMLElement)) return false;
      const caixa = botao.getBoundingClientRect();
      const sob = document.elementFromPoint(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
      return sob === botao || botao.contains(sob);
    });
    assert.equal(clicavel, true, "o canvas fica por cima de Pausa");
    const placar = pagina.locator(".mcp-placar");
    if (await placar.count()) {
      assert.equal(await placar.evaluate((el) => getComputedStyle(el).pointerEvents), "none");
    }
    await pausa.click();
    await pagina.locator(".mcp-stage-ui button", { hasText: "Continuar" }).first().waitFor({ timeout: 4000 });
    await pagina.locator(".mcp-stage-ui button", { hasText: "De novo" }).first().click();
    await pagina.locator(".mcp-stage-ui button", { hasText: "Pausa" }).first().waitFor({ timeout: 4000 });
  }

  for (const largura of LARGURAS) {
    it(`não cobre o texto da sala nem a faixa de controles em ${largura}×${ALTURA}`, async () => {
      const pagina: Page = await browser.newPage({ viewport: { width: largura, height: ALTURA } });
      try {
        await pagina.goto(`${ORIGEM}/jogar/mare`, { waitUntil: "networkidle" });
        await pagina.locator(".mcp-placar").filter({ hasText: "moedas" }).waitFor({ timeout: 8000 });
        const caixas = await pagina.evaluate(() => {
          const ler = (el: Element | null) => {
            if (!el) return null;
            const caixa = el.getBoundingClientRect();
            if (caixa.width < 1 || caixa.height < 1) return null;
            return { x: caixa.x, y: caixa.y, width: caixa.width, height: caixa.height };
          };
          const placar = ler(document.querySelector(".mcp-placar"));
          const paineis = [...document.querySelectorAll(".mcp-camada p")].flatMap((el) => {
            const caixa = ler(el);
            return caixa ? [caixa] : [];
          });
          const faixas = [...document.querySelectorAll(".mcp-previa-controles")].flatMap((el) => {
            const caixa = ler(el);
            return caixa ? [caixa] : [];
          });
          return { placar, paineis, faixas };
        });
        assert.ok(caixas.placar, "o placar não apareceu");
        assert.ok(caixas.paineis.length > 0, "o texto da sala não apareceu");
        for (const painel of caixas.paineis) {
          assert.equal(cruza(caixas.placar, painel), false, `placar sobre o painel em ${largura}px`);
        }
        for (const faixa of caixas.faixas) {
          assert.equal(cruza(caixas.placar, faixa), false, `placar sobre a faixa de controles em ${largura}px`);
        }
        if (largura === 1280 || largura === 375) await pausaEDeNovo(pagina);
      } finally {
        await pagina.close();
      }
    });
  }

  it("Pausa e De novo respondem no pátio e na prévia", async () => {
    const pagina = await browser.newPage({ viewport: { width: 1280, height: ALTURA } });
    try {
      await pagina.goto(`${ORIGEM}/jogar/patio`, { waitUntil: "networkidle" });
      await pausaEDeNovo(pagina);
      await pagina.goto(`${ORIGEM}/estudio`, { waitUntil: "networkidle" });
      await pausaEDeNovo(pagina);
    } finally {
      await pagina.close();
    }
  });
});
