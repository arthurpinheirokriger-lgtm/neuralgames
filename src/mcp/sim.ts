import { MOTOR, SENSACAO_MOTOR, type Sensacao } from "./ajustes";
import { alvosDaCena, condicaoDispara, efeitoEntendido, paint, validateJogo, type Entidade, type Jogo, type Mapa, type PassoTeste, type Regra } from "./document";
import { ladrilhos, pilha, tocaEspinho, type Ladrilho } from "./mapa";
import { passoCena, type Impulso } from "./script";
import { perfilAtual } from "./perfil";
import { passoBusca } from "./nav";

export type Actor = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  papel: Entidade["papel"];
  forma: Entidade["forma"];
  cor: string;
  asset: string;
  solid: boolean;
  hide: boolean;
  ground: boolean;
  latch: boolean;
  notas: string;
  rig: "" | "humano";
  ox: number;
  oy: number;
  tempo: number;
  estado: string;
  coyote: number;
  vida: number;
  pontos: number;
  golpe: number;
  piso: number;
  pz: number;
  subiu: boolean;
  angulo: number;
  cargas: Record<string, number>;
};

export type Intent = { x: number; y: number; jump: boolean; anim?: string };

export function isSide(jogo: Jogo) {
  return jogo.genero === "plataforma" || jogo.genero === "corrida";
}

export function isVolante(jogo: Jogo) {
  return jogo.genero === "direcao";
}

export type Passo = {
  fim: "play" | "win" | "lose";
  caiu: boolean;
  tocou: string[];
  regra: string;
  entidade: string;
  avancar: boolean;
};

export function faseInicial(jogo: Jogo): string {
  if (!jogo.fases.length) return "";
  if (jogo.faseAtual && jogo.fases.some((fase) => fase.id === jogo.faseAtual)) return jogo.faseAtual;
  return jogo.fases[0].id;
}

export function jogoNaFase(jogo: Jogo, faseId: string): Jogo {
  return { ...jogo, faseAtual: faseId };
}

export function proximaFase(jogo: Jogo, faseId: string): string | null {
  const atual = faseId || faseInicial(jogo);
  const index = jogo.fases.findIndex((fase) => fase.id === atual);
  if (index < 0 || index + 1 >= jogo.fases.length) return null;
  return jogo.fases[index + 1].id;
}

export function entidadesDaFase(jogo: Jogo): Entidade[] {
  if (!jogo.fases.length) return jogo.entidades;
  const id = faseInicial(jogo);
  const fase = jogo.fases.find((item) => item.id === id);
  if (!fase || !fase.entidades.length) return jogo.entidades;
  const ids = new Set(fase.entidades);
  return jogo.entidades.filter((entidade) => ids.has(entidade.id));
}

export function spawn(jogo: Jogo, vidasJogador: number = MOTOR.vidas): Actor[] {
  return entidadesDaFase(jogo).map((entidade) => ({
    id: entidade.id,
    x: entidade.x,
    y: entidade.y,
    w: entidade.largura,
    h: entidade.altura,
    vx: 0,
    vy: 0,
    papel: entidade.papel,
    forma: entidade.forma,
    cor: paint(entidade.cor),
    asset: entidade.asset,
    solid: entidade.solido,
    hide: false,
    ground: false,
    latch: false,
    notas: entidade.notas,
    rig: entidade.rig,
    ox: entidade.x,
    oy: entidade.y,
    tempo: 0,
    estado: "parado",
    coyote: 0,
    vida: entidade.papel === "jogador" ? vidasJogador : entidade.papel === "inimigo" ? 2 : 1,
    pontos: 0,
    golpe: 0,
    piso: pilha(jogo.mapa, entidade.x + entidade.largura / 2, entidade.y + entidade.altura / 2),
    pz: pilha(jogo.mapa, entidade.x + entidade.largura / 2, entidade.y + entidade.altura / 2) * (jogo.mapa.celula || 32) * 0.7,
    subiu: false,
    angulo: 0,
    cargas: {},
  }));
}

function blocks(actor: Actor) {
  return actor.solid && !actor.hide && actor.papel !== "jogador" && actor.papel !== "item" && actor.papel !== "meta" && actor.papel !== "inimigo" && actor.papel !== "decoracao";
}

