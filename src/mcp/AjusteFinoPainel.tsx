import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type KeyboardEvent,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  GRUPOS,
  acaoDoAjuste,
  aplicar,
  comValor,
  confirmarHistorico,
  desfazer,
  formatarValor,
  iguais,
  limitesDo,
  passoTecla,
  rotuloArco,
  textoFaixa,
  voltarCampo,
  voltarIa,
  type ArcoPrevia,
  type Campo,
  type SessaoAjuste,
} from "./ajustes";
import type { Jogo } from "./document";
import { TEXTOS, type Lingua } from "../web/textos";

const CHAVE = "neuralgames.packs.lingua";

function copiaDe(lingua: Lingua) {
  return TEXTOS[lingua].ajuste;
}

export function AjusteFino({
  jogo,
  sessao,
  onSessao,
  onSalvar,
  lado,
  mostrarArco,
  onArco,
  children,
}: {
  jogo: Jogo;
  sessao: SessaoAjuste;
  onSessao: Dispatch<SetStateAction<SessaoAjuste>>;
  onSalvar: () => void;
  lado: boolean;
  mostrarArco: boolean;
  onArco: (arco: ArcoPrevia | null) => void;
  children: ReactNode;
}) {
  const [lingua, setLingua] = useState<Lingua>("pt");
  const [foco, setFoco] = useState(false);
  const foto = useRef<SessaoAjuste["vivo"] | null>(null);
  const onArcoRef = useRef(onArco);
  onArcoRef.current = onArco;
  const t = copiaDe(lingua);
  const celula = jogo.mapa.celula || 32;
  const resumo = textoFaixa(sessao, t);

  useEffect(() => {
    try {
      const guardada = localStorage.getItem(CHAVE);
      if (guardada === "en" || guardada === "pt") setLingua(guardada);
    } catch {
      /* segue em português */
    }
  }, []);

  useEffect(() => {
    if (!foco || !mostrarArco) {
      onArcoRef.current(null);
      return;
    }
    const sentido = aplicar(jogo, sessao.vivo);
    onArcoRef.current({
      pulo: sentido.fisica.pulo,
      gravidade: sentido.fisica.gravidade,
      andar: sentido.andar,
      rotulo: rotuloArco(sessao.vivo.alturaPulo, copiaDe(lingua), lingua),
    });
  }, [foco, mostrarArco, lingua, jogo, sessao.vivo]);

  useEffect(() => () => onArcoRef.current(null), []);

  function escolherLingua(proxima: Lingua) {
    setLingua(proxima);
    try {
      localStorage.setItem(CHAVE, proxima);
    } catch {
      /* navegador sem armazenamento */
    }
  }

  function lembrar() {
    onSessao((atual) => {
      if (!foto.current) foto.current = atual.vivo;
      return atual;
    });
  }

  function confirmar() {
    const antes = foto.current;
    foto.current = null;
    if (!antes) return;
    onSessao((atual) => confirmarHistorico(atual, antes));
  }

  function aoTeclado(event: KeyboardEvent<HTMLElement>, campo?: Campo) {
    const acao = acaoDoAjuste(event);
    if (acao.tipo === "ignorar") return;
    if (acao.tipo === "desfazer") {
      event.preventDefault();
      event.stopPropagation();
      foto.current = null;
      onSessao((atual) => desfazer(atual));
      return;
    }
    if (!campo) return;
    if (acao.tipo === "ia") {
      event.preventDefault();
      event.stopPropagation();
      foto.current = null;
      onSessao((atual) => voltarCampo(atual, campo, celula));
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const leitura = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
    onSessao((atual) => {
      if (!foto.current) foto.current = atual.vivo;
      const proximo = passoTecla(
        atual.vivo[campo],
        campo,
        acao.direcao,
        acao.maior,
        atual.vivo,
        celula,
        leitura,
      );
      return comValor(atual, campo, proximo, celula, false);
    });
  }

  function mudar(campo: Campo, direcao: -1 | 1) {
    onSessao((atual) => {
      const proximo = passoTecla(atual.vivo[campo], campo, direcao, false, atual.vivo, celula, 1);
      if (proximo === atual.vivo[campo]) return atual;
      return {
        ...atual,
        vivo: { ...atual.vivo, [campo]: proximo },
        historico: [...atual.historico, atual.vivo].slice(-40),
      };
    });
  }

  return (
    <div className="mcp-previa-corpo">
      <div className="mcp-previa-coluna">
        {children}
        <div className="mcp-ajuste-faixa" onKeyDown={(event) => aoTeclado(event)}>
          <div role="status" aria-live="polite">
            <strong>{resumo.titulo}</strong>
            {resumo.detalhe ? <p>{resumo.detalhe}</p> : null}
          </div>
          <button
            type="button"
            onClick={() => onSessao((atual) => desfazer(atual))}
            disabled={!sessao.historico.length}
          >
            {t.desfazer} ({t.atalho})
          </button>
        </div>
      </div>
      <aside
        className="mcp-ajuste"
        aria-labelledby="ajuste-titulo"
        onKeyDown={(event) => aoTeclado(event)}
      >
        <div className="mcp-ajuste-topo">
          <h2 id="ajuste-titulo">{t.titulo}</h2>
          <div role="group" aria-label={t.idioma}>
            <button
              type="button"
              className="mcp-alvo"
              aria-pressed={lingua === "pt"}
              onClick={() => escolherLingua("pt")}
            >
              Português
            </button>
            <button
              type="button"
              className="mcp-alvo"
              aria-pressed={lingua === "en"}
              onClick={() => escolherLingua("en")}
            >
              English
            </button>
          </div>
        </div>
        <p>{t.intro}</p>
        {GRUPOS.map((grupo) => (
          <section
            key={grupo.id}
            className="mcp-ajuste-grupo"
            aria-labelledby={`ajuste-grupo-${grupo.id}`}
          >
            <h3 id={`ajuste-grupo-${grupo.id}`}>{t.grupos[grupo.id]}</h3>
            {grupo.id === "personagem" && !lado ? <p className="mcp-note">{t.notaLado}</p> : null}
            {grupo.campos.map((campo) => {
              const nome = t.campos[campo];
              const nomeAcessivel = t.frases[campo];
              const texto = formatarValor(campo, sessao.vivo[campo], t, lingua);
              const faixa = limitesDo(campo, sessao.vivo, celula);
              const id = `ajuste-${campo}`;
              return (
                <div
                  key={campo}
                  className="mcp-ajuste-linha"
                  onKeyDown={(event) => aoTeclado(event, campo)}
                  onKeyUp={confirmar}
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget)) confirmar();
                    if (
                      campo === "alturaPulo" &&
                      !event.currentTarget.contains(event.relatedTarget)
                    )
                      setFoco(false);
                  }}
                  onFocus={() => {
                    if (campo === "alturaPulo") setFoco(true);
                  }}
                >
                  <div className="mcp-ajuste-meta">
                    <label htmlFor={id}>{nome}</label>
                    <span id={`${id}-valor`}>{texto}</span>
                  </div>
                  <div className="mcp-ajuste-controles">
                    <input
                      id={id}
                      type="range"
                      min={faixa.min}
                      max={faixa.max}
                      step={faixa.passo}
                      value={Math.min(faixa.max, Math.max(faixa.min, sessao.vivo[campo]))}
                      aria-label={nomeAcessivel}
                      aria-valuetext={texto}
                      aria-describedby={campo === "danoToque" ? "ajuste-dano-nota" : undefined}
                      onPointerDown={lembrar}
                      onPointerUp={confirmar}
                      onChange={(event) => {
                        const valor = Number(event.target.value);
                        onSessao((atual) => {
                          if (!foto.current) foto.current = atual.vivo;
                          return comValor(atual, campo, valor, celula, false);
                        });
                      }}
                    />
                    <button
                      type="button"
                      className="mcp-ajuste-passo"
                      tabIndex={-1}
                      aria-label={`${t.menos} ${nomeAcessivel}`}
                      onClick={() => mudar(campo, -1)}
                    >
                      −
                    </button>
                    <button
                      type="button"
                      className="mcp-ajuste-passo"
                      tabIndex={-1}
                      aria-label={`${t.mais} ${nomeAcessivel}`}
                      onClick={() => mudar(campo, 1)}
                    >
                      +
                    </button>
                  </div>
                  {campo === "danoToque" ? (
                    <p id="ajuste-dano-nota" className="mcp-note">
                      {t.danoNota}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </section>
        ))}
        <p className="mcp-note">{t.teclas}</p>
        <div className="mcp-ajuste-acoes">
          <button type="button" className="is-primary" onClick={onSalvar} disabled={resumo.n === 0}>
            {t.salvar}
          </button>
          <button
            type="button"
            onClick={() => onSessao((atual) => voltarIa(atual))}
            disabled={iguais(sessao.vivo, sessao.arquivo.ia)}
          >
            {t.voltar}
          </button>
        </div>
      </aside>
    </div>
  );
}
