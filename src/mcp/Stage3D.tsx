import { Play, Square } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { arquivoAsset, assetVisivel } from "./assets";
import { prepararModelo, tocarRig } from "./rig";
import type { Jogo } from "./document";
import { Camada } from "./Camada";
import { extrasCena } from "./botoes";
import { pararMusica, tocarMusica, tocarSom, definirVolumes } from "./som";
import { graos, origemEfeito, spriteEfeito } from "./vfx";
import { passoCena, type Impulso } from "./script";
import { isSide, seguirFase, spawn, stepActors, faseInicial, type Actor } from "./sim";
import { aplicarItens } from "./itens";
import { solido } from "./mapa";

type Mode = "edit" | "play" | "pause" | "win" | "lose";

const keys = new Set<string>();
const stick = { x: 0, y: 0 };
const texturas = new Map<string, THREE.Texture>();
const carregador = new GLTFLoader();

function textura(id: string): THREE.Texture | null {
  const url = arquivoAsset(id);
  if (!url || !url.endsWith(".png")) return null;
  let mapa = texturas.get(url);
  if (!mapa) {
    mapa = new THREE.TextureLoader().load(url);
    mapa.colorSpace = THREE.SRGBColorSpace;
    texturas.set(url, mapa);
  }
  return mapa;
}

function soltar(objeto: THREE.Object3D) {
  const mixer = objeto.userData.mixer as THREE.AnimationMixer | undefined;
  mixer?.stopAllAction();
  if (!objeto.userData.primitivo) return;
  const mesh = objeto as THREE.Mesh;
  mesh.geometry?.dispose();
  const material = mesh.material;
  if (Array.isArray(material)) material.forEach((item) => item.dispose());
  else material?.dispose();
}

