import { Play, Square } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { arquivoAsset, assetVisivel } from "./assets";
import { prepararModelo, tocarRig } from "./rig";
import type { Jogo } from "./document";
import { Camada } from "./Camada";
import { ControlesPrevia } from "./ControlesPrevia";
import { extrasCena } from "./botoes";
import { pararMusica, tocarMusica, tocarSom, definirVolumes, definirEscolhasSom, garantirPecasPack } from "./som";
import { graos, origemEfeito, spriteEfeito } from "./vfx";
import { passoCena, type Impulso } from "./script";
import { isSide, seguirFase, spawn, stepActors, faseInicial, type Actor } from "./sim";
import { aplicarDoJogo, avancarRelogio, vidaAoMudar, type Sentir } from "./ajustes";
import { aplicarItens } from "./itens";
import { contextoDoPasso, contextoSemJogador, contextoTempo, textoFimFase, type ContextoFim } from "./fim";
import { useLinguaUi } from "./lingua-ui";
import { TEXTOS } from "../web/textos";
import { desenho, solido } from "./mapa";
import {
  atualizarFps,
  bufferDaPrevia,
  frustumSombra,
  gravarPreferenciaPrevia,
  lerAmbienteHdri,
  lerPreferenciaPrevia,
  pedidoVisual,
  perfilPrevia,
  pixelRatioEfetivo,
  type PerfilPrevia,
} from "./previa";

type Mode = "edit" | "play" | "pause" | "win" | "lose";

const keys = new Set<string>();
const stick = { x: 0, y: 0 };
const texturas = new Map<string, THREE.Texture>();
const carregador = new GLTFLoader();
const carregadorTextura = new THREE.TextureLoader();
const texturasPendentes = new Map<string, Array<(mapa: THREE.Texture) => void>>();
let sessaoAtual = 0;
let filtroPixel = false;
let anisotropiaAtual = 1;

function filtrar(mapa: THREE.Texture) {
  mapa.colorSpace = THREE.SRGBColorSpace;
  mapa.anisotropy = anisotropiaAtual;
  if (filtroPixel) {
    mapa.generateMipmaps = false;
    mapa.minFilter = THREE.NearestFilter;
    mapa.magFilter = THREE.NearestFilter;
  } else {
    mapa.generateMipmaps = true;
    mapa.minFilter = THREE.LinearMipmapLinearFilter;
    mapa.magFilter = THREE.LinearFilter;
  }
  mapa.needsUpdate = true;
}

function definirFiltro(pixelArt: boolean, anisotropia: number) {
  if (filtroPixel === pixelArt && anisotropiaAtual === anisotropia) return false;
  filtroPixel = pixelArt;
  anisotropiaAtual = anisotropia;
  for (const mapa of texturas.values()) filtrar(mapa);
  return true;
}

function limparTexturas() {
  for (const mapa of texturas.values()) mapa.dispose();
  texturas.clear();
  texturasPendentes.clear();
}

function aplicarTextura(url: string, material: THREE.MeshStandardMaterial, sessao: number, aoCarregar?: () => void) {
  const entregar = (mapa: THREE.Texture) => {
    if (sessao !== sessaoAtual) return;
    material.map = mapa;
    material.needsUpdate = true;
    aoCarregar?.();
  };
  const pronta = texturas.get(url);
  if (pronta) {
    entregar(pronta);
    return;
  }
  const fila = texturasPendentes.get(url);
  if (fila) {
    fila.push(entregar);
    return;
  }
  const espera = [entregar];
  texturasPendentes.set(url, espera);
  carregadorTextura.load(
    url,
    (mapa) => {
      texturasPendentes.delete(url);
      if (sessao !== sessaoAtual) {
        mapa.dispose();
        return;
      }
      filtrar(mapa);
      texturas.set(url, mapa);
      for (const fn of espera) fn(mapa);
    },
    undefined,
    () => {
      texturasPendentes.delete(url);
    },
  );
}

