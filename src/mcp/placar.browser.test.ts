import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import { describe, it, before, after } from "node:test";
import { chromium, type Browser, type Page } from "playwright";

const ORIGEM = "http://127.0.0.1:8080";
const TELAS = [
  { largura: 1280, altura: 800 },
  { largura: 375, altura: 800 },
  { largura: 320, altura: 640 },
] as const;
const ALTURAS_BAIXAS = [163.5, 256, 305.1] as const;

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

  type Caixa = { x: number; y: number; width: number; height: number };
  type Cena = {
    texto: string;
    scrollWidth: number;
    clientWidth: number;
    scrollHeight: number;
    clientHeight: number;
    placar: Caixa | null;
    titulo: Caixa | null;
    paineis: Caixa[];
    faixas: Caixa[];
    denovo: (Caixa & { nowrap: string }) | null;
    pausa: (Caixa & { nowrap: string }) | null;
  };

  async function lerCena(pagina: Page): Promise<Cena> {
    await pagina.locator(".mcp-placar").filter({ hasText: "moedas" }).waitFor({ timeout: 8000 });
    return pagina.evaluate(() => {
      const ler = (el: Element | null) => {
        if (!el) return null;
        const caixa = el.getBoundingClientRect();
        if (caixa.width < 1 || caixa.height < 1) return null;
        return { x: caixa.x, y: caixa.y, width: caixa.width, height: caixa.height };
      };
      const placar = document.querySelector(".mcp-placar");
      const botao = (rotulo: string) =>
        [...document.querySelectorAll(".mcp-stage-ui button")].find((item) => item.textContent?.trim() === rotulo) ?? null;
      const denovo = botao("De novo");
      const pausa = botao("Pausa");
      const comLinha = (el: Element | null) => {
        const caixa = ler(el);
        return caixa && el ? { ...caixa, nowrap: getComputedStyle(el).whiteSpace } : null;
      };
      return {
        texto: placar?.textContent ?? "",
        scrollWidth: placar instanceof HTMLElement ? placar.scrollWidth : 0,
        clientWidth: placar instanceof HTMLElement ? placar.clientWidth : 0,
        scrollHeight: placar instanceof HTMLElement ? placar.scrollHeight : 0,
        clientHeight: placar instanceof HTMLElement ? placar.clientHeight : 0,
        placar: ler(placar),
        titulo: ler(document.querySelector(".mcp-stage-ui .mcp-hud")),
        paineis: [...document.querySelectorAll(".mcp-camada p")].flatMap((el) => {
          const caixa = ler(el);
          return caixa ? [caixa] : [];
        }),
        faixas: [...document.querySelectorAll(".mcp-previa-controles")].flatMap((el) => {
          const caixa = ler(el);
          return caixa ? [caixa] : [];
        }),
        denovo: comLinha(denovo),
        pausa: comLinha(pausa),
      };
    });
  }

  function afirmarCena(cena: Cena, onde: string) {
    assert.match(cena.texto, /moedas/, `${onde}: moedas sumiu (${cena.texto})`);
    assert.equal(cena.texto.includes("…") || cena.texto.includes("..."), false, `${onde}: placar com reticências`);
    assert.ok(cena.scrollWidth <= cena.clientWidth + 1, `${onde}: placar cortado na largura`);
    assert.ok(cena.scrollHeight <= cena.clientHeight + 1, `${onde}: placar cortado na altura`);
    assert.ok(cena.placar, `${onde}: placar sem caixa`);
    assert.ok(cena.paineis.length > 0, `${onde}: painel da fase ausente`);
    for (const painel of cena.paineis) {
      assert.equal(cruza(cena.placar, painel), false, `${onde}: placar sobre o painel`);
      if (cena.titulo) assert.equal(cruza(cena.titulo, painel), false, `${onde}: título sobre o painel`);
    }
    assert.equal(cena.denovo?.nowrap, "nowrap", `${onde}: De novo pode quebrar`);
    assert.equal(cena.pausa?.nowrap, "nowrap", `${onde}: Pausa pode quebrar`);
    assert.ok(cena.denovo && cena.denovo.height <= 50, `${onde}: De novo quebrou (${cena.denovo?.height})`);
    assert.ok(cena.pausa && cena.pausa.height <= 50, `${onde}: Pausa quebrou (${cena.pausa?.height})`);
    for (const faixa of cena.faixas) {
      assert.equal(cruza(cena.placar, faixa), false, `${onde}: placar sobre a faixa`);
      if (cena.denovo) assert.equal(cruza(cena.denovo, faixa), false, `${onde}: De novo sobre a faixa`);
      if (cena.pausa) assert.equal(cruza(cena.pausa, faixa), false, `${onde}: Pausa sobre a faixa`);
    }
  }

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

  for (const tela of TELAS) {
    it(`placar inteiro e botões numa linha em ${tela.largura}×${tela.altura}`, async () => {
      const pagina: Page = await browser.newPage({ viewport: { width: tela.largura, height: tela.altura } });
      try {
        await pagina.goto(`${ORIGEM}/jogar/mare`, { waitUntil: "networkidle" });
        afirmarCena(await lerCena(pagina), `${tela.largura}×${tela.altura}`);
        await pausaEDeNovo(pagina);
      } finally {
        await pagina.close();
      }
    });
  }

  it("a prévia de 351 px e os palcos baixos não cortam o placar", async () => {
    const pagina = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    try {
      await pagina.goto(`${ORIGEM}/estudio`, { waitUntil: "networkidle" });
      await pagina.getByRole("button", { name: "Sons", exact: true }).first().click();
      const estreita = await lerCena(pagina);
      const largura = await pagina.locator(".mcp-ver .mcp-stage").evaluate((el) => el.getBoundingClientRect().width);
      assert.ok(largura > 330 && largura < 380, `prévia com ${largura}px`);
      afirmarCena(estreita, "prévia 351");
      await pagina.getByRole("button", { name: "Prévia", exact: true }).first().click();
      for (const altura of ALTURAS_BAIXAS) {
        await pagina.locator(".mcp-stage").evaluate((el, valor) => {
          if (el instanceof HTMLElement) el.style.height = `${valor}px`;
        }, altura);
        await pagina.evaluate(() => new Promise((resolver) => requestAnimationFrame(() => requestAnimationFrame(() => resolver(null)))));
        afirmarCena(await lerCena(pagina), `palco ${altura}`);
      }
      await pausaEDeNovo(pagina);
    } finally {
      await pagina.close();
    }
  });

  it("Pausa e De novo respondem no pátio", async () => {
    const pagina = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    try {
      await pagina.goto(`${ORIGEM}/jogar/patio`, { waitUntil: "networkidle" });
      await pausaEDeNovo(pagina);
    } finally {
      await pagina.close();
    }
  });
});
