import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Jogo } from "./document";
import {
  acaoDoPainel,
  acaoQuadro,
  pecasDa,
  preencher,
  quadroDaProva,
  segundosTexto,
  textoResumo,
  vistaPainel,
  type EstadoPlay,
} from "./playtest";
import { TEXTOS, type Lingua } from "../web/textos";

const CHAVE = "neuralgames.packs.lingua";

export type CamadasPlay = { caminho: boolean; falha: boolean; colisoes: boolean };

type Props = {
  jogo: Jogo;
  estado: EstadoPlay;
  vista3d: boolean;
  camadas: CamadasPlay;
  onCamadas: (camadas: CamadasPlay) => void;
  onScrub: (quadro: number, tocando: boolean) => void;
  onProvar: () => void;
  onDeixar: () => string | null;
  onTestar: () => void;
  onRecusar: () => void;
  onGuardar: () => void;
  onSalvar: () => void;
  onDesfazer: () => void;
  onLingua: (lingua: Lingua) => void;
};

export function PlayTestPainel({
  jogo,
  estado,
  vista3d,
  camadas,
  onCamadas,
  onScrub,
  onProvar,
  onDeixar,
  onTestar,
  onRecusar,
  onGuardar,
  onSalvar,
  onDesfazer,
  onLingua,
}: Props) {
  const [lingua, setLingua] = useState<Lingua>("pt");
  const [quadro, setQuadro] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [aviso, setAviso] = useState("");
  const quadroRef = useRef(0);
  const scrubRef = useRef(onScrub);
  const linguaAviso = useRef(onLingua);
  scrubRef.current = onScrub;
  linguaAviso.current = onLingua;
  const t = TEXTOS[lingua].play;
  const vista = vistaPainel(estado, t, lingua, jogo);
  const mostrada = vista.mostrada;
  const fim = quadroDaProva(mostrada);

  useEffect(() => {
    try {
      const guardada = localStorage.getItem(CHAVE);
      if (guardada === "en" || guardada === "pt") {
        setLingua(guardada);
        linguaAviso.current(guardada);
      }
    } catch {
      /* segue em português */
    }
  }, []);

  useEffect(() => {
    const proximo = quadroDaProva(estado.fase === "copia" ? estado.copia : estado.prova);
    quadroRef.current = proximo;
    setQuadro(proximo);
    setTocando(false);
    scrubRef.current(proximo, false);
  }, [estado.fase, estado.prova, estado.copia]);

  useEffect(() => {
    if (!tocando) return;
    const limite = quadroDaProva(mostrada);
    const id = window.setInterval(() => {
      const proximo = Math.min(limite, quadroRef.current + 3);
      quadroRef.current = proximo;
      setQuadro(proximo);
      const segue = proximo < limite;
      scrubRef.current(proximo, segue);
      if (!segue) setTocando(false);
    }, 50);
    return () => window.clearInterval(id);
  }, [tocando, mostrada]);

  function escolherLingua(proxima: Lingua) {
    setLingua(proxima);
    onLingua(proxima);
    try {
      localStorage.setItem(CHAVE, proxima);
    } catch {
      /* navegador sem armazenamento */
    }
  }

  function publicar(proximo: number, toca: boolean) {
    const limitado = Math.max(0, Math.min(fim, proximo));
    quadroRef.current = limitado;
    setQuadro(limitado);
    setTocando(toca);
    onScrub(limitado, toca);
  }

  function verDeNovo() {
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduzido) publicar(fim, false);
    else publicar(0, true);
  }

  async function copiar(texto: string, confirmacao = t.copiado) {
    try {
      await navigator.clipboard.writeText(texto);
      setAviso(confirmacao);
    } catch {
      setAviso(texto);
    }
  }

  function copiarPedido(linha: string) {
    void copiar(preencher(t.semProposta, { linha }), t.pedidoCopiado);
  }

  function aoTrilho(event: KeyboardEvent<HTMLInputElement>) {
    const acao = acaoQuadro(quadro, fim, event.key, event.shiftKey, mostrada?.falha?.frame ?? null);
    if (acao.tipo === "ignorar") return;
    event.preventDefault();
    if (acao.tipo === "alternar") {
      const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduzido) publicar(fim, false);
      else publicar(tocando ? quadro : quadro >= fim ? 0 : quadro, !tocando);
      return;
    }
    publicar(acao.quadro, false);
  }

  function aoPainel(event: KeyboardEvent<HTMLElement>) {
    if (acaoDoPainel(estado.fase, event.key) !== "recusar") return;
    event.preventDefault();
    onRecusar();
  }

  const segundosAgora = segundosTexto(quadro / 60, lingua);
  const segundosTotal = segundosTexto(estado.segundosPedidos, lingua);
  const valorTexto =
    lingua === "pt" ? `${segundosAgora} segundo de ${estado.segundosPedidos}` : `${segundosAgora} seconds of ${estado.segundosPedidos}`;
  const relogio = preencher(tocando ? t.segue : t.parou, { t: segundosAgora, total: segundosTotal });
  const ultimo = estado.historico[estado.historico.length - 1];
  const historico = ultimo
    ? preencher(estado.historico.length === 1 ? t.historicoUm : t.historico, {
        n: estado.historico.length,
        resultado: t.nomes[ultimo.resultado],
        t: segundosTexto(ultimo.segundos, lingua),
      })
    : "";
  const proposta = estado.proposta;
  const mostraProposta = (estado.fase === "proposta" || estado.fase === "copia") && proposta;
  const copiaPassou = estado.fase === "copia" && estado.copia?.resultado === "vitoria";

  return (
    <section className="mcp-playtest" aria-label={preencher(t.linha, { s: estado.segundosPedidos })} onKeyDown={aoPainel}>
      <p className="mcp-playtest-live" role="status" aria-live="polite">
        {vista.anuncio}
      </p>
      <div className="mcp-playtest-topo">
        {vista.pilula ? (
          <p className={`mcp-playtest-pilula is-${vista.tom}`}>
            <span aria-hidden="true">{vista.icone}</span>
            <span>{vista.pilula}</span>
          </p>
        ) : null}
        <p className="mcp-playtest-linha">{preencher(t.linha, { s: estado.segundosPedidos })}</p>
        <div role="group" aria-label={t.idioma}>
          <button type="button" aria-pressed={lingua === "pt"} onClick={() => escolherLingua("pt")}>
            Português
          </button>
          <button type="button" aria-pressed={lingua === "en"} onClick={() => escolherLingua("en")}>
            English
          </button>
        </div>
      </div>

      {mostrada ? (
        <div className="mcp-playtest-trilho" dir="ltr">
          <div className="mcp-playtest-transporte">
            <button type="button" onClick={() => (tocando ? publicar(quadro, false) : verDeNovo())}>
              {tocando ? t.pausar : t.tocar}
            </button>
            <span className="mcp-playtest-quadros">
              <button type="button" onClick={() => publicar(quadro - 1, false)}>
                {t.quadroAnterior}
              </button>
              <button type="button" onClick={() => publicar(quadro + 1, false)}>
                {t.quadroProximo}
              </button>
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(1, fim)}
            step={1}
            value={Math.min(quadro, Math.max(1, fim))}
            aria-valuetext={valorTexto}
            aria-label={preencher(t.linha, { s: estado.segundosPedidos })}
            onChange={(event) => publicar(Number(event.target.value), false)}
            onKeyDown={aoTrilho}
          />
          <p className="mcp-playtest-relogio">{relogio}</p>
          <p className="mcp-note">{t.atalhosTrilho}</p>
        </div>
      ) : null}

      <div className="mcp-playtest-camadas" role="group" aria-label={t.camadas}>
        <button type="button" aria-pressed={camadas.caminho} onClick={() => onCamadas({ ...camadas, caminho: !camadas.caminho })}>
          {t.caminho}
        </button>
        <button type="button" aria-pressed={camadas.falha} onClick={() => onCamadas({ ...camadas, falha: !camadas.falha })}>
          {t.onde}
        </button>
        <button type="button" aria-pressed={camadas.colisoes} onClick={() => onCamadas({ ...camadas, colisoes: !camadas.colisoes })}>
          {t.colisoes}
        </button>
      </div>

      <div className="mcp-playtest-cartao">
        <h2>{vista.titulo}</h2>
        <p>{vista.corpo}</p>
        {estado.fase === "rodando" ? <div className="mcp-playtest-barra" /> : null}
        {vista3d ? <p className="mcp-note">{t.so3d}</p> : null}
        {mostrada ? (
          <dl className="mcp-playtest-fatos">
            <div>
              <dt>{t.fatosResultado}</dt>
              <dd>{t.nomes[mostrada.resultado]}</dd>
            </div>
            <div>
              <dt>{t.fatosQuando}</dt>
              <dd>{segundosTexto(mostrada.segundos, lingua)} s</dd>
            </div>
            <div>
              <dt>{t.fatosQuem}</dt>
              <dd>{mostrada.entidade}</dd>
            </div>
            <div>
              <dt>{t.fatosTocou}</dt>
              <dd>{mostrada.tocou.length ? mostrada.tocou.join(", ") : t.tocouNada}</dd>
            </div>
          </dl>
        ) : null}
        {mostrada ? (
          <details>
            <summary>{t.detalhe}</summary>
            <p dir="ltr">{mostrada.texto}</p>
            <button type="button" onClick={() => void copiar(mostrada.texto)}>
              {t.copiarLinha}
            </button>
          </details>
        ) : null}
        {vista.causa ? (
          <p>
            <strong>{t.causaRotulo}</strong> {vista.causa}
          </p>
        ) : null}

        {mostraProposta && proposta ? (
          <div className="mcp-playtest-proposta">
            <h3>{t.propostaRotulo}</h3>
            <ol>
              <li>{t.passoTeste}</li>
              <li>{t.passoDecide}</li>
            </ol>
            <p>{textoResumo(proposta.mudancas.length, pecasDa(proposta), t)}</p>
            <p>{t.tracejado}</p>
            <p>{t.nadaMuda}</p>
            <div className="mcp-playtest-tabela">
              <table>
                <caption>{t.propostaRotulo}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t.tabelaPeca}</th>
                    <th scope="col">{t.tabelaAntes}</th>
                    <th scope="col">{t.tabelaDepois}</th>
                  </tr>
                </thead>
                <tbody>
                  {proposta.mudancas.map((mudanca, indice) => (
                    <tr key={`${mudanca.id}-${mudanca.campo}-${indice}`}>
                      <th scope="row">
                        {mudanca.id} · {mudanca.campo}
                        {mudanca.novo ? ` · ${t.novo}` : ""}
                        <small>{mudanca.ferramenta}</small>
                      </th>
                      <td className="mcp-playtest-antes">
                        <s>{mudanca.antes}</s>
                      </td>
                      <td className="mcp-playtest-depois">{mudanca.depois}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        <div className="mcp-playtest-acoes">
          {estado.fase === "vazio" || estado.fase === "erro" ? (
            <button type="button" className="is-primary" onClick={onProvar}>
              {t.provar}
            </button>
          ) : null}
          {estado.fase === "resultado" && estado.prova && estado.prova.resultado !== "vitoria" && estado.proposta && estado.proposta.mudancas.length > 0 ? (
            <button type="button" className="is-primary" onClick={() => onDeixar()}>
              {t.verConserto}
            </button>
          ) : null}
          {estado.fase === "resultado" && estado.prova && estado.prova.resultado !== "vitoria" && !(estado.proposta && estado.proposta.mudancas.length > 0) ? (
            <button
              type="button"
              className="is-primary"
              onClick={() => {
                const linha = onDeixar();
                if (linha !== null) copiarPedido(linha);
              }}
            >
              {t.consertar}
            </button>
          ) : null}
          {estado.fase === "proposta" ? (
            <button type="button" className="is-primary" onClick={onTestar}>
              {t.testar}
            </button>
          ) : null}
          {copiaPassou ? (
            <button type="button" className="is-primary" onClick={onGuardar}>
              {t.porNoJogo}
            </button>
          ) : null}
          {estado.fase === "resultado" && estado.prova?.resultado === "vitoria" ? (
            <button type="button" className="is-primary" onClick={onSalvar}>
              {t.salvar}
            </button>
          ) : null}
          {estado.fase === "proposta" || estado.fase === "copia" ? (
            <button type="button" onClick={onRecusar}>
              {t.recusar}
            </button>
          ) : null}
          {estado.fase === "proposta" || (estado.fase === "copia" && !copiaPassou) ? (
            <button type="button" onClick={() => copiarPedido(mostrada?.texto ?? "")}>
              {t.outraIdeia}
            </button>
          ) : null}
          {mostrada ? (
            <>
              <button type="button" onClick={onProvar}>
                {t.provarDeNovo}
              </button>
              <button type="button" onClick={verDeNovo}>
                {t.verDeNovo}
              </button>
              <button type="button" onClick={() => void copiar(mostrada.texto)}>
                {t.copiarIA}
              </button>
            </>
          ) : null}
          {estado.veioDeConserto && estado.fase !== "rodando" && estado.fase !== "proposta" ? (
            <button type="button" onClick={onDesfazer}>
              {t.desfazerConserto}
            </button>
          ) : null}
        </div>
        {estado.fase === "resultado" && estado.prova && estado.prova.resultado !== "vitoria" && !(estado.proposta && estado.proposta.mudancas.length > 0) ? (
          <p className="mcp-note">{t.consertarAviso}</p>
        ) : null}
        {estado.fase === "proposta" ? <p className="mcp-note">{t.atalhosProposta}</p> : null}
        {historico ? <p className="mcp-note">{historico}</p> : null}
        <p className={aviso ? "mcp-note" : "mcp-playtest-aviso"} role="status" aria-live="polite">
          {aviso}
        </p>
      </div>
    </section>
  );
}