function indice(walls: Actor[]) {
  const celula = 64;
  const mapa = new Map<string, Actor[]>();
  for (const wall of walls) {
    const x0 = Math.floor(wall.x / celula);
    const x1 = Math.floor((wall.x + wall.w) / celula);
    const y0 = Math.floor(wall.y / celula);
    const y1 = Math.floor((wall.y + wall.h) / celula);
    for (let x = x0; x <= x1; x += 1) {
      for (let y = y0; y <= y1; y += 1) {
        const chave = `${x},${y}`;
        const lista = mapa.get(chave);
        if (lista) lista.push(wall);
        else mapa.set(chave, [wall]);
      }
    }
  }
  return mapa;
}

function vizinhos(mapa: Map<string, Actor[]>, player: Actor) {
  const celula = 64;
  const x = Math.floor((player.x + player.w / 2) / celula);
  const y = Math.floor((player.y + player.h / 2) / celula);
  const vistos = new Set<Actor>();
  const saida: Actor[] = [];
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (const wall of mapa.get(`${x + dx},${y + dy}`) ?? []) {
        if (vistos.has(wall)) continue;
        vistos.add(wall);
        saida.push(wall);
      }
    }
  }
  return saida;
}

function overlaps(a: Actor, b: Actor) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function leitura(jogo: Jogo): string {
  const erros = validateJogo(jogo).filter((issue) => issue.nivel === "erro");
  const visiveis = entidadesDaFase(jogo);
  const pecas = visiveis
    .slice(0, 12)
    .map((entidade) => `${entidade.id}:${entidade.papel}@${Math.round(entidade.x)},${Math.round(entidade.y)}${entidade.asset ? `#${entidade.asset}` : ""}`)
    .join(" ");
  const extra = visiveis.length > 12 ? ` +${visiveis.length - 12}` : "";
  const fase = faseInicial(jogo) || "-";
  const mapa = jogo.mapa.grade.length ? `${jogo.mapa.grade[0]?.length ?? 0}x${jogo.mapa.grade.length}` : "-";
  return `${jogo.titulo || "sem título"} ${jogo.genero} ${jogo.dimensao} fase ${fase} mapa ${mapa} cena=${jogo.cena} testes=${jogo.testes.length} som=${jogo.som.ativo ? "sim" : "nao"} musica=${jogo.som.musica || "-"} efeitos=${jogo.efeitos.length} pixels=${jogo.pixels?.length ?? 0} itens=${jogo.itens?.length ?? 0} | ${pecas || "vazio"}${extra} | erros: ${erros.map((issue) => issue.texto).join("; ") || "nenhum"}`;
}

function semAcento(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

function casaQuando(quando: string, tipo: "toca" | "cai", id: string, papel: string): boolean {
  const texto = semAcento(quando);
  if (tipo === "cai") return /\bcai/.test(texto) || texto.includes("fora da tela") || texto.includes("buraco");
  const toca = texto.includes("toca") || texto.includes("encost") || texto.includes("pega") || texto.includes("chega") || texto.includes("colid");
  if (!toca) return false;
  return texto.includes(id) || texto.includes(papel);
}

function efeito(entao: string): "vitoria" | "derrota" | "proxima" | "esconde" | "nada" {
  return efeitoEntendido(entao) ?? "nada";
}

function regrasAtivas(regras: Regra[], actors: Actor[]): Regra[] {
  const alvos = alvosDaCena(actors.filter((actor) => !actor.hide));
  return regras.filter((regra) => condicaoDispara(regra.quando, regra.entao, alvos));
}

const parado: Passo = { fim: "play", caiu: false, tocou: [], regra: "", entidade: "", avancar: false };

function especial(actor: Actor) {
  return actor.notas.includes("cima") || actor.notas.includes("sobe") || actor.notas.includes("desce");
}

function marcarEstado(player: Actor, side: boolean, anim: string | undefined) {
  if (anim) {
    player.estado = anim;
    return;
  }
  if (!side) {
    player.estado = Math.hypot(player.vx, player.vy) > 12 ? "anda" : "parado";
    if (player.subiu) player.estado = "sobe";
    else if (player.golpe > 0 && player.estado === "parado") player.estado = "ferido";
    return;
  }
  if (!player.ground && player.vy < 0) player.estado = "pula";
  else if (!player.ground) player.estado = "cai";
  else if (Math.abs(player.vx) > 12) player.estado = "anda";
  else player.estado = "parado";
  if (player.subiu) player.estado = "sobe";
  else if (player.golpe > 0 && player.estado === "parado") player.estado = "ferido";
}

function parede(ladrilho: Ladrilho): Actor {
  return {
    id: "ladrilho",
    x: ladrilho.x,
    y: ladrilho.y,
    w: ladrilho.w,
    h: ladrilho.h,
    vx: 0,
    vy: 0,
    papel: "obstaculo",
    forma: "retangulo",
    cor: "#5f9a3a",
    asset: "",
    solid: true,
    hide: false,
    ground: false,
    latch: false,
    notas: ladrilho.notas,
    rig: "",
    ox: ladrilho.x,
    oy: ladrilho.y,
    tempo: 0,
    estado: "parado",
    coyote: 0,
    vida: 1,
    pontos: 0,
    golpe: 0,
    piso: 0,
    pz: 0,
    subiu: false,
    angulo: 0,
    cargas: {},
  };
}

export function stepActors(
  actors: Actor[],
  side: boolean,
  intent: Intent,
  worldH: number,
  dt: number,
  regras: Regra[] = [],
  fisica: Jogo["fisica"] = { gravidade: MOTOR.gravidade, pulo: MOTOR.pulo },
  mapa: Mapa = { celula: 32, grade: [], andares: [] },
  volante = false,
  sensacao: Sensacao = SENSACAO_MOTOR,
): Passo {
  const player = actors.find((actor) => actor.papel === "jogador" && !actor.hide);
  if (!player) return { ...parado, tocou: [] };
  for (const actor of actors) {
    if (actor === player || !actor.notas.includes("vai")) continue;
    actor.tempo += dt;
    const antes = actor.x;
    actor.x = actor.ox + Math.sin(actor.tempo * 1.3) * Math.max(32, actor.w);
    const sobre =
      Math.abs(player.y + player.h - actor.y) < 8 && player.x < actor.x + actor.w && player.x + player.w > Math.min(antes, actor.x);
    if (sobre) player.x += actor.x - antes;
  }
  const axisX = Math.max(-1, Math.min(1, intent.x));
  const axisY = Math.max(-1, Math.min(1, intent.y));
  if (side) {
    const correndo = Math.abs(axisX) > 0.72;
    player.vx = axisX * (correndo ? sensacao.correr : sensacao.andar);
    if (player.ground) player.coyote = perfilAtual().coyote;
    else player.coyote -= dt;
    const querPular = intent.jump && !player.latch;
    if (querPular && (player.ground || player.coyote > 0)) {
      player.vy = -fisica.pulo;
      player.coyote = 0;
    }
    const soltou = player.latch && !intent.jump;
    player.latch = intent.jump;
    if (soltou && player.vy < -90) player.vy *= 0.72;
    if (!player.ground || player.vy < 0) player.vy += fisica.gravidade * dt;
  } else if (volante) {
    player.angulo += axisX * 2.2 * dt;
    const frente = -axisY;
    let marcha = player.vx * Math.cos(player.angulo) + player.vy * Math.sin(player.angulo);
    marcha += frente * 420 * dt;
    marcha *= Math.exp(-dt * (Math.abs(frente) > 0.1 ? 0.55 : 2.4));
    marcha = Math.max(-140, Math.min(240, marcha));
    player.vx = Math.cos(player.angulo) * marcha;
    player.vy = Math.sin(player.angulo) * marcha;
  } else {
    const mag = Math.hypot(axisX, axisY);
    if (mag < 0.08) {
      player.vx = 0;
      player.vy = 0;
    } else {
      const passo = Math.round(Math.atan2(axisY, axisX) / (Math.PI / 4)) * (Math.PI / 4);
      const forca = Math.min(1, mag);
      player.vx = Math.cos(passo) * sensacao.andar * forca;
      player.vy = Math.sin(passo) * sensacao.andar * forca;
    }
  }
  const celula = mapa.celula || 32;
  const comAndar = !side && (mapa.andares?.length ?? 0) > 0;
  const pisoAntes = player.piso;
  const tiles = ladrilhos(mapa, player.x, player.y, player.w, player.h).filter((ladrilho) => {
    if (!comAndar) return true;
    return pilha(mapa, ladrilho.x + 1, ladrilho.y + 1) > player.piso + 1;
  });
  const walls = vizinhos(indice([...actors.filter(blocks), ...tiles.map(parede)]), player);
  player.x += player.vx * dt;
  for (const wall of walls) {
    if (especial(wall) || !overlaps(player, wall)) continue;
    player.x = player.vx > 0 ? wall.x - player.w : wall.x + wall.w;
    player.vx = 0;
  }
  const beforeY = player.y;
  player.y += player.vy * dt;
  let grounded = false;
  for (const wall of walls) {
    if (wall.notas.includes("sobe") || wall.notas.includes("desce")) {
      if (player.vy < 0) continue;
      const sobreX = player.x + player.w > wall.x && player.x < wall.x + wall.w;
      if (!sobreX) continue;
      const t = Math.max(0, Math.min(1, (player.x + player.w / 2 - wall.x) / wall.w));
      const superficie = wall.notas.includes("sobe") ? wall.y + wall.h * (1 - t) : wall.y + wall.h * t;
      const pes = player.y + player.h;
      if (pes >= superficie - 2 && beforeY + player.h <= superficie + 14) {
        player.y = superficie - player.h;
        player.vy = 0;
        grounded = true;
      }
      continue;
    }
    if (!overlaps(player, wall)) continue;
    if (wall.notas.includes("cima")) {
      if (player.vy >= 0 && beforeY + player.h <= wall.y + 8) {
        player.y = wall.y - player.h;
        player.vy = 0;
        grounded = true;
      }
      continue;
    }
    if (beforeY + player.h <= wall.y + 6) {
      player.y = wall.y - player.h;
      player.vy = 0;
      grounded = true;
    } else if (beforeY >= wall.y + wall.h - 6) {
      player.y = wall.y + wall.h;
      player.vy = 0;
    } else if (player.vy >= 0) {
      player.y = wall.y - player.h;
      player.vy = 0;
      grounded = true;
    } else {
      player.y = wall.y + wall.h;
      player.vy = 0;
    }
  }
  player.ground = grounded;
  if (comAndar) {
    const nova = pilha(mapa, player.x + player.w / 2, player.y + player.h / 2);
    player.piso = nova > pisoAntes + 1 ? pisoAntes : nova;
    player.pz = player.piso * celula * 0.7;
    player.subiu = player.piso > pisoAntes;
  } else player.subiu = false;
  if (player.golpe > 0) player.golpe -= dt;
  for (const actor of actors) {
    if (actor === player || actor.hide || actor.papel !== "inimigo" || !actor.notas.includes("ronda") || actor.notas.includes("busca")) continue;
    actor.tempo += dt;
    const dir = Math.sin(actor.tempo * 1.5) >= 0 ? 1 : -1;
    actor.vx = dir * sensacao.ronda;
    const antes = actor.x;
    actor.x += actor.vx * dt;
    const barreiras = [...actors.filter(blocks), ...ladrilhos(mapa, actor.x - 4, actor.y, actor.w + 8, actor.h).map(parede)];
    for (const wall of barreiras) {
      if (!overlaps(actor, wall)) continue;
      actor.x = antes;
      actor.tempo += Math.PI / 1.5;
      break;
    }
  }
  passoBusca(actors, mapa, dt, sensacao.busca);
  const pisou = new Set<string>();
  if (side && player.vy > 30) {
    for (const actor of actors) {
      if (actor.papel !== "inimigo" || actor.hide) continue;
      const sobreX = player.x + player.w > actor.x + 2 && player.x < actor.x + actor.w - 2;
      const pes = player.y + player.h;
      if (!sobreX || pes < actor.y || pes > actor.y + 16) continue;
      if (beforeY + player.h > actor.y + 6) continue;
      actor.hide = true;
      player.vy = -Math.min(320, fisica.pulo * 0.55);
      player.pontos += 1;
      pisou.add(actor.id);
    }
  }
  const tocou: string[] = [];
  const eventos: { tipo: "toca" | "cai"; id: string; papel: Actor["papel"] }[] = [];
  for (const actor of actors) {
    if (actor === player || actor.hide || !overlaps(player, actor)) continue;
    if (actor.papel === "item" || actor.papel === "meta" || actor.papel === "inimigo") {
      if (pisou.has(actor.id)) continue;
      tocou.push(actor.id);
      eventos.push({ tipo: "toca", id: actor.id, papel: actor.papel });
    }
  }
  const caiu = side && player.y > worldH + 48;
  if (caiu) eventos.push({ tipo: "cai", id: player.id, papel: "jogador" });
  if (tocaEspinho(mapa, player.x, player.y, player.w, player.h)) eventos.push({ tipo: "toca", id: "espinho", papel: "inimigo" });
  let fim: Passo["fim"] = "play";
  let regra = "";
  let entidade = "";
  let avancar = false;
  const ativas = regrasAtivas(regras, actors);
  if (!ativas.length) {
    for (const evento of eventos) {
      if (evento.tipo === "toca" && evento.papel === "item") {
        const item = actors.find((actor) => actor.id === evento.id);
        if (item) item.hide = true;
      }
      if (fim !== "play") continue;
      if (evento.tipo === "toca" && evento.papel === "meta") {
        fim = "win";
        regra = "padrao";
        entidade = evento.id;
      }
      if ((evento.tipo === "toca" && evento.papel === "inimigo") || evento.tipo === "cai") {
        if (!side && evento.papel === "inimigo") {
          if (player.golpe <= 0 && sensacao.danoToque > 0) {
            player.vida -= sensacao.danoToque;
            player.golpe = 0.7;
          }
          if (player.vida <= 0) {
            fim = "lose";
            regra = "vida";
            entidade = evento.id;
          }
          continue;
        }
        fim = "lose";
        regra = "padrao";
        entidade = evento.id;
      }
    }
  } else {
    for (const evento of eventos) {
      for (const item of ativas) {
        if (!casaQuando(item.quando, evento.tipo, evento.id, evento.papel)) continue;
        const feito = efeito(item.entao);
        if (feito === "esconde") {
          const alvo = actors.find((actor) => actor.id === evento.id);
          if (alvo && alvo !== player) alvo.hide = true;
          if (!regra) {
            regra = item.id;
            entidade = evento.id;
          }
          continue;
        }
        if (feito === "nada" || fim !== "play" || avancar) continue;
        regra = item.id;
        entidade = evento.id;
        if (feito === "proxima") avancar = true;
        else if (feito === "derrota") fim = "lose";
        else fim = "win";
      }
    }
  }
  if (fim !== "play") {
    player.vx = 0;
    player.vy = 0;
  }
  marcarEstado(player, side, intent.anim);
  return { fim, caiu, tocou, regra, entidade, avancar };
}

export function seguirFase(jogo: Jogo, faseId: string, passo: Passo, vidas: number = MOTOR.vidas): { faseId: string; fim: Passo["fim"]; actors: Actor[] | null } {
  if (!passo.avancar) return { faseId, fim: passo.fim, actors: null };
  const next = proximaFase(jogo, faseId);
  if (!next) return { faseId, fim: "win", actors: null };
  return { faseId: next, fim: "play", actors: spawn(jogoNaFase(jogo, next), vidas) };
}

export type PontoProva = { x: number; y: number; frame: number };

export type Prova = {
  resultado: "vitoria" | "derrota" | "sem_fim" | "sem_jogador" | "travado";
  texto: string;
  frame: number;
  tocou: string[];
  regra: string;
  entidade: string;
  anim: string;
  andou: number;
  pulos: number;
  desvios: number;
  trilha: PontoProva[];
  falha: PontoProva | null;
  meta: { x: number; y: number } | null;
};

function chaoUtil(actor: Actor) {
  return actor.solid && !actor.hide && !["jogador", "item", "meta", "inimigo", "decoracao"].includes(actor.papel);
}

function maisPerto(lista: Actor[], player: Actor) {
  return lista.sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))[0];
}