function malha(actor: Actor): THREE.Object3D {
  const asset = assetVisivel(actor.asset, actor.papel);
  const url = arquivoAsset(asset);
  if (url && (url.endsWith(".glb") || url.endsWith(".gltf"))) {
    const grupo = new THREE.Group();
    grupo.userData.modelo = true;
    carregador.load(url, (gltf) => {
      const modelo = gltf.scene;
      prepararModelo(modelo, gltf.animations, actor.rig === "humano", grupo);
      const caixa = new THREE.Box3().setFromObject(modelo);
      const tamanho = caixa.getSize(new THREE.Vector3());
      modelo.position.sub(caixa.getCenter(new THREE.Vector3()));
      const maior = Math.max(tamanho.x, tamanho.y, tamanho.z) || 1;
      modelo.scale.setScalar(Math.max(actor.w, actor.h) / maior);
      modelo.traverse((filho) => {
        const malhaFilha = filho as THREE.Mesh;
        if (malhaFilha.isMesh) {
          malhaFilha.castShadow = true;
          malhaFilha.receiveShadow = true;
        }
      });
      grupo.add(modelo);
    });
    return grupo;
  }
  const mapa = textura(asset);
  const material = new THREE.MeshStandardMaterial({ color: actor.cor, map: mapa, roughness: 0.72, metalness: 0.04 });
  let geometry: THREE.BufferGeometry;
  if (mapa) geometry = new THREE.PlaneGeometry(actor.w, actor.h);
  else if (actor.forma === "circulo") geometry = new THREE.SphereGeometry(Math.min(actor.w, actor.h) / 2, 20, 14);
  else if (actor.forma === "capsula") geometry = new THREE.CapsuleGeometry(Math.min(actor.w, actor.h) / 2, Math.max(actor.h - actor.w, 0.1), 6, 12);
  else geometry = new THREE.BoxGeometry(actor.w, actor.h, Math.min(actor.w, 28));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.chato = Boolean(mapa);
  mesh.userData.primitivo = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function Stage3D({ jogo, jogar = false }: { jogo: Jogo; jogar?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const jogoRef = useRef(jogo);
  const actorsRef = useRef<Actor[]>(spawn(jogo));
  const faseRef = useRef(faseInicial(jogo));
  const modeRef = useRef<Mode>("edit");
  const [mode, setMode] = useState<Mode>("edit");
  const [hint, setHint] = useState("");
  const [fala, setFala] = useState("");
  const falaRef = useRef("");
  const marcoRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    jogoRef.current = jogo;
    if (modeRef.current === "edit" || jogar) {
      faseRef.current = faseInicial(jogo);
      actorsRef.current = spawn(jogo);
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
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    const efeitos = new THREE.Group();
    scene.add(efeitos);
    const texturas = new Map<string, THREE.SpriteMaterial>();
    const pool: THREE.Sprite[] = [];
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const espelho = new Reflector(new THREE.PlaneGeometry(2400, 2400), { textureWidth: 512, textureHeight: 512, color: 0x8ea0b4, clipBias: 0.003 });
    espelho.rotation.x = -Math.PI / 2;
    espelho.position.y = -1.2;
    scene.add(espelho);
    const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 8000);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    const ambiente = new THREE.HemisphereLight(0xffe1a8, 0x1a242c, 0.55);
    const sol = new THREE.DirectionalLight(0xffe1a8, 1.5);
    sol.castShadow = true;
    scene.add(ambiente, sol);
    const luzGrupo = new THREE.Group();
    scene.add(luzGrupo);
    let luzMarca = "";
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
      const player = actors.find((actor) => actor.papel === "jogador" && !actor.hide);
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
        const passo = stepActors(actors, lado, { x: ix, y: iy, jump: lado && (jump || impulso.pulo), anim: impulso.anim }, current.tela.altura, dt, current.regras, current.fisica, current.mapa, current.genero === "direcao");
        aplicarItens(actors, current.itens ?? [], keys.has("KeyF") || keys.has("KeyJ"), dt);
        for (const marco of current.marcos ?? []) {
          const dentro = player.x < marco.x + marco.largura && player.x + player.w > marco.x && player.y < marco.y + marco.altura && player.y + player.h > marco.y;
          if (dentro) marcoRef.current = { x: marco.x, y: marco.y };
        }
        const seguido = seguirFase(current, faseRef.current, passo);
        if (seguido.actors) {
          faseRef.current = seguido.faseId;
          actorsRef.current = seguido.actors;
        }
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
          setHint(passo.regra ? `${passo.regra} · ${current.vitoria || "Vitória."}` : current.vitoria || "Meta alcançada.");
        }
        if (seguido.fim === "lose") {
          modeRef.current = "lose";
          setMode("lose");
          setHint(passo.regra ? `${passo.regra} · ${current.derrota || passo.entidade}` : current.derrota || "Derrota.");
        }
      }
      const marca = current.entidades.map((entidade) => `${entidade.id}:${entidade.asset}:${entidade.rig}:${entidade.largura}:${entidade.altura}`).join("|");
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
          const mesh = malha(actor);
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
        espelho.visible = reflexo > 0.05;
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
        let material = texturas.get(efeito.tipo);
        if (!material) {
          const textura = new THREE.TextureLoader().load(spriteEfeito(efeito.tipo));
          textura.colorSpace = THREE.SRGBColorSpace;
          material = new THREE.SpriteMaterial({ map: textura, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 });
          texturas.set(efeito.tipo, material);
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
      scene.background = new THREE.Color(current.tela.fundo);
      const width = canvas.clientWidth || 1;
      const height = canvas.clientHeight || 1;
      if (canvas.width !== Math.floor(width * renderer.getPixelRatio())) {
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      controls.dispose();
      renderer.dispose();
      for (const mesh of malhas.values()) soltar(mesh);
      while (gradeGrupo.children.length) {
        const filho = gradeGrupo.children[0];
        gradeGrupo.remove(filho);
        soltar(filho);
      }
    };
  }, []);

  function run(next: boolean) {
    actorsRef.current = spawn(jogo);
    const marco = marcoRef.current;
    const heroi = actorsRef.current.find((actor) => actor.papel === "jogador");
    if (marco && heroi) {
      heroi.x = marco.x;
      heroi.y = marco.y;
    }
    keys.clear();
    if (next && !jogo.entidades.some((entidade) => entidade.papel === "jogador")) {
      setHint("O projeto não tem um jogador.");
      modeRef.current = "edit";
      setMode("edit");
      return;
    }
    modeRef.current = next ? "play" : "edit";
    if (!next) pararMusica();
    setMode(next ? "play" : "edit");
    setHint("");
  }

  const running = mode === "play";
  const side = isSide(jogo);
  return (
    <div className="mcp-stage">
      <canvas ref={canvasRef} />
      <Camada
        jogo={jogo}
        fala={fala}
        onFala={() => {
          falaRef.current = falaRef.current ? `off:${falaRef.current}` : "";
          setFala("");
        }}
      />
      <div className="mcp-stage-ui">
        <p className="mcp-hud">{jogo.titulo || "Sem projeto"} · 3D</p>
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
              {mode === "play" ? "Pausa" : mode === "pause" ? "Continuar" : "De novo"}
            </button>
            {mode === "play" || mode === "pause" ? (
              <button type="button" onClick={() => run(true)}>
                De novo
              </button>
            ) : null}
          </>
        ) : (
          <button type="button" className={running ? "" : "is-primary"} onClick={() => run(mode !== "play")}>
            {running ? <Square /> : <Play />}
            {running ? "Parar" : "Rodar"}
          </button>
        )}
      </div>
      <p className="mcp-hud mcp-hud-foot">{mode === "win" || mode === "lose" ? hint : mode === "pause" ? "Pausado" : running ? (side ? "Manete à esquerda · Pular à direita" : "Manete à esquerda para andar") : "Prévia 3D"}</p>
      {running && <Stick />}
    </div>
  );
}

function Stick() {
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
      aria-label="Mover"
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
