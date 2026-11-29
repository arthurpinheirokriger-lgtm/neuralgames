import { quadro, resolverAsset } from "./assets";
import { emptyJogo, type Jogo } from "./document";
import { aplicarMapa, pilha, tocaEspinho } from "./mapa";
import { definirPerfil, perfilAtual, type Perfil } from "./perfil";
import { listarPlugins, registrarPlugin } from "./plugin";
import { aplicarItens } from "./itens";
import { passoBusca } from "./nav";
import { carimbar, fichaProducao } from "./producao";
import { corPixel, limparGrade } from "./pixel";
import { spawn, stepActors, type Actor } from "./sim";

export type Achado = { area: string; ok: boolean; texto: string };

function base(parcial: Partial<Jogo> = {}): Jogo {
  return { ...emptyJogo(), titulo: "prova", genero: "plataforma", dimensao: "2d", ...parcial };
}

function ator(parcial: Partial<Actor> & Pick<Actor, "id" | "papel">): Actor {
  return {
    x: 0,
    y: 0,
    w: 24,
    h: 28,
    vx: 0,
    vy: 0,
    forma: "retangulo",
    cor: "#e6edf3",
    asset: "",
    solid: true,
    hide: false,
    ground: false,
    latch: false,
    notas: "",
    rig: "",
    ox: parcial.x ?? 0,
    oy: parcial.y ?? 0,
    tempo: 0,
    estado: "parado",
    coyote: 0,
    vida: parcial.papel === "jogador" ? 3 : 1,
    pontos: 0,
    golpe: 0,
    piso: 0,
    pz: 0,
    subiu: false,
    angulo: 0,
    cargas: {},
    ...parcial,
  };
}

function chao(x: number, y: number, w = 160): Actor {
  return ator({ id: `chao-${x}`, papel: "obstaculo", x, y, w, h: 24, solid: true, notas: "mapa" });
}

function passos(actors: Actor[], intent: { x: number; y: number; jump: boolean }, n: number, mapa = emptyJogo().mapa) {
  let ultimo = actors;
  for (let i = 0; i < n; i += 1) {
    stepActors(ultimo, true, intent, 400, 1 / 60, [], { gravidade: 1480, pulo: 560 }, mapa);
  }
  return ultimo;
}

function probePulo(): Achado {
  const player = ator({ id: "jogador", papel: "jogador", x: 20, y: 180, w: 22, h: 28 });
  const actors = [player, chao(0, 208)];
  passos(actors, { x: 0, y: 0, jump: false }, 20);
  const antes = player.y;
  passos(actors, { x: 0, y: 0, jump: true }, 12);
  const ok = player.y < antes - 8;
  return { area: "pulo", ok, texto: ok ? "o pulo sobe" : "o pulo não tira o pé do chão" };
}

function probeCoyote(): Achado {
  const player = ator({ id: "jogador", papel: "jogador", x: 140, y: 180, w: 22, h: 28 });
  const actors = [player, chao(0, 208, 150)];
  passos(actors, { x: 0, y: 0, jump: false }, 15);
  passos(actors, { x: 1, y: 0, jump: false }, 8);
  passos(actors, { x: 1, y: 0, jump: true }, 4);
  const ok = player.vy < -40;
  return { area: "coyote", ok, texto: ok ? "o pulo ainda vale ao sair da borda" : "o coyote não segurou o pulo" };
}

function probePisao(): Achado {
  const player = ator({ id: "jogador", papel: "jogador", x: 40, y: 120, w: 22, h: 28, vy: 80 });
  const inimigo = ator({ id: "slime", papel: "inimigo", x: 40, y: 160, w: 26, h: 20, solid: false });
  const actors = [player, inimigo, chao(0, 220)];
  for (let i = 0; i < 30 && !inimigo.hide; i += 1) {
    stepActors(actors, true, { x: 0, y: 0, jump: false }, 400, 1 / 60, [], { gravidade: 1480, pulo: 560 }, emptyJogo().mapa);
  }
  const ok = inimigo.hide && player.vy < 0;
  return { area: "pisao", ok, texto: ok ? "pisar no inimigo elimina e rebate" : "o pisão não eliminou o inimigo" };
}

