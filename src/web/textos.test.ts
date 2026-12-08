import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { contextoDoPasso, mensagemDaResposta, textoFimFase } from "../mcp/fim.ts";
import { MARE, PATIO } from "../mcp/prontos.ts";
import { langDoDocumento, linguaDaRota } from "../mcp/lingua-ui.ts";
import { TEXTOS } from "./textos.ts";

describe("textos da página", () => {
  it("mantém o título, os quatro passos e a lista de espera", () => {
    assert.equal(TEXTOS.pt.h1, "Um estúdio onde as IAs trabalham juntas.");
    assert.equal(TEXTOS.en.h1, "A studio where AIs work together.");
    assert.deepEqual(
      TEXTOS.pt.passos.map((passo) => passo.titulo),
      ["Escolha as IAs.", "Ligue pacotes de ferramentas.", "Deixe os chats conversarem.", "Crie bots."],
    );
    assert.deepEqual(
      TEXTOS.en.passos.map((passo) => passo.titulo),
      ["Pick your AIs.", "Turn on tool packs.", "Let the chats talk.", "Build bots."],
    );
    assert.equal(TEXTOS.pt.cta, "Entre na lista de espera");
    assert.equal(TEXTOS.en.cta, "Join the waitlist");
    assert.equal(TEXTOS.pt.nota, "o NeuralGames é a primeira parte do NeuralEngine");
    assert.equal(TEXTOS.en.nota, "NeuralGames is the first part of NeuralEngine");
    assert.equal(TEXTOS.pt.baixar, "Baixar · em breve");
    assert.equal(TEXTOS.en.baixar, "Download · coming soon");
    assert.equal(TEXTOS.pt.emBreve, "em breve");
    assert.equal(TEXTOS.pt.play.testar, "Testar o conserto");
    assert.equal(TEXTOS.en.play.testar, "Test the fix");
    assert.equal(TEXTOS.pt.play.porNoJogo, "Pôr no jogo");
    assert.equal(TEXTOS.en.play.porNoJogo, "Put it in the game");
    assert.equal(TEXTOS.pt.play.tracejado.includes("tracejad"), true);
    assert.deepEqual(Object.keys(TEXTOS.pt.play), Object.keys(TEXTOS.en.play));
    const tudo = JSON.stringify(TEXTOS);
    assert.equal(tudo.includes("COLMEIA_"), false);
    assert.equal(tudo.includes("open source"), false);
    assert.equal(tudo.includes("localneuron.ai"), false);
  });

  it("no tema claro o texto de acento é #4f46c8", () => {
    const css = readFileSync(new URL("../styles/tokens.css", import.meta.url), "utf8");
    assert.match(css, /\[data-theme="light"\][\s\S]*--accent-text:\s*#4f46c8/);
    assert.match(css, /prefers-color-scheme:\s*light[\s\S]*--accent-text:\s*#4f46c8/);
  });
});

describe("textos do estúdio e das páginas", () => {
  it("tem as mesmas chaves em pt e en", () => {
    assert.deepEqual(Object.keys(TEXTOS.pt.estudio), Object.keys(TEXTOS.en.estudio));
    assert.deepEqual(Object.keys(TEXTOS.pt.estudio.abas), Object.keys(TEXTOS.en.estudio.abas));
    assert.deepEqual(Object.keys(TEXTOS.pt.paginas), Object.keys(TEXTOS.en.paginas));
    assert.deepEqual(Object.keys(TEXTOS.pt.play), Object.keys(TEXTOS.en.play));
    assert.equal(TEXTOS.pt.sons.atualGenerico, "genérico");
    assert.equal(TEXTOS.en.sons.atualGenerico, "generic");
  });

  it("traduz o estúdio, o guardar e a página que não existe", () => {
    assert.equal(TEXTOS.pt.estudio.abas.mesa, "Mesa");
    assert.equal(TEXTOS.en.estudio.abas.mesa, "Desk");
    assert.equal(TEXTOS.en.estudio.introMesa.startsWith("Engine desk."), true);
    assert.equal(TEXTOS.en.estudio.introMesa.includes("table"), false);
    assert.equal(TEXTOS.en.paginas.bibliotecaVazia, "No games yet. Save one from the desk.");
    assert.equal(TEXTOS.en.origem.teclas, "Arrow keys move through the table.");
    assert.equal(TEXTOS.pt.estudio.pedidoInicial, "Uma fase curta, com chão, meta e uma fala.");
    assert.equal(TEXTOS.en.estudio.pedidoInicial, "A short stage, with a floor, a goal and a line of dialogue.");
    assert.equal(TEXTOS.pt.estudio.abas.previa, "Prévia");
    assert.equal(TEXTOS.en.estudio.abas.previa, "Preview");
    assert.equal(TEXTOS.pt.estudio.pausa, "Pausa");
    assert.equal(TEXTOS.en.estudio.pausa, "Pause");
    assert.equal(TEXTOS.en.estudio.deNovo, "Restart");
    assert.equal(TEXTOS.en.estudio.pular, "Jump");
    assert.equal(TEXTOS.pt.estudio.guardarRede, "Não deu para guardar. Confira se o motor está rodando e tente de novo.");
    assert.equal(TEXTOS.en.estudio.guardarRede, "Couldn't save. Check that the engine is running and try again.");
    assert.equal(TEXTOS.pt.estudio.guardarJogo, "Não deu para guardar o jogo. Tente de novo.");
    assert.equal(TEXTOS.en.estudio.guardarJogo, "Couldn't save the game. Try again.");
    assert.equal(TEXTOS.pt.estudio.http401, "Sem permissão para falar com o motor. Recarregue a página.");
    assert.equal(TEXTOS.en.estudio.http401, "Not allowed to reach the engine. Reload the page.");
    const mesa = readFileSync(new URL("../mcp/Console.tsx", import.meta.url), "utf8");
    assert.match(mesa, /mensagemDaResposta\(response\.status, payload, frasesRef\.current\)/);
    assert.equal(mesa.includes("payload.erro ??"), false);
    assert.equal(
      mensagemDaResposta(401, { erro: "token ausente" }, TEXTOS.pt.estudio),
      TEXTOS.pt.estudio.http401,
    );
    assert.equal(
      mensagemDaResposta(401, { erro: "missing token", error: { message: "missing token" } }, TEXTOS.en.estudio),
      TEXTOS.en.estudio.http401,
    );
    assert.equal(
      mensagemDaResposta(401, { erro: "token ausente" }, TEXTOS.pt.estudio).includes("token ausente"),
      false,
    );
    assert.equal(
      mensagemDaResposta(500, { erro: "boom" }, TEXTOS.pt.estudio),
      "O servidor teve um problema (código 500). Recarregue a página.",
    );
    assert.equal(
      mensagemDaResposta(500, { erro: "boom" }, TEXTOS.en.estudio),
      "The server had a problem (code 500). Reload the page.",
    );
    assert.equal(
      mensagemDaResposta(200, { error: { message: "fase não encontrada" } }, TEXTOS.pt.estudio),
      "fase não encontrada",
    );
    assert.equal(TEXTOS.pt.paginas.naoEncontrada, "Página não encontrada");
    assert.equal(TEXTOS.pt.paginas.voltarInicio, "Voltar ao início");
    assert.equal(TEXTOS.en.paginas.naoEncontrada, "Page not found");
    assert.equal(TEXTOS.en.paginas.voltarInicio, "Back to home");
    assert.equal(TEXTOS.pt.paginas.jogoAusente, "Este jogo não está na biblioteca. Volte à Biblioteca e escolha outro.");
    assert.equal(TEXTOS.en.paginas.jogoAusente, "This game is not in the library. Go back to the Library and pick another one.");
    assert.equal(TEXTOS.pt.paginas.bibliotecaIntro, "Escolha um jogo para jogar em tela cheia.");
    assert.equal(TEXTOS.en.paginas.bibliotecaIntro, "Pick a game to play full screen.");
    assert.equal(linguaDaRota("/en/qualquer", null), "en");
    assert.equal(linguaDaRota("/qualquer", null), "pt");
    assert.equal(linguaDaRota("/jogar/mare", "en"), "en");
    assert.equal(langDoDocumento("/en/connect", "pt"), "en");
    assert.equal(langDoDocumento("/", "en"), "pt");
    assert.equal(langDoDocumento("/conectar", "en"), "pt");
    assert.equal(langDoDocumento("/assets-pedidos", "en"), "en");
    assert.equal(langDoDocumento("/protocolo", "en"), "en");
    assert.equal(langDoDocumento("/estudio", "en"), "en");
    assert.equal(langDoDocumento("/biblioteca", null), "pt");
    assert.equal(langDoDocumento("/jogar/mare", "en"), "en");
    const raiz = readFileSync(new URL("../routes/__root.tsx", import.meta.url), "utf8");
    assert.match(raiz, /notFoundComponent:\s*PaginaNaoEncontrada/);
    assert.match(raiz, /lang=\{langDoDocumento\(pathname, guardada\)\}/);
    const pedidos = readFileSync(new URL("../mcp/use-titulo-pagina.ts", import.meta.url), "utf8");
    assert.match(pedidos, /documentElement\.lang = proxima === "en" \? "en" : "pt"/);
  });

  it("404 e erro usam langDoDocumento nas páginas fixas em pt", () => {
    for (const pagina of ["/", "/lista", "/neuralgames", "/conectar"]) {
      assert.equal(linguaDaRota(pagina, "en"), "en");
      assert.equal(langDoDocumento(pagina, "en"), "pt");
    }
    assert.equal(langDoDocumento("/nao-existe", "en"), "en");
    assert.equal(langDoDocumento("/protocolo", "en"), "en");
    const erro = readFileSync(new URL("../lib/error-component.tsx", import.meta.url), "utf8");
    const nao = readFileSync(new URL("./nao-encontrada.tsx", import.meta.url), "utf8");
    assert.match(erro, /documentElement\.lang = langDoDocumento\(pathname, lida\)/);
    assert.match(nao, /documentElement\.lang = langDoDocumento\(pathname, lida\)/);
    assert.equal(erro.includes("documentElement.lang = linguaDaRota"), false);
    assert.equal(nao.includes("documentElement.lang = linguaDaRota"), false);
  });

  it("corrige as frases soltas que o revisor marcou", () => {
    assert.equal(TEXTOS.pt.ajuste.nenhum, "Nenhum ajuste a salvar");
    assert.equal(TEXTOS.pt.play.vazioTitulo, "Nenhum teste ainda");
    assert.equal(TEXTOS.pt.play.liveVazio, "Nenhum teste ainda.");
    assert.equal(TEXTOS.pt.play.nomes.derrota, "derrota");
    assert.equal(TEXTOS.pt.play.vazioTexto.includes("Provar o jogo"), true);
    assert.equal(TEXTOS.en.play.vazioTexto.includes("Test the game"), true);
    assert.equal(TEXTOS.en.play.vazioTexto.includes('"'), false);
    assert.equal(TEXTOS.en.play.puloUm, "jumped once");
    assert.equal(TEXTOS.en.play.fimParado, "barely moved");
    assert.equal(TEXTOS.en.conferencia.statusLimpo.startsWith("All clear."), true);
    assert.equal(TEXTOS.en.conferencia.chamadaTexto.includes("run up AI charges"), true);
    assert.equal(TEXTOS.en.play.liveProposta.includes("Nothing was saved."), true);
    assert.equal(TEXTOS.pt.origem.fichaPartePack, "{n} vieram de packs");
    assert.equal(TEXTOS.pt.origem.fichaPartePackUm, "{n} veio de pack");
    assert.equal(
      TEXTOS.pt.lgpd,
      "O e-mail fica na tabela neuralgames_waitlist, no Supabase, sem leitura pública. Para sair, marque sair da lista e envie o mesmo e-mail. O pedido fica em neuralgames_waitlist_saida, e quem administra o projeto apaga a linha.",
    );
    assert.equal(
      TEXTOS.en.lgpd,
      "The email stays in the neuralgames_waitlist table on Supabase, with no public read. To leave, check leave the list and send the same email. The request stays in neuralgames_waitlist_saida, and the person who runs the project deletes the row.",
    );
    assert.equal(TEXTOS.pt.notaHonesta.includes("fase 5"), false);
    assert.equal(TEXTOS.en.notaHonesta.includes("phase 5"), false);
    assert.equal(TEXTOS.pt.play.corpoTravado, "Em {t} s de teste, ele {pulo} e {fim}.");
    assert.equal(TEXTOS.en.play.corpoTravado, "In {t} s of testing, it {pulo} and {fim}.");
  });
});

describe("texto de fim de fase", () => {
  it("não mostra o id e descreve a queda, o inimigo e a meta", () => {
    const queda = textoFimFase(
      contextoDoPasso(MARE, { caiu: true, regra: "queda", entidade: "jogador", tocou: [] }, "derrota"),
      TEXTOS.pt.estudio,
    );
    assert.equal(queda, "Você caiu. Toque em De novo.");
    assert.equal(queda.includes("queda"), false);
    assert.equal(queda.includes("espinho"), false);
    assert.equal(MARE.derrota, "Caiu no buraco.");
    const quedaEn = textoFimFase(
      contextoDoPasso(MARE, { caiu: true, regra: "queda", entidade: "jogador", tocou: [] }, "derrota"),
      TEXTOS.en.estudio,
    );
    assert.equal(quedaEn, "You fell. Tap Restart.");
    const inimigo = textoFimFase(
      contextoDoPasso(PATIO, { caiu: false, regra: "perde", entidade: "inimigo-10-9", tocou: ["inimigo-10-9"] }, "derrota"),
      TEXTOS.pt.estudio,
    );
    assert.equal(inimigo, "Um inimigo te pegou. Toque em De novo.");
    assert.equal(inimigo.includes("perde"), false);
    const inimigoEn = textoFimFase(
      contextoDoPasso(PATIO, { caiu: false, regra: "perde", entidade: "inimigo-10-9", tocou: ["inimigo-10-9"] }, "derrota"),
      TEXTOS.en.estudio,
    );
    assert.equal(inimigoEn, "An enemy got you. Tap Restart.");
    const bandeira = textoFimFase(
      contextoDoPasso(MARE, { caiu: false, regra: "vence", entidade: "meta-37-5", tocou: ["meta-37-5"] }, "vitoria"),
      TEXTOS.pt.estudio,
    );
    assert.equal(bandeira, "Você chegou à bandeira!");
    assert.equal(bandeira.includes("vence"), false);
    const bandeiraEn = textoFimFase(
      contextoDoPasso(MARE, { caiu: false, regra: "vence", entidade: "meta-37-5", tocou: ["meta-37-5"] }, "vitoria"),
      TEXTOS.en.estudio,
    );
    assert.equal(bandeiraEn, "You reached the flag!");
    const estrela = textoFimFase(
      contextoDoPasso(PATIO, { caiu: false, regra: "vence", entidade: "meta-17-2", tocou: ["meta-17-2"] }, "vitoria"),
      TEXTOS.pt.estudio,
    );
    assert.equal(estrela, "Você chegou à estrela!");
  });
});