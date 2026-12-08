import { Play, Square } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Jogo, MarcaPrevia } from "./document";
import { MarcasCamada } from "./MarcasCamada";
import { mudouCena, ordenarPecas, type CaixaPeca, type CameraMarca } from "./marcas";
import { ControlesPrevia } from "./ControlesPrevia";
import { atualizarFps, bufferDaPrevia, gravarPreferenciaPrevia, lerPreferenciaPrevia, pixelRatioEfetivo, suavizarCanvas } from "./previa";
import { passoCena, type Impulso } from "./script";
import { isSide, seguirFase, spawn, stepActors, faseInicial, type Actor } from "./sim";
import { arquivoAsset, assetVisivel, quadro } from "./assets";
import { desenho, solido } from "./mapa";
import { Camada } from "./Camada";
import { extrasCena } from "./botoes";
import { pararMusica, tocarMusica, tocarSom, definirVolumes, definirEscolhasSom, garantirPecasPack } from "./som";
import { graos, origemEfeito, spriteEfeito } from "./vfx";
import { perfilAtual } from "./perfil";
import { acharPixel, corPixel } from "./pixel";
import { aplicarItens } from "./itens";
import { aplicarDoJogo, faseDoArco, pontosDoArco, vidaAoMudar, avancarRelogio, type ArcoPrevia, type Sentir } from "./ajustes";
import { contextoDoPasso, contextoSemJogador, contextoTempo, textoFimFase, type ContextoFim } from "./fim";
import { useLinguaUi } from "./lingua-ui";
import { rotuloPlacar } from "./placar";
import { enquadrar, type Proposta, type Sobreposicao } from "./playtest";
import { TEXTOS } from "../web/textos";

type Mode = "edit" | "play" | "pause" | "win" | "lose";

const keys = new Set<string>();
const stick = { x: 0, y: 0 };
const imagens = new Map<string, HTMLImageElement>();
let face = 1;