function probeEspinho(): Achado {
  const jogo = base();
  jogo.mapa = { celula: 32, grade: ["====", ".*J="], andares: [] };
  const ok = tocaEspinho(jogo.mapa, 32, 32, 20, 20);
  return { area: "espinho", ok, texto: ok ? "espinho na grade machuca" : "espinho na grade não registra" };
}

function probeMeta(): Achado {
  const player = ator({ id: "jogador", papel: "jogador", x: 40, y: 40, w: 22, h: 28 });
  const meta = ator({ id: "meta", papel: "meta", x: 42, y: 42, w: 20, h: 28, solid: false });
  const passo = stepActors([player, meta], true, { x: 0, y: 0, jump: false }, 400, 1 / 60);
  const ok = passo.fim === "win";
  return { area: "meta", ok, texto: ok ? "tocar a meta vence" : "tocar a meta não encerra" };
}

function probeAndar(): Achado {
  const id = resolverAsset("aventureiro");
  if (!id) return { area: "andar", ok: false, texto: "asset aventureiro sumiu" };
  const perfil = perfilAtual();
  const a = quadro(id, "anda", 0, 160);
  const meio = quadro(id, "anda", perfil.andaMs * 0.4, 160);
  const b = quadro(id, "anda", perfil.andaMs, 160);
  const ok = a !== b && a === meio;
  return { area: "andar", ok, texto: ok ? "o passo troca no ritmo da velocidade" : "o ciclo de andar está rápido ou travado" };
}

function probeEspera(): Achado {
  const id = resolverAsset("aventureiro");
  if (!id) return { area: "espera", ok: false, texto: "asset aventureiro sumiu" };
  const perfil = perfilAtual();
  const a = quadro(id, "parado", 0, 0);
  const b = quadro(id, "parado", perfil.paradoMs, 0);
  const ok = a !== b && perfil.bobParado >= 0.8;
  return { area: "espera", ok, texto: ok ? "parado respira" : "parado ficou num quadro só" };
}

function probeAndares(): Achado {
  const feito = aplicarMapa(base(), ["####", "#J.#", "####"], 32, [["#..#", "####"]]);
  const ok = feito.ok && (feito.jogo.mapa.andares?.length ?? 0) === 1;
  return { area: "andares", ok, texto: ok ? "a grade empilha um piso" : "andares não gravaram" };
}

function probeRonda(): Achado {
  const jogo = base();
  jogo.mapa = { celula: 32, grade: ["  #  "], andares: [] };
  const player = ator({ id: "jogador", papel: "jogador", x: 8, y: 4, w: 16, h: 20 });
  const inimigo = ator({ id: "slime", papel: "inimigo", x: 40, y: 4, w: 18, h: 20, solid: false, notas: "mapa ronda" });
  const actors = [player, inimigo];
  for (let i = 0; i < 180; i += 1) {
    stepActors(actors, true, { x: 0, y: 0, jump: false }, 400, 1 / 30, [], { gravidade: 1480, pulo: 560 }, jogo.mapa);
  }
  const ok = inimigo.x + inimigo.w <= 65;
  return { area: "ronda", ok, texto: ok ? "o inimigo não atravessa a parede" : "a patrulha atravessa o sólido" };
}

