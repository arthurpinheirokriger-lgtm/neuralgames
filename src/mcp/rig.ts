import * as THREE from "three";
import type { Clipe } from "./document";

type Graus = { x: number; y: number; z: number };

const ALIAS: Record<string, string[]> = {
  quadril: ["quadril", "hips"],
  tronco: ["tronco", "torso"],
  cabeca: ["cabeca", "head"],
  "braco-e": ["braco-e", "arm-left", "armleft"],
  "braco-d": ["braco-d", "arm-right", "armright"],
  "perna-e": ["perna-e", "leg-left", "legleft"],
  "perna-d": ["perna-d", "leg-right", "legright"],
};

export const OSSOS = Object.keys(ALIAS);

const POR_ESTADO: Record<string, string[]> = {
  parado: ["idle", "static"],
  anda: ["walk", "sprint"],
  pula: ["jump"],
  cai: ["fall"],
};

export function nomeCanonico(nome: string): string | null {
  const chave = nome.toLowerCase().replace(/[_\s]/g, "-");
  for (const [osso, aliases] of Object.entries(ALIAS)) {
    if (aliases.some((alias) => chave === alias)) return osso;
  }
  return null;
}

export function poseBase(estado: string, segundos: number, velocidade = 160): Record<string, Graus> {
  const fator = Math.max(0.35, Math.min(1.6, velocidade / 160));
  const s = Math.sin(segundos * 3.4 * fator);
  const pose: Record<string, Graus> = {};
  for (const osso of OSSOS) pose[osso] = { x: 0, y: 0, z: 0 };
  if (estado === "anda") {
    pose["braco-e"] = { x: s * 40, y: 0, z: 0 };
    pose["braco-d"] = { x: -s * 40, y: 0, z: 0 };
    pose["perna-e"] = { x: -s * 45, y: 0, z: 0 };
    pose["perna-d"] = { x: s * 45, y: 0, z: 0 };
  } else if (estado === "pula") {
    pose["perna-e"] = { x: -50, y: 0, z: 0 };
    pose["perna-d"] = { x: -50, y: 0, z: 0 };
    pose["braco-e"] = { x: -70, y: 0, z: 0 };
    pose["braco-d"] = { x: -70, y: 0, z: 0 };
  } else if (estado === "cai") {
    pose["braco-e"] = { x: 30, y: 0, z: -25 };
    pose["braco-d"] = { x: 30, y: 0, z: 25 };
    pose["perna-e"] = { x: 18, y: 0, z: 0 };
    pose["perna-d"] = { x: 18, y: 0, z: 0 };
  } else if (estado === "parado") {
    pose.tronco = { x: Math.sin(segundos * 1.6) * 3, y: 0, z: 0 };
  }
  return pose;
}

export function poseDoClipe(clipe: Clipe, segundos: number): Record<string, Graus> {
  const duracao = Math.max(0.05, clipe.duracao);
  const t = clipe.loop ? segundos % duracao : Math.min(segundos, duracao);
  const quadros = clipe.quadros.slice().sort((a, b) => a.t - b.t);
  let indice = 0;
  while (indice < quadros.length - 1 && quadros[indice + 1].t < t) indice += 1;
  const a = quadros[indice];
  const b = quadros[Math.min(indice + 1, quadros.length - 1)];
  const k = a === b ? 0 : Math.max(0, Math.min(1, (t - a.t) / Math.max(0.0001, b.t - a.t)));
  const nomes = new Set([...a.poses, ...b.poses].map((pose) => pose.osso));
  const pose: Record<string, Graus> = {};
  for (const nome of nomes) {
    const pa = a.poses.find((item) => item.osso === nome) ?? { osso: nome, x: 0, y: 0, z: 0 };
    const pb = b.poses.find((item) => item.osso === nome) ?? pa;
    pose[nome] = { x: pa.x + (pb.x - pa.x) * k, y: pa.y + (pb.y - pa.y) * k, z: pa.z + (pb.z - pa.z) * k };
  }
  return pose;
}

function aplicarPose(raiz: THREE.Object3D, pose: Record<string, Graus>) {
  raiz.traverse((objeto) => {
    const osso = nomeCanonico(objeto.name);
    const graus = osso ? pose[osso] : undefined;
    if (!graus) return;
    objeto.rotation.set(THREE.MathUtils.degToRad(graus.x), THREE.MathUtils.degToRad(graus.y), THREE.MathUtils.degToRad(graus.z));
  });
}

function girarRodas(raiz: THREE.Object3D, estado: string, dt: number, fator: number) {
  if (estado !== "anda") return;
  raiz.traverse((objeto) => {
    if (!objeto.name.toLowerCase().includes("wheel")) return;
    objeto.rotation.x += dt * 4 * fator;
  });
}

