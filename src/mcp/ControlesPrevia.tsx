import type { RefObject } from "react";
import { normalizarQualidade, QUALIDADES, ROTULO_QUALIDADE, type Qualidade } from "./previa";

export function ControlesPrevia({
  qualidade,
  onQualidade,
  fps,
  onFps,
  pixelArt,
  onPixelArt,
  fpsRef,
}: {
  qualidade: Qualidade;
  onQualidade: (valor: Qualidade) => void;
  fps: boolean;
  onFps: (valor: boolean) => void;
  pixelArt: boolean;
  onPixelArt: (valor: boolean) => void;
  fpsRef: RefObject<HTMLSpanElement | null>;
}) {
  return (
    <div className="mcp-previa-controles">
      <label>
        Qualidade
        <select
          aria-label="Qualidade da prévia"
          value={qualidade}
          onChange={(event) => onQualidade(normalizarQualidade(event.target.value))}
        >
          {QUALIDADES.map((id) => (
            <option key={id} value={id}>
              {ROTULO_QUALIDADE[id]}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className={pixelArt ? "is-on" : ""} aria-pressed={pixelArt} onClick={() => onPixelArt(!pixelArt)}>
        Pixel art
      </button>
      <button type="button" className={fps ? "is-on" : ""} aria-pressed={fps} onClick={() => onFps(!fps)}>
        FPS
      </button>
      <span ref={fpsRef} className="mcp-fps" />
    </div>
  );
}
