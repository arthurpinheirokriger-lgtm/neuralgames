import { Check, TriangleAlert, X } from "lucide-react";
import { useEffect, useState, type KeyboardEvent } from "react";
import { preencher } from "./origem";
import {
  conferirCodigo,
  type AchadoChamada,
  type AchadoChave,
  type CodigoJogo,
  type EstadoConferencia,
} from "./conferencia";
import { TEXTOS, type Lingua } from "../web/textos";

const CHAVE_LINGUA = "neuralgames.packs.lingua";
const ITENS = ["chave", "chamada"] as const;
type Item = (typeof ITENS)[number];

function IconeEstado({ estado }: { estado: EstadoConferencia }) {
  if (estado === "bloqueia") return <X aria-hidden="true" />;
  if (estado === "aviso") return <TriangleAlert aria-hidden="true" />;
  return <Check aria-hidden="true" />;
}

function Selo({ estado, texto }: { estado: EstadoConferencia; texto: string }) {
  return (
    <span className={`mcp-conferencia-estado is-${estado}`}>
      <IconeEstado estado={estado} />
      <span>{texto}</span>
    </span>
  );
}

export function ConferenciaPainel({
  codigo,
  onMostrarCodigo,
}: {
  codigo: CodigoJogo;
  onMostrarCodigo?: (arquivo: string, linha: number) => void;
}) {
  const resultado = conferirCodigo(codigo);
  const forma = resultado.bloqueia ? "bloqueia" : resultado.chamadas.length > 0 ? "aviso" : "limpo";
  const [lingua, setLingua] = useState<Lingua>("pt");
  const [selecionado, setSelecionado] = useState<Item>(forma === "aviso" ? "chamada" : "chave");
  const t = TEXTOS[lingua].conferencia;

  useEffect(() => {
    try {
      const guardada = localStorage.getItem(CHAVE_LINGUA);
      if (guardada === "en" || guardada === "pt") setLingua(guardada);
    } catch {
      /* segue em português */
    }
  }, []);

  useEffect(() => {
    if (forma === "aviso") setSelecionado("chamada");
    else setSelecionado("chave");
  }, [forma]);

  function escolherLingua(proxima: Lingua) {
    setLingua(proxima);
    try {
      localStorage.setItem(CHAVE_LINGUA, proxima);
    } catch {
      /* navegador sem armazenamento */
    }
  }

  function aoTeclado(event: KeyboardEvent<HTMLButtonElement>, indice: number) {
    let proximo = indice;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") proximo = indice + 1;
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") proximo = indice - 1;
    else if (event.key === "Home") proximo = 0;
    else if (event.key === "End") proximo = ITENS.length - 1;
    else return;
    const item = ITENS[proximo];
    if (!item) return;
    event.preventDefault();
    setSelecionado(item);
    const filhos = event.currentTarget.parentElement?.children;
    const alvo = filhos?.[proximo];
    if (alvo instanceof HTMLElement) alvo.focus();
  }

  function estadoDe(item: Item): EstadoConferencia {
    if (item === "chave") return resultado.chaves.length > 0 ? "bloqueia" : "limpo";
    return resultado.chamadas.length > 0 ? "aviso" : "limpo";
  }

  function contaDe(item: Item): string {
    if (item === "chave") {
      if (resultado.chaves.length === 0) return "";
      return resultado.chaves.length === 1
        ? t.chaveUm
        : preencher(t.chaveVarios, { n: resultado.chaves.length });
    }
    if (resultado.chamadas.length === 0) return "";
    return resultado.chamadas.length === 1
      ? t.chamadaUm
      : preencher(t.chamadaVarios, { n: resultado.chamadas.length });
  }

  const estadoGeral: EstadoConferencia =
    forma === "bloqueia" ? "bloqueia" : forma === "aviso" ? "aviso" : "limpo";
  const resumo = resultado.limpo
    ? t.statusLimpo
    : [
        resultado.chaves.length === 1
          ? t.statusBloqueiaUm
          : resultado.chaves.length > 1
            ? preencher(t.statusBloqueia, { n: resultado.chaves.length })
            : "",
        resultado.chamadas.length === 1
          ? t.statusAvisoUm
          : resultado.chamadas.length > 1
            ? preencher(t.statusAviso, { n: resultado.chamadas.length })
            : "",
      ]
        .filter(Boolean)
        .join(" ");

  return (
    <div className="mcp-conferencia-corpo">
      <div className="mcp-conferencia-topo">
        <h2 id="conferencia-titulo">{t.titulo}</h2>
        <div role="group" aria-label={t.idioma}>
          <button type="button" aria-pressed={lingua === "pt"} onClick={() => escolherLingua("pt")}>
            Português
          </button>
          <button type="button" aria-pressed={lingua === "en"} onClick={() => escolherLingua("en")}>
            English
          </button>
        </div>
      </div>
      <p className="mcp-conferencia-intro">{t.intro}</p>
      <p className="mcp-conferencia-status" role="status" aria-live="polite">
        <Selo estado={estadoGeral} texto={t.estados[estadoGeral]} />
        <span>{resumo}</span>
      </p>
      <div className="mcp-conferencia-coluna">
        <div role="group" aria-label={t.lista} className="mcp-conferencia-lista">
          {ITENS.map((item, indice) => {
            const estado = estadoDe(item);
            const conta = contaDe(item);
            return (
              <button
                key={item}
                type="button"
                className="mcp-conferencia-item"
                aria-pressed={selecionado === item}
                aria-controls="conferencia-detalhe"
                tabIndex={selecionado === item ? 0 : -1}
                onClick={() => setSelecionado(item)}
                onKeyDown={(event) => aoTeclado(event, indice)}
              >
                <span className="mcp-conferencia-nome">
                  {item === "chave" ? t.chave : t.chamada}
                </span>
                <Selo estado={estado} texto={t.estados[estado]} />
                {conta ? <span className="mcp-conferencia-conta">{conta}</span> : null}
              </button>
            );
          })}
        </div>
        <p className="mcp-conferencia-nota">{t.teclas}</p>
        <p className="mcp-conferencia-nota">{t.pista}</p>
      </div>
      <div
        className="mcp-conferencia-detalhe"
        id="conferencia-detalhe"
        aria-labelledby="conferencia-detalhe-titulo"
      >
        {selecionado === "chave" && resultado.chaves.length > 0 ? (
          <DetalheChaves
            titulo={t.chaveTitulo}
            texto={t.chaveTexto}
            linha={t.linha}
            nota={t.mascaraNota}
            mostrar={t.mostrar}
            achados={resultado.chaves}
            onMostrar={onMostrarCodigo}
          />
        ) : selecionado === "chamada" && resultado.chamadas.length > 0 ? (
          <DetalheChamadas
            titulo={t.chamadaTitulo}
            texto={t.chamadaTexto}
            linha={t.linha}
            mostrar={t.mostrar}
            achados={resultado.chamadas}
            onMostrar={onMostrarCodigo}
          />
        ) : resultado.limpo ? (
          <>
            <Selo estado="limpo" texto={t.estados.limpo} />
            <h3 id="conferencia-detalhe-titulo">{t.limpoTitulo}</h3>
            <p>{t.limpoTexto}</p>
          </>
        ) : (
          <>
            <Selo estado="limpo" texto={t.estados.limpo} />
            <h3 id="conferencia-detalhe-titulo">
              {selecionado === "chave" ? t.chaveLimpo : t.chamadaLimpo}
            </h3>
          </>
        )}
      </div>
    </div>
  );
}

