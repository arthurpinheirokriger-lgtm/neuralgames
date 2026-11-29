import { useEffect, useRef } from "react";
import { TEXTOS, type Lingua } from "./textos";

type Peca = { x: number; y: number; w: number; h: number; cor: string };

const CENAS: Peca[][] = [
  [
    { x: 0.08, y: 0.62, w: 0.28, h: 0.08, cor: "#3a4460" },
    { x: 0.18, y: 0.42, w: 0.08, h: 0.12, cor: "#4ade80" },
    { x: 0.42, y: 0.55, w: 0.22, h: 0.08, cor: "#3a4460" },
    { x: 0.48, y: 0.46, w: 0.04, h: 0.06, cor: "#fbbf24" },
    { x: 0.56, y: 0.46, w: 0.04, h: 0.06, cor: "#fbbf24" },
    { x: 0.7, y: 0.38, w: 0.2, h: 0.08, cor: "#3a4460" },
    { x: 0.78, y: 0.22, w: 0.06, h: 0.12, cor: "#f87171" },
  ],
  [
    { x: 0.06, y: 0.7, w: 0.4, h: 0.08, cor: "#3a4460" },
    { x: 0.22, y: 0.5, w: 0.07, h: 0.1, cor: "#5ad1ff" },
    { x: 0.5, y: 0.58, w: 0.16, h: 0.08, cor: "#3a4460" },
    { x: 0.55, y: 0.46, w: 0.05, h: 0.08, cor: "#f472b6" },
    { x: 0.72, y: 0.4, w: 0.18, h: 0.08, cor: "#3a4460" },
  ],
  [
    { x: 0.1, y: 0.66, w: 0.18, h: 0.08, cor: "#3a4460" },
    { x: 0.16, y: 0.52, w: 0.05, h: 0.08, cor: "#fb923c" },
    { x: 0.36, y: 0.48, w: 0.22, h: 0.08, cor: "#3a4460" },
    { x: 0.4, y: 0.36, w: 0.04, h: 0.06, cor: "#4ade80" },
    { x: 0.48, y: 0.36, w: 0.04, h: 0.06, cor: "#4ade80" },
    { x: 0.66, y: 0.6, w: 0.2, h: 0.08, cor: "#3a4460" },
    { x: 0.74, y: 0.46, w: 0.05, h: 0.1, cor: "#8b7cff" },
  ],
  [
    { x: 0.08, y: 0.72, w: 0.5, h: 0.08, cor: "#2f6d4f" },
    { x: 0.2, y: 0.56, w: 0.06, h: 0.08, cor: "#fbbf24" },
    { x: 0.34, y: 0.44, w: 0.18, h: 0.08, cor: "#3a4460" },
    { x: 0.4, y: 0.32, w: 0.04, h: 0.06, cor: "#5ad1ff" },
    { x: 0.62, y: 0.5, w: 0.22, h: 0.08, cor: "#3a4460" },
    { x: 0.74, y: 0.34, w: 0.06, h: 0.12, cor: "#f87171" },
  ],
];

function desenhar(canvas: HTMLCanvasElement, cena: number, andar: number) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const ratio = window.devicePixelRatio || 1;
  const largura = canvas.clientWidth;
  const altura = canvas.clientHeight;
  canvas.width = Math.max(1, Math.floor(largura * ratio));
  canvas.height = Math.max(1, Math.floor(altura * ratio));
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.fillStyle = "#0b0d12";
  ctx.fillRect(0, 0, largura, altura);
  ctx.strokeStyle = "#1c2433";
  ctx.lineWidth = 1;
  const passo = 24;
  for (let x = 0; x <= largura; x += passo) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, altura);
    ctx.stroke();
  }
  for (let y = 0; y <= altura; y += passo) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(largura, y);
    ctx.stroke();
  }
  for (const peca of CENAS[cena] ?? CENAS[0]) {
    ctx.fillStyle = peca.cor;
    ctx.fillRect(peca.x * largura, peca.y * altura, peca.w * largura, peca.h * altura);
  }
  const ciclo = (Math.sin(andar) + 1) / 2;
  const x = (0.12 + ciclo * 0.62) * largura;
  const y = (0.28 + Math.abs(Math.sin(andar * 2)) * 0.08) * altura;
  ctx.fillStyle = "#eceef4";
  ctx.fillRect(x, y, Math.max(12, largura * 0.035), Math.max(16, altura * 0.08));
}

export function Palco({
  lingua,
  exemplo,
  jogando,
  aoJogar,
}: {
  lingua: Lingua;
  exemplo: number;
  jogando: boolean;
  aoJogar: () => void;
}) {
  const t = TEXTOS[lingua];
  const ref = useRef<HTMLCanvasElement>(null);
  const andar = useRef(0);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let vivo = true;
    let quadro = 0;
    const pintar = () => {
      if (!vivo) return;
      desenhar(canvas, exemplo, jogando ? andar.current : 0);
    };
    pintar();
    if (!jogando) {
      const aoRedimensionar = () => pintar();
      window.addEventListener("resize", aoRedimensionar);
      return () => {
        vivo = false;
        window.removeEventListener("resize", aoRedimensionar);
      };
    }
    const passo = (agora: number) => {
      andar.current = agora / 700;
      pintar();
      quadro = window.requestAnimationFrame(passo);
    };
    quadro = window.requestAnimationFrame(passo);
    return () => {
      vivo = false;
      window.cancelAnimationFrame(quadro);
    };
  }, [exemplo, jogando]);

  const nome = `${t.exemplo} ${exemplo + 1}`;
  return (
    <div className="play-stage" id="palco">
      <canvas ref={ref} className="play-stage__canvas" role="img" aria-label={`${t.previa} ${nome}`} />
      <div className="play-stage__bar">
        <p className="palco-rotulo">
          {nome} · {t.previa}
        </p>
        <button type="button" className="btn btn--primary" aria-pressed={jogando} onClick={aoJogar}>
          {jogando ? t.pausar : t.jogar}
        </button>
      </div>
    </div>
  );
}