function intencao(actors: Actor[], player: Actor, side: boolean, preso: number) {
  const vivos = actors.filter((actor) => !actor.hide);
  const meta = maisPerto(vivos.filter((actor) => actor.papel === "meta"), player);
  const item = maisPerto(vivos.filter((actor) => actor.papel === "item"), player);
  const alvo = item && (!meta || Math.hypot(item.x - player.x, item.y - player.y) < 80) ? item : meta;
  let dir = alvo ? Math.sign(alvo.x + alvo.w / 2 - (player.x + player.w / 2)) : 1;
  if (!dir) dir = 1;
  if (preso > 18) dir = preso % 36 < 18 ? -dir : dir;
  const inimigo = vivos.find((actor) => actor.papel === "inimigo" && Math.abs(actor.x - player.x) < 44 && Math.abs(actor.y - player.y) < 40);
  const desvio = Boolean(inimigo);
  if (inimigo) dir = Math.sign(player.x - inimigo.x) || -dir;
  let y = 0;
  if (!side && alvo) y = Math.sign(alvo.y + alvo.h / 2 - (player.y + player.h / 2));
  let jump = false;
  if (side && player.ground) {
    const frente = { ...player, x: player.x + dir * 8 };
    const muro = vivos.find((actor) => chaoUtil(actor) && overlaps(frente, actor) && !actor.notas.includes("cima"));
    const sonda = { ...player, x: player.x + dir * player.w * 0.85, y: player.y + player.h + 2, h: 8 };
    const chao = vivos.some((actor) => chaoUtil(actor) && overlaps(sonda, actor));
    if (muro || !chao || preso > 8 || desvio) jump = true;
  }
  return { x: dir, y, jump, desvio };
}