function probePilha(): Achado {
  const mapa = { celula: 32, grade: [".#"], andares: [[".."]] };
  const player = ator({ id: "jogador", papel: "jogador", x: 4, y: 4, w: 16, h: 16, piso: 0 });
  const alto = ator({ id: "jogador", papel: "jogador", x: 4, y: 4, w: 16, h: 16, piso: 0 });
  let subiu = false;
  for (let i = 0; i < 40; i += 1) {
    stepActors([player], false, { x: 1, y: 0, jump: false }, 200, 1 / 30, [], { gravidade: 1480, pulo: 560 }, mapa);
    if (player.piso >= 1) subiu = true;
  }
  for (let i = 0; i < 40; i += 1) {
    stepActors([alto], false, { x: 1, y: 0, jump: false }, 200, 1 / 30, [], { gravidade: 1480, pulo: 560 }, { celula: 32, grade: [".#"], andares: [[".#"]] });
  }
  const ok = subiu && alto.x + alto.w <= 33 && pilha({ celula: 32, grade: [".#"], andares: [[".#"]] }, 40, 8) === 2;
  return { area: "altura", ok, texto: ok ? "um bloco sobe, dois bloqueiam" : "a pilha 3D não segurou o passo" };
}
function probeOito(): Achado {
  const player = ator({ id: "jogador", papel: "jogador", x: 40, y: 40, w: 16, h: 16 });
  stepActors([player], false, { x: 1, y: 1, jump: false }, 400, 1 / 60);
  const ok = player.vx > 40 && player.vy > 40 && Math.abs(player.vx - player.vy) < 2;
  return { area: "oito", ok, texto: ok ? "por cima anda nas 8 direções" : "a diagonal não ficou em 8 direções" };
}

function probeVolante(): Achado {
  const player = ator({ id: "jogador", papel: "jogador", x: 40, y: 40, w: 16, h: 16, angulo: 0 });
  for (let i = 0; i < 24; i += 1) stepActors([player], false, { x: -1, y: -1, jump: false }, 400, 1 / 30, [], { gravidade: 1480, pulo: 560 }, emptyJogo().mapa, true);
  const ok = player.angulo < -0.2 && Math.hypot(player.vx, player.vy) > 20;
  return { area: "volante", ok, texto: ok ? "o volante vira à esquerda e anda" : "o volante não virou" };
}
function probeItem(): Achado {
  const player = ator({ id: "jogador", papel: "jogador", x: 0, y: 0, w: 16, h: 16 });
  const inimigo = ator({ id: "bicho", papel: "inimigo", x: 20, y: 0, w: 16, h: 16, vida: 2 });
  const longe = ator({ id: "longe", papel: "inimigo", x: 200, y: 0, w: 16, h: 16, vida: 2 });
  const item = { id: "espada", nome: "Espada", dano: 2, area: 40, recarga: 0.5, evento: "usa", efeito: "impacto" };
  aplicarItens([player, inimigo, longe], [item], true, 1 / 60);
  const cedo = aplicarItens([player, inimigo, longe], [item], true, 1 / 60);
  const grade = limparGrade(["..y..", ".yyy."]);
  const ok = inimigo.hide && !longe.hide && cedo.length === 0 && player.cargas.espada > 0.4 && corPixel(grade[1][1]) === "#e4c15a";
  return { area: "item", ok, texto: ok ? "pixel art, dano, área e recarga do item" : "o item não aplicou dano, área ou recarga" };
}

function probeBusca(): Achado {
  const mapa = { celula: 32, grade: ["#####", "#...#", "#.#.#", "#...#", "#####"] };
  const player = ator({ id: "jogador", papel: "jogador", x: 112, y: 112, w: 16, h: 16 });
  const inimigo = ator({ id: "bicho", papel: "inimigo", x: 40, y: 40, w: 16, h: 16, notas: "busca" });
  const antes = Math.hypot(120 - 48, 120 - 48);
  for (let i = 0; i < 40; i += 1) passoBusca([player, inimigo], mapa, 1 / 30);
  const depois = Math.hypot(120 - (inimigo.x + 8), 120 - (inimigo.y + 8));
  const ok = depois < antes - 6;
  return { area: "busca", ok, texto: ok ? "o inimigo contorna o muro até o jogador" : "a navegação não aproximou o inimigo" };
}
function probeProducao(): Achado {
  const vazio = fichaProducao(emptyJogo());
  const pecas = carimbar([{ nome: "Baú", papel: "item", x: 0, y: 0, z: 0, largura: 20, altura: 16, cor: "ambar", asset: "", solido: false }], 100, 40, new Set());
  const ok = vazio.includes("falta:") && pecas.length === 1 && pecas[0].x === 100 && pecas[0].y === 40;
  return { area: "producao", ok, texto: ok ? "ficha de produção e prefab carimbam no lugar" : "a produção não fechou a ficha" };
}
function probePlugin(): Achado {
  registrarPlugin({ nome: "checkup", versao: "1" });
  const ok = listarPlugins().some((item) => item.nome === "checkup");
  return { area: "plugin", ok, texto: ok ? "plugin entra e lista" : "o registro de plugin não guardou" };
}