function soltar(objeto: THREE.Object3D) {
  const mixer = objeto.userData.mixer as THREE.AnimationMixer | undefined;
  mixer?.stopAllAction();
  if (!objeto.userData.primitivo) {
    for (const filho of [...objeto.children]) {
      if (filho.userData.primitivo) soltar(filho);
    }
    return;
  }
  const mesh = objeto as THREE.Mesh;
  mesh.geometry?.dispose();
  const material = mesh.material;
  if (Array.isArray(material)) material.forEach((item) => item.dispose());
  else material?.dispose();
}

function primitivo(actor: Actor): THREE.Mesh {
  const material = new THREE.MeshStandardMaterial({ color: actor.cor, roughness: 0.72, metalness: 0.04 });
  let geometry: THREE.BufferGeometry;
  if (actor.forma === "circulo") geometry = new THREE.SphereGeometry(Math.min(actor.w, actor.h) / 2, 20, 14);
  else if (actor.forma === "capsula") geometry = new THREE.CapsuleGeometry(Math.min(actor.w, actor.h) / 2, Math.max(actor.h - actor.w, 0.1), 6, 12);
  else geometry = new THREE.BoxGeometry(actor.w, actor.h, Math.min(actor.w, 28));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.primitivo = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function malha(actor: Actor, sessao: number): THREE.Object3D {
  const asset = assetVisivel(actor.asset, actor.papel);
  const pedido = pedidoVisual(asset, arquivoAsset(asset));
  if (pedido.kind === "gltf" && pedido.url) {
    const grupo = new THREE.Group();
    const bloco = primitivo(actor);
    grupo.add(bloco);
    const url = pedido.url;
    carregador.load(
      url,
      (gltf) => {
        if (sessao !== sessaoAtual) return;
        grupo.remove(bloco);
        soltar(bloco);
        const modelo = gltf.scene;
        prepararModelo(modelo, gltf.animations, actor.rig === "humano", grupo);
        const caixa = new THREE.Box3().setFromObject(modelo);
        const tamanho = caixa.getSize(new THREE.Vector3());
        modelo.position.sub(caixa.getCenter(new THREE.Vector3()));
        const maior = Math.max(tamanho.x, tamanho.y, tamanho.z) || 1;
        modelo.scale.setScalar(Math.max(actor.w, actor.h) / maior);
        modelo.traverse((filho) => {
          const malhaFilha = filho as THREE.Mesh;
          if (!malhaFilha.isMesh) return;
          malhaFilha.castShadow = true;
          malhaFilha.receiveShadow = true;
          const materiais = Array.isArray(malhaFilha.material) ? malhaFilha.material : [malhaFilha.material];
          for (const item of materiais) {
            const mapa = (item as THREE.MeshStandardMaterial).map;
            if (mapa) filtrar(mapa);
          }
        });
        grupo.scale.set(1, 1, 1);
        grupo.userData.modelo = true;
        grupo.add(modelo);
      },
      undefined,
      () => {
        grupo.userData.modelo = false;
      },
    );
    return grupo;
  }
  const mesh = primitivo(actor);
  if (pedido.kind === "textura" && pedido.url) {
    const material = mesh.material as THREE.MeshStandardMaterial;
    aplicarTextura(pedido.url, material, sessao, () => {
      mesh.geometry.dispose();
      mesh.geometry = new THREE.PlaneGeometry(actor.w, actor.h);
      mesh.userData.chato = true;
    });
  }
  return mesh;
}

export function Stage3D({ jogo, jogar = false, sentir }: { jogo: Jogo; jogar?: boolean; sentir?: Sentir }) {
  const [linguaUi] = useLinguaUi();
  const frases = TEXTOS[linguaUi].estudio;
  const frasesRef = useRef(frases);
  frasesRef.current = frases;
  const fimRef = useRef<ContextoFim | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fpsRef = useRef<HTMLSpanElement>(null);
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
  const actorsRef = useRef<Actor[]>(spawn(jogo, sentirRef.current.vidas));
  const vidasVistas = useRef(sentirRef.current.vidas);
  const relogioRef = useRef(0);
  const tempoVisto = useRef(sentidoInicial.tempoFase);
  const faseRef = useRef(faseInicial(jogo));
  const modeRef = useRef<Mode>("edit");
  const [mode, setMode] = useState<Mode>("edit");
  const [hint, setHint] = useState("");
  const [fala, setFala] = useState("");
  const falaRef = useRef("");
  const marcoRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    garantirPecasPack();
  }, []);

  useEffect(() => {
    jogoRef.current = jogo;
    if (modeRef.current === "edit" || jogar) {
      faseRef.current = faseInicial(jogo);
      const sentido = sentirRef.current ?? aplicarDoJogo(jogo);
      actorsRef.current = spawn(jogo, sentido.vidas);
      vidasVistas.current = sentido.vidas;
      relogioRef.current = 0;
      tempoVisto.current = sentido.tempoFase;
      marcoRef.current = null;
      if (jogar) {
        modeRef.current = "play";
        setMode("play");
      }
    }
  }, [jogo, jogar]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const perfil: PerfilPrevia = perfilPrevia(qualidadeRef.current);
    const sessao = ++sessaoAtual;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: perfil.antialias,
      powerPreference: perfil.id === "baixa" ? "low-power" : "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = perfil.toneMapping ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = perfil.sombras;
    renderer.shadowMap.type = perfil.sombraSuave ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    canvas.style.imageRendering = "auto";
    const scene = new THREE.Scene();
    const efeitos = new THREE.Group();
    scene.add(efeitos);
    const materiaisFx = new Map<string, THREE.SpriteMaterial>();
    const pool: THREE.Sprite[] = [];
    const pmrem = new THREE.PMREMGenerator(renderer);
    const sala = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = sala;
    let ambienteExtra: THREE.Texture | null = null;
    let hdriAplicado = "";
    const espelho =
      perfil.reflexo > 0
        ? new Reflector(new THREE.PlaneGeometry(2400, 2400), {
            textureWidth: perfil.reflexo,
            textureHeight: perfil.reflexo,
            color: 0x8ea0b4,
            clipBias: 0.003,
          })
        : null;
    if (espelho) {
      espelho.rotation.x = -Math.PI / 2;
      espelho.position.y = -1.2;
      scene.add(espelho);
    }
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 8000);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    const ambiente = new THREE.HemisphereLight(0xffe1a8, 0x1a242c, 0.55);
    const sol = new THREE.DirectionalLight(0xffe1a8, 1.5);
    sol.castShadow = perfil.sombras;
    sol.shadow.mapSize.set(perfil.sombraMapa, perfil.sombraMapa);
    sol.shadow.bias = -0.0002;
    sol.shadow.normalBias = 1.2;
    scene.add(ambiente, sol, sol.target);
    const luzGrupo = new THREE.Group();
    scene.add(luzGrupo);
    let luzMarca = "";
    let mundoMarca = "";
    let hdriPedido = 0;
    const malhas = new Map<string, THREE.Object3D>();
    const gradeGrupo = new THREE.Group();
    scene.add(gradeGrupo);
    let gradeMarca = "";
    let assinatura = "";
    let frame = 0;
    let last = performance.now();
    const impulso: Impulso = { x: 0, y: 0, pulo: false, anim: "" };
    let colocado = false;

    const onKeyDown = (event: KeyboardEvent) => {
      const alvo = event.target as HTMLElement | null;
      if (alvo && (alvo.tagName === "INPUT" || alvo.tagName === "TEXTAREA" || alvo.tagName === "SELECT")) return;
      keys.add(event.code);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => keys.delete(event.code);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    const caixa = { w: 1, h: 1 };
    const medir = () => {
      const alvo = canvas.parentElement ?? canvas;
      caixa.w = alvo.clientWidth || canvas.clientWidth || 1;
      caixa.h = alvo.clientHeight || canvas.clientHeight || 1;
    };
    const observador = new ResizeObserver(medir);
    observador.observe(canvas.parentElement ?? canvas);
    medir();
    let quadrosFps = 0;
    let desdeFps = performance.now();

    const por = (actor: Actor, lado: boolean, altura: number) => {
      const x = actor.x + actor.w / 2;
      if (lado) return new THREE.Vector3(x, altura - (actor.y + actor.h / 2), 0);
      return new THREE.Vector3(x, actor.h / 2 + (actor.pz || 0), actor.y + actor.h / 2);
    };
    const desejado = new THREE.Vector3();
    const alvo = new THREE.Vector3();

    const loop = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const current = jogoRef.current;
      const actors = actorsRef.current;
      const lado = isSide(current);
      const sentido = sentirRef.current ?? aplicarDoJogo(current);
      const player = actors.find((actor) => actor.papel === "jogador" && !actor.hide);
      if (player && vidasVistas.current !== sentido.vidas) {
        player.vida = vidaAoMudar(player.vida, vidasVistas.current, sentido.vidas);
        vidasVistas.current = sentido.vidas;
      }
      if (player && modeRef.current === "play") {
        let ix = 0;
        let iy = 0;
        if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
        if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
        if (!lado && (keys.has("KeyW") || keys.has("ArrowUp"))) iy -= 1;
        if (!lado && (keys.has("KeyS") || keys.has("ArrowDown"))) iy += 1;
        ix = Math.max(-1, Math.min(1, ix + stick.x));
        iy = Math.max(-1, Math.min(1, iy - stick.y));
        const jump = keys.has("KeyW") || keys.has("ArrowUp") || keys.has("Space") || stick.y > 0.62;
        passoCena(current, { dt, tecla: (code: string) => keys.has(code), chao: player.ground, jogador: { x: player.x, y: player.y, vx: player.vx, vy: player.vy }, ...extrasCena(current.titulo, player, faseRef.current) }, impulso);
        ix = Math.max(-1, Math.min(1, ix + impulso.x));
        iy = Math.max(-1, Math.min(1, iy + impulso.y));
        const vaiPular = lado && (jump || impulso.pulo) && player.ground && !player.latch;
        const passo = stepActors(actors, lado, { x: ix, y: iy, jump: lado && (jump || impulso.pulo), anim: impulso.anim }, current.tela.altura, dt, current.regras, sentido.fisica, current.mapa, current.genero === "direcao", sentido);
        aplicarItens(actors, current.itens ?? [], keys.has("KeyF") || keys.has("KeyJ"), dt);
        for (const marco of current.marcos ?? []) {
          const dentro = player.x < marco.x + marco.largura && player.x + player.w > marco.x && player.y < marco.y + marco.altura && player.y + player.h > marco.y;
          if (dentro) marcoRef.current = { x: marco.x, y: marco.y };
        }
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
      }
      const marca = current.entidades.map((entidade) => `${entidade.id}:${entidade.asset}:${entidade.rig}:${entidade.largura}:${entidade.altura}`).join("|");
      const maxAniso = renderer.capabilities.getMaxAnisotropy() || 1;
      if (definirFiltro(pixelArtRef.current, Math.min(perfil.anisotropia, maxAniso))) {
        for (const material of materiaisFx.values()) {
          if (material.map) filtrar(material.map);
        }
      }
      const gradeAgora = current.mapa.grade.join("\n") + "|" + (current.mapa.andares ?? []).map((andar) => andar.join("")).join("|") + current.mapa.celula;
      if (gradeAgora !== gradeMarca) {
        gradeMarca = gradeAgora;
        while (gradeGrupo.children.length) {
          const filho = gradeGrupo.children[0];
          gradeGrupo.remove(filho);
          soltar(filho);
        }
        const celula = current.mapa.celula || 32;
        const altura = current.tela.altura;
        const pisos = [current.mapa.grade, ...(current.mapa.andares ?? [])];
        for (let piso = 0; piso < pisos.length; piso++) {
          const grade = pisos[piso];
          for (let y = 0; y < grade.length; y++) {
            const linha = grade[y] ?? "";
            for (let x = 0; x < linha.length; x++) {
              const ch = linha[x];
              if (!solido(ch) && ch !== ".") continue;
              const cor = ch === "#" ? "#6d6458" : ch === "." ? "#4a7c3a" : "#5f9a3a";
              const geo = new THREE.BoxGeometry(celula * 0.96, ch === "." ? celula * 0.3 : celula * 0.7, celula * 0.96);
              const mat = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.8, metalness: 0.05 });
              const bloco = new THREE.Mesh(geo, mat);
              bloco.userData.primitivo = true;
              bloco.castShadow = true;
              bloco.receiveShadow = true;
              bloco.position.set(x * celula + celula / 2, piso * celula + (ch === "." ? celula * 0.15 : celula * 0.35), altura - (y * celula + celula / 2));
              const idLadrilho = desenho(ch, true);
              const pedido = pedidoVisual(idLadrilho, arquivoAsset(idLadrilho));
              if (pedido.kind === "textura" && pedido.url) aplicarTextura(pedido.url, mat, sessao);
              gradeGrupo.add(bloco);
            }
          }
        }
      }
      if (marca !== assinatura) {
        assinatura = marca;
        for (const mesh of malhas.values()) {
          scene.remove(mesh);
          soltar(mesh);
        }
        malhas.clear();
        for (const actor of actors) {
          const mesh = malha(actor, sessao);
          scene.add(mesh);
          malhas.set(actor.id, mesh);
        }
      }
      for (const actor of actors) {
        const mesh = malhas.get(actor.id);
        if (!mesh) continue;
        mesh.visible = !actor.hide;
        mesh.position.copy(por(actor, lado, current.tela.altura));
        if (!mesh.userData.modelo) mesh.rotation.x = !lado && mesh.userData.chato ? -Math.PI / 2 : 0;
        const reflexo = current.luz?.reflexo ?? 0.55;
        if (espelho) espelho.visible = reflexo > 0.05;
        if (mesh.userData.primitivo) {
          const material = (mesh as THREE.Mesh).material as THREE.MeshStandardMaterial;
          material.metalness = reflexo * 0.8;
          material.roughness = 1 - reflexo * 0.65;
          material.envMapIntensity = 0.35 + reflexo;
        }
        if (mesh.userData.modelo) {
          const vel = Math.hypot(actor.vx, actor.vy);
          tocarRig(mesh, actor.estado || "parado", current.clipes, now / 1000, dt, Math.max(vel, actor.estado === "parado" ? 40 : vel));
        } else if (actor.papel === "jogador" || actor.papel === "inimigo" || actor.papel === "npc") {
          const anda = actor.estado === "anda";
          const pulo = actor.estado === "pula" ? 1.12 : actor.estado === "cai" ? 0.9 : 1;
          const fator = Math.max(0.45, Math.min(1.5, Math.hypot(actor.vx, actor.vy) / 160));
          const balanco = anda ? Math.sin((now / 1000) * 5 * fator) * actor.h * 0.06 : Math.sin((now / 1000) * 2.4) * actor.h * 0.04;
          mesh.position.y += balanco;
          mesh.scale.set(1, pulo, 1);
        }
      }
      const mundo = Math.max(current.tela.largura, current.tela.altura);
      const cam = current.camera;
      const aproxima = cam && cam.zoom > 0 ? cam.zoom : 1;
      const folga = cam?.folga ?? 0;
      const marcaLuz = (current.luzes ?? []).map((luz) => `${luz.id}:${luz.x}:${luz.y}:${luz.z}:${luz.forca}:${luz.raio}`).join("|");
      if (marcaLuz !== luzMarca) {
        luzGrupo.clear();
        for (const luz of current.luzes ?? []) {
          const ponto = new THREE.PointLight(luz.cor, luz.forca, luz.raio);
          ponto.position.set(luz.x, luz.z || 40, luz.y);
          luzGrupo.add(ponto);
        }
        luzMarca = marcaLuz;
      }
      if (player && modeRef.current === "play" && cam?.modo !== "sala") {
        const foco = por(player, lado, current.tela.altura);
        const dx = player.vx * folga;
        const dz = lado ? 0 : player.vy * folga;
        if (lado) {
          desejado.set(foco.x - 20 / aproxima + dx, foco.y + 28, 150 / aproxima);
          alvo.copy(foco);
        } else {
          desejado.set(foco.x + dx, 110 / aproxima, foco.z + 130 / aproxima + dz);
          alvo.set(foco.x, 8, foco.z);
        }
        if (!colocado) {
          camera.position.copy(desejado);
          controls.target.copy(alvo);
          colocado = true;
        } else {
          camera.position.lerp(desejado, 0.1);
          controls.target.lerp(alvo, 0.14);
        }
      } else if (!colocado) {
        camera.position.set(current.tela.largura / 2, lado ? current.tela.altura / 2 : mundo * 0.85, lado ? mundo : current.tela.altura / 2);
        controls.target.set(current.tela.largura / 2, lado ? current.tela.altura / 2 : 0, lado ? 0 : current.tela.altura / 2);
        colocado = true;
      }
      controls.enabled = modeRef.current !== "play";
      controls.update();
      let usados = 0;
      const tempoFx = now / 1000;
      for (const efeito of current.efeitos ?? []) {
        let material = materiaisFx.get(efeito.tipo);
        if (!material) {
          const textura = new THREE.TextureLoader().load(spriteEfeito(efeito.tipo), filtrar);
          material = new THREE.SpriteMaterial({ map: textura, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 });
          materiaisFx.set(efeito.tipo, material);
        }
        const origem = origemEfeito(efeito, actors);
        for (const grao of graos(efeito.tipo, tempoFx, origem)) {
          let sprite = pool[usados];
          if (!sprite) {
            sprite = new THREE.Sprite(material);
            pool.push(sprite);
            efeitos.add(sprite);
          }
          sprite.material = material;
          sprite.visible = true;
          sprite.position.set(grao.x, current.tela.altura - grao.y, grao.z);
          sprite.scale.set(grao.tamanho, grao.tamanho, 1);
          usados += 1;
        }
      }
      for (let i = usados; i < pool.length; i += 1) pool[i].visible = false;
      sol.position.set(current.luz.sol * current.tela.largura, 220, 80);
      sol.intensity = 0.35 + current.luz.forca * 1.7;
      const marcaMundo = `${current.tela.largura}x${current.tela.altura}:${lado}:${perfil.sombraMapa}`;
      if (marcaMundo !== mundoMarca) {
        mundoMarca = marcaMundo;
        const caixaSombra = frustumSombra(current.tela.largura, current.tela.altura);
        sol.shadow.camera.left = caixaSombra.esquerda;
        sol.shadow.camera.right = caixaSombra.direita;
        sol.shadow.camera.top = caixaSombra.cima;
        sol.shadow.camera.bottom = caixaSombra.baixo;
        sol.shadow.camera.near = caixaSombra.perto;
        sol.shadow.camera.far = caixaSombra.longe;
        sol.shadow.camera.updateProjectionMatrix();
        sol.target.position.set(current.tela.largura / 2, 30, lado ? 0 : current.tela.altura / 2);
      }
      const hdri = lerAmbienteHdri() ?? "";
      if (hdri !== hdriAplicado) {
        hdriAplicado = hdri;
        const pedido = ++hdriPedido;
        if (!hdri) {
          ambienteExtra?.dispose();
          ambienteExtra = null;
          scene.environment = sala;
        } else {
          new RGBELoader().load(
            hdri,
            (tex) => {
              if (pedido !== hdriPedido) {
                tex.dispose();
                return;
              }
              tex.mapping = THREE.EquirectangularReflectionMapping;
              const env = pmrem.fromEquirectangular(tex).texture;
              tex.dispose();
              ambienteExtra?.dispose();
              ambienteExtra = env;
              scene.environment = env;
            },
            undefined,
            () => {
              if (pedido !== hdriPedido) return;
              scene.environment = sala;
            },
          );
        }
      }
      scene.background = new THREE.Color(current.tela.fundo);
      const ratio = pixelRatioEfetivo(window.devicePixelRatio || 1, perfil.id);
      const buffer = bufferDaPrevia(caixa.w, caixa.h, ratio);
      if (canvas.width !== buffer.largura || canvas.height !== buffer.altura) {
        renderer.setPixelRatio(ratio);
        renderer.setSize(Math.max(1, caixa.w), Math.max(1, caixa.h), false);
        camera.aspect = Math.max(1, caixa.w) / Math.max(1, caixa.h);
        camera.updateProjectionMatrix();
      }
      quadrosFps += 1;
      const amostra = atualizarFps(quadrosFps, desdeFps, now);
      if (amostra.reiniciar) {
        quadrosFps = 0;
        desdeFps = now;
        if (fpsRef.current) fpsRef.current.textContent = fpsOnRef.current ? `${amostra.fps} FPS` : "";
      } else if (fpsRef.current && !fpsOnRef.current) fpsRef.current.textContent = "";
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      sessaoAtual += 1;
      cancelAnimationFrame(frame);
      observador.disconnect();
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      controls.dispose();
      for (const material of materiaisFx.values()) {
        material.map?.dispose();
        material.dispose();
      }
      ambienteExtra?.dispose();
      sala.dispose();
      pmrem.dispose();
      espelho?.dispose();
      limparTexturas();
      renderer.dispose();
      for (const mesh of malhas.values()) soltar(mesh);
      while (gradeGrupo.children.length) {
        const filho = gradeGrupo.children[0];
        gradeGrupo.remove(filho);
        soltar(filho);
      }
    };
  }, [preferencia.qualidade]);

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
    keys.clear();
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

  const running = mode === "play";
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
  return (
    <div className="mcp-stage">
      <canvas ref={canvasRef} />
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
        <p className="mcp-hud">{jogo.titulo || frases.semProjeto} · 3D</p>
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
          <button type="button" className={running ? "" : "is-primary"} onClick={() => run(mode !== "play")}>
            {running ? <Square /> : <Play />}
            {running ? frases.parar : frases.rodar}
          </button>
        )}
        </div>
      </div>
      <p className="mcp-hud mcp-hud-foot">{mode === "win" || mode === "lose" ? hint : mode === "pause" ? frases.pausado : running ? (side ? frases.ajudaLado : frases.ajuda3dAndar) : frases.previa3d}</p>
      {running && <Stick />}
    </div>
  );
}

function Stick() {
  const [lingua] = useLinguaUi();
  const ref = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  function mover(event: PointerEvent<HTMLDivElement>) {
    const area = ref.current?.getBoundingClientRect();
    if (!area) return;
    let x = ((event.clientX - area.left) / area.width) * 2 - 1;
    let y = ((area.top + area.height - event.clientY) / area.height) * 2 - 1;
    const mag = Math.hypot(x, y);
    if (mag > 1) {
      x /= mag;
      y /= mag;
    }
    stick.x = x;
    stick.y = y;
    setKnob({ x, y });
  }
  function soltar() {
    stick.x = 0;
    stick.y = 0;
    setKnob({ x: 0, y: 0 });
  }
  return (
    <div
      ref={ref}
      className="mcp-stick"
      aria-label={TEXTOS[lingua].estudio.mover}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        mover(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) mover(event);
      }}
      onPointerUp={soltar}
      onPointerCancel={soltar}
    >
      <span style={{ transform: `translate(${knob.x * 28}px, ${-knob.y * 28}px)` }} />
    </div>
  );
}