function acaoNoTempo(passos: PassoTeste[], tempo: number) {
  let cursor = 0;
  for (const passo of passos) {
    cursor += passo.segundos;
    if (tempo < cursor) return passo.acao;
  }
  return "esperar";
}

function teclasDaAcao(acao: string) {
  if (acao === "direita") return ["KeyD"];
  if (acao === "esquerda") return ["KeyA"];
  if (acao === "cima") return ["KeyW"];
  if (acao === "baixo") return ["KeyS"];
  if (acao === "pular") return ["KeyW", "Space"];
  return [];
}

function provaSemTrilha(resultado: Prova["resultado"], texto: string, frame = 0, tocou: string[] = []): Prova {
  return {
    resultado,
    texto,
    frame,
    tocou,
    regra: "nenhuma",
    entidade: "-",
    anim: "parado",
    andou: 0,
    pulos: 0,
    desvios: 0,
    trilha: [],
    falha: null,
    meta: null,
  };
}

function pontoProva(ator: Actor, frame: number): PontoProva {
  return {
    x: Math.round((ator.x + ator.w / 2) * 10) / 10,
    y: Math.round((ator.y + ator.h / 2) * 10) / 10,
    frame,
  };
}

export function provar(jogo: Jogo, segundos = 6, fase = "", roteiro: PassoTeste[] = []): Prova {
  let faseId = fase || faseInicial(jogo);
  if (fase && !jogo.fases.some((item) => item.id === fase)) {
    return provaSemTrilha("sem_fim", `prova sem_fim frame=0 regra=nenhuma entidade=- fase=${fase} | fase inexistente`);
  }
  let corrente = jogoNaFase(jogo, faseId);
  let actors = spawn(corrente);
  const playerInicial = actors.find((actor) => actor.papel === "jogador");
  if (!playerInicial) {
    return provaSemTrilha("sem_jogador", `prova sem_jogador frame=0 regra=nenhuma entidade=- fase=${faseId || "-"} | ${leitura(corrente)}`);
  }
  const side = isSide(jogo);
  const origem = playerInicial.x;
  const origemY = playerInicial.y;
  const dt = 1 / 60;
  const duracaoRoteiro = roteiro.reduce((soma, passo) => soma + passo.segundos, 0);
  const pedido = Number.isFinite(segundos) ? segundos : 6;
  const segundosUteis = duracaoRoteiro > 0 ? duracaoRoteiro : pedido;
  const MAX_QUADROS = 12 * 60;
  const passos = Math.min(MAX_QUADROS, Math.round(Math.min(12, Math.max(0.2, segundosUteis)) * 60));
  const tocou = new Set<string>();
  const teclas = new Set<string>();
  let resultado: Prova["resultado"] = "sem_fim";
  let frame = 0;
  let regra = "nenhuma";
  let entidade = playerInicial.id;
  let preso = 0;
  let andou = 0;
  let pulos = 0;
  let desvios = 0;
  const trilha: PontoProva[] = [];
  const recente: { x: number; y: number }[] = [];
  const JANELA_PARADO = 180;
  let melhorDist = Number.POSITIVE_INFINITY;
  let semMelhora = 0;
  for (let i = 0; i < passos && i < MAX_QUADROS; i++) {
    const player = actors.find((actor) => actor.papel === "jogador" && !actor.hide);
    if (!player) {
      resultado = "sem_jogador";
      frame = i + 1;
      break;
    }
    const impulso: Impulso = { x: 0, y: 0, pulo: false, anim: "" };
    let ix = 0;
    let iy = 0;
    let jump = false;
    teclas.clear();
    if (roteiro.length) {
      for (const code of teclasDaAcao(acaoNoTempo(roteiro, i * dt))) teclas.add(code);
      if (teclas.has("KeyD")) ix += 1;
      if (teclas.has("KeyA")) ix -= 1;
      if (teclas.has("KeyS")) iy += 1;
      if (teclas.has("KeyW") && !side) iy -= 1;
      jump = teclas.has("Space") || (side && teclas.has("KeyW"));
    } else {
      const querer = intencao(actors, player, side, preso);
      ix = querer.x;
      iy = querer.y;
      jump = querer.jump;
      if (querer.desvio) desvios += 1;
      if (ix > 0) teclas.add("KeyD");
      if (ix < 0) teclas.add("KeyA");
      if (iy > 0) teclas.add("KeyS");
      if (iy < 0) teclas.add("KeyW");
      if (jump) teclas.add("Space");
    }
    passoCena(
      corrente,
      {
        dt,
        tecla: (code: string) => teclas.has(code),
        chao: player.ground,
        jogador: { x: player.x, y: player.y, vx: player.vx, vy: player.vy },
        botao: () => false,
        salvar: () => undefined,
        carregar: () => undefined,
      },
      impulso,
    );
    ix = Math.max(-1, Math.min(1, ix + impulso.x));
    iy = Math.max(-1, Math.min(1, iy + impulso.y));
    const vaiPular = side && (jump || impulso.pulo) && player.ground && !player.latch;
    if (vaiPular) pulos += 1;
    const antes = player.x;
    const passo = stepActors(actors, side, { x: ix, y: iy, jump: side && (jump || impulso.pulo), anim: impulso.anim }, jogo.tela.altura, dt, corrente.regras, jogo.fisica, jogo.mapa);
    frame = i + 1;
    if (frame === 1 || frame % 4 === 0) trilha.push(pontoProva(player, frame));
    for (const id of passo.tocou) tocou.add(id);
    if (passo.regra) regra = passo.regra;
    if (passo.entidade) entidade = passo.entidade;
    const seguido = seguirFase(jogo, faseId, passo);
    if (seguido.actors) {
      faseId = seguido.faseId;
      corrente = jogoNaFase(jogo, faseId);
      actors = seguido.actors;
      preso = 0;
      recente.length = 0;
      melhorDist = Number.POSITIVE_INFINITY;
      semMelhora = 0;
      continue;
    }
    if (Math.abs(player.x - antes) < 0.2 && Math.abs(ix) > 0) preso += 1;
    else preso = 0;
    if (seguido.fim === "win") {
      resultado = "vitoria";
      break;
    }
    if (seguido.fim === "lose") {
      resultado = "derrota";
      break;
    }
    if (roteiro.length === 0 && !side && jogo.genero === "aventura") {
      const inimigoVivo = actors.some((actor) => actor.papel === "inimigo" && !actor.hide);
      const metaViva = actors.find((actor) => actor.papel === "meta" && !actor.hide);
      if (inimigoVivo && metaViva) {
        const distMeta = Math.hypot(
          metaViva.x + metaViva.w / 2 - (player.x + player.w / 2),
          metaViva.y + metaViva.h / 2 - (player.y + player.h / 2),
        );
        if (distMeta + 6 < melhorDist) {
          melhorDist = distMeta;
          semMelhora = 0;
        } else semMelhora += 1;
        recente.push({ x: player.x, y: player.y });
        if (recente.length > JANELA_PARADO) recente.shift();
        const origemJanela = recente[0];
        if (semMelhora >= JANELA_PARADO && recente.length >= JANELA_PARADO && origemJanela && distMeta > 24) {
          let minX = origemJanela.x;
          let maxX = origemJanela.x;
          let minY = origemJanela.y;
          let maxY = origemJanela.y;
          for (const ponto of recente) {
            if (ponto.x < minX) minX = ponto.x;
            if (ponto.x > maxX) maxX = ponto.x;
            if (ponto.y < minY) minY = ponto.y;
            if (ponto.y > maxY) maxY = ponto.y;
          }
          if (maxX - minX < 120 && maxY - minY < 80) {
            resultado = "travado";
            break;
          }
        }
      }
    }
    andou = Math.hypot(player.x - origem, player.y - origemY);
  }
  if (resultado === "sem_fim" && andou < 8) resultado = "travado";
  const jogador = actors.find((actor) => actor.papel === "jogador");
  if (jogador) andou = Math.hypot(jogador.x - origem, jogador.y - origemY);
  if (jogador && frame > 0 && (trilha.length === 0 || trilha[trilha.length - 1]?.frame !== frame)) trilha.push(pontoProva(jogador, frame));
  const toque = tocou.size ? [...tocou].join(",") : "nada";
  const anim = jogador?.estado ?? "parado";
  const andouPx = Math.round(andou);
  const falha =
    jogador && frame > 0 && (resultado === "derrota" || resultado === "travado" || resultado === "sem_fim")
      ? pontoProva(jogador, frame)
      : null;
  const alvo = resultado === "vitoria" ? actors.find((actor) => actor.id === entidade) : undefined;
  const meta = alvo ? { x: Math.round((alvo.x + alvo.w / 2) * 10) / 10, y: Math.round((alvo.y + alvo.h / 2) * 10) / 10 } : null;
  return {
    resultado,
    frame,
    tocou: [...tocou],
    regra,
    entidade,
    anim,
    andou: andouPx,
    pulos,
    desvios,
    trilha,
    falha,
    meta,
    texto: `prova ${resultado} frame=${frame} regra=${regra} entidade=${entidade} fase=${faseId || "-"} anim=${anim} · andou ${andouPx}px · tocou ${toque} · jogou pulos=${pulos} desvios=${desvios}${(resultado === "travado" || resultado === "sem_fim") && falha ? ` onde=${falha.x},${falha.y}` : ""}`,
  };
}

export function testar(jogo: Jogo): string {
  if (!jogo.testes.length) return "nenhum teste. use teste.criar";
  const linhas = jogo.testes.map((teste) => {
    const prova = provar(jogo, teste.segundos, "", teste.passos);
    const esperado = teste.ate;
    const ok =
      esperado === prova.resultado ||
      prova.tocou.includes(esperado) ||
      (esperado === "meta" && prova.resultado === "vitoria") ||
      (esperado === "inimigo" && prova.resultado === "derrota");
    return `teste ${teste.id} ${ok ? "ok" : "falhou"} frame=${prova.frame} esperado=${esperado} obtido=${prova.resultado} tocou=${prova.tocou.join(",") || "nada"}`;
  });
  const falhas = linhas.filter((linha) => linha.includes(" falhou ")).length;
  return `${linhas.length - falhas}/${linhas.length} ok · ${linhas.join(" · ")}`;
}
