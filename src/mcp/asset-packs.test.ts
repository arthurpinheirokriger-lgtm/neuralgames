import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmod,
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
  lstat,
  realpath,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { guardar, type Acesso } from "./porta.server.ts";
import { TOOLS } from "./schema.ts";
import {
  FERRAMENTAS_ASSETS,
  classificarCaminho,
  creditoIncompetech,
  creditoObjaverse,
  decidirPedido,
  efeitoDe,
  executarFerramentaAssets,
  indexarAssets,
  instalarPedido,
  lerCatalogo,
  pedirInstalacao,
  tratarPedidosHttp,
  type ContextoAssets,
  type Pack,
} from "./asset-packs.ts";

const ACESSO: Acesso = { token: "token-de-teste", hosts: [], origens: [], cors: [] };
const CREDITO_ESPADA = creditoObjaverse("Espada Azul", "Ada Lovelace", "https://exemplo.test/ada");
const CREDITO_AMANHECER = creditoIncompetech("Amanhecer");

const ARQUIVOS: Record<string, string> = {
  "2D/Sprites_e_Tilesets/heroi/hero.png": "png",
  "2D/Sprites_e_Tilesets/heroi/hero.ok": "marcador",
  "2D/Sprites_e_Tilesets/heroi/hero.feito": "marcador",
  "2D/Sprites_e_Tilesets/heroi/.feito": "oculto",
  "2D/Sprites_e_Tilesets/heroi/leia.txt": "texto",
  "2D/Texturas_PBR/madeira/albedo.png": "png",
  "2D/HDRIs_Ceus_e_Ambientes/tarde/ceu.hdr": "hdr",
  "3D/HighPoly_Objaverse_CC0/cadeira/cadeira.glb": "glb",
  "3D/HighPoly_Objaverse_CC0/cadeira/cadeira.bin": "bin",
  "3D/HighPoly_Objaverse_CC-BY/espada_azul/espada_azul.glb": "glb",
  "3D/Escaneamentos_Smithsonian/vaso/vaso.obj": "obj",
  "3D/NASA_Espaco_e_Naves/foguete/nave.stl": "stl",
  "3D/Modelos_Realistas_PolyHaven/rocha/rocha.gltf": "gltf",
  "3D/Kits_LowPoly_Kenney/plataforma/bloco.obj": "obj",
  "3D/Modelos_Diversos_OpenGameArt/bau/bau.fbx": "fbx",
  "Audio/Efeitos_Sonoros/Kenney/Magia_e_Fantasia/zap.ogg": "ogg",
  "Audio/Efeitos_Sonoros/OpenGameArt/Armas_e_Combate/tiro.wav": "wav",
  "Audio/Efeitos_Sonoros/FonteNova/Passos/passo.wav": "wav",
  "Audio/Musicas/Incompetech_KevinMacLeod/amanhecer.mp3": "mp3",
  "Audio/Musicas/OpenGameArt/Calmo/paz.ogg": "ogg",
  "Audio/Musicas/Classica_Musopen/bach/bach.flac": "flac",
};

async function montarFixture(dir: string) {
  const raiz = path.join(dir, "Assets");
  const fora = path.join(dir, "fora");
  await mkdir(fora, { recursive: true });
  await writeFile(path.join(fora, "segredo_unico.png"), "SEGREDO-FORA");
  for (const [rel, corpo] of Object.entries(ARQUIVOS)) {
    const abs = path.join(raiz, rel);
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, corpo);
  }
  await writeFile(
    path.join(raiz, "3D/HighPoly_Objaverse_CC-BY/_CREDITOS.csv"),
    "nome,autor,link\nEspada Azul,Ada Lovelace,https://exemplo.test/ada\n",
  );
  await writeFile(
    path.join(raiz, "Audio/Musicas/Incompetech_KevinMacLeod/_CREDITOS_OBRIGATORIOS.csv"),
    "nome\nAmanhecer\n",
  );
  await symlink(
    path.join(fora, "segredo_unico.png"),
    path.join(raiz, "3D/Kits_LowPoly_Kenney/plataforma/atalho.png"),
  );
  await symlink(fora, path.join(raiz, "3D/Kits_LowPoly_Kenney/plataforma/atalho_dir"));
  return { raiz, fora };
}

function achar(packs: Pack[], id: string) {
  const pack = packs.find((item) => item.id === id);
  assert.ok(pack, id);
  return pack;
}

