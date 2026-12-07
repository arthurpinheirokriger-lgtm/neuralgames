import { Check, Disc, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { fetchAutenticado } from "./cliente";
import { enderecoLocal } from "./publico";
import { ouvirRepertorio, registrarPecasPack, textoAvisoOuvir } from "./som";
import {
  EVENTOS_SOM,
  acaoDaTecla,
  estadoDoSom,
  idResolvido,
  somTocavel,
  type EstadoSom,
  type EventoSom,
  type OpcaoSom,
} from "./sons";
import { TEXTOS, type Lingua } from "../web/textos";

const CHAVE = "neuralgames.packs.lingua";

function IconeEstado({ estado }: { estado: EstadoSom }) {
  if (estado === "escolhido") return <Check aria-hidden="true" />;
  if (estado === "sem") return <VolumeX aria-hidden="true" />;
  return <Disc aria-hidden="true" />;
}

export function SonsPainel({
  escolhas,
  onEscolha,
}: {
  escolhas: Record<string, string> | undefined;
  onEscolha: (evento: string, id: string) => void;
}) {
  const web = !enderecoLocal();
  const [lingua, setLingua] = useState<Lingua>("pt");
  const [opcoes, setOpcoes] = useState<OpcaoSom[]>([]);
  const [erro, setErro] = useState(false);
  const [aviso, setAviso] = useState("");
  const [aberto, setAberto] = useState<EventoSom | null>(null);
  const [indice, setIndice] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const dialogo = useRef<HTMLDivElement>(null);
  const gatilho = useRef<HTMLButtonElement | null>(null);
  const t = TEXTOS[lingua].sons;

  useEffect(() => {
    try {
      const guardada = localStorage.getItem(CHAVE);
      if (guardada === "en" || guardada === "pt") setLingua(guardada);
    } catch {
      /* segue em português */
    }
  }, []);

  useEffect(() => {
    if (web) return;
    let vivo = true;
    fetchAutenticado("/api/sons")
      .then(async (resposta) => {
        if (!resposta.ok) throw new Error("lista");
        const data = (await resposta.json()) as { opcoes?: OpcaoSom[] };
        if (vivo) setOpcoes(Array.isArray(data.opcoes) ? data.opcoes : []);
      })
      .catch(() => {
        if (vivo) setErro(true);
      });
    return () => {
      vivo = false;
    };
  }, [web]);

  useEffect(() => {
    registrarPecasPack(
      opcoes.map((opcao) => ({ id: opcao.id, arquivo: opcao.arquivo, classe: opcao.classe })),
    );
  }, [opcoes]);

  useEffect(() => {
    if (!aberto) return;
    dialogo.current?.focus();
  }, [aberto]);

  function escolherLingua(proxima: Lingua) {
    setLingua(proxima);
    try {
      localStorage.setItem(CHAVE, proxima);
    } catch {
      /* navegador sem armazenamento */
    }
  }

  function existe(id: string) {
    return somTocavel(id) || opcoes.some((opcao) => opcao.id === id);
  }

  function fechar() {
    const evento = aberto;
    setAberto(null);
    setAviso("");
    requestAnimationFrame(() => {
      (gatilho.current ?? document.getElementById(evento ? `escolher-${evento}` : ""))?.focus();
    });
  }

  function abrir(evento: EventoSom, botao: HTMLButtonElement) {
    gatilho.current = botao;
    setIndice(0);
    setAviso("");
    setAberto(evento);
  }

  async function confirmar(opcao: OpcaoSom) {
    if (!aberto || ocupado) return;
    setOcupado(true);
    setAviso("");
    try {
      const resposta = await fetchAutenticado("/api/sons", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: opcao.id }),
      });
      const data = (await resposta.json()) as { mensagem?: string };
      if (!resposta.ok) {
        setAviso(data.mensagem || t.creditoFalha);
        return;
      }
      onEscolha(aberto, opcao.id);
      setAviso(t.credito);
      setAberto(null);
      requestAnimationFrame(() => gatilho.current?.focus());
    } catch {
      setAviso(t.creditoFalha);
    } finally {
      setOcupado(false);
    }
  }

  async function ouvir(id: string) {
    const resultado = await ouvirRepertorio(id);
    setAviso(textoAvisoOuvir(resultado, t));
  }

  function teclas(event: KeyboardEvent<HTMLDivElement>) {
    const acao = acaoDaTecla(event.key, indice, opcoes.length);
    if (acao.tipo === "ignorar") return;
    const alvo = event.target instanceof HTMLElement ? event.target.tagName : "";
    if (alvo === "BUTTON" && (acao.tipo === "ouvir" || acao.tipo === "confirmar")) return;
    event.preventDefault();
    event.stopPropagation();
    if (acao.tipo === "fechar") fechar();
    if (acao.tipo === "mover") setIndice(acao.indice);
    if (acao.tipo === "ouvir" && opcoes[indice]) void ouvir(opcoes[indice].id);
    if (acao.tipo === "confirmar" && opcoes[indice]) void confirmar(opcoes[indice]);
  }

  const eventoAberto = EVENTOS_SOM.find((evento) => evento.id === aberto);

  return (
    <div className="mcp-sons-corpo">
      <div className="mcp-sons-topo">
        <h2 id="sons-titulo">{t.titulo}</h2>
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
      <p>{web ? t.publico : t.intro}</p>
      <p className="mcp-empty">{t.teclas}</p>
      {erro && !web ? <p role="alert">{t.erro}</p> : null}
      {aviso && !eventoAberto ? (
        <p role="status" aria-live="polite">
          {aviso}
        </p>
      ) : null}
      <ul className="mcp-sons-lista">
        {EVENTOS_SOM.map((evento) => {
          const escolha = escolhas?.[evento.id];
          const estado = estadoDoSom(evento.id, escolha, existe);
          const atual = idResolvido(evento.id, escolhas);
          const rotulo = t[estado];
          return (
            <li key={evento.id} className="mcp-sons-evento">
              <div>
                <strong>{t.eventos[evento.id]}</strong>
                <p>
                  <code>{evento.id}</code>
                </p>
                <p>
                  {t.atual}: <code>{atual}</code>
                </p>
                <p className={`mcp-som-estado is-${estado}`}>
                  <IconeEstado estado={estado} />
                  <span>{rotulo}</span>
                </p>
              </div>
              <div className="mcp-sons-acoes">
                <button
                  type="button"
                  className="mcp-alvo"
                  aria-label={`${t.ouvir} ${t.eventos[evento.id]}`}
                  onClick={() => void ouvir(atual)}
                >
                  {t.ouvir}
                </button>
                <button
                  type="button"
                  className="mcp-alvo"
                  id={`escolher-${evento.id}`}
                  aria-haspopup="dialog"
                  aria-label={`${t.escolher} ${t.eventos[evento.id]}`}
                  onClick={(event) => abrir(evento.id, event.currentTarget)}
                >
                  {t.escolher}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {eventoAberto ? (
        <div className="mcp-sons-dialogo">
          <div
            ref={dialogo}
            role="dialog"
            aria-modal="true"
            aria-labelledby="sons-dialogo-titulo"
            className="mcp-sons-folha"
            tabIndex={-1}
            onKeyDown={teclas}
          >
            <h3 id="sons-dialogo-titulo">
              {t.escolher} · {t.eventos[eventoAberto.id]}
            </h3>
            <p className="mcp-empty">{t.teclas}</p>
            {aviso ? (
              <p role="status" aria-live="polite">
                {aviso}
              </p>
            ) : null}
            <button
              type="button"
              className="mcp-alvo"
              onClick={() => {
                onEscolha(eventoAberto.id, "");
                fechar();
              }}
            >
              {t.padrao}
            </button>
            {opcoes.length === 0 ? <p className="mcp-empty">{t.vazio}</p> : null}
            <ul role="listbox" aria-label={t.titulo} className="mcp-sons-opcoes">
              {opcoes.map((opcao, i) => (
                <li
                  key={opcao.id}
                  id={`som-op-${i}`}
                  role="option"
                  aria-selected={i === indice}
                  className={i === indice ? "mcp-sons-opcao is-ativa" : "mcp-sons-opcao"}
                >
                  <div>
                    <strong>{opcao.nome}</strong>
                    <p>
                      <code>{opcao.id}</code>
                      {" · "}
                      {opcao.cor === "verde" ? t.verde : t.amarela}
                      {" · "}
                      {opcao.packNome}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="mcp-alvo"
                    aria-label={`${t.ouvir} ${opcao.nome}`}
                    onClick={() => {
                      setIndice(i);
                      void ouvir(opcao.id);
                    }}
                  >
                    {t.ouvir}
                  </button>
                  <button
                    type="button"
                    className="mcp-alvo is-primary"
                    disabled={ocupado}
                    aria-label={`${t.confirmar} ${opcao.nome}`}
                    onClick={() => {
                      setIndice(i);
                      void confirmar(opcao);
                    }}
                  >
                    {t.confirmar}
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="mcp-alvo" onClick={fechar}>
              {t.fechar}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
