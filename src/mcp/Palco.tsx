import type { Jogo } from "./document";
import { Stage } from "./Stage";
import { Stage3D } from "./Stage3D";

export function Palco({ jogo }: { jogo: Jogo }) {
  return jogo.dimensao === "3d" ? <Stage3D jogo={jogo} jogar /> : <Stage jogo={jogo} jogar />;
}
