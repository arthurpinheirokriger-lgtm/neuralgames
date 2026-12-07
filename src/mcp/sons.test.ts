import assert from "node:assert/strict";
import { chmod, mkdtemp, mkdir, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import { TEXTOS } from "../web/textos.ts";
import { emptyJogo, sanitizeJogo } from "./document.ts";
import { montarOpcoes, pedidoSomRecusado, registrarCreditoSom, resolverSomNaPasta, tratarSonsHttp } from "./sons-disco.ts";
import { avisoDeMidia, definirDestinoSom, definirEscolhasSom, registrarPecasPack, textoAvisoOuvir, tocarSom } from "./som.ts";
import {
  acaoDaTecla,
  comEscolha,
  escolhasDoProjeto,
  estadoDoSom,
  rotuloSomAtual,
  opcoesDePacks,
  salvarEscolha,
  type FonteSom,
} from "./sons.ts";

afterEach(() => {
  definirDestinoSom(null);
  definirEscolhasSom(undefined);
  registrarPecasPack([]);
});

describe("estados do som", () => {
  it("separa genérico, escolhido e sem som", () => {
    assert.equal(estadoDoSom("pulo", undefined), "generico");
    assert.equal(estadoDoSom("pulo", "som/impactSoft_medium_000"), "generico");
    assert.equal(estadoDoSom("vitoria", undefined), "generico");
    assert.equal(estadoDoSom("pulo", "som/laser1"), "escolhido");
    assert.equal(estadoDoSom("moeda", "musica/jingles_HIT01"), "escolhido");
    assert.equal(estadoDoSom("pulo", "som/nao-existe"), "sem");
    assert.equal(estadoDoSom("pulo", "efeito/fire_01"), "sem");
    assert.equal(estadoDoSom("fantasma", undefined), "sem");
    assert.equal(TEXTOS.pt.sons.generico, "Som genérico");
    assert.equal(TEXTOS.pt.sons.sem, "Sem som");
    assert.equal(TEXTOS.pt.sons.escolhido, "Escolhido");
    assert.equal(TEXTOS.en.sons.generico, "Generic sound");
    assert.equal(TEXTOS.en.sons.sem, "No sound");
    assert.equal(TEXTOS.en.sons.escolhido, "Chosen");
    assert.deepEqual(TEXTOS.pt.sons.eventos, {
      pulo: "Pulo",
      passo: "Passo",
      moeda: "Moeda",
      vitoria: "Vitória",
      derrota: "Derrota",
    });
    assert.deepEqual(Object.keys(TEXTOS.en.sons.eventos), Object.keys(TEXTOS.pt.sons.eventos));
    assert.equal(
      rotuloSomAtual("som/impactSoft_medium_000", "generico", [], { generico: TEXTOS.pt.sons.atualGenerico, sem: TEXTOS.pt.sons.sem }),
      "genérico",
    );
    assert.equal(
      rotuloSomAtual("som/impactSoft_medium_000", "generico", [], { generico: TEXTOS.en.sons.atualGenerico, sem: TEXTOS.en.sons.sem }),
      "generic",
    );
    assert.equal(
      rotuloSomAtual("som/laser1", "escolhido", [{ id: "som/laser1", nome: "Laser curto" }], { generico: "genérico", sem: "Sem som" }),
      "Laser curto",
    );
    assert.equal(rotuloSomAtual("pulo", "generico", [], { generico: "genérico", sem: "Sem som" }).includes("pulo"), false);
  });
});

describe("filtro de licença", () => {
  it("só oferece pack instalado com licença verde ou amarela", () => {
    const fontes: FonteSom[] = [
      {
        id: "ok",
        nome: "Ok",
        tipo: "sons",
        cor: "verde",
        instalado: true,
        credito: "",
        sons: [{ id: "som/laser1", nome: "Laser", arquivo: "/repertorio/som/laser1.ogg" }],
      },
      {
        id: "by",
        nome: "By",
        tipo: "musica",
        cor: "amarela",
        instalado: true,
        credito: "Ada",
        sons: [{ id: "musica/jingles_HIT01", nome: "Hit", arquivo: "/x" }],
      },
      {
        id: "ruim",
        nome: "Ruim",
        tipo: "sons",
        cor: "vermelha",
        instalado: true,
        credito: "",
        sons: [{ id: "som/chop", nome: "Corte", arquivo: "/x" }],
      },
      {
        id: "espera",
        nome: "Espera",
        tipo: "sons",
        cor: "verde",
        instalado: false,
        credito: "",
        sons: [{ id: "som/bookClose", nome: "Livro", arquivo: "/x" }],
      },
      {
        id: "sprite",
        nome: "Sprite",
        tipo: "sprites",
        cor: "verde",
        instalado: true,
        credito: "",
        sons: [{ id: "som/zap1", nome: "Zap", arquivo: "/x" }],
      },
    ];
    assert.deepEqual(
      opcoesDePacks(fontes).map((opcao) => opcao.id),
      ["som/laser1", "musica/jingles_HIT01"],
    );
  });

  it("ignora pack vermelho, pendente, sprite e link", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-sons-"));
    try {
      const verde = path.join(dir, "verde");
      const pastaVerde = path.join(verde, "assets/packs/passos");
      await mkdir(pastaVerde, { recursive: true });
      await writeFile(path.join(pastaVerde, "footstep_wood_000.ogg"), "ogg");
      await writeFile(path.join(pastaVerde, "moeda-nova.ogg"), "ogg");
      await writeFile(path.join(dir, "fora.ogg"), "segredo");
      await symlink(path.join(dir, "fora.ogg"), path.join(pastaVerde, "atalho.ogg"));

      const vermelho = path.join(dir, "vermelho");
      const pastaVermelha = path.join(vermelho, "assets/packs/opaco");
      await mkdir(pastaVermelha, { recursive: true });
      await writeFile(path.join(pastaVermelha, "laser1.ogg"), "ogg");

      const figura = path.join(dir, "figura");
      const pastaFigura = path.join(figura, "assets/packs/heroi");
      await mkdir(pastaFigura, { recursive: true });
      await writeFile(path.join(pastaFigura, "zap1.wav"), "wav");

      const musica = path.join(dir, "musica");
      const pastaMusica = path.join(musica, "assets/packs/vinheta");
      await mkdir(pastaMusica, { recursive: true });
      await writeFile(path.join(pastaMusica, "jingles_HIT01.ogg"), "ogg");

      const opcoes = await montarOpcoes([
        {
          status: "instalado",
          pack: "passos",
          nome: "Passos",
          tipo: "sons",
          cor: "verde",
          credito: "",
          destino: verde,
          destino_final: pastaVerde,
        },
        {
          status: "instalado",
          pack: "opaco",
          nome: "Opaco",
          tipo: "sons",
          cor: "vermelha",
          credito: "",
          destino: vermelho,
          destino_final: pastaVermelha,
        },
        {
          status: "pendente",
          pack: "vinheta",
          nome: "Vinheta",
          tipo: "musica",
          cor: "amarela",
          credito: "Ada",
          destino: musica,
          destino_final: pastaMusica,
        },
        {
          status: "instalado",
          pack: "heroi",
          nome: "Herói",
          tipo: "sprites",
          cor: "verde",
          credito: "",
          destino: figura,
          destino_final: pastaFigura,
        },
      ]);
      assert.deepEqual(
        opcoes.map((opcao) => opcao.id).sort(),
        ["som/footstep_wood_000", "som/passos/moeda-nova"].sort(),
      );
      assert.equal(
        opcoes.find((opcao) => opcao.id === "som/footstep_wood_000")?.arquivo,
        "/api/sons?arquivo=som%2Ffootstep_wood_000",
      );
      const soVerde = await montarOpcoes(
        [
          {
            status: "instalado",
            pack: "passos",
            nome: "Passos",
            tipo: "sons",
            cor: "verde",
            credito: "",
            destino: verde,
            destino_final: pastaVerde,
          },
          {
            status: "instalado",
            pack: "vinheta",
            nome: "Vinheta",
            tipo: "musica",
            cor: "amarela",
            credito: "Ada Lovelace",
            destino: musica,
            destino_final: pastaMusica,
          },
        ],
        verde,
      );
      assert.deepEqual(
        soVerde.map((opcao) => opcao.id).sort(),
        ["som/footstep_wood_000", "som/passos/moeda-nova"].sort(),
      );
      const soMusica = await montarOpcoes(
        [
          {
            status: "instalado",
            pack: "vinheta",
            nome: "Vinheta",
            tipo: "musica",
            cor: "amarela",
            credito: "Ada Lovelace",
            destino: musica,
            destino_final: pastaMusica,
          },
        ],
        musica,
      );
      assert.deepEqual(
        soMusica.map((opcao) => opcao.id),
        ["musica/jingles_HIT01"],
      );
      assert.equal(soMusica[0]?.cor, "amarela");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("escolha por projeto", () => {
  it("guarda evento → repertório sem misturar projetos", () => {
    let mapa = salvarEscolha({}, "mare", "pulo", "som/laser1");
    mapa = salvarEscolha(mapa, "patio", "pulo", "som/chop");
    mapa = salvarEscolha(mapa, "mare", "moeda", "musica/jingles_HIT01");
    assert.equal(escolhasDoProjeto(mapa, "mare").pulo, "som/laser1");
    assert.equal(escolhasDoProjeto(mapa, "mare").moeda, "musica/jingles_HIT01");
    assert.equal(escolhasDoProjeto(mapa, "patio").pulo, "som/chop");
    assert.equal(escolhasDoProjeto(mapa, "patio").moeda, undefined);
    const copia = escolhasDoProjeto(mapa, "mare");
    copia.pulo = "som/bookClose";
    assert.equal(escolhasDoProjeto(mapa, "mare").pulo, "som/laser1");

    const base = emptyJogo();
    const mare = comEscolha(base, "pulo", "som/laser1");
    const patio = comEscolha(base, "pulo", "som/chop");
    assert.equal(base.som.eventos, undefined);
    assert.equal(mare.som.eventos?.pulo, "som/laser1");
    assert.equal(patio.som.eventos?.pulo, "som/chop");
    assert.equal(comEscolha(mare, "pulo", "").som.eventos, undefined);
    assert.equal(comEscolha(mare, "pulo", "../segredo").som.eventos?.pulo, "som/laser1");
    assert.equal(salvarEscolha(mapa, "mare", "outro", "som/laser1"), mapa);

    const lido = sanitizeJogo({
      version: 1,
      som: { eventos: { pulo: "som/laser1", passo: "../x", outro: "som/chop" } },
    });
    const outro = sanitizeJogo({
      version: 1,
      som: { eventos: { pulo: "som/chop" } },
    });
    assert.equal(lido?.som.eventos?.pulo, "som/laser1");
    assert.equal(lido?.som.eventos?.passo, undefined);
    assert.equal(lido?.som.eventos?.outro, undefined);
    assert.equal(outro?.som.eventos?.pulo, "som/chop");
  });
});

describe("tocarSom", () => {
  it("respeita a escolha e não toca ao gravar", () => {
    const tocados: Array<{ url: string; volume: number }> = [];
    let bipes = 0;
    definirDestinoSom({
      arquivo(url, volume) {
        tocados.push({ url, volume });
      },
      bipe() {
        bipes += 1;
      },
    });
    definirEscolhasSom({ pulo: "som/laser1" });
    assert.equal(tocados.length, 0);
    assert.equal(bipes, 0);
    tocarSom("pulo");
    assert.equal(tocados.at(-1)?.url, "/repertorio/som/laser1.ogg");
    assert.equal(tocados.at(-1)?.volume, 0.4);
    tocarSom("moeda");
    assert.equal(tocados.at(-1)?.url, "/repertorio/som/dropLeather.ogg");
    definirEscolhasSom(undefined);
    tocarSom("pulo");
    assert.equal(tocados.at(-1)?.url, "/repertorio/som/impactSoft_medium_000.ogg");
    definirEscolhasSom({ pulo: "som/nao-existe" });
    tocarSom("pulo");
    assert.equal(bipes, 1);
    definirEscolhasSom({ vitoria: "musica/jingles_HIT01" });
    tocarSom("vitoria");
    assert.equal(tocados.at(-1)?.url, "/repertorio/musica/jingles_HIT01.ogg");
    assert.equal(tocados.at(-1)?.volume, 0.22);
    registrarPecasPack([
      { id: "som/passos/moeda-nova", arquivo: "/api/sons?arquivo=extra", classe: "som" },
    ]);
    definirEscolhasSom({ passo: "som/passos/moeda-nova" });
    tocarSom("passo");
    assert.equal(tocados.at(-1)?.url, "/api/sons?arquivo=extra");
    registrarPecasPack([
      { id: "som/laser1", arquivo: "/api/sons?arquivo=som%2Flaser1", classe: "som" },
    ]);
    definirEscolhasSom({ pulo: "som/laser1" });
    tocarSom("pulo");
    assert.equal(tocados.at(-1)?.url, "/api/sons?arquivo=som%2Flaser1");
  });
});

describe("ouvir sem arquivo", () => {
  it("404 e HTML não tocam; áudio segue; o aviso é claro nos dois idiomas", () => {
    assert.equal(avisoDeMidia(404, null), "ausente");
    assert.equal(avisoDeMidia(200, "text/html; charset=utf-8"), "ausente");
    assert.equal(avisoDeMidia(200, "application/json"), "ausente");
    assert.equal(avisoDeMidia(200, "audio/ogg"), null);
    assert.equal(avisoDeMidia(200, "audio/wav"), null);
    assert.equal(avisoDeMidia(200, "audio/mpeg"), null);
    assert.equal(avisoDeMidia(200, "application/ogg"), null);
    assert.equal(avisoDeMidia(200, null), null);
    assert.equal(textoAvisoOuvir({ ok: false, aviso: "ausente" }, TEXTOS.pt.sons), TEXTOS.pt.sons.ausente);
    assert.equal(textoAvisoOuvir({ ok: true }, TEXTOS.en.sons), "");
    assert.equal(TEXTOS.pt.sons.ausente, "Este arquivo de som não está no disco.");
    assert.equal(TEXTOS.en.sons.ausente, "This sound file is not on disk.");
  });
});

describe("crédito do som", () => {
  it("grava CREDITOS.md e recusa licença vermelha", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-sons-cred-"));
    try {
      await registrarCreditoSom({
        diretorio: dir,
        opcao: {
          id: "som/laser1",
          nome: "Laser",
          pack: "fx",
          cor: "amarela",
          credito: "Ada Lovelace — CC-BY 4.0",
        },
      });
      await registrarCreditoSom({
        diretorio: dir,
        opcao: {
          id: "som/laser1",
          nome: "Laser",
          pack: "fx",
          cor: "amarela",
          credito: "Ada Lovelace — CC-BY 4.0",
        },
      });
      const texto = await readFile(path.join(dir, "CREDITOS.md"), "utf8");
      assert.match(texto, /Ada Lovelace/);
      assert.match(texto, /CC-BY 4\.0/);
      assert.equal(
        texto.split("\n").filter((linha) => linha.trim() === "- id: som/laser1").length,
        1,
      );
      await assert.rejects(
        () =>
          registrarCreditoSom({
            diretorio: dir,
            opcao: {
              id: "som/chop",
              nome: "Corte",
              pack: "opaco",
              cor: "vermelha",
              credito: "oculto",
            },
          }),
        /recusada/,
      );
      assert.equal(
        (await readFile(path.join(dir, "CREDITOS.md"), "utf8")).includes("som/chop"),
        false,
      );
      await registrarCreditoSom({
        diretorio: dir,
        opcao: { id: "som/bookClose", nome: "Livro", pack: "ui", cor: "verde", credito: "" },
      });
      const verde = await readFile(path.join(dir, "CREDITOS.md"), "utf8");
      assert.match(verde, /CC0/);
      assert.match(verde, /não obrigatório/);
      assert.match(verde, /id: som\/bookClose/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("handler HTTP", () => {
  it("devolve JSON quando o crédito não grava", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-sons-http-"));
    const projeto = path.join(dir, "projeto");
    try {
      const pasta = path.join(projeto, "assets/packs/passos");
      await mkdir(pasta, { recursive: true });
      await writeFile(path.join(pasta, "laser1.ogg"), "ogg");
      const pedidos = path.join(dir, "pedidos.json");
      await writeFile(
        pedidos,
        JSON.stringify({
          versao: 1,
          pedidos: [
            {
              id: "pedido-passos",
              status: "instalado",
              pack: "passos",
              nome: "Passos",
              tipo: "sons",
              cor: "verde",
              credito: "",
              destino: projeto,
              destino_final: pasta,
            },
          ],
        }),
      );
      await chmod(projeto, 0o555);
      const resposta = await tratarSonsHttp(
        new Request("http://127.0.0.1:8080/api/sons", {
          method: "POST",
          headers: {
            host: "127.0.0.1:8080",
            origin: "http://127.0.0.1:8080",
            "content-type": "application/json",
            "sec-fetch-site": "same-origin",
          },
          body: JSON.stringify({ id: "som/laser1" }),
        }),
        { pedidos, projeto },
      );
      assert.equal(resposta.status, 500);
      const corpo = (await resposta.json()) as { ok?: boolean; mensagem?: string };
      assert.equal(corpo.ok, false);
      assert.match(corpo.mensagem ?? "", /Falha nos sons/);
      assert.equal(
        (await readFile(path.join(projeto, "CREDITOS.md"), "utf8").catch(() => "")).includes(
          "som/laser1",
        ),
        false,
      );
    } finally {
      await chmod(projeto, 0o755).catch(() => undefined);
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("arquivo servido", () => {
  it("entrega o ogg do pack com audio/ogg e não aponta para o repertório ausente", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-sons-ogg-"));
    const projeto = path.join(dir, "projeto");
    try {
      const pasta = path.join(projeto, "assets/packs/passos");
      await mkdir(pasta, { recursive: true });
      await writeFile(path.join(pasta, "laser1.ogg"), "OggS-bytes");
      await writeFile(path.join(pasta, "moeda-nova.ogg"), "ogg-novo");
      const pedidos = path.join(dir, "pedidos.json");
      await writeFile(
        pedidos,
        JSON.stringify({
          versao: 1,
          pedidos: [
            {
              id: "pedido-passos",
              status: "instalado",
              pack: "passos",
              nome: "Passos",
              tipo: "sons",
              cor: "verde",
              credito: "",
              destino: projeto,
              destino_final: pasta,
            },
          ],
        }),
      );
      const pedido = (id: string) =>
        tratarSonsHttp(
          new Request(`http://127.0.0.1:8080/api/sons?arquivo=${encodeURIComponent(id)}`),
          { pedidos, projeto },
        );
      const laser = await pedido("som/laser1");
      assert.equal(laser.status, 200);
      assert.equal(laser.headers.get("content-type"), "audio/ogg");
      assert.equal(laser.headers.get("x-content-type-options"), "nosniff");
      assert.equal(laser.headers.get("location"), null);
      assert.equal(Buffer.from(await laser.arrayBuffer()).toString(), "OggS-bytes");
      const novo = await pedido("som/passos/moeda-nova");
      assert.equal(novo.status, 200);
      assert.equal(novo.headers.get("content-type"), "audio/ogg");
      assert.equal(Buffer.from(await novo.arrayBuffer()).toString(), "ogg-novo");
      const sumido = await pedido("som/nao-existe");
      assert.equal(sumido.status, 404);
      const corpo = (await sumido.json()) as { mensagem?: string };
      assert.match(corpo.mensagem ?? "", /não encontrado/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("a rota não sai da pasta de sons", () => {
  it("recusa travessia, codificação, absoluto, nulo, extensão estranha e symlink para fora", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-sons-cerca-"));
    const projeto = path.join(dir, "projeto");
    const fora = path.join(dir, "segredo.ogg");
    try {
      const pasta = path.join(projeto, "assets/packs/passos");
      await mkdir(pasta, { recursive: true });
      await writeFile(path.join(pasta, "ok.ogg"), "OggS-valido");
      await writeFile(path.join(pasta, "notas.txt"), "texto secreto");
      await writeFile(fora, "VAZOU");
      await symlink(fora, path.join(pasta, "atalho.ogg"));
      const pedidos = path.join(dir, "pedidos.json");
      await writeFile(
        pedidos,
        JSON.stringify({
          versao: 1,
          pedidos: [
            {
              id: "pedido-passos",
              status: "instalado",
              pack: "passos",
              nome: "Passos",
              tipo: "sons",
              cor: "verde",
              credito: "",
              destino: projeto,
              destino_final: pasta,
            },
          ],
        }),
      );
      const pedir = (consulta: string) =>
        tratarSonsHttp(new Request(`http://127.0.0.1:8080/api/sons?arquivo=${consulta}`), {
          pedidos,
          projeto,
        });
      const semCaminho = async (resposta: Response) => {
        const texto = await resposta.text();
        assert.equal(texto.includes(dir), false);
        assert.equal(texto.includes(fora), false);
        assert.equal(texto.includes("VAZOU"), false);
        assert.equal(texto.includes("passwd"), false);
        assert.equal(texto.includes("segredo"), false);
        return texto;
      };
      const travessia = await pedir("../etc/passwd");
      assert.equal(travessia.status, 400);
      assert.match(await semCaminho(travessia), /pedido recusado/);
      const codificado = await pedir("%2e%2e%2fetc%2fpasswd");
      assert.equal(codificado.status, 400);
      assert.match(await semCaminho(codificado), /pedido recusado/);
      const barra = await pedir("..%5Cetc%5Cpasswd");
      assert.equal(barra.status, 400);
      assert.match(await semCaminho(barra), /pedido recusado/);
      const absoluto = await pedir("/etc/passwd");
      assert.equal(absoluto.status, 400);
      assert.match(await semCaminho(absoluto), /pedido recusado/);
      const nulo = await pedir("ok%00.ogg");
      assert.equal(nulo.status, 400);
      assert.match(await semCaminho(nulo), /pedido recusado/);
      const estranho = await pedir("notas.txt");
      assert.equal(estranho.status, 400);
      assert.match(await semCaminho(estranho), /pedido recusado/);
      const link = await pedir(encodeURIComponent("som/passos/atalho"));
      assert.equal(link.status, 404);
      assert.match(await semCaminho(link), /não encontrado/);
      assert.equal(await resolverSomNaPasta(pasta, path.join(pasta, "atalho.ogg")), null);
      assert.equal(
        await resolverSomNaPasta(pasta, path.join(pasta, "ok.ogg")),
        await realpath(path.join(pasta, "ok.ogg")),
      );
      const barraCodificada = await pedir("%2fetc%2fpasswd");
      assert.equal(barraCodificada.status, 400);
      assert.match(await semCaminho(barraCodificada), /pedido recusado/);
      const ok = await pedir(encodeURIComponent("som/passos/ok"));
      assert.equal(ok.status, 200);
      assert.equal(ok.headers.get("content-type"), "audio/ogg");
      assert.equal(ok.headers.get("x-content-type-options"), "nosniff");
      assert.equal(Buffer.from(await ok.arrayBuffer()).toString(), "OggS-valido");
      assert.equal(pedidoSomRecusado("som/passos/ok"), false);
      assert.equal(pedidoSomRecusado("%2fetc%2fpasswd"), true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("teclado do seletor", () => {
  it("setas escolhem, espaço ouve, Enter confirma e Esc fecha", () => {
    assert.deepEqual(acaoDaTecla("ArrowDown", 0, 3), { tipo: "mover", indice: 1 });
    assert.deepEqual(acaoDaTecla("ArrowUp", 0, 3), { tipo: "mover", indice: 0 });
    assert.deepEqual(acaoDaTecla("ArrowDown", 2, 3), { tipo: "mover", indice: 2 });
    assert.equal(acaoDaTecla(" ", 1, 3).tipo, "ouvir");
    assert.equal(acaoDaTecla("Enter", 1, 3).tipo, "confirmar");
    assert.equal(acaoDaTecla("Escape", 1, 3).tipo, "fechar");
    assert.equal(acaoDaTecla("KeyA", 1, 3).tipo, "ignorar");
  });
});
