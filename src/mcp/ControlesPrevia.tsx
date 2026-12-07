import type { RefObject } from "react";
import { useLinguaUi } from "./lingua-ui";
import { normalizarQualidade, QUALIDADES, type Qualidade } from "./previa";
import { TEXTOS } from "../web/textos";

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
  const [lingua] = useLinguaUi();
  const t = TEXTOS[lingua].estudio;
  const rotulos = { baixa: t.baixa, media: t.media, alta: t.alta };
  return (
    <div className="mcp-previa-controles">
      <label>
        {t.qualidade}
        <select
          aria-label={t.qualidadeAria}
          value={qualidade}
          onChange={(event) => onQualidade(normalizarQualidade(event.target.value))}
        >
          {QUALIDADES.map((id) => (
            <option key={id} value={id}>
              {rotulos[id]}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className={pixelArt ? "is-on" : ""} aria-pressed={pixelArt} onClick={() => onPixelArt(!pixelArt)}>
        {t.pixel}
      </button>
      <button type="button" className={fps ? "is-on" : ""} aria-pressed={fps} onClick={() => onFps(!fps)}>
        FPS
      </button>
      <span ref={fpsRef} className="mcp-fps" />
    </div>
  );
}