describe("classificação de licença", () => {
  const casos: Array<[string, string, string, boolean, boolean]> = [
    ["2D/Sprites_e_Tilesets/heroi", "2d", "desconhecida", false, true],
    ["2D/Interface_UI/botoes", "2d", "desconhecida", false, true],
    ["2D/Texturas_PBR/madeira", "textura", "ambientCG", false, false],
    ["2D/HDRIs_Ceus_e_Ambientes/tarde", "hdri", "desconhecida", false, true],
    ["2D/Decalques_Manchas_Pichacoes/rua", "2d", "desconhecida", false, true],
    ["2D/Atlas_Folhas_e_Vegetacao/folha", "2d", "desconhecida", false, true],
    ["3D/HighPoly_Objaverse_CC0/cadeira", "3d", "Objaverse", false, false],
    ["3D/HighPoly_Objaverse_CC-BY/espada", "3d", "Objaverse", true, true],
    ["3D/Escaneamentos_Smithsonian/vaso", "3d", "Smithsonian", false, false],
    ["3D/NASA_Espaco_e_Naves/foguete", "3d", "NASA", false, false],
    ["3D/Modelos_Realistas_PolyHaven/rocha", "3d", "Poly Haven", false, false],
    ["3D/Kits_LowPoly_Kenney/plataforma", "3d", "Kenney", false, false],
    ["3D/Modelos_Diversos_OpenGameArt/bau", "3d", "OpenGameArt", false, false],
    ["Audio/Efeitos_Sonoros/Kenney/Magia_e_Fantasia", "audio", "Kenney", false, false],
    ["Audio/Efeitos_Sonoros/OpenGameArt/Armas_e_Combate", "audio", "OpenGameArt", false, false],
    ["Audio/Efeitos_Sonoros/FonteNova/Passos", "audio", "Fontenova", false, true],
    ["Audio/Musicas/Incompetech_KevinMacLeod", "musica", "Incompetech", true, false],
    ["Audio/Musicas/OpenGameArt/Calmo", "musica", "OpenGameArt", false, false],
    ["Audio/Musicas/Classica_Musopen/bach", "musica", "Musopen", false, false],
  ];

  for (const [caminho, categoria, fonte, credito, revisar] of casos) {
    it(caminho, () => {
      const meta = classificarCaminho(caminho);
      assert.equal(meta.categoria, categoria);
      assert.equal(meta.fonte, fonte);
      assert.equal(meta.credito_obrigatorio, credito);
      assert.equal(meta.revisar_ip, revisar);
      if (fonte === "NASA") assert.match(meta.aviso, /NASA/);
      if (revisar && !credito) assert.equal(meta.licenca, "desconhecida");
      if (fonte === "Objaverse" && credito) assert.equal(meta.licenca, "CC-BY-4.0");
      if (fonte === "Incompetech") assert.equal(meta.licenca, "CC-BY-4.0");
      if (fonte === "NASA" || fonte === "Musopen") assert.equal(meta.licenca, "dominio-publico");
      if (["Kenney", "Poly Haven", "ambientCG", "Smithsonian", "OpenGameArt"].includes(fonte))
        assert.equal(meta.licenca, "CC0");
      if (fonte === "Objaverse" && !credito) assert.equal(meta.licenca, "CC0");
    });
  }

  it("efeito de tema e clima", () => {
    assert.equal(efeitoDe("Audio/Efeitos_Sonoros/Kenney/Magia_e_Fantasia"), "magia_e_fantasia");
    assert.equal(efeitoDe("Audio/Musicas/OpenGameArt/Calmo"), "calmo");
  });
});

