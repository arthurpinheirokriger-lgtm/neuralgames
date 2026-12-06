import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmod,
  lstat,
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { deflateRawSync, crc32 } from "node:zlib";
import { gravarCreditos, gravarSemSeguirLink } from "./creditos.ts";
import { guardar, type Acesso } from "./porta.server.ts";
import { textoFerramentaPublica } from "./publico.ts";
import { TOOLS } from "./schema.ts";
import {
  baixarUrlSegura,
  caminhoManifestoPadrao,
  caminhoNoZip,
  decidirPackRemoto,
  extrairZip,
  executarFerramentaPacks,
  resumoPack,
  HOSTS_PACK_PADRAO,
  hostsDePacks,
  instalarPedidoRemoto,
  ipProibido,
  LIMITE_PENDENTES,
  MENSAGEM_MUITOS_PEDIDOS,
  TIMEOUT_DOWNLOAD_MS,
  tratarPacksHttp,
  type ContextoPacks,
  type EnderecoFixo,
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
      await writeFile(
        path.join(projeto, "CREDITS.md"),
        "# Créditos\n\n## Herói\n\n- id: heroi\n- crédito: antigo\n\n## Outro\n\n- id: outro\n- crédito: manter\n",
      );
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
      const corpo = (await aprovado.json()) as {
        origens?: Array<{ caminho: string; licenca: string; pack: string; tipo: string; origem: string }>;
      };
      assert.equal(
        corpo.origens?.some(
          (item) =>
            item.caminho === "assets/packs/heroi/heroi.png" &&
            item.licenca === "CC-BY 4.0" &&
            item.pack === "Herói" &&
            item.origem === "pack" &&
            item.tipo === "arte",
        ),
        true,
      );
      assert.equal(
        corpo.origens?.some((item) => item.caminho === "assets/packs/heroi/notas/leia.txt" && item.tipo === "texto"),
        true,
      );
      const pasta = path.join(projeto, "assets/packs/heroi");
      assert.equal(await readFile(path.join(pasta, "heroi.png"), "utf8"), "png-heroi");
      assert.equal(await readFile(path.join(pasta, "notas/leia.txt"), "utf8"), "texto");
      const creditos = await readFile(path.join(projeto, "CREDITOS.md"), "utf8");
      assert.match(creditos, /Linha antiga/);
      assert.match(creditos, /Ada Lovelace/);
      assert.match(creditos, /CC-BY 4\.0/);
      assert.match(creditos, /id: heroi/);
      assert.match(creditos, /id: outro/);
      assert.match(creditos, /manter/);
      assert.equal(creditos.includes("crédito: antigo"), false);
      assert.equal(
        creditos.split("\n").filter((linha) => linha.trim() === "- id: heroi").length,
        1,
      );
      assert.equal(
        await readFile(path.join(projeto, "CREDITS.md"), "utf8"),
        "# Créditos\n\n## Herói\n\n- id: heroi\n- crédito: antigo\n\n## Outro\n\n- id: outro\n- crédito: manter\n",
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("não segue CREDITS.md nem CREDITOS.md quando são links", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-link-cred-"));
    try {
      const fora = path.join(dir, "fora.md");
      await writeFile(fora, "SEGREDO-CREDITO\n- id: secreto\n");
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      await symlink(fora, path.join(projeto, "CREDITS.md"));
      await gravarCreditos({
        diretorio: projeto,
        bloco: "## Novo\n\n- id: novo\n- crédito: ok\n",
        id: "novo",
      });
      assert.equal((await lstat(path.join(projeto, "CREDITS.md"))).isSymbolicLink(), true);
      assert.equal(await readFile(fora, "utf8"), "SEGREDO-CREDITO\n- id: secreto\n");
      const escrito = await readFile(path.join(projeto, "CREDITOS.md"), "utf8");
      assert.equal(escrito.includes("SEGREDO-CREDITO"), false);
      assert.match(escrito, /id: novo/);
      const livre = path.join(dir, "livre");
      await mkdir(livre);
      const original = "# Créditos\n\nTexto livre sem id.\n";
      await writeFile(path.join(livre, "CREDITS.md"), original);
      await gravarCreditos({
        diretorio: livre,
        bloco: "## Novo\n\n- id: novo\n- crédito: ok\n",
        id: "novo",
      });
      assert.equal(await readFile(path.join(livre, "CREDITS.md"), "utf8"), original);
      assert.match(await readFile(path.join(livre, "CREDITOS.md"), "utf8"), /Texto livre sem id/);

      const projeto2 = path.join(dir, "projeto2");
      await mkdir(projeto2);
      await symlink(fora, path.join(projeto2, "CREDITOS.md"));
      await assert.rejects(
        () =>
          gravarCreditos({
            diretorio: projeto2,
            bloco: "## Novo\n\n- id: novo\n- crédito: ok\n",
            id: "novo",
          }),
        /recusado/,
      );
      assert.equal((await lstat(path.join(projeto2, "CREDITOS.md"))).isSymbolicLink(), true);
      assert.equal(await readFile(fora, "utf8"), "SEGREDO-CREDITO\n- id: secreto\n");
      assert.equal(
        (await readdir(projeto2)).some((nome) => nome.endsWith(".tmp")),
        false,
      );
      const soLeitura = path.join(dir, "so-leitura");
      await mkdir(soLeitura);
      await chmod(soLeitura, 0o555);
      try {
        await assert.rejects(
          () =>
            gravarCreditos({
              diretorio: soLeitura,
              bloco: "## Novo\n\n- id: novo\n- crédito: ok\n",
              id: "novo",
            }),
          /EACCES|permission/i,
        );
        assert.equal((await readdir(soLeitura)).includes("CREDITOS.md"), false);
      } finally {
        await chmod(soLeitura, 0o755);
      }
      const semEspaco = Object.assign(new Error("ENOSPC"), { code: "ENOSPC" });
      const vazio = path.join(dir, "vazio");
      await mkdir(vazio);
      await assert.rejects(
        () =>
          gravarSemSeguirLink(path.join(vazio, "pedidos.json"), "{}", {
            escrever: async () => {
              throw semEspaco;
            },
          }),
        (erro: NodeJS.ErrnoException) => erro.code === "ENOSPC",
      );
      await assert.rejects(
        () =>
          gravarCreditos({
            diretorio: vazio,
            bloco: "## Novo\n\n- id: novo\n- crédito: ok\n",
            id: "novo",
            disco: {
              renomear: async () => {
                throw semEspaco;
              },
            },
          }),
        (erro: NodeJS.ErrnoException) => erro.code === "ENOSPC",
      );
      assert.equal(
        (await readdir(vazio)).some((nome) => nome.endsWith(".tmp") || nome === "CREDITOS.md"),
        false,
      );
      const real = path.join(dir, "real");
      await mkdir(real);
      await symlink(real, path.join(dir, "atalho"));
      await gravarCreditos({
        diretorio: path.join(dir, "atalho", "sub"),
        bloco: "## Novo\n\n- id: novo\n- crédito: ok\n",
        id: "novo",
      });
      assert.match(await readFile(path.join(real, "sub", "CREDITOS.md"), "utf8"), /id: novo/);
      const destinoLink = path.join(dir, "destino-link");
      await symlink(real, destinoLink);
      await assert.rejects(
        () =>
          gravarCreditos({
            diretorio: destinoLink,
            bloco: "## Novo\n\n- id: novo\n- crédito: ok\n",
            id: "novo",
          }),
        (erro: Error) => erro.message === "pasta recusada",
      );
      await assert.rejects(
        () => gravarSemSeguirLink(path.join(destinoLink, "pedidos.json"), "{}"),
        (erro: Error) => erro.message === "pasta recusada",
      );
      assert.equal((await readdir(real)).includes("CREDITOS.md"), false);
      assert.equal((await readdir(real)).includes("pedidos.json"), false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("pasta só de leitura não anuncia créditos gravados", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-ro-"));
    const projeto = path.join(dir, "projeto");
    try {
      await mkdir(projeto);
      const zip = montarZip([{ nome: "a.png", dados: Buffer.from("a") }]);
      const ctx = await contexto(dir, [packInstalavel("heroi", zip)], projeto, async () => zip);
      const pedido = await executarFerramentaPacks(
        "install_pack",
        { pack: "heroi", destino: projeto },
        ctx,
        LOCAL,
      );
      assert.equal(pedido.ok, true, pedido.texto);
      await chmod(projeto, 0o555);
      const id = /Pedido pendente: ([0-9a-f]+)/.exec(pedido.texto)?.[1] ?? "";
      const inst = await decidirPackRemoto(ctx, id, "aprovar");
      assert.equal(inst.ok, false);
      assert.doesNotMatch(inst.mensagem, /Créditos em/);
      assert.equal((await readdir(projeto)).includes("CREDITOS.md"), false);
    } finally {
      await chmod(projeto, 0o755).catch(() => undefined);
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("ancestral em symlink ainda instala o pack", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-elo-"));
    try {
      const real = path.join(dir, "real");
      await mkdir(real);
      const elo = path.join(dir, "elo");
      await symlink(real, elo);
      const projeto = path.join(elo, "projeto");
      await mkdir(projeto);
      const zip = montarZip([{ nome: "a.png", dados: Buffer.from("pelo-elo") }]);
      const ctx = await contexto(dir, [packInstalavel("heroi", zip)], projeto, async () => zip);
      const pedido = await executarFerramentaPacks(
        "install_pack",
        { pack: "heroi", destino: projeto },
        ctx,
        LOCAL,
      );
      assert.equal(pedido.ok, true, pedido.texto);
      const id = /Pedido pendente: ([0-9a-f]+)/.exec(pedido.texto)?.[1] ?? "";
      const inst = await decidirPackRemoto(ctx, id, "aprovar");
      assert.equal(inst.ok, true, inst.mensagem);
      assert.equal(
        await readFile(path.join(real, "projeto/assets/packs/heroi/a.png"), "utf8"),
        "pelo-elo",
      );
      assert.equal((await lstat(path.join(real, "projeto/CREDITOS.md"))).isFile(), true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("registro que falha depois da instalação não trava o próximo pedido", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-registro-"));
    try {
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      const zip = montarZip([{ nome: "a.png", dados: Buffer.from("a") }]);
      const ctx = await contexto(dir, [packInstalavel("heroi", zip)], projeto, async () => zip);
      ctx.falharRegistro = true;
      const pedido = await executarFerramentaPacks(
        "install_pack",
        { pack: "heroi", destino: projeto },
        ctx,
        LOCAL,
      );
      const id = /Pedido pendente: ([0-9a-f]+)/.exec(pedido.texto)?.[1] ?? "";
      const inst = await decidirPackRemoto(ctx, id, "aprovar");
      assert.equal(inst.ok, false);
      assert.match(inst.mensagem, /Arquivos instalados em/);
      assert.match(inst.mensagem, /registro do pedido não foi salvo/);
      assert.doesNotMatch(inst.mensagem, /Nada foi confirmado/);
      assert.doesNotMatch(inst.mensagem, /Já existe/);
      assert.equal(await readFile(path.join(projeto, "assets/packs/heroi/a.png"), "utf8"), "a");
      ctx.falharRegistro = false;
      const outro = await executarFerramentaPacks(
        "install_pack",
        { pack: "heroi", destino: projeto },
        ctx,
        LOCAL,
      );
      assert.equal(outro.ok, true, outro.texto);
      const id2 = /Pedido pendente: ([0-9a-f]+)/.exec(outro.texto)?.[1] ?? "";
      const reparo = await decidirPackRemoto(ctx, id2, "aprovar");
      assert.equal(reparo.ok, true, reparo.mensagem);
      assert.match(reparo.mensagem, /Registro do pedido reparado/);
      assert.doesNotMatch(reparo.mensagem, /Já existe/);
      const lista = JSON.parse(await readFile(ctx.pedidos, "utf8")) as {
        pedidos: Array<{ id: string; status: string }>;
      };
      assert.equal(lista.pedidos.find((item) => item.id === id2)?.status, "instalado");

      const outroDir = path.join(dir, "outro");
      await mkdir(outroDir);
      const final = path.join(outroDir, "assets/packs/heroi");
      await mkdir(final, { recursive: true });
      await writeFile(path.join(final, "a.png"), "outro");
      await writeFile(
        path.join(final, ".neuralgames-pack.json"),
        JSON.stringify({ pack: "heroi", sha256: "ab".repeat(32) }),
      );
      await mkdir(path.join(dir, "ctx2"));
      const ctx2 = await contexto(
        path.join(dir, "ctx2"),
        [packInstalavel("heroi", zip)],
        outroDir,
        async () => zip,
      );
      const pedido2 = await executarFerramentaPacks(
        "install_pack",
        { pack: "heroi", destino: outroDir },
        ctx2,
        LOCAL,
      );
      const id3 = /Pedido pendente: ([0-9a-f]+)/.exec(pedido2.texto)?.[1] ?? "";
      const bloqueio = await decidirPackRemoto(ctx2, id3, "aprovar");
      assert.equal(bloqueio.ok, false);
      assert.match(bloqueio.mensagem, /Já existe/);
      assert.equal(await readFile(path.join(final, "a.png"), "utf8"), "outro");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("handler devolve JSON quando a gravação do pedido falha", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-http-"));
    try {
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      const zip = montarZip([{ nome: "a.png", dados: Buffer.from("a") }]);
      const ctx = await contexto(dir, [packInstalavel("heroi", zip)], projeto, async () => zip);
      const pedido = await executarFerramentaPacks(
        "install_pack",
        { pack: "heroi", destino: projeto },
        ctx,
        LOCAL,
      );
      const id = /Pedido pendente: ([0-9a-f]+)/.exec(pedido.texto)?.[1] ?? "";
      await chmod(dir, 0o555);
      const resposta = await tratarPacksHttp(
        new Request("http://127.0.0.1:8080/api/packs-remotos", {
          method: "POST",
          headers: {
            host: "127.0.0.1:8080",
            origin: "http://127.0.0.1:8080",
            "content-type": "application/json",
            "sec-fetch-site": "same-origin",
          },
          body: JSON.stringify({ id, decisao: "negar" }),
        }),
        ctx,
        LOCAL,
      );
      assert.equal(resposta.status, 500);
      const corpo = (await resposta.json()) as { ok?: boolean; mensagem?: string };
      assert.equal(corpo.ok, false);
      assert.match(corpo.mensagem ?? "", /Falha nos packs/);
    } finally {
      await chmod(dir, 0o755).catch(() => undefined);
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

const HOSTS = [...HOSTS_PACK_PADRAO];

function resolverDeTeste(host: string): Promise<EnderecoFixo> {
  if (host === "malicioso.test") return Promise.resolve({ address: "127.0.0.1", family: 4 });
  if (host === "rede.test") return Promise.resolve({ address: "10.1.2.3", family: 4 });
  if (host === "local6.test") return Promise.resolve({ address: "::1", family: 6 });
  return Promise.resolve({ address: "142.250.1.1", family: 4 });
}

describe("download com allowlist", () => {
  const proibidos = [
    ["loopback", "127.0.0.1"],
    ["loopback amplo", "127.1.2.3"],
    ["rede 10/8", "10.1.2.3"],
    ["rede 172.16/12", "172.16.0.1"],
    ["rede 172.31", "172.31.255.255"],
    ["rede 192.168/16", "192.168.1.20"],
    ["link-local", "169.254.1.1"],
    ["unspecified v4", "0.0.0.0"],
    ["rede 0/8", "0.1.2.3"],
    ["cgnat", "100.64.0.1"],
    ["cgnat fim", "100.127.255.255"],
    ["benchmark", "198.18.0.1"],
    ["benchmark fim", "198.19.255.1"],
    ["multicast", "224.0.0.1"],
    ["multicast fim", "239.255.255.255"],
    ["reservado", "240.0.0.1"],
    ["broadcast", "255.255.255.255"],
    ["unspecified v6", "::"],
    ["loopback v6", "::1"],
    ["ula", "fc00::1"],
    ["ula fd", "fd12::1"],
    ["link-local v6", "fe80::1"],
    ["site-local", "fec0::1"],
    ["multicast v6", "ff02::1"],
    ["mapeado loopback", "::ffff:7f00:1"],
    ["mapeado ponto", "::ffff:127.0.0.1"],
    ["mapeado privado", "::ffff:10.0.0.8"],
    ["compativel loopback", "::7f00:1"],
    ["nat64 embutido", "64:ff9b::7f00:1"],
    ["nat64 local", "64:ff9b:1:7f00:0:1::"],
    ["6to4 embutido", "2002:7f00:1::"],
    ["teredo", "2001:0:808:808::1"],
    ["documentacao", "2001:db8::1"],
    ["descarte", "100::1"],
    ["test-net", "192.0.2.1"],
  ] as const;
  for (const [caso, ip] of proibidos) {
    it(`recusa ${caso}`, () => {
      assert.equal(ipProibido(ip), true, ip);
    });
  }
  const permitidos = [
    "8.8.8.8",
    "142.250.1.1",
    "172.15.0.1",
    "172.32.0.1",
    "100.63.0.1",
    "198.17.0.1",
    "198.20.0.1",
    "223.0.0.1",
    "::ffff:8.8.8.8",
    "2001:4860:4860::8888",
    "64:ff9b::808:808",
    "2002:808:808::",
  ];
  for (const ip of permitidos) {
    it(`aceita ${ip}`, () => {
      assert.equal(ipProibido(ip), false, ip);
    });
  }
  it("o download espera até 120 segundos", () => {
    assert.equal(TIMEOUT_DOWNLOAD_MS, 120_000);
  });

  it("segue no máximo 5 saltos https da allowlist e fixa o endereço resolvido", async () => {
    const vistos: Array<{ href: string; address: string }> = [];
    const pedir = async (alvo: URL, endereco: EnderecoFixo) => {
      vistos.push({ href: alvo.href, address: endereco.address });
      if (alvo.pathname === "/inicio") {
        return {
          status: 302,
          location: "https://drive.usercontent.google.com/download",
          body: Buffer.alloc(0),
        };
      }
      if (alvo.pathname === "/http") {
        return {
          status: 302,
          location: "http://drive.google.com/arquivo.zip",
          body: Buffer.alloc(0),
        };
      }
      if (alvo.pathname === "/fora") {
        return { status: 302, location: "https://evil.example/arquivo.zip", body: Buffer.alloc(0) };
      }
      if (alvo.pathname === "/privado") {
        return {
          status: 302,
          location: "https://malicioso.test/arquivo.zip",
          body: Buffer.alloc(0),
        };
      }
      if (alvo.pathname.startsWith("/salto")) {
        const n = Number(alvo.pathname.slice("/salto".length));
        return {
          status: 302,
          location: `https://drive.google.com/salto${n + 1}`,
          body: Buffer.alloc(0),
        };
      }
      return { status: 200, location: "", body: Buffer.from("zip-ok") };
    };
    const ok = await baixarUrlSegura({
      url: "https://drive.google.com/inicio",
      limite: 1000,
      hosts: HOSTS,
      resolver: resolverDeTeste,
      pedir,
    });
    assert.equal(ok.toString(), "zip-ok");
    assert.deepEqual(
      vistos.map((item) => item.address),
      ["142.250.1.1", "142.250.1.1"],
    );
    vistos.length = 0;
    await assert.rejects(
      () =>
        baixarUrlSegura({
          url: "https://drive.google.com/http",
          limite: 1000,
          hosts: HOSTS,
          resolver: resolverDeTeste,
          pedir,
        }),
      /link recusado/,
    );
    await assert.rejects(
      () =>
        baixarUrlSegura({
          url: "https://drive.google.com/fora",
          limite: 1000,
          hosts: HOSTS,
          resolver: resolverDeTeste,
          pedir,
        }),
      /link recusado/,
    );
    await assert.rejects(
      () =>
        baixarUrlSegura({
          url: "https://drive.google.com/privado",
          limite: 1000,
          hosts: HOSTS,
          resolver: resolverDeTeste,
          pedir,
        }),
      /link recusado/,
    );
    await assert.rejects(
      () =>
        baixarUrlSegura({
          url: "https://rede.test/direto",
          limite: 1000,
          hosts: ["rede.test", ...HOSTS],
          resolver: resolverDeTeste,
          pedir,
        }),
      /link recusado/,
    );
    await assert.rejects(
      () =>
        baixarUrlSegura({
          url: "https://drive.google.com/salto0",
          limite: 1000,
          hosts: HOSTS,
          resolver: resolverDeTeste,
          pedir,
        }),
      /link recusado/,
    );
    assert.equal(
      vistos.some((item) => item.href.endsWith("/salto6")),
      false,
    );
    assert.equal(
      vistos.some((item) => item.href.endsWith("/salto5")),
      true,
    );
    const custom = hostsDePacks({ NEURALGAMES_PACKS_HOSTS: "exemplo.test" } as NodeJS.ProcessEnv);
    assert.deepEqual(custom, ["exemplo.test"]);
    await assert.rejects(
      () =>
        baixarUrlSegura({
          url: "https://drive.google.com/inicio",
          limite: 1000,
          hosts: custom,
          resolver: resolverDeTeste,
          pedir,
        }),
      /link recusado/,
    );
    await assert.rejects(
      () =>
        baixarUrlSegura({
          url: "https://drive.google.com/lento",
          limite: 1000,
          hosts: HOSTS,
          resolver: resolverDeTeste,
          timeoutMs: 40,
          pedir: () => new Promise(() => undefined),
        }),
      /timeout/,
    );
  });
});

describe("aprovação e fila", () => {
  it("não baixa duas vezes o mesmo pedido e não apaga um destino que outro processo criou", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-trava-"));
    try {
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      const zip = montarZip([{ nome: "heroi.png", dados: Buffer.from("png-heroi") }]);
      let emVoo = 0;
      let pico = 0;
      let statusNoMeio = "";
      const ctx = await contexto(dir, [packInstalavel("heroi", zip)], projeto, async () => {
        emVoo += 1;
        pico = Math.max(pico, emVoo);
        const cru = JSON.parse(await readFile(ctx.pedidos, "utf8")) as {
          pedidos: Array<{ status: string }>;
        };
        statusNoMeio = cru.pedidos[0]?.status ?? "";
        await new Promise((resolver) => setTimeout(resolver, 40));
        emVoo -= 1;
        return zip;
      });
      const aberto = await executarFerramentaPacks(
        "install_pack",
        { pack: "heroi", destino: projeto },
        ctx,
        LOCAL,
      );
      const id = /Pedido pendente: ([0-9a-f]+)/.exec(aberto.texto)?.[1] ?? "";
      const [um, dois] = await Promise.all([
        decidirPackRemoto(ctx, id, "aprovar"),
        decidirPackRemoto(ctx, id, "aprovar"),
      ]);
      const bons = [um, dois].filter((item) => item.ok);
      assert.equal(bons.length, 1);
      assert.equal(pico, 1);
      assert.equal(statusNoMeio, "baixando");
      assert.match([um, dois].find((item) => !item.ok)?.mensagem ?? "", /baixando/);

      const caso = path.join(dir, "caso");
      const projeto2 = path.join(caso, "projeto");
      await mkdir(projeto2, { recursive: true });
      const zip2 = montarZip([{ nome: "extra.png", dados: Buffer.from("extra") }]);
      const ctx2 = await contexto(caso, [packInstalavel("heroi", zip2)], projeto2, async () => {
        const pasta = path.join(projeto2, "assets/packs/heroi");
        await mkdir(pasta, { recursive: true });
        await writeFile(path.join(pasta, "sentinel.txt"), "NAO-APAGAR");
        return zip2;
      });
      const pedido2 = await executarFerramentaPacks(
        "install_pack",
        { pack: "heroi", destino: projeto2 },
        ctx2,
        LOCAL,
      );
      const id2 = /Pedido pendente: ([0-9a-f]+)/.exec(pedido2.texto)?.[1] ?? "";
      const falhou = await decidirPackRemoto(ctx2, id2, "aprovar");
      assert.equal(falhou.ok, false);
      assert.equal(
        await readFile(path.join(projeto2, "assets/packs/heroi/sentinel.txt"), "utf8"),
        "NAO-APAGAR",
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("reaproveita o pendente e recusa o 21º", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-fila-"));
    try {
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      const zip = montarZip([{ nome: "a.png", dados: Buffer.from("a") }]);
      const packs = Array.from({ length: LIMITE_PENDENTES + 1 }, (_item, i) =>
        packInstalavel(`pack-${i}`, zip, { id: `pack-${i}`, nome: `Pack ${i}` }),
      );
      const ctx = await contexto(dir, packs, projeto, async () => zip);
      const primeiro = await executarFerramentaPacks(
        "install_pack",
        { pack: "pack-0", destino: projeto },
        ctx,
        LOCAL,
      );
      const id = /Pedido pendente: ([0-9a-f]+)/.exec(primeiro.texto)?.[1] ?? "";
      const deNovo = await executarFerramentaPacks(
        "install_pack",
        { pack: "pack-0", destino: projeto },
        ctx,
        LOCAL,
      );
      assert.match(deNovo.texto, new RegExp(id));
      for (let i = 1; i < LIMITE_PENDENTES; i++) {
        const criado = await executarFerramentaPacks(
          "install_pack",
          { pack: `pack-${i}`, destino: projeto },
          ctx,
          LOCAL,
        );
        assert.equal(criado.ok, true, criado.texto);
      }
      const cheio = await executarFerramentaPacks(
        "install_pack",
        { pack: `pack-${LIMITE_PENDENTES}`, destino: projeto },
        ctx,
        LOCAL,
      );
      assert.equal(cheio.ok, false);
      assert.equal(cheio.texto, MENSAGEM_MUITOS_PEDIDOS);
      const ainda = await executarFerramentaPacks(
        "install_pack",
        { pack: "pack-0", destino: projeto },
        ctx,
        LOCAL,
      );
      assert.equal(ainda.ok, true);
      assert.match(ainda.texto, new RegExp(id));
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("uma aprovação e três install_pack não duplicam o id", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-unico-"));
    try {
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      const zip = montarZip([{ nome: "a.png", dados: Buffer.from("a") }]);
      const ctx = await contexto(dir, [packInstalavel("heroi", zip)], projeto, async () => zip);
      const primeiro = await executarFerramentaPacks(
        "install_pack",
        { pack: "heroi", destino: projeto },
        ctx,
        LOCAL,
      );
      const id = /Pedido pendente: ([0-9a-f]+)/.exec(primeiro.texto)?.[1] ?? "";
      const aprovado = await decidirPackRemoto(ctx, id, "aprovar");
      assert.equal(aprovado.ok, true, aprovado.mensagem);
      for (let i = 0; i < 3; i++) {
        const outro = await executarFerramentaPacks(
          "install_pack",
          { pack: "heroi", destino: projeto },
          ctx,
          LOCAL,
        );
        assert.equal(outro.ok, true, outro.texto);
      }
      const cru = JSON.parse(await readFile(ctx.pedidos, "utf8")) as {
        pedidos: Array<{ id: string }>;
      };
      const contagem = new Map<string, number>();
      for (const item of cru.pedidos) contagem.set(item.id, (contagem.get(item.id) ?? 0) + 1);
      for (const [chave, vezes] of contagem) assert.equal(vezes, 1, chave);
      assert.equal(contagem.get(id), 1);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("baixando sem lock vira falhou e fica uma cópia", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-preso-"));
    try {
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      const zip = montarZip([{ nome: "a.png", dados: Buffer.from("a") }]);
      const ctx = await contexto(dir, [packInstalavel("heroi", zip)], projeto, async () => zip);
      const base = {
        id: "preso",
        pack: "outro",
        nome: "Outro",
        tipo: "sprites",
        destino: projeto,
        destino_final: path.join(projeto, "assets/packs/outro"),
        creditos_arquivo: path.join(projeto, "CREDITOS.md"),
        status: "baixando",
        licenca: "cc0",
        cor: "verde",
        credito: "",
        credito_obrigatorio: false,
        tamanho: zip.length,
        sha256: "ab",
        exemplo: false,
        nota: "",
        motivo: "",
        criadoEm: "2026-01-01T00:00:00.000Z",
      };
      await writeFile(
        ctx.pedidos,
        JSON.stringify({ versao: 1, pedidos: [base, { ...base }, { ...base }] }),
      );
      const aberto = await executarFerramentaPacks(
        "install_pack",
        { pack: "heroi", destino: projeto },
        ctx,
        LOCAL,
      );
      assert.equal(aberto.ok, true, aberto.texto);
      const cru = JSON.parse(await readFile(ctx.pedidos, "utf8")) as {
        pedidos: Array<{ id: string; status: string; motivo: string }>;
      };
      const presos = cru.pedidos.filter((item) => item.id === "preso");
      assert.equal(presos.length, 1);
      assert.equal(presos[0]?.status, "falhou");
      assert.match(presos[0]?.motivo ?? "", /parou/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("nomes reservados e rotas públicas", () => {
  it("recusa nomes reservados do Windows e nomes com ponto ou espaço no fim", () => {
    for (const nome of [
      "con",
      "CON.txt",
      "aux",
      "nul",
      "prn",
      "com1",
      "lpt9.bin",
      "arquivo.",
      "arquivo ",
    ]) {
      assert.equal(caminhoNoZip(nome), null, nome);
    }
    assert.deepEqual(caminhoNoZip("sprites/heroi.png"), {
      partes: ["sprites", "heroi.png"],
      diretorio: false,
    });
    assert.equal(caminhoNoZip("console.txt")?.partes[0], "console.txt");
  });

  it("as rotas de pedidos respondem 404 no deploy público", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-404-"));
    try {
      const hook = path.join(dir, "hook.mjs");
      const filho = path.join(dir, "filho.mjs");
      await writeFile(hook, HOOK_ALIAS);
      await writeFile(filho, FILHO_ROTAS);
      const rodou = spawnSync(process.execPath, ["--experimental-strip-types", filho], {
        cwd: process.cwd(),
        encoding: "utf8",
        env: { ...process.env, VERCEL: "1", NG_RAIZ: process.cwd(), NG_HOOK: hook },
      });
      assert.equal(rodou.status, 0, rodou.stderr);
      assert.equal(rodou.stdout.trim(), "404 404 404 404 404 404");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("busca no manifesto", () => {
  it("busca sem resultado não diz que o catálogo está vazio", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-remoto-busca-"));
    try {
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      const zip = montarZip([{ nome: "a.png", dados: Buffer.from("a") }]);
      const ctx = await contexto(dir, [packInstalavel("heroi", zip, { nome: "Herói" })], projeto);
      const pt = await executarFerramentaPacks("packs_list", { busca: "zzzz-nenhum" }, ctx, LOCAL);
      assert.equal(pt.ok, true);
      assert.equal(pt.texto, "Nenhum pack corresponde à busca.");
      assert.equal(pt.texto.includes("catálogo"), false);
      const en = await executarFerramentaPacks("packs_list", { busca: "zzzz-nenhum", lingua: "en" }, ctx, LOCAL);
      assert.equal(en.texto, "No pack matches the search.");
      const lista = await executarFerramentaPacks("packs_list", {}, ctx, LOCAL);
      assert.match(lista.texto, /heroi/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("resumo do pack", () => {
  it("não inclui nota_en na saída", () => {
    const resumo = resumoPack({
      id: "exemplo",
      nome: "Exemplo",
      tipo: "sprites",
      exemplo: true,
      licenca: "cc0",
      cor: "verde",
      credito: "",
      url: "",
      tamanho: null,
      sha256: "",
      nota: "Pack de exemplo. Não instala.",
      nota_en: "Example pack. It does not install.",
    });
    assert.equal(Object.hasOwn(resumo, "nota_en"), false);
    assert.equal(resumo.nota, "Pack de exemplo. Não instala.");
  });
});

const HOOK_ALIAS = `import { pathToFileURL } from "node:url";
const raiz = pathToFileURL(process.env.NG_RAIZ + "/src/").href;
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    let rel = specifier.slice(2);
    if (!rel.endsWith(".ts") && !rel.endsWith(".tsx") && !rel.endsWith(".js")) rel += ".ts";
    return nextResolve(new URL(rel, raiz).href, context);
  }
  return nextResolve(specifier, context);
}
`;

const FILHO_ROTAS = `import { register } from "node:module";
import { pathToFileURL } from "node:url";
register(pathToFileURL(process.env.NG_HOOK).href);
const raiz = process.env.NG_RAIZ;
const packs = await import(pathToFileURL(raiz + "/src/routes/api/packs-remotos.ts").href);
const assets = await import(pathToFileURL(raiz + "/src/routes/api/assets-pedidos.ts").href);
const sons = await import(pathToFileURL(raiz + "/src/routes/api/sons.ts").href);
async function status(mod, metodo) {
  const handler = mod.Route.options.server.handlers[metodo];
  const resposta = await handler({ request: new Request("https://app.vercel.app/api/x") });
  return String(resposta.status);
}
console.log([
  await status(packs, "GET"),
  await status(packs, "POST"),
  await status(assets, "GET"),
  await status(assets, "POST"),
  await status(sons, "GET"),
  await status(sons, "POST"),
].join(" "));
`;