function vestirHumano(mesh: THREE.Mesh): THREE.SkinnedMesh | null {
  const geometry = mesh.geometry.clone();
  const posicao = geometry.attributes.position;
  if (!posicao || posicao.count < 4 || posicao.count > 20000) return null;
  geometry.computeBoundingBox();
  const caixa = geometry.boundingBox;
  if (!caixa) return null;
  const tamanho = caixa.getSize(new THREE.Vector3());
  const centro = caixa.getCenter(new THREE.Vector3());
  const osso = (nome: string, x: number, y: number, z: number) => {
    const bone = new THREE.Bone();
    bone.name = nome;
    bone.position.set(x, y, z);
    return bone;
  };
  const raiz = new THREE.Bone();
  raiz.name = "raiz";
  const quadril = osso("quadril", centro.x, caixa.min.y + tamanho.y * 0.48, centro.z);
  const tronco = osso("tronco", 0, tamanho.y * 0.18, 0);
  const cabeca = osso("cabeca", 0, tamanho.y * 0.16, 0);
  const bracoE = osso("braco-e", -tamanho.x * 0.32, tamanho.y * 0.02, 0);
  const bracoD = osso("braco-d", tamanho.x * 0.32, tamanho.y * 0.02, 0);
  const pernaE = osso("perna-e", -tamanho.x * 0.14, -tamanho.y * 0.24, 0);
  const pernaD = osso("perna-d", tamanho.x * 0.14, -tamanho.y * 0.24, 0);
  raiz.add(quadril);
  quadril.add(tronco, pernaE, pernaD);
  tronco.add(cabeca, bracoE, bracoD);
  const material = Array.isArray(mesh.material) ? mesh.material : mesh.material;
  const skinned = new THREE.SkinnedMesh(geometry, material);
  skinned.name = mesh.name;
  skinned.position.copy(mesh.position);
  skinned.quaternion.copy(mesh.quaternion);
  skinned.scale.copy(mesh.scale);
  skinned.castShadow = true;
  skinned.receiveShadow = true;
  skinned.add(raiz);
  skinned.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton([raiz, quadril, tronco, cabeca, bracoE, bracoD, pernaE, pernaD]);
  const influencias = skeleton.bones.map((bone) => new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld));
  const indices = new Uint16Array(posicao.count * 4);
  const pesos = new Float32Array(posicao.count * 4);
  const ponto = new THREE.Vector3();
  for (let i = 0; i < posicao.count; i++) {
    ponto.fromBufferAttribute(posicao, i);
    const ordem = influencias
      .map((lugar, indice) => ({ indice, distancia: lugar.distanceTo(ponto) }))
      .sort((a, b) => a.distancia - b.distancia)
      .slice(0, 2);
    const inverso = ordem.map((item) => 1 / Math.max(0.001, item.distancia));
    const soma = inverso.reduce((acc, valor) => acc + valor, 0);
    indices[i * 4] = ordem[0].indice;
    pesos[i * 4] = inverso[0] / soma;
    if (ordem[1]) {
      indices[i * 4 + 1] = ordem[1].indice;
      pesos[i * 4 + 1] = inverso[1] / soma;
    }
  }
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(pesos, 4));
  skinned.bind(skeleton);
  return skinned;
}

function vestirCena(modelo: THREE.Object3D) {
  const alvos: THREE.Mesh[] = [];
  modelo.traverse((objeto) => {
    const mesh = objeto as THREE.Mesh;
    if (mesh.isMesh && !(mesh as THREE.SkinnedMesh).isSkinnedMesh) alvos.push(mesh);
  });
  for (const mesh of alvos) {
    const vestido = vestirHumano(mesh);
    if (!vestido || !mesh.parent) continue;
    mesh.parent.add(vestido);
    mesh.parent.remove(mesh);
  }
}

export function prepararModelo(modelo: THREE.Object3D, animacoes: THREE.AnimationClip[], humano: boolean, grupo: THREE.Group) {
  let temPartes = false;
  modelo.traverse((objeto) => {
    if (nomeCanonico(objeto.name)) temPartes = true;
  });
  if (humano && animacoes.length === 0 && !temPartes) {
    vestirCena(modelo);
    grupo.userData.rigHumano = true;
  }
  grupo.userData.temPartes = temPartes;
  if (animacoes.length) {
    const mixer = new THREE.AnimationMixer(modelo);
    const acoes: Record<string, THREE.AnimationAction> = {};
    for (const clipe of animacoes) acoes[clipe.name] = mixer.clipAction(clipe, modelo);
    grupo.userData.mixer = mixer;
    grupo.userData.acoes = acoes;
  }
  grupo.userData.animavel = Boolean(animacoes.length || temPartes || grupo.userData.rigHumano);
}

export function tocarRig(raiz: THREE.Object3D, estado: string, clipes: Clipe[], segundos: number, dt: number, velocidade = 160) {
  const fator = Math.max(0.35, Math.min(1.6, velocidade / 160));
  const clipe = clipes.find((item) => item.estado === estado);
  const mixer = raiz.userData.mixer as THREE.AnimationMixer | undefined;
  const acoes = raiz.userData.acoes as Record<string, THREE.AnimationAction> | undefined;
  if (clipe) {
    if (acoes) for (const acao of Object.values(acoes)) acao.stop();
    aplicarPose(raiz, poseDoClipe(clipe, segundos * fator));
  } else if (mixer && acoes && Object.keys(acoes).length) {
    const nomes = POR_ESTADO[estado] ?? [estado];
    const nome = nomes.find((item) => acoes[item]);
    if (nome && raiz.userData.clipeAtual !== nome) {
      for (const acao of Object.values(acoes)) acao.fadeOut(0.12);
      acoes[nome].reset().fadeIn(0.12).play();
      raiz.userData.clipeAtual = nome;
    }
    mixer.update(dt * fator);
  } else if (raiz.userData.temPartes || raiz.userData.rigHumano) {
    aplicarPose(raiz, poseBase(estado, segundos, velocidade));
  }
  girarRodas(raiz, estado, dt, fator);
}
