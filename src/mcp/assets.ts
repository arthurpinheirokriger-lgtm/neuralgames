import type { Papel } from "./document";
import { ARQUIVOS } from "./catalog";
import { perfilAtual } from "./perfil";

export const APELIDOS: Record<string, string> = {
  jogador: "pessoa/player_stand",
  heroina: "pessoa/female_stand",
  aventureiro: "pessoa/adventurer_stand",
  soldado: "pessoa/soldier_stand",
  zumbi: "pessoa/zombie_stand",
  slime: "novo/slime_normal_rest",
  abelha: "novo/bee_rest",
  sapo: "novo/frog_idle",
  grama: "redux/grassmid",
  terra: "redux/grasscenter",
  pedra: "redux/stonemid",
  areia: "redux/sandmid",
  caixa: "novo/block_planks",
  tijolo: "novo/brick_brown",
  espinho: "novo/block_spikes",
  moeda: "novo/coin_gold",
  chave: "redux/keyyellow",
  estrela: "redux/star",
  gema: "redux/gemyellow",
  bandeira: "redux/flagred1",
  porta: "novo/door_closed",
  arbusto: "novo/bush",
  cacto: "novo/cactus",
  arvore: "natureza/tree_default",
  rocha: "natureza/rock_largea",
  casa: "cidade/building_type_a",
  carro: "carro/sedan",
  maca: "comida/apple",
  lanche: "comida/burger",
  fantasma: "cemiterio/character_ghost",
  heroi3d: "plataforma/character_oobi",
  bloco: "plataforma/block_grass",
  foguete: "espaco/rocket_basea",
};

const PADRAO: Record<Papel, string> = {
  jogador: "pessoa/player_stand",
  inimigo: "novo/slime_normal_rest",
  item: "novo/coin_gold",
  meta: "redux/flagred1",
  cenario: "redux/grassmid",
  obstaculo: "novo/brick_brown",
  decoracao: "novo/bush",
  npc: "pessoa/adventurer_idle",
};

export function resolverAsset(nome: string): string | null {
  const key = nome.trim().toLowerCase();
  if (!key) return "";
  if (key === "nenhum") return "nenhum";
  const id = APELIDOS[key] ?? key;
  return ARQUIVOS[id] ? id : null;
}

export function assetVisivel(asset: string, papel: Papel): string {
  if (asset === "nenhum") return "";
  const resolvido = asset ? resolverAsset(asset) : null;
  if (resolvido && resolvido !== "nenhum" && ARQUIVOS[resolvido]) return resolvido;
  if (asset && ARQUIVOS[asset]) return asset;
  return PADRAO[papel] ?? "";
}

export function quadro(id: string, estado: string, now: number, velocidade = 160): string {
  if (!id || !ARQUIVOS[id]) return id;
  const perfil = perfilAtual();
  const fator = Math.max(0.5, Math.min(1.4, velocidade / 160));
  const intervalo = estado === "anda" ? perfil.andaMs / fator : perfil.paradoMs;
  const alt = Math.floor(now / intervalo) % 2;
  const trocar = (de: RegExp, para: string) => id.replace(de, para);
  const candidatos =
    estado === "anda"
      ? [trocar(/_stand$/, alt ? "_walk2" : "_walk1"), trocar(/_idle$/, alt ? "_walk2" : "_walk1"), trocar(/_rest$/, alt ? "_walk_b" : "_walk_a")]
      : estado === "sobe"
        ? [trocar(/_stand$/, alt ? "_climb2" : "_climb1"), trocar(/_idle$/, alt ? "_climb2" : "_climb1")]
        : estado === "ferido"
          ? [trocar(/_stand$/, "_hurt"), trocar(/_idle$/, "_hurt"), trocar(/_rest$/, "_hurt")]
          : estado === "pula"
        ? [trocar(/_stand$/, "_jump"), trocar(/_idle$/, "_jump"), trocar(/_rest$/, "_jump")]
        : estado === "cai"
          ? [trocar(/_stand$/, "_fall"), trocar(/_idle$/, "_jump"), trocar(/_rest$/, "_jump")]
          : [trocar(/_stand$/, alt ? "_idle" : "_stand"), trocar(/_idle$/, alt ? "_stand" : "_idle")];
  for (const item of candidatos) if (item !== id && ARQUIVOS[item]) return item;
  return id;
}

export function arquivoAsset(id: string): string | null {
  return ARQUIVOS[id] ? `/assets/cc0/${ARQUIVOS[id]}` : null;
}

export function ehModelo(id: string): boolean {
  const arquivo = ARQUIVOS[id] ?? "";
  return arquivo.endsWith(".glb") || arquivo.endsWith(".gltf");
}

const CATEGORIAS = ["pessoa", "novo", "redux", "natureza", "cidade", "comercial", "ruas", "carro", "corrida", "barco", "bloco", "comida", "cemiterio", "plataforma", "espaco"];

export function listarAssets(busca: string, limite: number): string {
  const q = busca.trim().toLowerCase();
  const ids = Object.keys(ARQUIVOS);
  const total = ids.length;
  const teto = Math.max(1, Math.min(8, limite || 8));
  if (APELIDOS[q]) return `atalho ${q}=${APELIDOS[q]}`;
  if (!q) {
    const packs = CATEGORIAS.filter((pack) => ids.some((id) => id.startsWith(`${pack}/`)))
      .map((pack) => `${pack} ${ids.filter((id) => id.startsWith(`${pack}/`)).length}`)
      .join(", ");
    const atalhos = Object.keys(APELIDOS).slice(0, 10).join(" ");
    return `${total} assets. categorias: ${packs}. atalhos: ${atalhos}. busca uma categoria`;
  }
  const pack = CATEGORIAS.find((item) => item === q);
  const hits = pack ? ids.filter((id) => id.startsWith(`${pack}/`)) : ids.filter((id) => id.includes(q));
  if (!hits.length) return `nenhum asset com "${q}". categorias: ${CATEGORIAS.join(" ")}`;
  const resto = hits.length > teto ? ` +${hits.length - teto}` : "";
  return `${hits.length} em ${q}: ${hits.slice(0, teto).join(" ")}${resto}`;
}