export function checkup(): Achado[] {
  return [probePulo(), probeCoyote(), probePisao(), probeEspinho(), probeMeta(), probeAndar(), probeEspera(), probeAndares(), probeRonda(), probePilha(), probeOito(), probeVolante(), probeItem(), probeBusca(), probeProducao(), probePlugin()];
}

function ajustar(achados: Achado[]): string[] {
  const perfil = perfilAtual();
  const mudou: string[] = [];
  const falhou = (area: string) => achados.some((item) => item.area === area && !item.ok);
  if (falhou("andar")) {
    const proximo = perfil.andaMs < 200 ? perfil.andaMs + 20 : perfil.andaMs - 20;
    definirPerfil({ andaMs: proximo });
    mudou.push(`passo ${Math.round(proximo)}ms`);
  }
  if (falhou("espera")) {
    definirPerfil({ paradoMs: Math.max(280, perfil.paradoMs - 40), bobParado: Math.max(1.2, perfil.bobParado) });
    mudou.push("espera mais curta");
  }
  if (falhou("coyote")) {
    definirPerfil({ coyote: perfil.coyote + 0.02 });
    mudou.push(`coyote ${perfilAtual().coyote.toFixed(2)}s`);
  }
  return mudou;
}

export function melhorarMotor(): { achados: Achado[]; perfil: Perfil; mudancas: string[]; texto: string } {
  const mudancas: string[] = [];
  let achados = checkup();
  for (let volta = 0; volta < 3 && achados.some((item) => !item.ok); volta += 1) {
    const passo = ajustar(achados);
    if (!passo.length) break;
    mudancas.push(...passo);
    achados = checkup();
  }
  const ruins = achados.filter((item) => !item.ok);
  const linha = achados.map((item) => `${item.ok ? "ok" : "falha"} ${item.area}: ${item.texto}`).join(" · ");
  const ajuste = mudancas.length ? `ajustes ${mudancas.join(", ")}` : "sem ajuste, já no ponto";
  const texto = `${ajuste}. ${ruins.length ? `${ruins.length} ainda falham. ` : "checkup limpo. "}${linha}`;
  return { achados, perfil: perfilAtual(), mudancas, texto };
}

export function melhorarJogo(jogo: Jogo): { jogo: Jogo; notas: string[] } {
  const notas: string[] = [];
  let next = jogo;
  const celula = next.mapa.celula || 32;
  const altura = (next.fisica.pulo * next.fisica.pulo) / (2 * next.fisica.gravidade);
  if (altura < celula * 1.6) {
    const pulo = Math.round(Math.sqrt(2 * next.fisica.gravidade * celula * 2.2));
    next = { ...next, fisica: { ...next.fisica, pulo } };
    notas.push(`pulo ${pulo} para limpar um ladrilho`);
  }
  const jogador = next.entidades.find((entidade) => entidade.papel === "jogador");
  if (jogador && !jogador.asset) {
    next = {
      ...next,
      entidades: next.entidades.map((entidade) => (entidade.id === jogador.id ? { ...entidade, asset: "aventureiro" } : entidade)),
    };
    notas.push("jogador ganhou aventureiro");
  }
  if (!next.mapa.andares) {
    next = { ...next, mapa: { ...next.mapa, andares: [] } };
    notas.push("andares zerados");
  }
  return { jogo: next, notas };
}