function DetalheChaves({
  titulo,
  texto,
  linha,
  nota,
  mostrar,
  achados,
  onMostrar,
}: {
  titulo: string;
  texto: string;
  linha: string;
  nota: string;
  mostrar: string;
  achados: AchadoChave[];
  onMostrar?: (arquivo: string, linha: number) => void;
}) {
  return (
    <>
      <h3 id="conferencia-detalhe-titulo">{titulo}</h3>
      <p>{texto}</p>
      <ul className="mcp-conferencia-achados">
        {achados.map((achado, indice) => (
          <li key={`${achado.arquivo}:${achado.linha}:${achado.prefixo}:${indice}`}>
            <p>
              <span className="mcp-conferencia-arquivo">{achado.arquivo}</span>
              {" · "}
              {preencher(linha, { n: achado.linha })}
            </p>
            <code className="mcp-conferencia-mascara">{achado.mascara}</code>
            <p>{nota}</p>
            <button type="button" onClick={() => onMostrar?.(achado.arquivo, achado.linha)}>
              {mostrar}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function DetalheChamadas({
  titulo,
  texto,
  linha,
  mostrar,
  achados,
  onMostrar,
}: {
  titulo: string;
  texto: string;
  linha: string;
  mostrar: string;
  achados: AchadoChamada[];
  onMostrar?: (arquivo: string, linha: number) => void;
}) {
  return (
    <>
      <h3 id="conferencia-detalhe-titulo">{titulo}</h3>
      <p>{texto}</p>
      <ul className="mcp-conferencia-achados">
        {achados.map((achado, indice) => (
          <li key={`${achado.arquivo}:${achado.linha}:${achado.host}:${indice}`}>
            <p>
              <span className="mcp-conferencia-arquivo">{achado.arquivo}</span>
              {" · "}
              {preencher(linha, { n: achado.linha })}
            </p>
            <code className="mcp-conferencia-mascara">{achado.host}</code>
            <button type="button" onClick={() => onMostrar?.(achado.arquivo, achado.linha)}>
              {mostrar}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
