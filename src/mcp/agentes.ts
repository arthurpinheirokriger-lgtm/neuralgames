export const EQUIPE = [
  { id: "codigo", nome: "Código", papel: "Começa pelo tick, mas pode mexer em qualquer parte." },
  { id: "design", nome: "Design", papel: "Começa pela luz e pela interface, mas pode mexer em qualquer parte." },
  { id: "mapa", nome: "Mapa", papel: "Começa pelo mapa, mas pode mexer em qualquer parte." },
  { id: "narrativa", nome: "Narrativa", papel: "Começa pelo texto, mas pode mexer em qualquer parte." },
  { id: "teste", nome: "Teste", papel: "Começa pela prova, mas pode mexer em qualquer parte." },
] as const;

export type AgenteId = (typeof EQUIPE)[number]["id"];

export function ehAgente(id: string): id is AgenteId {
  return EQUIPE.some((agente) => agente.id === id);
}
