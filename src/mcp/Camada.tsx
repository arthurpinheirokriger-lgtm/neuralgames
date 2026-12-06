import { useState } from "react";
import { alternarBotao, botaoApertado } from "./botoes";
import type { Jogo } from "./document";

export function Camada({ jogo, fala, onFala }: { jogo: Jogo; fala: string; onFala: () => void }) {
  const [, atualizar] = useState(0);
  return (
    <div className="mcp-camada">
      {jogo.paineis.map((painel) =>
        painel.tipo === "barra" ? (
          <div key={painel.id} className="mcp-barra" style={{ left: `${painel.x}%`, top: `${painel.y}%` }}>
            <span style={{ width: `${Math.max(0, Math.min(100, (100 * painel.valor) / Math.max(1, painel.maximo)))}%` }} />
            <em>{painel.texto}</em>
          </div>
        ) : painel.tipo === "botao" ? (
          <button
            key={painel.id}
            type="button"
            className={botaoApertado(painel.id) ? "is-on" : ""}
            style={{ left: `${painel.x}%`, top: `${painel.y}%` }}
            onClick={() => {
              alternarBotao(painel.id);
              atualizar((valor) => valor + 1);
            }}
          >
            {painel.texto}
          </button>
        ) : (
          <p
            key={painel.id}
            style={{
              left: `${painel.x}%`,
              top: `max(${painel.y}%, calc(0.5rem + var(--mcp-hud, 0px) + 0.35rem))`,
            }}
          >
            {painel.texto}
          </p>
        ),
      )}
      {fala ? (
        <button type="button" className="mcp-fala" onClick={onFala}>
          {fala}
        </button>
      ) : null}
    </div>
  );
}