function sprite(id: string): HTMLImageElement | null {
  const url = arquivoAsset(id);
  if (!url) return null;
  let img = imagens.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    imagens.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function imagemUrl(url: string): HTMLImageElement | null {
  let img = imagens.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    imagens.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

function shade(hex: string, amount: number) {
  const n = Number.parseInt(hex.slice(1), 16);
  const mix = (channel: number) => Math.max(0, Math.min(255, Math.round(channel + (255 - channel) * amount)));
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `rgb(${r} ${g} ${b})`;
}

function desenharTeste(ctx: CanvasRenderingContext2D, teste: Sobreposicao | null, actors: Actor[]) {
  if (!teste) return;
  ctx.save();
  ctx.globalAlpha = 1;
  if (teste.colisoes) {
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 1;
    for (const ator of actors) {
      if (!ator.solid || ator.papel === "jogador" || ator.hide) continue;
      ctx.strokeRect(ator.x, ator.y, ator.w, ator.h);
    }
  }
  for (const caixa of teste.contornos) {
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.strokeRect(caixa.x, caixa.y, caixa.largura, caixa.altura);
    ctx.setLineDash([]);
  }
  if (teste.caminho) {
    ctx.fillStyle = "#5ad1ff";
    for (const ponto of teste.trilha) {
      if (ponto.frame > teste.quadro) break;
      ctx.beginPath();
      ctx.arc(ponto.x, ponto.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (teste.onde && teste.falha && teste.quadro >= teste.falha.frame) {
    const x = teste.falha.x;
    const y = teste.falha.y;
    ctx.fillStyle = "#f87171";
    ctx.beginPath();
    ctx.moveTo(x, y - 18);
    ctx.lineTo(x - 9, y);
    ctx.lineTo(x + 9, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#0b0d12";
    ctx.font = "700 11px sans-serif";
    ctx.fillText("!", x - 3, y - 3);
  }
  if (teste.vitoria && teste.meta && teste.quadro >= (teste.trilha[teste.trilha.length - 1]?.frame ?? 0)) {
    ctx.fillStyle = "#4ade80";
    ctx.font = "700 18px sans-serif";
    ctx.fillText("✓", teste.meta.x - 6, teste.meta.y);
  }
  ctx.restore();
}

function MarcaTeste({ jogo, teste, editando }: { jogo: Jogo; teste: Sobreposicao | null; editando: boolean }) {
  const ancora = useRef<HTMLParagraphElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const falha = teste?.onde && teste.falha && teste.quadro >= teste.falha.frame ? teste.falha : null;
  const x = falha?.x;
  const y = falha?.y;
  useEffect(() => {
    const el = ancora.current?.parentElement;
    if (!el || x === undefined || y === undefined || !editando) return;
    const medir = () => {
      const caixa = enquadrar(jogo.tela.largura, jogo.tela.altura, el.clientWidth, el.clientHeight);
      setPos(caixa.ponto(x, y));
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, [jogo.tela.largura, jogo.tela.altura, x, y, editando]);
  if (!falha || !editando || !teste?.rotuloFalha) return null;
  return (
    <p
      ref={ancora}
      className="mcp-playtest-marca"
      style={pos ? { left: pos.x, top: pos.y } : { visibility: "hidden" }}
    >
      <span aria-hidden="true">!</span> {teste.rotuloFalha}
    </p>
  );
}

export function Stage({
  jogo,
  jogar = false,
  sentir,
  arco = null,
  teste = null,
  rotulo = "",
  marcas,
}: {
  jogo: Jogo;
  jogar?: boolean;
  sentir?: Sentir;
  arco?: ArcoPrevia | null;
  teste?: Sobreposicao | null;
  rotulo?: string;
  marcas?: {
    onMarcas: (marcas: MarcaPrevia[], historico: boolean) => void;
    onProposta: (proposta: Proposta) => void;
    onAprovar: (proposta: Proposta) => void;
    onRefazer: (proposta: Proposta) => { ok: boolean; resultado: string };
    avisoNuvem: boolean;
  };
}) {
  const [linguaUi] = useLinguaUi();
  const frases = TEXTOS[linguaUi].estudio;
  const frasesRef = useRef(frases);
  frasesRef.current = frases;
  const fimRef = useRef<ContextoFim | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fpsRef = useRef<HTMLSpanElement>(null);
  const placarRef = useRef<HTMLParagraphElement>(null);
  const stageUiRef = useRef<HTMLDivElement>(null);
  const [preferencia, setPreferencia] = useState(lerPreferenciaPrevia);
  const qualidadeRef = useRef(preferencia.qualidade);
  const pixelArtRef = useRef(preferencia.pixelArt);
  const fpsOnRef = useRef(preferencia.fps);
  qualidadeRef.current = preferencia.qualidade;
  pixelArtRef.current = preferencia.pixelArt;
  fpsOnRef.current = preferencia.fps;
  const jogoRef = useRef(jogo);
  const sentidoInicial = sentir ?? aplicarDoJogo(jogo);
  const sentirRef = useRef(sentidoInicial);
  sentirRef.current = sentir ?? aplicarDoJogo(jogo);
  const arcoRef = useRef(arco);
  arcoRef.current = arco;
  const testeRef = useRef(teste);
  testeRef.current = teste;
  const reduzidoRef = useRef(false);
  const modeRef = useRef<Mode>("edit");
  const palcoRef = useRef<HTMLDivElement>(null);
  const marcarRef = useRef(false);
  const quadroRef = useRef(0);
  const cameraRef = useRef<CameraMarca>({ zoom: 1, left: 0, top: 0 });
  const lerCamera = useCallback(() => cameraRef.current, []);
  const [marcando, setMarcando] = useState(false);
  const [pausaMarca, setPausaMarca] = useState<{ quadro: number; tempo: number } | null>(null);
  const [pecasMarca, setPecasMarca] = useState<CaixaPeca[]>([]);
  const cenaVista = useRef(jogo);
  const jogarVisto = useRef(jogar);
  const actorsRef = useRef<Actor[]>(spawn(jogo, sentirRef.current.vidas));
  const vidasVistas = useRef(sentirRef.current.vidas);
  const relogioRef = useRef(0);
  const tempoVisto = useRef(sentidoInicial.tempoFase);
  const faseRef = useRef(faseInicial(jogo));
  const [mode, setMode] = useState<Mode>("edit");
  const [hint, setHint] = useState("");
  const [fala, setFala] = useState("");
  const falaRef = useRef("");
  const faixasRef = useRef<{ tipo: string; x: number; y: number; ate: number }[]>([]);
  const marcoRef = useRef<{ x: number; y: number } | null>(null);
  const tremorRef = useRef(0);
  jogoRef.current = jogo;

  useEffect(() => {
    garantirPecasPack();
  }, []);

  useEffect(() => {
    const cena = mudouCena(cenaVista.current, jogo);
    const jogoTrocou = cenaVista.current !== jogo;
    const jogarTrocou = jogarVisto.current !== jogar;
    cenaVista.current = jogo;
    jogarVisto.current = jogar;
    if (jogoTrocou && !cena && !jogarTrocou) return;
    marcarRef.current = false;
    setMarcando(false);
    quadroRef.current = 0;
    const sentido = sentirRef.current ?? aplicarDoJogo(jogo);
    faseRef.current = faseInicial(jogo);
    actorsRef.current = spawn(jogo, sentido.vidas);
    vidasVistas.current = sentido.vidas;
    relogioRef.current = 0;
    tempoVisto.current = sentido.tempoFase;
    marcoRef.current = null;
    modeRef.current = jogar ? "play" : "edit";
    setMode(jogar ? "play" : "edit");
    fimRef.current = null;
    setHint("");
    face = 1;
  }, [jogo, jogar]);

  useEffect(() => {
    if (marcas) return;
    marcarRef.current = false;
    setMarcando(false);
  }, [marcas]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const caixa = { w: 1, h: 1 };
    const medir = () => {
      const alvo = canvas.parentElement ?? canvas;
      caixa.w = alvo.clientWidth || canvas.clientWidth || 1;
      caixa.h = alvo.clientHeight || canvas.clientHeight || 1;
    };
    const observador = new ResizeObserver(medir);
    observador.observe(canvas.parentElement ?? canvas);
    medir();
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduzidoRef.current = media.matches;
    const aoReduzir = () => {
      reduzidoRef.current = media.matches;
    };
    media.addEventListener("change", aoReduzir);
    let quadrosFps = 0;
    let desdeFps = performance.now();
    let frame = 0;
    let last = performance.now();
    let tick = 0;
    let suaveX = 0;
    let suaveY = 0;
    let suaveOk = false;
    const impulso: Impulso = { x: 0, y: 0, pulo: false, anim: "" };
    const probe = {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) return;
      if (marcarRef.current) return;
      keys.add(event.code);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => keys.delete(event.code);
    const clearKeys = () => keys.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearKeys);

    window.__controlsTest = {
      getYaw: () => actorsRef.current.find((actor) => actor.papel === "jogador")?.angulo ?? 0,
      getSpeed: () => Math.hypot(probe.vx, probe.vy),
      getX: () => probe.x,
      setKeys: (codes: string[]) => {
        keys.clear();
        for (const code of codes) keys.add(code);
      },
      setSteer: (value: number) => {
        stick.x = Math.max(-1, Math.min(1, value));
      },
    };

    const drawActor = (actor: Actor, sol: number, lado: boolean) => {
      if (actor.hide) return;
      const pixel = acharPixel(jogoRef.current, actor.asset);
      if (pixel) {
        const cols = Math.max(1, ...pixel.grade.map((linha) => linha.length));
        const rows = pixel.grade.length;
        const cw = actor.w / cols;
        const ch = actor.h / rows;
        for (let y = 0; y < rows; y += 1) {
          const linha = pixel.grade[y] ?? "";
          for (let x = 0; x < linha.length; x += 1) {
            const cor = corPixel(linha[x]);
            if (!cor) continue;
            ctx.fillStyle = cor;
            ctx.fillRect(actor.x + x * cw, actor.y + y * ch, cw + 0.4, ch + 0.4);
          }
        }
        return;
      }
      const chao = actor.papel === "cenario" || actor.papel === "obstaculo";
      const base = assetVisivel(actor.asset, actor.papel);
      const id = quadro(base, actor.estado, tick, Math.hypot(actor.vx, actor.vy));
      const img = sprite(id);
      if (img && chao && (actor.w > img.naturalWidth + 4 || actor.h > img.naturalHeight + 4)) {
        const tw = Math.min(img.naturalWidth, 64);
        const th = Math.min(img.naturalHeight, 64);
        const cols = Math.max(1, Math.round(actor.w / tw));
        const tileW = actor.w / cols;
        const tileH = Math.min(th, actor.h);
        ctx.save();
        ctx.beginPath();
        ctx.rect(actor.x, actor.y, actor.w, actor.h);
        ctx.clip();
        for (let i = 0; i < cols; i += 1) ctx.drawImage(img, actor.x + i * tileW, actor.y, tileW, tileH);
        if (actor.h > tileH) {
          ctx.fillStyle = shade(actor.cor, -0.25);
          ctx.fillRect(actor.x, actor.y + tileH - 1, actor.w, actor.h - tileH + 1);
        }
        ctx.restore();
        return;
      }
      if (!chao) {
        const sombra = (sol - 0.5) * 10;
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        ctx.beginPath();
        ctx.ellipse(actor.x + actor.w / 2 + sombra, actor.y + actor.h - 1, actor.w * 0.32, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (img) {
        const scale = Math.min(actor.w / img.naturalWidth, actor.h / img.naturalHeight);
        const vivo = actor.papel === "jogador" || actor.papel === "inimigo" || actor.papel === "npc";
        const parado = vivo && actor.estado === "parado";
        const anda = vivo && actor.estado === "anda";
        const perfil = perfilAtual();
        const respiro = parado ? Math.sin(tick / 220) * perfil.bobParado : 0;
        const passo = anda ? Math.sin(tick / 140) * 4.5 : 0;
        const inclina = anda ? Math.sin(tick / 140) * 0.16 : 0;
        const dw = img.naturalWidth * scale * (parado ? 1 + Math.sin(tick / 220) * 0.03 : 1);
        const dh = img.naturalHeight * scale * (parado ? 1 - Math.sin(tick / 220) * 0.04 : 1);
        if (actor.papel === "jogador" && !lado && (Math.abs(actor.vx) > 8 || Math.abs(actor.vy) > 8 || jogoRef.current.genero === "direcao")) {
          const rumo = jogoRef.current.genero === "direcao" ? actor.angulo : Math.atan2(actor.vy, actor.vx);
          ctx.save();
          ctx.translate(actor.x + actor.w / 2, actor.y + actor.h / 2);
          ctx.rotate(rumo + inclina);
          ctx.drawImage(img, -dw / 2, -dh / 2 + respiro + passo, dw, dh);
          ctx.restore();
          return;
        }
        const dx = actor.x + (actor.w - dw) / 2;
        const dy = actor.y + actor.h - dh - (actor.papel === "item" ? Math.sin(tick / 180 + actor.x) * 3 : respiro + passo);
        const virar = (actor.papel === "jogador" && (face < 0 || actor.vx < -12)) || (actor.papel === "inimigo" && actor.vx < 0);
        ctx.save();
        ctx.translate(dx + dw / 2, dy + dh / 2);
        if (inclina) ctx.rotate(virar ? -inclina : inclina);
        if (virar) ctx.scale(-1, 1);
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
        return;
      }
      const gradient = ctx.createLinearGradient(actor.x, actor.y, actor.x, actor.y + actor.h);
      gradient.addColorStop(0, shade(actor.cor, 0.28));
      gradient.addColorStop(1, actor.cor);
      ctx.fillStyle = gradient;
      const radius = actor.forma === "capsula" || actor.forma === "circulo" ? Math.min(actor.w, actor.h) / 2 : lado && chao ? 2 : 3;
      ctx.beginPath();
      ctx.roundRect(actor.x, actor.y, actor.w, actor.h, radius);
      ctx.fill();
    };

    const step = (dt: number) => {
      const current = jogoRef.current;
      const actors = actorsRef.current;
      const sentido = sentirRef.current ?? aplicarDoJogo(current);
      const player = actors.find((actor) => actor.papel === "jogador" && !actor.hide);
      if (player && vidasVistas.current !== sentido.vidas) {
        player.vida = vidaAoMudar(player.vida, vidasVistas.current, sentido.vidas);
        vidasVistas.current = sentido.vidas;
      }
      if (!player || modeRef.current !== "play") {
        probe.vx = 0;
        probe.vy = 0;
        if (player) {
          probe.x = player.x;
          probe.y = player.y;
        }
        return;
      }
      quadroRef.current += 1;
      const side = isSide(current);
      let ix = 0;
      let iy = 0;
      if (side) {
        if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
        if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
        ix = Math.max(-1, Math.min(1, ix + stick.x));
      } else {
        if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
        if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
        if (keys.has("KeyW") || keys.has("ArrowUp")) iy -= 1;
        if (keys.has("KeyS") || keys.has("ArrowDown")) iy += 1;
        ix = Math.max(-1, Math.min(1, ix + stick.x));
        iy = Math.max(-1, Math.min(1, iy - stick.y));
      }
      const jump = keys.has("KeyW") || keys.has("ArrowUp") || keys.has("Space") || stick.y > 0.62;
      passoCena(
        current,
        {
          dt,
          tecla: (code: string) => keys.has(code),
          chao: player.ground,
          jogador: { x: player.x, y: player.y, vx: player.vx, vy: player.vy },
          ...extrasCena(current.titulo, player, faseRef.current),
        },
        impulso,
      );
      ix = Math.max(-1, Math.min(1, ix + impulso.x));
      iy = Math.max(-1, Math.min(1, iy + impulso.y));
      const vaiPular = side && (jump || impulso.pulo) && player.ground && !player.latch;
      const passo = stepActors(actors, side, { x: ix, y: iy, jump: side && (jump || impulso.pulo), anim: impulso.anim }, current.tela.altura, dt, current.regras, sentido.fisica, current.mapa, current.genero === "direcao", sentido);
      const usar = keys.has("KeyF") || keys.has("KeyJ");
      const faixas = aplicarItens(actors, current.itens ?? [], usar, dt);
      const agora = performance.now();
      faixasRef.current = faixasRef.current.filter((faixa) => faixa.ate > agora);
      for (const faixa of faixas) faixasRef.current.push({ ...faixa, ate: agora + 320 });
      const seguido = seguirFase(current, faseRef.current, passo, sentido.vidas);
      if (seguido.actors) {
        faseRef.current = seguido.faseId;
        actorsRef.current = seguido.actors;
        relogioRef.current = 0;
      }
      definirEscolhasSom(current.som?.eventos);
      if (current.som?.ativo !== false) {
        definirVolumes(current.som?.musicaVolume ?? 0.22, current.som?.efeitoVolume ?? 0.4);
        if (current.som?.musica) tocarMusica(current.som.musica);
        if (vaiPular) tocarSom("pulo");
        if (passo.tocou.some((id) => actors.some((ator) => ator.id === id && ator.papel === "item"))) tocarSom("moeda");
        if (seguido.fim === "win") tocarSom("vitoria");
        if (seguido.fim === "lose") tocarSom("derrota");
      }
      const achou = (current.falas ?? []).find((item) => passo.tocou.includes(item.quem));
      if (achou && falaRef.current !== achou.id && falaRef.current !== `off:${achou.id}`) {
        falaRef.current = achou.id;
        setFala(achou.texto);
      } else if (!achou && falaRef.current && !falaRef.current.startsWith("off:")) {
        falaRef.current = "";
        setFala("");
      }
      if (player.vx > 12) face = 1;
      if (player.vx < -12) face = -1;
      for (const marco of current.marcos ?? []) {
        const dentro = player.x < marco.x + marco.largura && player.x + player.w > marco.x && player.y < marco.y + marco.altura && player.y + player.h > marco.y;
        if (dentro) marcoRef.current = { x: marco.x, y: marco.y };
      }
      if (player.golpe > 0.6) tremorRef.current = current.camera?.tremor ?? 5;
      tremorRef.current *= Math.exp(-dt * 6);
      if (seguido.fim === "win") {
        modeRef.current = "win";
        setMode("win");
        const ctx = contextoDoPasso(current, passo, "vitoria");
        fimRef.current = ctx;
        setHint(textoFimFase(ctx, frasesRef.current));
      }
      if (seguido.fim === "lose") {
        modeRef.current = "lose";
        setMode("lose");
        const ctx = contextoDoPasso(current, passo, "derrota");
        fimRef.current = ctx;
        setHint(textoFimFase(ctx, frasesRef.current));
      }
      if (modeRef.current === "play") {
        const relogio = avancarRelogio(relogioRef.current, dt, sentido.tempoFase, tempoVisto.current);
        relogioRef.current = relogio.corrido;
        tempoVisto.current = sentido.tempoFase;
        if (relogio.acabou) {
          modeRef.current = "lose";
          setMode("lose");
          const ctx = contextoTempo();
          fimRef.current = ctx;
          setHint(textoFimFase(ctx, frasesRef.current));
          if (current.som?.ativo !== false) tocarSom("derrota");
        }
      }
      probe.x = player.x;
      probe.y = player.y;
      probe.vx = player.vx;
      probe.vy = player.vy;
    };

    const draw = () => {
      const current = jogoRef.current;
      const viewW = caixa.w || canvas.clientWidth || 1;
      const viewH = caixa.h || canvas.clientHeight || 1;
      const dpr = pixelRatioEfetivo(window.devicePixelRatio || 1, qualidadeRef.current);
      const buffer = bufferDaPrevia(viewW, viewH, dpr);
      const width = buffer.largura;
      const height = buffer.altura;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const suave = suavizarCanvas(pixelArtRef.current);
      canvas.style.imageRendering = suave ? "auto" : "pixelated";
      const worldW = current.tela.largura;
      const worldH = current.tela.altura;
      const fit = Math.min(viewW / worldW, viewH / worldH);
      const perto = Math.min(viewW / 240, viewH / 170);
      const cam = current.camera;
      const zoomBase = modeRef.current === "edit" ? fit : Math.min(3, Math.max(2, Math.floor(Math.max(fit, perto))));
      const zoom = cam && cam.zoom > 0 && modeRef.current !== "edit" ? cam.zoom : zoomBase;
      const viewWorldW = viewW / zoom;
      const viewWorldH = viewH / zoom;
      const player = actorsRef.current.find((actor) => actor.papel === "jogador" && !actor.hide);
      const folga = cam?.folga ?? 0;
      const margem = cam?.margem ?? 0.18;
      let left = (worldW - viewWorldW) / 2;
      let top = (worldH - viewWorldH) / 2;
      if (player && modeRef.current !== "edit" && cam?.modo !== "sala" && cam?.modo !== "fixa") {
        const px = player.x + player.w / 2 + player.vx * folga;
        const py = player.y + player.h / 2 + player.vy * folga;
        const cx = suaveX + viewWorldW / 2;
        const cy = suaveY + viewWorldH / 2;
        const mx = viewWorldW * margem;
        const my = viewWorldH * margem;
        left = suaveX;
        top = suaveY;
        if (px < cx - mx) left = px - (viewWorldW / 2 - mx);
        else if (px > cx + mx) left = px - (viewWorldW / 2 + mx);
        if (py < cy - my) top = py - (viewWorldH / 2 - my);
        else if (py > cy + my) top = py - (viewWorldH / 2 + my);
      }
      if (cam?.modo === "fixa") {
        left = 0;
        top = 0;
      }
      if (viewWorldW >= worldW) left = (worldW - viewWorldW) / 2;
      else left = Math.max(0, Math.min(worldW - viewWorldW, left));
      if (viewWorldH >= worldH) top = (worldH - viewWorldH) / 2;
      else top = Math.max(0, Math.min(worldH - viewWorldH, top));
      if (!suaveOk || modeRef.current === "edit" || cam?.modo === "fixa" || cam?.modo === "sala") {
        suaveX = left;
        suaveY = top;
        suaveOk = true;
      } else {
        suaveX += (left - suaveX) * 0.14;
        suaveY += (top - suaveY) * 0.14;
        left = suaveX;
        top = suaveY;
      }
      left += Math.sin(tick / 28) * tremorRef.current;
      top += Math.cos(tick / 23) * tremorRef.current * 0.6;
      cameraRef.current = { zoom, left, top };

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = suave;
      if (suave) ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = current.tela.fundo;
      ctx.fillRect(0, 0, width, height);
      const ox = Math.round(left * dpr * zoom);
      const oy = Math.round(top * dpr * zoom);
      ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, -ox, -oy);
      ctx.imageSmoothingEnabled = suave;
      if (suave) ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = current.tela.fundo;
      ctx.fillRect(0, 0, worldW, worldH);
      for (const fundo of current.fundos ?? []) {
        const anda = left * (1 - fundo.fator);
        const faixa = 220;
        const comeco = left - (((left - anda) % faixa) + faixa) % faixa - faixa;
        ctx.fillStyle = fundo.cor;
        for (let x = comeco; x < left + viewWorldW + faixa; x += faixa) {
          ctx.beginPath();
          ctx.ellipse(x + faixa / 2, fundo.y + fundo.altura, faixa * 0.55, fundo.altura, 0, Math.PI, 0);
          ctx.fill();
        }
      }
      const lado = isSide(current);
      const sol = current.luz.sol;
      const forca = current.luz.forca;
      if (lado) {
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        for (let i = 0; i < 5; i += 1) {
          const cx = ((i * 220 - left * 0.25) % (worldW + 180)) - 40;
          const cy = 36 + (i % 3) * 18;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 34, 12, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 22, cy + 2, 22, 10, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.fillRect(0, worldH * 0.62, worldW, worldH);
      } else {
        ctx.strokeStyle = "rgba(230,237,243,0.05)";
        ctx.lineWidth = 1;
        const gx0 = Math.max(0, Math.floor(left / 32) * 32);
        const gy0 = Math.max(0, Math.floor(top / 32) * 32);
        const gx1 = Math.min(worldW, left + viewWorldW);
        const gy1 = Math.min(worldH, top + viewWorldH);
        for (let x = gx0; x <= gx1; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, gy0);
          ctx.lineTo(x, gy1);
          ctx.stroke();
        }
        for (let y = gy0; y <= gy1; y += 32) {
          ctx.beginPath();
          ctx.moveTo(gx0, y);
          ctx.lineTo(gx1, y);
          ctx.stroke();
        }
      }
      const sx = sol * worldW;
      const sy = 28;
      ctx.fillStyle = "#ffe1a8";
      ctx.beginPath();
      ctx.arc(sx, sy, 10 + forca * 5, 0, Math.PI * 2);
      ctx.fill();
      const grade = current.mapa.grade;
      const celula = current.mapa.celula || 32;
      if (grade.length) {
        const x0 = Math.max(0, Math.floor(left / celula) - 1);
        const y0 = Math.max(0, Math.floor(top / celula) - 1);
        const x1 = Math.min(grade[0].length, Math.ceil((left + viewWorldW) / celula) + 1);
        const y1 = Math.min(grade.length, Math.ceil((top + viewWorldH) / celula) + 1);
        for (let y = y0; y < y1; y++) {
          const linha = grade[y] ?? "";
          for (let x = x0; x < x1; x++) {
            const ch = linha[x];
            if (!ch || ch === " ") continue;
            const acima = !solido((grade[y - 1] ?? "")[x] ?? " ");
            const id = desenho(ch, acima);
            const img = id ? sprite(id) : null;
            const px = x * celula;
            const py = y * celula;
            const vento = ch === "." ? Math.sin(tick / 380 + x) * 1.4 : 0;
            if (img) ctx.drawImage(img, px + vento, py, celula, ch === "." ? celula * 0.7 : celula);
            else if (solido(ch)) {
              ctx.fillStyle = ch === "#" ? "#6d6458" : "#5f9a3a";
              ctx.fillRect(px, py, celula, celula);
            }
          }
        }
      }
      const todos = actorsRef.current.filter((ator) => !ator.hide);
      const atras = todos.filter((ator) => ator.papel === "cenario" || ator.papel === "obstaculo" || ator.papel === "decoracao");
      const frente = todos.filter((ator) => ator.papel !== "cenario" && ator.papel !== "obstaculo" && ator.papel !== "decoracao");
      const ordem = lado ? [...atras, ...frente.sort((a, b) => a.y - b.y)] : todos.slice().sort((a, b) => a.y - b.y);
      for (const actor of ordem) drawActor(actor, sol, lado);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const luz of current.luzes ?? []) {
        const brilho = ctx.createRadialGradient(luz.x, luz.y, 0, luz.x, luz.y, luz.raio);
        brilho.addColorStop(0, `${luz.cor}${Math.round(Math.min(1, luz.forca) * 90).toString(16).padStart(2, "0")}`);
        brilho.addColorStop(1, `${luz.cor}00`);
        ctx.fillStyle = brilho;
        ctx.beginPath();
        ctx.arc(luz.x, luz.y, luz.raio, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      if (modeRef.current === "edit") {
        ctx.strokeStyle = "#e4a15a";
        ctx.setLineDash([4, 3]);
        for (const marco of current.marcos ?? []) {
          ctx.strokeRect(marco.x, marco.y, marco.largura, marco.altura);
        }
        ctx.setLineDash([]);
      }
      const tempoFx = tick / 1000;
      ctx.save();
      for (const efeito of current.efeitos ?? []) {
        const origem = origemEfeito(efeito, actorsRef.current);
        const imagem = imagemUrl(spriteEfeito(efeito.tipo));
        for (const grao of graos(efeito.tipo, tempoFx, origem)) {
          ctx.globalAlpha = grao.alpha;
          if (imagem && imagem.complete && imagem.naturalWidth) ctx.drawImage(imagem, grao.x - grao.tamanho / 2, grao.y - grao.tamanho / 2, grao.tamanho, grao.tamanho);
          else {
            ctx.fillStyle = "#e4a15a";
            ctx.beginPath();
            ctx.arc(grao.x, grao.y, grao.tamanho / 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
      const tempoGolpe = tick / 1000;
      for (const faixa of faixasRef.current) {
        const imagem = imagemUrl(spriteEfeito(faixa.tipo));
        for (const grao of graos(faixa.tipo, tempoGolpe, { x: faixa.x, y: faixa.y, z: 0 })) {
          ctx.globalAlpha = grao.alpha;
          if (imagem && imagem.complete && imagem.naturalWidth) ctx.drawImage(imagem, grao.x - grao.tamanho / 2, grao.y - grao.tamanho / 2, grao.tamanho, grao.tamanho);
        }
      }
      ctx.globalAlpha = 1;
      const pedido = arcoRef.current;
      const origem = actorsRef.current.find((ator) => ator.papel === "jogador" && !ator.hide);
      if (pedido && origem && isSide(current) && pedido.pulo > 0) {
        const pontos = pontosDoArco({ x: origem.x + origem.w / 2, y: origem.y + origem.h }, pedido.pulo, pedido.gravidade, pedido.andar);
        const fase = faseDoArco(tick / 1000, reduzidoRef.current);
        ctx.fillStyle = "#e4a15a";
        pontos.forEach((ponto, indice) => {
          const progresso = indice / Math.max(1, pontos.length - 1);
          const perto = !reduzidoRef.current && Math.abs(progresso - fase) < 0.08;
          ctx.globalAlpha = perto ? 1 : 0.8;
          ctx.beginPath();
          ctx.arc(ponto.x, ponto.y, perto ? 3.4 : 2.2, 0, Math.PI * 2);
          ctx.fill();
        });
        const topo = pontos.reduce((a, b) => (a.y < b.y ? a : b));
        ctx.globalAlpha = 1;
        ctx.font = "600 13px IBM Plex Sans, sans-serif";
        ctx.fillText(pedido.rotulo, topo.x + 8, topo.y - 10);
      }
      desenharTeste(ctx, testeRef.current, actorsRef.current);
      ctx.globalAlpha = 1;
      const heroi = actorsRef.current.find((ator) => ator.papel === "jogador");
      const placar = placarRef.current;
      if (placar) {
        if (heroi && modeRef.current === "play") {
          const moedas = actorsRef.current.filter((ator) => ator.papel === "item" && ator.hide).length;
          const texto = rotuloPlacar(heroi.vida, moedas, frasesRef.current);
          if (placar.textContent !== texto) placar.textContent = texto;
        } else if (placar.textContent) {
          placar.textContent = "";
        }
      }
      if (!current.entidades.length) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = "#8b9aab";
        ctx.font = "15px IBM Plex Sans, sans-serif";
        ctx.fillText(frasesRef.current.previaVazia, 20, viewH / 2);
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      if (!marcarRef.current) {
        step(dt);
        tick = now;
      }
      draw();
      quadrosFps += 1;
      const amostra = atualizarFps(quadrosFps, desdeFps, now);
      if (amostra.reiniciar) {
        quadrosFps = 0;
        desdeFps = now;
        if (fpsRef.current) fpsRef.current.textContent = fpsOnRef.current ? `${amostra.fps} FPS` : "";
      } else if (fpsRef.current && !fpsOnRef.current) fpsRef.current.textContent = "";
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      observador.disconnect();
      media.removeEventListener("change", aoReduzir);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearKeys);
      delete window.__controlsTest;
    };
  }, []);

  function run(next: boolean) {
    const sentido = sentirRef.current ?? aplicarDoJogo(jogo);
    actorsRef.current = spawn(jogo, sentido.vidas);
    vidasVistas.current = sentido.vidas;
    relogioRef.current = 0;
    tempoVisto.current = sentido.tempoFase;
    const marco = marcoRef.current;
    const heroi = actorsRef.current.find((actor) => actor.papel === "jogador");
    if (marco && heroi) {
      heroi.x = marco.x;
      heroi.y = marco.y;
    }
    face = 1;
    keys.clear();
    stick.x = 0;
    stick.y = 0;
    if (next && !jogo.entidades.some((entidade) => entidade.papel === "jogador")) {
      const ctx = contextoSemJogador();
      fimRef.current = ctx;
      setHint(textoFimFase(ctx, frasesRef.current));
      modeRef.current = "edit";
      setMode("edit");
      return;
    }
    modeRef.current = next ? "play" : "edit";
    if (!next) pararMusica();
    setMode(next ? "play" : "edit");
    fimRef.current = null;
    setHint("");
  }

  useEffect(() => {
    if (!fimRef.current) return;
    if (mode === "win" || mode === "lose" || fimRef.current.tipo === "semJogador") {
      setHint(textoFimFase(fimRef.current, frases));
    }
  }, [frases, mode]);

  useLayoutEffect(() => {
    const ui = stageUiRef.current;
    const stage = ui?.parentElement;
    if (!ui || !stage) return;
    const aplicar = () => stage.style.setProperty("--mcp-hud", `${ui.offsetHeight}px`);
    aplicar();
    const observador = new ResizeObserver(aplicar);
    observador.observe(ui);
    return () => observador.disconnect();
  }, []);

  const side = isSide(jogo);
  const running = mode === "play";

  function soltarMarca() {
    marcarRef.current = false;
    setMarcando(false);
  }

  function pecasAgora(): CaixaPeca[] {
    const nomes = new Map(jogoRef.current.entidades.map((entidade) => [entidade.id, entidade.nome]));
    const atores = actorsRef.current.filter((ator) => !ator.hide);
    return ordenarPecas(atores, isSide(jogoRef.current)).map((ator) => ({
      id: ator.id,
      nome: nomes.get(ator.id) || ator.id,
      papel: ator.papel,
      x: ator.x,
      y: ator.y,
      largura: ator.w,
      altura: ator.h,
    }));
  }

  function alternarMarca() {
    if (marcarRef.current) {
      soltarMarca();
      return;
    }
    if (modeRef.current === "play") {
      modeRef.current = "pause";
      setMode("pause");
      pararMusica();
    }
    marcarRef.current = true;
    setPecasMarca(pecasAgora());
    setPausaMarca({ quadro: quadroRef.current, tempo: relogioRef.current });
    setMarcando(true);
  }

  return (
    <div className="mcp-stage" ref={palcoRef} tabIndex={marcas ? 0 : undefined}>
      <canvas ref={canvasRef} role={rotulo ? "img" : undefined} aria-label={rotulo || undefined} />
      <MarcaTeste jogo={jogo} teste={teste} editando={mode === "edit"} />
      <ControlesPrevia
        qualidade={preferencia.qualidade}
        onQualidade={(qualidade) => setPreferencia(gravarPreferenciaPrevia({ qualidade }))}
        fps={preferencia.fps}
        onFps={(fps) => setPreferencia(gravarPreferenciaPrevia({ fps }))}
        pixelArt={preferencia.pixelArt}
        onPixelArt={(pixelArt) => setPreferencia(gravarPreferenciaPrevia({ pixelArt }))}
        fpsRef={fpsRef}
      />
      <Camada
        jogo={jogo}
        fala={fala}
        onFala={() => {
          falaRef.current = falaRef.current ? `off:${falaRef.current}` : "";
          setFala("");
        }}
      />
      <div className="mcp-stage-ui" ref={stageUiRef}>
        <div className="mcp-stage-meta">
          <p className="mcp-hud">{jogo.titulo || frases.semProjeto}</p>
          <p className="mcp-placar" ref={placarRef} aria-live="polite" />
        </div>
        <div className="mcp-stage-acoes">
        {jogar ? (
          <>
            <button
              type="button"
              onClick={() => {
                if (mode === "win" || mode === "lose") run(true);
                else if (mode === "pause") {
                  modeRef.current = "play";
                  setMode("play");
                  soltarMarca();
                } else {
                  modeRef.current = "pause";
                  setMode("pause");
                  pararMusica();
                }
              }}
            >
              {mode === "play" ? frases.pausa : mode === "pause" ? frases.continuar : frases.deNovo}
            </button>
            {mode === "play" || mode === "pause" ? (
              <button type="button" onClick={() => run(true)}>
                {frases.deNovo}
              </button>
            ) : null}
          </>
        ) : (
          <button type="button" className={running ? "" : "is-primary"} onClick={() => { soltarMarca(); run(mode !== "play"); }}>
            {running ? <Square /> : <Play />}
            {running ? frases.parar : frases.rodar}
          </button>
        )}
        </div>
      </div>
      <p className="mcp-hud mcp-hud-foot">{mode === "win" || mode === "lose" ? hint : mode === "pause" ? frases.pausado : running ? `${jogo.itens?.some((item) => item.evento === "usa") ? frases.ajudaItem : ""}${jogo.genero === "direcao" ? frases.ajudaDirecao : side ? frases.ajudaLado : frases.ajudaOito}` : frases.previa}</p>
      {running && <Stick />}
      {marcas ? (
        <MarcasCamada
          jogo={jogo}
          marcando={marcando}
          pausa={pausaMarca}
          pecas={pecasMarca}
          lerCamera={lerCamera}
          palcoRef={palcoRef}
          onMarcar={alternarMarca}
          onMarcas={marcas.onMarcas}
          onProposta={marcas.onProposta}
          onAprovar={marcas.onAprovar}
          onRefazer={marcas.onRefazer}
          avisoNuvem={marcas.avisoNuvem}
        />
      ) : null}
      {running && side && (
        <button
          type="button"
          className="mcp-jump"
          onPointerDown={() => keys.add("Space")}
          onPointerUp={() => keys.delete("Space")}
          onPointerCancel={() => keys.delete("Space")}
        >
          {frases.pular}
        </button>
      )}
    </div>
  );
}

function Stick() {
  const [lingua] = useLinguaUi();
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  function place(clientX: number, clientY: number, rect: DOMRect) {
    let x = (clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    let y = (rect.top + rect.height / 2 - clientY) / (rect.height / 2);
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      x /= mag;
      y /= mag;
    }
    stick.x = x;
    stick.y = y;
    setKnob({ x, y });
  }
  function end() {
    stick.x = 0;
    stick.y = 0;
    setKnob({ x: 0, y: 0 });
  }
  return (
    <div
      className="mcp-stick"
      aria-label={TEXTOS[lingua].estudio.mover}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        place(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect());
      }}
      onPointerMove={(event) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
        place(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect());
      }}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <span style={{ transform: `translate(${knob.x * 22}px, ${-knob.y * 22}px)` }} />
    </div>
  );
}

declare global {
  interface Window {
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      getX: () => number;
      setKeys: (codes: string[]) => void;
      setSteer?: (value: number) => void;
    };
  }
}