describe("indexação e instalação", () => {
  it("indexa a fixture, ignora marcadores e reusa o cache", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-packs-"));
    try {
      const { raiz } = await montarFixture(dir);
      const saida = path.join(dir, "catalogo.json");
      const primeiro = await indexarAssets({ raiz, saida });
      assert.equal(primeiro.lidos > 0, true);
      assert.equal(primeiro.reusados, 0);
      const catalogo = await lerCatalogo(saida);
      assert.ok(catalogo);
      assert.equal(catalogo.raiz, await realpath(raiz));
      const texto = JSON.stringify(catalogo);
      assert.equal(texto.includes("segredo_unico"), false);
      assert.equal(texto.includes("leia.txt"), false);
      const heroi = achar(catalogo.packs, "2d/sprites_e_tilesets/heroi");
      assert.equal(heroi.arquivos, 1);
      assert.deepEqual(heroi.extensoes, ["png"]);
      const cadeira = achar(catalogo.packs, "3d/highpoly_objaverse_cc0/cadeira");
      assert.equal(cadeira.arquivos, 2);
      assert.deepEqual(cadeira.extensoes, ["bin", "glb"]);
      assert.equal(cadeira.licenca, "CC0");
      assert.equal(cadeira.revisar_ip, false);
      const espada = achar(catalogo.packs, "3d/highpoly_objaverse_cc-by/espada_azul");
      assert.equal(espada.licenca, "CC-BY-4.0");
      assert.equal(espada.credito_obrigatorio, true);
      assert.equal(espada.revisar_ip, true);
      assert.deepEqual(espada.creditos, [CREDITO_ESPADA]);
      const faixa = achar(catalogo.packs, "audio/musicas/incompetech_kevinmacleod");
      assert.deepEqual(faixa.creditos, [CREDITO_AMANHECER]);
      assert.equal(faixa.categoria, "musica");
      const nasa = achar(catalogo.packs, "3d/nasa_espaco_e_naves/foguete");
      assert.match(nasa.aviso, /endosso/);
      const magia = achar(catalogo.packs, "audio/efeitos_sonoros/kenney/magia_e_fantasia");
      assert.equal(magia.efeito, "magia_e_fantasia");
      assert.equal(magia.tags.includes("magia"), true);
      const segundo = await indexarAssets({ raiz, saida });
      assert.equal(segundo.lidos, 0);
      assert.equal(segundo.reusados, primeiro.arquivos);
      assert.equal(segundo.packs, primeiro.packs);
      await writeFile(path.join(raiz, "2D/Sprites_e_Tilesets/heroi/extra.png"), "png2");
      const terceiro = await indexarAssets({ raiz, saida });
      assert.equal(terceiro.lidos, 2);
      assert.equal(terceiro.arquivos, primeiro.arquivos + 1);
      const deNovo = await lerCatalogo(saida);
      assert.equal(achar(deNovo!.packs, "2d/sprites_e_tilesets/heroi").arquivos, 2);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("pede, recusa sem aprovação, aprova, copia e grava CREDITOS.md", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-flow-"));
    try {
      const { raiz } = await montarFixture(dir);
      const catalogo = path.join(dir, "catalogo.json");
      const pedidos = path.join(dir, "pedidos.json");
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      await indexarAssets({ raiz, saida: catalogo });
      const ctx: ContextoAssets = { catalogo, pedidos, limiteBytes: 1, projeto, raiz };
      const pedido = await executarFerramentaAssets(
        "assets_request_install",
        {
          pack: "3d/highpoly_objaverse_cc-by/espada_azul",
          destino: projeto,
          modo: "copiar",
          status: "aprovado",
        },
        ctx,
      );
      assert.equal(pedido.ok, true);
      assert.match(pedido.texto, /Pedido pendente:/);
      assert.match(pedido.texto, /CC-BY 4\.0/);
      assert.match(pedido.texto, /Crédito obrigatório/);
      assert.match(pedido.texto, new RegExp(CREDITO_ESPADA.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      assert.match(pedido.texto, /Revisão de IP/);
      assert.match(pedido.texto, /Aviso de tamanho/);
      assert.match(pedido.texto, /A IA não pode aprovar/);
      const id = /Pedido pendente: ([0-9a-f]+)/.exec(pedido.texto)?.[1] ?? "";
      assert.ok(id);
      const cru = JSON.parse(await readFile(pedidos, "utf8")) as {
        pedidos: Array<{ status: string }>;
      };
      assert.equal(cru.pedidos[0]?.status, "pendente");
      const cedo = await executarFerramentaAssets("assets_install", { pedido: id }, ctx);
      assert.equal(cedo.ok, false);
      assert.match(cedo.texto, /pendente/);
      assert.equal((await readdir(projeto)).includes("assets"), false);
      const origem = path.join(raiz, "3D/HighPoly_Objaverse_CC-BY/espada_azul");
      assert.equal((await readdir(origem)).includes("CREDITS.md"), false);
      assert.equal((await readdir(origem)).includes("CREDITOS.md"), false);
      const aprovado = await decidirPedido(pedidos, id, "aprovar");
      assert.equal(aprovado.ok, true);
      const inst = await executarFerramentaAssets("assets_install", { pedido: id }, ctx);
      assert.equal(inst.ok, true, inst.texto);
      const dest = path.join(projeto, "assets/3D/HighPoly_Objaverse_CC-BY/espada_azul");
      assert.equal(await readFile(path.join(dest, "espada_azul.glb"), "utf8"), "glb");
      const credits = await readFile(path.join(dest, "CREDITOS.md"), "utf8");
      assert.match(credits, /Ada Lovelace/);
      assert.match(credits, /CC-BY 4\.0/);
      assert.match(credits, /id: 3d\/highpoly_objaverse_cc-by\/espada_azul/);
      assert.equal(inst.origens?.length, 1);
      assert.equal(inst.origens?.[0]?.origem, "pack");
      assert.equal(inst.origens?.[0]?.pack, "Espada Azul");
      assert.equal(inst.origens?.[0]?.licenca, "CC-BY-4.0");
      assert.match(inst.origens?.[0]?.caminho ?? "", /assets\/3D\/HighPoly_Objaverse_CC-BY\/espada_azul\/espada_azul\.glb$/);
      assert.equal((await readdir(dest)).includes("CREDITS.md"), false);
      assert.equal((await readdir(origem)).includes("CREDITS.md"), false);
      assert.equal((await readdir(origem)).includes("CREDITOS.md"), false);
      const lista = await executarFerramentaAssets(
        "assets_list_packs",
        { categoria: "audio", tag: "combate" },
        ctx,
      );
      assert.match(lista.texto, /armas_e_combate/);
      assert.equal(lista.texto.includes("magia_e_fantasia"), false);
      const busca = await executarFerramentaAssets("assets_search", { busca: "kenney" }, ctx);
      assert.match(busca.texto, /Kenney/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("nega e não copia; CC0 não ganha CREDITS; link não escreve no SSD", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-deny-"));
    try {
      const { raiz } = await montarFixture(dir);
      const catalogo = path.join(dir, "catalogo.json");
      const pedidos = path.join(dir, "pedidos.json");
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      await indexarAssets({ raiz, saida: catalogo });
      const negado = await pedirInstalacao({
        catalogo,
        pedidos,
        pack: "3d/kits_lowpoly_kenney/plataforma",
        destino: projeto,
        modo: "copiar",
        limiteBytes: 1024 * 1024,
      });
      assert.equal(negado.ok, true);
      await decidirPedido(pedidos, negado.pedido!.id, "negar");
      const recusa = await instalarPedido({ catalogo, pedidos, id: negado.pedido!.id });
      assert.equal(recusa.ok, false);
      assert.match(recusa.texto, /negado/);
      assert.equal((await readdir(projeto)).includes("assets"), false);

      const cc0 = await pedirInstalacao({
        catalogo,
        pedidos,
        pack: "3d/kits_lowpoly_kenney/plataforma",
        destino: projeto,
        limiteBytes: 1024 * 1024,
      });
      await decidirPedido(pedidos, cc0.pedido!.id, "aprovar");
      const copia = await instalarPedido({
        catalogo,
        pedidos,
        id: cc0.pedido!.id,
        raizEsperada: raiz,
      });
      assert.equal(copia.ok, true, copia.texto);
      const pasta = path.join(projeto, "assets/3D/Kits_LowPoly_Kenney/plataforma");
      assert.equal(await readFile(path.join(pasta, "bloco.obj"), "utf8"), "obj");
      assert.equal((await readdir(pasta)).includes("CREDITS.md"), false);
      assert.equal((await readdir(pasta)).includes("CREDITOS.md"), false);
      assert.equal((await readdir(pasta)).includes("atalho.png"), false);
      assert.equal(copia.origens?.some((item) => item.caminho.endsWith("atalho.png")), false);
      assert.equal(copia.origens?.some((item) => item.caminho.endsWith("bloco.obj") && item.licenca === "CC0" && item.origem === "pack"), true);

      const linkProjeto = path.join(dir, "projeto-link");
      await mkdir(linkProjeto);
      const link = await pedirInstalacao({
        catalogo,
        pedidos,
        pack: "audio/musicas/incompetech_kevinmacleod",
        destino: linkProjeto,
        modo: "link",
        limiteBytes: 1024 * 1024,
      });
      await decidirPedido(pedidos, link.pedido!.id, "aprovar");
      const ligado = await instalarPedido({
        catalogo,
        pedidos,
        id: link.pedido!.id,
        raizEsperada: raiz,
      });
      assert.equal(ligado.ok, true, ligado.texto);
      const alvo = path.join(linkProjeto, "assets/Audio/Musicas/Incompetech_KevinMacLeod");
      const st = await lstat(alvo);
      assert.equal(st.isSymbolicLink(), true);
      assert.equal(
        await realpath(alvo),
        await realpath(path.join(raiz, "Audio/Musicas/Incompetech_KevinMacLeod")),
      );
      assert.equal(
        ligado.origens?.some((item) => item.caminho.endsWith("amanhecer.mp3") && item.tipo === "musica" && item.licenca === "CC-BY-4.0"),
        true,
      );
      assert.equal(ligado.origens?.some((item) => item.caminho.includes("CREDITOS")), false);
      const aviso = await readFile(`${alvo}.CREDITOS.md`, "utf8");
      assert.match(aviso, /Kevin MacLeod \(incompetech\.com\)/);
      assert.equal(
        (await readdir(path.dirname(alvo))).includes(`${path.basename(alvo)}.CREDITS.md`),
        false,
      );
      assert.equal(
        (await readdir(path.join(raiz, "Audio/Musicas/Incompetech_KevinMacLeod"))).some(
          (nome) => nome === "CREDITS.md" || nome === "CREDITOS.md",
        ),
        false,
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("recusa path traversal, raiz do sistema e destino fora do projeto", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-trav-"));
    try {
      const { raiz, fora } = await montarFixture(dir);
      const catalogo = path.join(dir, "catalogo.json");
      const pedidos = path.join(dir, "pedidos.json");
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      await indexarAssets({ raiz, saida: catalogo });
      const base = await lerCatalogo(catalogo);
      assert.ok(base);
      const pack = achar(base.packs, "3d/kits_lowpoly_kenney/plataforma");
      const falso = path.join(dir, "falso.json");
      await writeFile(
        falso,
        JSON.stringify({
          ...base,
          packs: [{ ...pack, id: "escapa", caminho: "../fora/segredo_unico.png" }],
        }),
      );
      await writeFile(
        pedidos,
        JSON.stringify({
          versao: 1,
          pedidos: [
            {
              id: "trav",
              pack: "escapa",
              nome: "Escapa",
              destino: projeto,
              modo: "copiar",
              status: "aprovado",
              licenca: "CC0",
              fonte: "Kenney",
              credito_obrigatorio: false,
              revisar_ip: false,
              creditos: [],
              aviso: "",
              tamanho: 1,
              limite: 10,
              excede: false,
              aceita_tamanho: true,
              criadoEm: "2026-01-01T00:00:00.000Z",
            },
          ],
        }),
      );
      const fuga = await instalarPedido({
        catalogo: falso,
        pedidos,
        id: "trav",
        projeto,
        raizEsperada: raiz,
      });
      assert.equal(fuga.ok, false);
      assert.match(fuga.texto, /recusado|fora/);
      assert.equal(await readFile(path.join(fora, "segredo_unico.png"), "utf8"), "SEGREDO-FORA");

      const raizSistema = path.join(dir, "raiz.json");
      await writeFile(raizSistema, JSON.stringify({ ...base, raiz: "/" }));
      await writeFile(
        pedidos,
        JSON.stringify({
          versao: 1,
          pedidos: [
            {
              id: "raiz",
              pack: pack.id,
              nome: pack.nome,
              destino: projeto,
              modo: "copiar",
              status: "aprovado",
              licenca: pack.licenca,
              fonte: pack.fonte,
              credito_obrigatorio: false,
              revisar_ip: false,
              creditos: [],
              aviso: "",
              tamanho: 1,
              limite: 10,
              excede: false,
              aceita_tamanho: true,
              criadoEm: "2026-01-01T00:00:00.000Z",
            },
          ],
        }),
      );
      const sistema = await instalarPedido({
        catalogo: raizSistema,
        pedidos,
        id: "raiz",
        raizEsperada: raiz,
      });
      assert.equal(sistema.ok, false);
      assert.match(sistema.texto, /Raiz do catálogo recusada/);

      const destinoRuim = await pedirInstalacao({
        catalogo,
        pedidos,
        pack: pack.id,
        destino: path.join(projeto, "..", "fora"),
        limiteBytes: 100,
        projeto,
      });
      assert.equal(destinoRuim.ok, false);
      assert.match(destinoRuim.texto, /recusado|fora/);
      const foraProjeto = await pedirInstalacao({
        catalogo,
        pedidos,
        pack: pack.id,
        destino: fora,
        limiteBytes: 100,
        projeto,
      });
      assert.equal(foraProjeto.ok, false);
      assert.equal(await readFile(path.join(fora, "segredo_unico.png"), "utf8"), "SEGREDO-FORA");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("o endpoint exige o mesmo Bearer e o loopback", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-http-"));
    try {
      const { raiz } = await montarFixture(dir);
      const catalogo = path.join(dir, "catalogo.json");
      const pedidos = path.join(dir, "pedidos.json");
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      await indexarAssets({ raiz, saida: catalogo });
      const ctx: ContextoAssets = {
        catalogo,
        pedidos,
        limiteBytes: 1024 * 1024,
        projeto: "",
        raiz: "",
      };
      const aberto = await pedirInstalacao({
        catalogo,
        pedidos,
        pack: "2d/texturas_pbr/madeira",
        destino: projeto,
        limiteBytes: ctx.limiteBytes,
      });
      assert.equal(aberto.ok, true);
      const id = aberto.pedido!.id;
      const semToken = new Request("http://127.0.0.1:8080/api/assets-pedidos", {
        method: "POST",
        headers: {
          host: "127.0.0.1:8080",
          origin: "http://127.0.0.1:8080",
          "content-type": "application/json",
        },
        body: JSON.stringify({ id, decisao: "aprovar" }),
      });
      const negado = await guardar(semToken, () => tratarPedidosHttp(semToken, ctx), {
        acesso: ACESSO,
        sessao: async () => false,
      });
      assert.equal(negado.status, 401);
      const estranho = new Request("http://127.0.0.1:8080/api/assets-pedidos", {
        method: "POST",
        headers: {
          host: "evil.example",
          origin: "https://evil.example",
          "content-type": "application/json",
          authorization: "Bearer token-de-teste",
        },
        body: JSON.stringify({ id, decisao: "aprovar" }),
      });
      const host = await guardar(estranho, () => tratarPedidosHttp(estranho, ctx), {
        acesso: ACESSO,
        sessao: async () => false,
      });
      assert.equal(host.status, 403);
      const soToken = new Request("http://127.0.0.1:8080/api/assets-pedidos", {
        method: "POST",
        headers: {
          host: "127.0.0.1:8080",
          origin: "http://127.0.0.1:8080",
          "content-type": "application/json",
          authorization: "Bearer token-de-teste",
        },
        body: JSON.stringify({ id, decisao: "aprovar" }),
      });
      const semMesa = await guardar(soToken, () => tratarPedidosHttp(soToken, ctx), {
        acesso: ACESSO,
        sessao: async () => false,
      });
      assert.equal(semMesa.status, 403);
      const ainda = JSON.parse(await readFile(pedidos, "utf8")) as {
        pedidos: Array<{ id: string; status: string }>;
      };
      assert.equal(ainda.pedidos.find((item) => item.id === id)?.status, "pendente");
      const cruzado = new Request("http://127.0.0.1:8080/api/assets-pedidos", {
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
      const site = await guardar(cruzado, () => tratarPedidosHttp(cruzado, ctx), {
        acesso: ACESSO,
        sessao: async () => false,
      });
      assert.equal(site.status, 403);
      const okReq = new Request("http://127.0.0.1:8080/api/assets-pedidos", {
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
      const ok = await guardar(okReq, () => tratarPedidosHttp(okReq, ctx), {
        acesso: ACESSO,
        sessao: async () => false,
      });
      assert.equal(ok.status, 200);
      const corpo = (await ok.json()) as { ok?: boolean };
      assert.equal(corpo.ok, true);
      const lista = new Request("http://127.0.0.1:8080/api/assets-pedidos", {
        method: "GET",
        headers: {
          host: "127.0.0.1:8080",
          origin: "http://127.0.0.1:8080",
          authorization: "Bearer token-de-teste",
        },
      });
      const get = await guardar(lista, () => tratarPedidosHttp(lista, ctx), {
        acesso: ACESSO,
        sessao: async () => false,
      });
      assert.equal(get.status, 200);
      const dados = (await get.json()) as { pedidos: Array<{ id: string; status: string }> };
      assert.equal(dados.pedidos.find((item) => item.id === id)?.status, "aprovado");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("tamanho acima do limite sem aceite não instala", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-lim-"));
    try {
      const { raiz } = await montarFixture(dir);
      const catalogo = path.join(dir, "catalogo.json");
      const pedidos = path.join(dir, "pedidos.json");
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      await indexarAssets({ raiz, saida: catalogo });
      const pedido = await pedirInstalacao({
        catalogo,
        pedidos,
        pack: "2d/texturas_pbr/madeira",
        destino: projeto,
        limiteBytes: 1,
      });
      assert.match(pedido.texto, /Aviso de tamanho/);
      const cru = JSON.parse(await readFile(pedidos, "utf8")) as {
        pedidos: Array<Record<string, unknown>>;
      };
      cru.pedidos[0]!.status = "aprovado";
      cru.pedidos[0]!.aceita_tamanho = false;
      await writeFile(pedidos, JSON.stringify(cru));
      const inst = await instalarPedido({ catalogo, pedidos, id: pedido.pedido!.id });
      assert.equal(inst.ok, false);
      assert.match(inst.texto, /limite/);
      assert.equal((await readdir(projeto)).includes("assets"), false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("realpath de symlink nao sai do projeto e assets symlink nao recebe mkdir", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-link-"));
    try {
      const { raiz, fora } = await montarFixture(dir);
      const catalogo = path.join(dir, "catalogo.json");
      const pedidos = path.join(dir, "pedidos.json");
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      await indexarAssets({ raiz, saida: catalogo });
      await symlink(fora, path.join(projeto, "atalho"));
      const pedido = await pedirInstalacao({
        catalogo,
        pedidos,
        pack: "3d/kits_lowpoly_kenney/plataforma",
        destino: path.join(projeto, "atalho"),
        limiteBytes: 1024 * 1024,
        projeto,
      });
      assert.equal(pedido.ok, false);
      assert.match(pedido.texto, /NEURALGAMES_PROJETO|recusado/);
      assert.equal(await readFile(path.join(fora, "segredo_unico.png"), "utf8"), "SEGREDO-FORA");

      const projeto2 = path.join(dir, "projeto2");
      await mkdir(projeto2);
      await symlink(fora, path.join(projeto2, "assets"));
      const aberto = await pedirInstalacao({
        catalogo,
        pedidos,
        pack: "3d/kits_lowpoly_kenney/plataforma",
        destino: projeto2,
        limiteBytes: 1024 * 1024,
        projeto: projeto2,
      });
      assert.equal(aberto.ok, true);
      await decidirPedido(pedidos, aberto.pedido!.id, "aprovar");
      const inst = await instalarPedido({
        catalogo,
        pedidos,
        id: aberto.pedido!.id,
        raizEsperada: raiz,
        projeto: projeto2,
      });
      assert.equal(inst.ok, false);
      assert.match(inst.texto, /assets/);
      const nomes = await readdir(fora);
      assert.deepEqual(nomes, ["segredo_unico.png"]);
      const gravado = JSON.parse(await readFile(pedidos, "utf8")) as {
        pedidos: Array<{ id: string; status: string }>;
      };
      assert.equal(
        gravado.pedidos.find((item) => item.id === aberto.pedido!.id)?.status,
        "aprovado",
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("sem NEURALGAMES_ASSETS_ROOT a instalação recusa o catálogo", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-root-"));
    try {
      const { raiz } = await montarFixture(dir);
      const catalogo = path.join(dir, "catalogo.json");
      const pedidos = path.join(dir, "pedidos.json");
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      await indexarAssets({ raiz, saida: catalogo });
      const pedido = await pedirInstalacao({
        catalogo,
        pedidos,
        pack: "2d/texturas_pbr/madeira",
        destino: projeto,
        limiteBytes: 1024 * 1024,
      });
      assert.equal(pedido.ok, true);
      await decidirPedido(pedidos, pedido.pedido!.id, "aprovar");
      const inst = await instalarPedido({ catalogo, pedidos, id: pedido.pedido!.id, projeto });
      assert.equal(inst.ok, false);
      assert.match(inst.texto, /NEURALGAMES_ASSETS_ROOT/);
      assert.equal((await readdir(projeto)).includes("assets"), false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("o comando do indexador grava o catálogo fora da fixture", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-cli-"));
    try {
      const { raiz } = await montarFixture(dir);
      const saida = path.join(dir, "fora-do-ssd.json");
      const cli = path.join(process.cwd(), "scripts/assets-index.ts");
      const rodou = spawnSync(
        process.execPath,
        ["--experimental-strip-types", cli, "--root", raiz, "--out", saida],
        {
          cwd: process.cwd(),
          encoding: "utf8",
        },
      );
      assert.equal(rodou.status, 0, rodou.stderr);
      assert.match(rodou.stdout, /packs/);
      const catalogo = await lerCatalogo(saida);
      assert.ok(catalogo);
      assert.equal(catalogo.packs.length > 10, true);
      const pedidosCli = path.join(dir, "pedidos-cli.json");
      const aprovador = path.join(process.cwd(), "scripts/assets-pedidos.ts");
      const proj = path.join(dir, "proj");
      await mkdir(proj);
      const pedido = await pedirInstalacao({
        catalogo: saida,
        pedidos: pedidosCli,
        pack: "3d/escaneamentos_smithsonian/vaso",
        destino: proj,
        limiteBytes: 1024,
      });
      const listou = spawnSync(
        process.execPath,
        ["--experimental-strip-types", aprovador, "listar"],
        {
          cwd: process.cwd(),
          encoding: "utf8",
          env: { ...process.env, NEURALGAMES_ASSETS_PEDIDOS: pedidosCli },
        },
      );
      assert.equal(listou.status, 0, listou.stderr);
      assert.match(listou.stdout, new RegExp(pedido.pedido!.id));
      const aprovou = spawnSync(
        process.execPath,
        ["--experimental-strip-types", aprovador, "aprovar", pedido.pedido!.id],
        {
          cwd: process.cwd(),
          encoding: "utf8",
          env: { ...process.env, NEURALGAMES_ASSETS_PEDIDOS: pedidosCli },
        },
      );
      assert.equal(aprovou.status, 0, aprovou.stderr);
      assert.match(aprovou.stdout, /aprovado/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("symlink plantado em CREDITOS.md e nos pedidos não altera o arquivo de fora", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-ssd-link-"));
    try {
      const { raiz } = await montarFixture(dir);
      const catalogo = path.join(dir, "catalogo.json");
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      await indexarAssets({ raiz, saida: catalogo });
      const fora = path.join(dir, "segredo.txt");
      await writeFile(fora, "SEGREDO-FORA");
      const pedidos = path.join(dir, "pedidos.json");
      await symlink(fora, pedidos);
      await assert.rejects(() =>
        pedirInstalacao({
          catalogo,
          pedidos,
          pack: "audio/musicas/incompetech_kevinmacleod",
          destino: projeto,
          modo: "link",
          limiteBytes: 1024 * 1024,
        }),
      );
      assert.equal(await readFile(fora, "utf8"), "SEGREDO-FORA");
      assert.equal((await lstat(pedidos)).isSymbolicLink(), true);

      const linkProjeto = path.join(dir, "projeto-link");
      const pasta = path.join(linkProjeto, "assets/Audio/Musicas");
      await mkdir(pasta, { recursive: true });
      const creditos = path.join(pasta, "Incompetech_KevinMacLeod.CREDITOS.md");
      await symlink(fora, creditos);
      const pedidos2 = path.join(dir, "pedidos2.json");
      const aberto = await pedirInstalacao({
        catalogo,
        pedidos: pedidos2,
        pack: "audio/musicas/incompetech_kevinmacleod",
        destino: linkProjeto,
        modo: "link",
        limiteBytes: 1024 * 1024,
      });
      assert.equal(aberto.ok, true, aberto.texto);
      await decidirPedido(pedidos2, aberto.pedido!.id, "aprovar");
      const inst = await instalarPedido({
        catalogo,
        pedidos: pedidos2,
        id: aberto.pedido!.id,
        raizEsperada: raiz,
      });
      assert.equal(inst.ok, false);
      assert.match(inst.texto, /recusado|interrompida/);
      assert.equal(await readFile(fora, "utf8"), "SEGREDO-FORA");
      assert.equal((await lstat(creditos)).isSymbolicLink(), true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("ancestral em symlink indexa e instala", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-ssd-elo-"));
    try {
      const { raiz } = await montarFixture(dir);
      const real = path.join(dir, "real");
      await mkdir(real);
      const elo = path.join(dir, "elo");
      await symlink(real, elo);
      const catalogo = path.join(elo, "saida", "catalogo.json");
      const pedidos = path.join(elo, "saida", "pedidos.json");
      const projeto = path.join(elo, "jogo");
      await mkdir(projeto);
      const relatorio = await indexarAssets({ raiz, saida: catalogo });
      assert.ok(relatorio.packs > 0);
      assert.equal((await lstat(path.join(real, "saida/catalogo.json"))).isFile(), true);
      const aberto = await pedirInstalacao({
        catalogo,
        pedidos,
        pack: "3d/kits_lowpoly_kenney/plataforma",
        destino: projeto,
        modo: "copiar",
        limiteBytes: 1024 * 1024,
      });
      assert.equal(aberto.ok, true, aberto.texto);
      await decidirPedido(pedidos, aberto.pedido!.id, "aprovar");
      const inst = await instalarPedido({
        catalogo,
        pedidos,
        id: aberto.pedido!.id,
        raizEsperada: raiz,
      });
      assert.equal(inst.ok, true, inst.texto);
      assert.equal(
        await readFile(
          path.join(real, "jogo/assets/3D/Kits_LowPoly_Kenney/plataforma/bloco.obj"),
          "utf8",
        ),
        "obj",
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("registro que falha depois da cópia não trava o mesmo pack", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-ssd-registro-"));
    try {
      const { raiz } = await montarFixture(dir);
      const catalogo = path.join(dir, "catalogo.json");
      const pedidos = path.join(dir, "pedidos.json");
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      await indexarAssets({ raiz, saida: catalogo });
      const aberto = await pedirInstalacao({
        catalogo,
        pedidos,
        pack: "3d/kits_lowpoly_kenney/plataforma",
        destino: projeto,
        modo: "copiar",
        limiteBytes: 1024 * 1024,
      });
      assert.equal(aberto.ok, true, aberto.texto);
      await decidirPedido(pedidos, aberto.pedido!.id, "aprovar");
      const inst = await instalarPedido({
        catalogo,
        pedidos,
        id: aberto.pedido!.id,
        raizEsperada: raiz,
        falharRegistro: true,
      });
      assert.equal(inst.ok, false);
      assert.match(inst.texto, /Arquivos instalados em/);
      assert.match(inst.texto, /registro do pedido não foi salvo/);
      assert.doesNotMatch(inst.texto, /Já existe/);
      assert.equal(
        await readFile(
          path.join(projeto, "assets/3D/Kits_LowPoly_Kenney/plataforma/bloco.obj"),
          "utf8",
        ),
        "obj",
      );
      const reparo = await instalarPedido({
        catalogo,
        pedidos,
        id: aberto.pedido!.id,
        raizEsperada: raiz,
      });
      assert.equal(reparo.ok, true, reparo.texto);
      assert.match(reparo.texto, /Registro do pedido reparado/);
      assert.doesNotMatch(reparo.texto, /Já existe/);
      const gravado = JSON.parse(await readFile(pedidos, "utf8")) as {
        pedidos: Array<{ id: string; status: string }>;
      };
      assert.equal(
        gravado.pedidos.find((item) => item.id === aberto.pedido!.id)?.status,
        "instalado",
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("handler de pedidos devolve JSON quando a gravação falha", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-ssd-http-"));
    try {
      const { raiz } = await montarFixture(dir);
      const catalogo = path.join(dir, "catalogo.json");
      const pedidos = path.join(dir, "pedidos.json");
      const projeto = path.join(dir, "projeto");
      await mkdir(projeto);
      await indexarAssets({ raiz, saida: catalogo });
      const aberto = await pedirInstalacao({
        catalogo,
        pedidos,
        pack: "3d/kits_lowpoly_kenney/plataforma",
        destino: projeto,
        modo: "copiar",
        limiteBytes: 1024 * 1024,
      });
      const ctx: ContextoAssets = {
        catalogo,
        pedidos,
        limiteBytes: 1024 * 1024,
        projeto,
        raiz,
      };
      await chmod(dir, 0o555);
      const req = new Request("http://127.0.0.1:8080/api/assets-pedidos", {
        method: "POST",
        headers: {
          host: "127.0.0.1:8080",
          origin: "http://127.0.0.1:8080",
          "content-type": "application/json",
          authorization: "Bearer token-de-teste",
          "sec-fetch-site": "same-origin",
        },
        body: JSON.stringify({ id: aberto.pedido!.id, decisao: "negar" }),
      });
      const resposta = await guardar(req, () => tratarPedidosHttp(req, ctx), {
        acesso: ACESSO,
        sessao: async () => false,
      });
      assert.equal(resposta.status, 500);
      const corpo = (await resposta.json()) as { ok?: boolean; mensagem?: string };
      assert.equal(corpo.ok, false);
      assert.match(corpo.mensagem ?? "", /Falha nos packs/);
    } finally {
      await chmod(dir, 0o755).catch(() => undefined);
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("pasta só de leitura não grava catálogo nem anuncia CREDITOS.md", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "ng-ssd-ro-"));
    const projeto = path.join(dir, "projeto");
    const saidaDir = path.join(dir, "saida");
    try {
      const { raiz } = await montarFixture(dir);
      const catalogo = path.join(dir, "catalogo.json");
      await mkdir(projeto);
      await mkdir(saidaDir);
      await indexarAssets({ raiz, saida: catalogo });
      await chmod(saidaDir, 0o555);
      await assert.rejects(() =>
        indexarAssets({ raiz, saida: path.join(saidaDir, "catalogo.json") }),
      );
      assert.equal((await readdir(saidaDir)).includes("catalogo.json"), false);
      const pedidos = path.join(dir, "pedidos.json");
      const aberto = await pedirInstalacao({
        catalogo,
        pedidos,
        pack: "audio/musicas/incompetech_kevinmacleod",
        destino: projeto,
        modo: "copiar",
        limiteBytes: 1024 * 1024,
      });
      assert.equal(aberto.ok, true, aberto.texto);
      await decidirPedido(pedidos, aberto.pedido!.id, "aprovar");
      await chmod(projeto, 0o555);
      const inst = await instalarPedido({
        catalogo,
        pedidos,
        id: aberto.pedido!.id,
        raizEsperada: raiz,
        projeto,
      });
      assert.equal(inst.ok, false);
      assert.doesNotMatch(inst.texto, /CREDITOS.md gravado/);
      assert.equal((await readdir(projeto)).includes("CREDITOS.md"), false);
    } finally {
      await chmod(saidaDir, 0o755).catch(() => undefined);
      await chmod(projeto, 0o755).catch(() => undefined);
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("busca de packs", () => {
  it("busca sem resultado não diz que o catálogo está vazio", async () => {
    const anterior = {
      VERCEL: process.env.VERCEL,
      VERCEL_ENV: process.env.VERCEL_ENV,
      VERCEL_URL: process.env.VERCEL_URL,
    };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    delete process.env.VERCEL_URL;
    const dir = await mkdtemp(path.join(tmpdir(), "ng-busca-"));
    try {
      const catalogo = path.join(dir, "catalogo.json");
      const pack: Pack = {
        id: "heroi",
        nome: "Herói",
        categoria: "2d",
        tags: ["pessoa"],
        efeito: "",
        fonte: "teste",
        licenca: "CC0",
        credito_obrigatorio: false,
        revisar_ip: false,
        arquivos: 1,
        tamanho: 10,
        extensoes: ["png"],
        caminho: "2d/heroi",
        aviso: "",
        creditos: [],
      };
      await writeFile(
        catalogo,
        JSON.stringify({ versao: 1, raiz: dir, geradoEm: "2026-01-01T00:00:00.000Z", packs: [pack] }),
      );
      const ctx: ContextoAssets = {
        catalogo,
        pedidos: path.join(dir, "pedidos.json"),
        limiteBytes: 1024,
        projeto: dir,
        raiz: dir,
      };
      const pt = await executarFerramentaAssets("assets_search", { busca: "zzzz-nenhum" }, ctx);
      assert.equal(pt.ok, true);
      assert.equal(pt.texto, "Nenhum pack corresponde à busca.");
      assert.equal(pt.texto.includes("catálogo"), false);
      const en = await executarFerramentaAssets("assets_search", { busca: "zzzz-nenhum", lingua: "en" }, ctx);
      assert.equal(en.texto, "No pack matches the search.");
      const achou = await executarFerramentaAssets("assets_search", { busca: "heroi" }, ctx);
      assert.match(achou.texto, /heroi/);
    } finally {
      await rm(dir, { recursive: true, force: true });
      if (anterior.VERCEL === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = anterior.VERCEL;
      if (anterior.VERCEL_ENV === undefined) delete process.env.VERCEL_ENV;
      else process.env.VERCEL_ENV = anterior.VERCEL_ENV;
      if (anterior.VERCEL_URL === undefined) delete process.env.VERCEL_URL;
      else process.env.VERCEL_URL = anterior.VERCEL_URL;
    }
  });
});

describe("ferramentas no protocolo", () => {
  it("as quatro ferramentas entram na lista e ficam no servidor", async () => {
    const apply = await readFile(new URL("./apply.ts", import.meta.url), "utf8");
    for (const nome of FERRAMENTAS_ASSETS) {
      assert.equal(
        TOOLS.some((tool) => tool.name === nome),
        true,
      );
      assert.match(apply, new RegExp(`name === "${nome}"`));
    }
    assert.match(apply, /roda no servidor/);
  });
});
