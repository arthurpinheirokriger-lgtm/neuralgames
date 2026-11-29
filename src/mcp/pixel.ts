import type { Jogo } from "./document";

const TINTA: Record<string, string> = {
  k: "#171c21",
  w: "#e6edf3",
  r: "#c24545",
  g: "#3d9a4a",
  b: "#3d6ec2",
  y: "#e4c15a",
  o: "#e48a3a",
  p: "#8a4ec2",
  n: "#8a5a32",
  c: "#3db8c2",
  e: "#8b9aab",
  s: "#e0b090",
  m: "#2f6d4f",
};

export function corPixel(letra: string): string | null {
  if (letra === "." || letra === " ") return null;
  return TINTA[letra] ?? null;
}

export function limparGrade(grade: string[]): string[] {
  return grade
    .map((linha) =>
      linha
        .toLowerCase()
        .replace(/[^kwrgbyopncesm. ]/g, ".")
        .slice(0, 32),
    )
    .filter((linha) => linha.length > 0)
    .slice(0, 32);
}

export function acharPixel(jogo: Jogo, asset: string) {
  const id = asset.replace(/^pixel\//, "");
  return (jogo.pixels ?? []).find((pixel) => pixel.id === asset || pixel.id === id) ?? null;
}
