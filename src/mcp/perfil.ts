export type Perfil = {
  andaMs: number;
  paradoMs: number;
  bobParado: number;
  bobAnda: number;
  coyote: number;
};

export const PERFIL_PADRAO: Perfil = {
  andaMs: 180,
  paradoMs: 420,
  bobParado: 2.4,
  bobAnda: 1.6,
  coyote: 0.11,
};

let perfil: Perfil = { ...PERFIL_PADRAO };

function faixa(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function perfilAtual(): Perfil {
  return perfil;
}

export function definirPerfil(parcial: Partial<Perfil>) {
  perfil = {
    andaMs: faixa(parcial.andaMs ?? perfil.andaMs, 140, 280),
    paradoMs: faixa(parcial.paradoMs ?? perfil.paradoMs, 280, 640),
    bobParado: faixa(parcial.bobParado ?? perfil.bobParado, 0.6, 4),
    bobAnda: faixa(parcial.bobAnda ?? perfil.bobAnda, 0.4, 3),
    coyote: faixa(parcial.coyote ?? perfil.coyote, 0.06, 0.2),
  };
}

export function restaurarPerfil() {
  perfil = { ...PERFIL_PADRAO };
}
