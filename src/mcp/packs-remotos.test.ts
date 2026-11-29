import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { deflateRawSync, crc32 } from "node:zlib";
import { guardar, type Acesso } from "./porta.server.ts";
import { textoFerramentaPublica } from "./publico.ts";
import { TOOLS } from "./schema.ts";
import {
  caminhoManifestoPadrao,
  extrairZip,
  executarFerramentaPacks,
  instalarPedidoRemoto,
  tratarPacksHttp,
  type ContextoPacks,
} from "./packs-remotos.ts";

const ACESSO: Acesso = { token: "token-de-teste", hosts: [], origens: [], cors: [] };
const LOCAL = {} as const;

type ItemZip = { nome: string; dados: Buffer; method?: 0 | 8; modo?: number };

function montarZip(itens: ItemZip[]): Buffer {
  const locais: Buffer[] = [];
  const centrais: Buffer[] = [];
  let offset = 0;
  for (const item of itens) {
    const method = item.method ?? 0;
    const comp = method === 8 ? deflateRawSync(item.dados) : item.dados;
    const crc = crc32(item.dados) >>> 0;
    const nome = Buffer.from(item.nome, "utf8");
    const local = Buffer.alloc(30 + nome.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(item.dados.length, 22);
    local.writeUInt16LE(nome.length, 26);
    nome.copy(local, 30);
    locais.push(local, comp);
    const externo = ((item.modo ?? 0) << 16) >>> 0;
    const central = Buffer.alloc(46 + nome.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(item.dados.length, 24);
    central.writeUInt16LE(nome.length, 28);
    central.writeUInt32LE(externo, 38);
    central.writeUInt32LE(offset, 42);
    nome.copy(central, 46);
    centrais.push(central);
    offset += local.length + comp.length;
  }
  const cd = Buffer.concat(centrais);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(itens.length, 8);
  eocd.writeUInt16LE(itens.length, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locais, cd, eocd]);
}

function sha(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

async function contexto(
  dir: string,
  packs: unknown[],
  projeto: string,
  baixar?: ContextoPacks["baixar"],
): Promise<ContextoPacks> {
  const manifesto = path.join(dir, "manifesto.json");
  await writeFile(manifesto, JSON.stringify({ versao: 1, packs }));
  return {
    manifesto,
    pedidos: path.join(dir, "pedidos.json"),
    projeto,
    limiteZip: 1024 * 1024,
    limiteExtraido: 1024 * 1024,
    limiteArquivos: 30,
    limiteRazao: 100,
    baixar,
  };
}

function packInstalavel(id: string, zip: Buffer, extra: Record<string, unknown> = {}) {
  return {
    id,
    nome: "Herói",
    tipo: "sprites",
    exemplo: false,
    licenca: "cc0",
    credito: "",
    url: "https://exemplo.test/pack.zip",
    tamanho: zip.length,
    sha256: sha(zip),
    nota: "",
    ...extra,
  };
}

describe("packs remotos", () => {
  it("pedido sem aprovação não instala, mesmo com status no argumento", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-pend-"));
    try {
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      const zip = montarZip([{ nome: "heroi.png", dados: Buffer.from("png") }]);
      let baixou = false;
      const ctx = await contexto(dir, [packInstalavel("heroi", zip)], projeto, async () => {
        baixou = true;
        return zip;
      });
      const pedido = await executarFerramentaPacks(
        "install_pack",
        { pack: "heroi", destino: projeto, status: "aprovado", decisao: "aprovar" },
        ctx,
        LOCAL,
      );
      assert.equal(pedido.ok, true, pedido.texto);
      assert.match(pedido.texto, /Pedido pendente:/);
      assert.match(pedido.texto, /Destino:/);
      assert.match(pedido.texto, /CREDITOS\.md/);
      assert.match(pedido.texto, /Tamanho no manifesto/);
      assert.match(pedido.texto, /A IA não pode aprovar/);
      assert.equal(baixou, false);
      const id = /Pedido pendente: ([0-9a-f]+)/.exec(pedido.texto)?.[1] ?? "";
      const cru = JSON.parse(await readFile(ctx.pedidos, "utf8")) as {
        pedidos: Array<{ status: string }>;
      };
      assert.equal(cru.pedidos[0]?.status, "pendente");
      const cedo = await instalarPedidoRemoto(ctx, id);
      assert.equal(cedo.ok, false);
      assert.match(cedo.texto, /pendente/);
      assert.equal(baixou, false);
      assert.equal((await readdir(projeto)).includes("assets"), false);
      assert.equal((await readdir(projeto)).includes("CREDITOS.md"), false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("licença vermelha e exemplo não instalam", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-red-"));
    try {
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      let baixou = false;
      const baixar = async () => {
        baixou = true;
        return Buffer.from("zip");
      };
      const vermelho = {
        id: "pack-opaco",
        nome: "Origem opaca",
        tipo: "sons",
        exemplo: false,
        licenca: "indefinida",
        credito: "",
        url: "https://exemplo.test/opaco.zip",
        tamanho: 12,
        sha256: "ab".repeat(32),
        nota: "",
      };
      const ctx = await contexto(dir, [vermelho], projeto, baixar);
      const recusa = await executarFerramentaPacks(
        "install_pack",
        { pack: "pack-opaco", destino: projeto },
        ctx,
        LOCAL,
      );
      assert.equal(recusa.ok, false);
      assert.match(recusa.texto, /vermelha|não clara|não pode ser instalado/);
      assert.equal(baixou, false);
      await assert.rejects(readFile(ctx.pedidos, "utf8"));
      assert.equal((await readdir(projeto)).includes("assets"), false);

      const repo = await contexto(dir, [], projeto, baixar);
      repo.manifesto = caminhoManifestoPadrao();
      const lista = await executarFerramentaPacks("packs_list", { tipo: "sprites" }, repo, LOCAL);
      assert.match(lista.texto, /exemplo-sprites/);
      assert.match(lista.texto, /exemplo/);
      const exemplo = await executarFerramentaPacks(
        "install_pack",
        { pack: "exemplo-sprites", destino: projeto },
        repo,
        LOCAL,
      );
      assert.equal(exemplo.ok, false);
      assert.match(exemplo.texto, /exemplo/);
      assert.equal(baixou, false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("sha256 errado não instala", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-sha-"));
    try {
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      const zip = montarZip([{ nome: "heroi.png", dados: Buffer.from("png-certo") }]);
      const pack = packInstalavel("heroi", zip);
      pack.sha256 = sha(Buffer.from("outro-arquivo"));
      let baixou = false;
      const ctx = await contexto(dir, [pack], projeto, async () => {
        baixou = true;
        return zip;
      });
      const pedido = await executarFerramentaPacks(
        "install_pack",
        { pack: "heroi", destino: projeto },
        ctx,
        LOCAL,
      );
      assert.equal(pedido.ok, true, pedido.texto);
      const id = /Pedido pendente: ([0-9a-f]+)/.exec(pedido.texto)?.[1] ?? "";
      const http = await tratarPacksHttp(
        new Request("http://127.0.0.1:8080/api/packs-remotos", {
          method: "POST",
          headers: {
            host: "127.0.0.1:8080",
            origin: "http://127.0.0.1:8080",
            "content-type": "application/json",
            "sec-fetch-site": "same-origin",
          },
          body: JSON.stringify({ id, decisao: "aprovar" }),
        }),
        ctx,
        LOCAL,
      );
      assert.equal(http.status, 409);
      const corpo = (await http.json()) as { mensagem?: string };
      assert.match(corpo.mensagem ?? "", /sha256/);
      assert.equal(baixou, true);
      assert.equal((await readdir(projeto)).includes("assets"), false);
      assert.equal((await readdir(projeto)).includes("CREDITOS.md"), false);
      assert.equal(
        (await readdir(projeto)).some((nome) => nome.startsWith(".pack-")),
        false,
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("path traversal é recusado e nada sai da pasta", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-trav-"));
    try {
      const projeto = path.join(dir, "projeto");
      const fora = path.join(dir, "fora");
      await mkdir(projeto);
      await mkdir(fora);
      await writeFile(path.join(fora, "segredo.txt"), "SEGREDO");
      const zip = montarZip([
        { nome: "ok.txt", dados: Buffer.from("ok") },
        { nome: "../fora/segredo.txt", dados: Buffer.from("INVADIU") },
        { nome: "..\\fora\\outro.txt", dados: Buffer.from("INVADIU") },
        { nome: "/tmp/absoluto.txt", dados: Buffer.from("INVADIU") },
      ]);
      const ctx = await contexto(dir, [packInstalavel("heroi", zip)], projeto, async () => zip);
      const pedido = await executarFerramentaPacks(
        "install_pack",
        { pack: "heroi", destino: projeto },
        ctx,
        LOCAL,
      );
      const id = /Pedido pendente: ([0-9a-f]+)/.exec(pedido.texto)?.[1] ?? "";
      const decidido = await tratarPacksHttp(
        new Request("http://127.0.0.1:8080/api/packs-remotos", {
          method: "POST",
          headers: {
            host: "127.0.0.1:8080",
            origin: "http://127.0.0.1:8080",
            "content-type": "application/json",
            "sec-fetch-site": "same-origin",
          },
          body: JSON.stringify({ id, decisao: "aprovar" }),
        }),
        ctx,
        LOCAL,
      );
      assert.equal(decidido.status, 409);
      const corpo = (await decidido.json()) as { mensagem?: string };
      assert.match(corpo.mensagem ?? "", /recusado|inseguro/);
      assert.equal(await readFile(path.join(fora, "segredo.txt"), "utf8"), "SEGREDO");
      assert.equal((await readdir(fora)).includes("outro.txt"), false);
      assert.equal((await readdir(projeto)).includes("assets"), false);
      assert.equal((await readdir(projeto)).includes("ok.txt"), false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("recusa link simbólico, zip bomb e tamanho mentido", () => {
    const link = montarZip([{ nome: "atalho.txt", dados: Buffer.from("x"), modo: 0o120777 }]);
    const recusaLink = extrairZip(link, { zip: 10000, extraido: 10000, arquivos: 10, razao: 100 });
    assert.equal(recusaLink.ok, false);
    if (!recusaLink.ok) assert.match(recusaLink.texto, /link simbólico/);

    const grande = Buffer.alloc(40_000, 0);
    const bomba = montarZip([{ nome: "zero.bin", dados: grande, method: 8 }]);
    const recusaBomba = extrairZip(bomba, {
      zip: 1024 * 1024,
      extraido: 1024 * 1024,
      arquivos: 10,
      razao: 5,
    });
    assert.equal(recusaBomba.ok, false);
    if (!recusaBomba.ok) assert.match(recusaBomba.texto, /limite/);

    const mentira = montarZip([{ nome: "zero.bin", dados: grande, method: 8 }]);
    const central = mentira.lastIndexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
    assert.ok(central > 0);
    mentira.writeUInt32LE(10, central + 24);
    const recusaMentira = extrairZip(mentira, {
      zip: 1024 * 1024,
      extraido: 1024 * 1024,
      arquivos: 10,
      razao: 100,
    });
    assert.equal(recusaMentira.ok, false);
  });

  it("grava CREDITOS.md e os arquivos depois da aprovação", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-ok-"));
    try {
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      await writeFile(path.join(projeto, "CREDITOS.md"), "# Créditos\n\nLinha antiga\n");
      const zip = montarZip([
        { nome: "heroi.png", dados: Buffer.from("png-heroi") },
        { nome: "notas/leia.txt", dados: Buffer.from("texto"), method: 8 },
      ]);
      const pack = packInstalavel("heroi", zip, {
        licenca: "cc-by",
        credito: "Herói por Ada Lovelace — CC-BY 4.0",
        nome: "Herói",
        tipo: "sprites",
      });
      const ctx = await contexto(dir, [pack], projeto, async () => zip);
      const pedido = await executarFerramentaPacks(
        "install_pack",
        { pack: "heroi", destino: projeto },
        ctx,
        LOCAL,
      );
      assert.match(pedido.texto, /amarela|Crédito obrigatório/);
      assert.match(pedido.texto, /Ada Lovelace/);
      const id = /Pedido pendente: ([0-9a-f]+)/.exec(pedido.texto)?.[1] ?? "";
      const aprovado = await tratarPacksHttp(
        new Request("http://127.0.0.1:8080/api/packs-remotos", {
          method: "POST",
          headers: {
            host: "127.0.0.1:8080",
            origin: "http://127.0.0.1:8080",
            "content-type": "application/json",
            "sec-fetch-site": "same-origin",
          },
          body: JSON.stringify({ id, decisao: "aprovar" }),
        }),
        ctx,
        LOCAL,
      );
      assert.equal(aprovado.status, 200);
      const pasta = path.join(projeto, "assets/packs/heroi");
      assert.equal(await readFile(path.join(pasta, "heroi.png"), "utf8"), "png-heroi");
      assert.equal(await readFile(path.join(pasta, "notas/leia.txt"), "utf8"), "texto");
      const creditos = await readFile(path.join(projeto, "CREDITOS.md"), "utf8");
      assert.match(creditos, /Linha antiga/);
      assert.match(creditos, /Ada Lovelace/);
      assert.match(creditos, /CC-BY 4\.0/);
      assert.match(creditos, /id: heroi/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("lista filtra por tipo", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-lista-"));
    try {
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      const zip = montarZip([{ nome: "a.png", dados: Buffer.from("a") }]);
      const ctx = await contexto(
        dir,
        [
          packInstalavel("heroi", zip, { tipo: "sprites", nome: "Herói" }),
          packInstalavel("trilha", zip, { tipo: "musica", nome: "Trilha", id: "trilha" }),
          packInstalavel("ceu", zip, { tipo: "ceus", nome: "Céu", id: "ceu" }),
        ],
        projeto,
      );
      const lista = await executarFerramentaPacks("packs_list", { tipo: "sprites" }, ctx, LOCAL);
      assert.match(lista.texto, /heroi/);
      assert.equal(lista.texto.includes("trilha"), false);
      const musica = await executarFerramentaPacks("packs_list", { tipo: "música" }, ctx, LOCAL);
      assert.match(musica.texto, /trilha/);
      assert.equal(musica.texto.includes("heroi"), false);
      const ceu = await executarFerramentaPacks(
        "packs_list",
        { tipo: "hdri", busca: "ceu" },
        ctx,
        LOCAL,
      );
      assert.match(ceu.texto, /ceu/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("modo público bloqueia lista, pedido e aprovação", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-pub-"));
    try {
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      const zip = montarZip([{ nome: "a.png", dados: Buffer.from("a") }]);
      let baixou = false;
      const ctx = await contexto(
        dir,
        [packInstalavel("pack-secreto-remoto", zip, { nome: "Secreto" })],
        projeto,
        async () => {
          baixou = true;
          return zip;
        },
      );
      const publico = { VERCEL: "1" };
      const lista = await executarFerramentaPacks("packs_list", {}, ctx, publico);
      assert.equal(lista.ok, true);
      assert.equal(lista.texto, "Nenhum pack no catálogo.");
      assert.doesNotMatch(lista.texto, /pack-secreto-remoto/);
      const pedido = await executarFerramentaPacks(
        "install_pack",
        { pack: "pack-secreto-remoto", destino: projeto },
        ctx,
        publico,
      );
      assert.equal(pedido.ok, false);
      assert.match(pedido.texto, /desligada/);
      assert.equal(baixou, false);
      const get = await tratarPacksHttp(
        new Request("http://neuralgames.example/api/packs-remotos"),
        ctx,
        publico,
      );
      assert.equal(get.status, 200);
      const corpo = (await get.json()) as { pedidos: unknown[]; packs: unknown[] };
      assert.deepEqual(corpo.pedidos, []);
      assert.deepEqual(corpo.packs, []);
      const post = await tratarPacksHttp(
        new Request("http://neuralgames.example/api/packs-remotos", {
          method: "POST",
          headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
          body: JSON.stringify({ id: "x", decisao: "aprovar" }),
        }),
        ctx,
        publico,
      );
      assert.equal(post.status, 403);
      assert.equal((await readdir(projeto)).includes("assets"), false);
      const ferramenta = textoFerramentaPublica("install_pack");
      assert.equal(ferramenta?.erro, true);
      assert.match(ferramenta?.texto ?? "", /desligada/);
      assert.equal(textoFerramentaPublica("packs_list")?.erro, false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("o POST sem a mesa não baixa, e com a mesa instala", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-http-"));
    try {
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      const zip = montarZip([{ nome: "bloco.png", dados: Buffer.from("bloco") }]);
      let baixou = 0;
      const ctx = await contexto(
        dir,
        [packInstalavel("bloco", zip, { nome: "Bloco" })],
        projeto,
        async () => {
          baixou += 1;
          return zip;
        },
      );
      const pedido = await executarFerramentaPacks(
        "install_pack",
        { pack: "bloco", destino: projeto },
        ctx,
        LOCAL,
      );
      const id = /Pedido pendente: ([0-9a-f]+)/.exec(pedido.texto)?.[1] ?? "";
      const cruzado = new Request("http://127.0.0.1:8080/api/packs-remotos", {
        method: "POST",
        headers: {
          host: "127.0.0.1:8080",
          origin: "http://127.0.0.1:8080",
          "content-type": "application/json",
          authorization: "Bearer token-de-teste",
          "sec-fetch-site": "cross-site",
        },
        body: JSON.stringify({ id, decisao: "aprovar" }),
      });
      const negado = await guardar(cruzado, () => tratarPacksHttp(cruzado, ctx, LOCAL), {
        acesso: ACESSO,
        sessao: async () => false,
      });
      assert.equal(negado.status, 403);
      assert.equal(baixou, 0);
      const okReq = new Request("http://127.0.0.1:8080/api/packs-remotos", {
        method: "POST",
        headers: {
          host: "127.0.0.1:8080",
          origin: "http://127.0.0.1:8080",
          "content-type": "application/json",
          authorization: "Bearer token-de-teste",
          "sec-fetch-site": "same-origin",
        },
        body: JSON.stringify({ id, decisao: "aprovar" }),
      });
      const ok = await guardar(okReq, () => tratarPacksHttp(okReq, ctx, LOCAL), {
        acesso: ACESSO,
        sessao: async () => false,
      });
      assert.equal(ok.status, 200);
      assert.equal(baixou, 1);
      assert.equal(
        await readFile(path.join(projeto, "assets/packs/bloco/bloco.png"), "utf8"),
        "bloco",
      );
      const creditos = await readFile(path.join(projeto, "CREDITOS.md"), "utf8");
      assert.match(creditos, /CC0/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("as ferramentas entram no protocolo e rodam no servidor", async () => {
    const apply = await readFile(new URL("./apply.ts", import.meta.url), "utf8");
    for (const nome of ["packs_list", "install_pack"] as const) {
      assert.equal(
        TOOLS.some((tool) => tool.name === nome),
        true,
        nome,
      );
      assert.match(apply, new RegExp(`name === "${nome}"`));
    }
  });
});
