import { Copy, Send, Server, Trash2, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { sanitizeJogo, validateJogo, type Dimensao, type Jogo, type MarcaPrevia } from "./document";
import { propostaJaNoJogo } from "./marcas";
import { EXAMPLES } from "./examples";
import { handleRpc, jogoFromResult, type RpcResponse } from "./rpc";
import { resolveTool, TOOLS } from "./schema";
import { PlayTestPainel, type CamadasPlay } from "./PlayTestPainel";
import {
  aposGuardar,
  abrirProposta,
  aplicarProposta,
  comecarTeste,
  deixarConsertar,
  estadoInicial,
  provaDoTexto,
  receberCopia,
  receberProva,
  recusarProposta,
  testarCopia,
  textoMarcador,
  vistaPainel,
  type EstadoPlay,
  type Proposta,
  type ProvaVista,
  type Sobreposicao,
} from "./playtest";
import { applyTool } from "./apply";
import { EQUIPE } from "./agentes";
import { isSide, leitura } from "./sim";
import { AjusteFino } from "./AjusteFinoPainel";
import { abrirSessao, aplicar, reconciliar, salvarPadrao, type ArcoPrevia } from "./ajustes";
import { Stage } from "./Stage";
import { Stage3D } from "./Stage3D";
import { MARE, PATIO } from "./prontos";
import { definirPerfil, perfilAtual } from "./perfil";
import { melhorarMotor } from "./melhoria";
import { fetchAutenticado } from "./cliente";
import { guardarAviso, textoConfirmacao } from "./biblioteca-local";
import { guardarJogo, responderNoNavegador } from "./navegador";
import { enderecoLocal } from "./publico";
import { AVISO_RODAR_ID, blocoDoBotao, notaAposRodar, situacaoDoBotao } from "./aviso-agentes";
import { leituraDoStatus, type LeituraIa } from "./erros-agentes";
import { PacksPainel } from "./PacksPainel";
import { OrigemPainel } from "./OrigemPainel";
import { ConferenciaPainel } from "./ConferenciaPainel";
import { linguaDoArquivo } from "./conferencia";
import { SonsPainel } from "./SonsPainel";
import { mensagemDaResposta } from "./fim";
import { useLinguaUi } from "./lingua-ui";
import { TEXTOS } from "../web/textos";
import { TEXTOS_EQUIPE } from "../web/textos-estudio";
import { aplicarRegistros, dataLocal, registrarImportado } from "./origem";
import { comEscolha } from "./sons";
import { definirEscolhasSom } from "./som";

const KEY = "lume.mcp.documento.v1";
const PERFIL_KEY = "neuralgames.perfil.v1";

type Tab = "ver" | "codigo" | "ia" | "packs" | "origem" | "conferencia" | "sons";
type Lingua = "javascript" | "python" | "cpp";

type LogLine = { id: string; ok: boolean; title: string; body: string };

const INTRO: LogLine = {
  id: "intro",
  ok: true,
  title: "NeuralGames",
  body: TEXTOS.pt.estudio.introMesa,
};

function pretty(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

function ehProva(nome: unknown): boolean {
  if (typeof nome !== "string") return false;
  const canon = resolveTool(nome);
  return canon === "play_test" || canon === "motor.provar";
}

function segundosPedidos(params: Record<string, unknown>): number {
  const args = params.arguments;
  if (!args || typeof args !== "object" || Array.isArray(args)) return 6;
  const valor = (args as Record<string, unknown>).segundos;
  return typeof valor === "number" && Number.isFinite(valor) ? valor : 6;
}

function extraPlay(result: unknown, text: string): { prova: ProvaVista | null; proposta: Proposta | null } {
  const structured =
    result && typeof result === "object"
      ? (result as { structuredContent?: { prova?: ProvaVista; proposta?: Proposta } }).structuredContent
      : undefined;
  const prova = structured?.prova && typeof structured.prova.texto === "string" ? structured.prova : provaDoTexto(text);
  const proposta = structured?.proposta && Array.isArray(structured.proposta.mudancas) ? structured.proposta : null;
  return { prova, proposta };
}

export function Console() {
  const web = !enderecoLocal();
  const [tab, setTab] = useState<Tab>("ver");
  const [lingua, setLingua] = useState<Lingua>("javascript");
  const [terminal, setTerminal] = useState(TEXTOS.pt.estudio.terminal);
  const terminalPadrao = useRef(true);
  const [jogo, setJogo] = useState<Jogo>(MARE);
  const [sessao, setSessao] = useState(() => abrirSessao(MARE));
  const [arco, setArco] = useState<ArcoPrevia | null>(null);
  const [vista, setVista] = useState<Dimensao>(jogo.dimensao);
  const [past, setPast] = useState<Jogo[]>([]);
  const [tool, setTool] = useState("jogo.definir");
  const [argsText, setArgsText] = useState(pretty(TOOLS[0].modelo));
  const [log, setLog] = useState<LogLine[]>([INTRO]);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [pedido, setPedido] = useState(TEXTOS.pt.estudio.pedidoInicial);
  const pedidoTocado = useRef(false);
  const [equipe, setEquipe] = useState<string[]>(EQUIPE.map((agente) => agente.id));
  const [relatos, setRelatos] = useState<
    Array<{ id: string; nome: string; ok: boolean; texto: string }>
  >([]);
  const [note, setNote] = useState("");
  const [conectada, setConectada] = useState<boolean | null>(null);
  const [leituraStatus, setLeituraStatus] = useState<LeituraIa>("pendente");
  const [seq, setSeq] = useState(1);
  const fonteRef = useRef<HTMLTextAreaElement>(null);
  const [focoCodigo, setFocoCodigo] = useState<{ linha: number; seq: number } | null>(null);
  const [play, setPlay] = useState<EstadoPlay>(estadoInicial);
  const [camadas, setCamadas] = useState<CamadasPlay>({ caminho: true, falha: true, colisoes: false });
  const [quadroTeste, setQuadroTeste] = useState(0);
  const [linguaUi, escolherLingua] = useLinguaUi();
  const frases = TEXTOS[linguaUi].estudio;
  const frasesNota = { ...frases, ...TEXTOS_EQUIPE[linguaUi] };
  const frasesRef = useRef(frasesNota);
  frasesRef.current = frasesNota;
  const linguaRef = useRef(linguaUi);
  linguaRef.current = linguaUi;

  useEffect(() => {
    if (web) return;
    let ativo = true;
    void fetchAutenticado("/api/agentes", { cache: "no-store" })
      .then(async (resposta) => {
        if (!ativo) return;
        let corpo: { conectada?: unknown } | null = null;
        if (resposta.ok) corpo = (await resposta.json()) as { conectada?: unknown };
        const lido = leituraDoStatus(resposta.ok ? { ok: true, conectada: corpo?.conectada } : { ok: false });
        if (!ativo) return;
        setConectada(lido.conectada);
        setLeituraStatus(lido.leitura);
      })
      .catch(() => {
        if (!ativo) return;
        const lido = leituraDoStatus(null);
        setConectada(lido.conectada);
        setLeituraStatus(lido.leitura);
      });
    return () => {
      ativo = false;
    };
  }, [web]);

  useEffect(() => {
    setLog((atual) => atual.map((linha) => (linha.id === "intro" ? { ...linha, body: frases.introMesa } : linha)));
    if (terminalPadrao.current) setTerminal(frases.terminal);
    if (!pedidoTocado.current) setPedido(frases.pedidoInicial);
  }, [frases]);

  useEffect(() => {
    try {
      const guardado = localStorage.getItem(PERFIL_KEY);
      if (guardado) {
        const parcial = JSON.parse(guardado) as Partial<ReturnType<typeof perfilAtual>>;
        if (parcial && typeof parcial === "object") definirPerfil(parcial);
      }
    } catch {
      /* perfil antigo */
    }
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = sanitizeJogo(JSON.parse(raw));
        if (saved && saved.entidades.length) {
          setJogo(saved);
          setSessao(abrirSessao(saved));
        }
      }
    } catch {
      /* documento antigo */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(jogo));
    } catch {
      /* cota */
    }
  }, [jogo, ready]);

  useEffect(() => {
    setVista(jogo.dimensao);
  }, [jogo.dimensao]);

  useEffect(() => {
    if (!focoCodigo || tab !== "codigo") return;
    const el = fonteRef.current;
    if (!el) return;
    const texto = el.value;
    let inicio = 0;
    let atual = 1;
    while (atual < focoCodigo.linha) {
      const quebra = texto.indexOf("\n", inicio);
      if (quebra < 0) return;
      inicio = quebra + 1;
      atual += 1;
    }
    const fimQuebra = texto.indexOf("\n", inicio);
    el.focus();
    el.setSelectionRange(inicio, fimQuebra < 0 ? texto.length : fimQuebra);
    const altura = Number.parseFloat(getComputedStyle(el).lineHeight);
    if (Number.isFinite(altura)) el.scrollTop = Math.max(0, (focoCodigo.linha - 3) * altura);
  }, [focoCodigo, tab]);

  const issues = validateJogo(jogo);
  const sentido = aplicar(jogo, sessao.vivo);
  const copiaPlay = TEXTOS[linguaUi].play;
  const mostrada = play.fase === "copia" && play.copia ? play.copia : play.prova;
  const vistaPlay = vistaPainel(play, copiaPlay, linguaUi, jogo);
  const testePalco: Sobreposicao | null =
    vista === "2d" && mostrada
      ? {
          trilha: mostrada.trilha,
          quadro: quadroTeste,
          falha: mostrada.falha,
          meta: mostrada.meta,
          rotuloFalha: textoMarcador(mostrada, jogo, copiaPlay, linguaUi),
          caminho: camadas.caminho,
          onde: camadas.falha,
          colisoes: camadas.colisoes,
          contornos: play.fase === "proposta" || play.fase === "copia" ? (play.proposta?.contornos ?? []) : [],
          vitoria: mostrada.resultado === "vitoria",
        }
      : null;
  const rotuloPalco = mostrada ? `${jogo.titulo || copiaPlay.vazioTitulo}. ${vistaPlay.anuncio}` : "";

  function escolherSom(evento: string, id: string) {
    const proximo = comEscolha(jogo, evento, id);
    definirEscolhasSom(proximo.som.eventos);
    remember(proximo);
  }

  function remember(next: Jogo) {
    setSessao((atual) => reconciliar(atual, jogo, next));
    setPast((stack) => [...stack, jogo].slice(-25));
    setJogo(next);
  }

  function undo() {
    const prev = past[past.length - 1];
    if (!prev) return;
    setPast((stack) => stack.slice(0, -1));
    setSessao((atual) => reconciliar(atual, jogo, prev));
    setJogo(prev);
    setPlay(estadoInicial());
  }

  function gravarMarcas(marcas: MarcaPrevia[], historico: boolean) {
    setJogo((atual) => ({ ...atual, marcas }));
    if (historico) setPast((stack) => [...stack, jogo].slice(-25));
  }

  function aprovarMarca(proposta: Proposta) {
    if (propostaJaNoJogo(jogo, proposta)) return;
    const aplicado = aplicarProposta(jogo, proposta, applyTool);
    if (!aplicado.ok) {
      setNote(aplicado.text);
      return;
    }
    remember({ ...aplicado.jogo, marcas: jogo.marcas });
  }

  function refazerMarca(proposta: Proposta): { ok: boolean; resultado: string } {
    const saida = testarCopia(jogo, proposta, play.segundosPedidos || 6, jogo.faseAtual, applyTool);
    if (!saida.ok || !saida.prova) {
      setPlay((atual) => receberProva(atual, { ok: false, text: saida.text, prova: null, proposta: null }));
      return { ok: false, resultado: "" };
    }
    const prova = saida.prova;
    setPlay((atual) => receberCopia(abrirProposta(atual, proposta), prova));
    return { ok: true, resultado: prova.resultado };
  }

  function provarAgora() {
    void post("tools/call", { name: "play_test", arguments: { segundos: play.segundosPedidos || 6 }, jogo });
  }

  function deixarConserto(): string | null {
    const passo = deixarConsertar(play);
    setPlay(passo.estado);
    return passo.copiar;
  }

  function testarConserto() {
    if (!play.proposta) return;
    const saida = testarCopia(jogo, play.proposta, play.segundosPedidos || 6, "", applyTool);
    const provaCopia = saida.prova;
    if (!saida.ok || !provaCopia) {
      setPlay((atual) => receberProva(atual, { ok: false, text: saida.text, prova: null, proposta: null }));
      return;
    }
    setPlay((atual) => receberCopia(atual, provaCopia));
  }

  function guardarConserto() {
    if (!play.proposta) return;
    const aplicado = aplicarProposta(jogo, play.proposta, applyTool);
    if (!aplicado.ok) {
      setPlay((atual) => receberProva(atual, { ok: false, text: aplicado.text, prova: null, proposta: null }));
      return;
    }
    remember(aplicado.jogo);
    const segundos = play.segundosPedidos || 6;
    setPlay((atual) => aposGuardar(atual));
    void post("tools/call", { name: "play_test", arguments: { segundos }, jogo: aplicado.jogo });
  }

  function salvarProjeto() {
    void post("tools/call", { name: "projeto.salvar", arguments: { nome: jogo.titulo }, jogo });
  }

  function salvarAjuste() {
    const resultado = salvarPadrao(jogo, sessao);
    setPast((stack) => [...stack, jogo].slice(-25));
    setJogo(resultado.jogo);
    setSessao(resultado.sessao);
  }

  async function rodarCodigo() {
    if (web) {
      terminalPadrao.current = false;
      setTerminal(frasesRef.current.codigoDesligado);
      return;
    }
    setBusy(true);
    try {
      const response = await fetchAutenticado("/api/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ linguagem: lingua, fonte: jogo.codigo?.[lingua] ?? "" }),
      });
      const data = (await response.json()) as { text?: string };
      terminalPadrao.current = false;
      setTerminal(data.text || frasesRef.current.semSaida);
    } catch {
      terminalPadrao.current = false;
      setTerminal(frasesRef.current.terminalMudo);
    } finally {
      setBusy(false);
    }
  }

  function pickTool(name: string) {
    const found = TOOLS.find((item) => item.name === name);
    if (!found) return;
    setTool(found.name);
    setArgsText(pretty(found.modelo));
    setTab("ia");
  }

  function pushLog(ok: boolean, title: string, body: string) {
    setLog((lines) => [...lines, { id: `${Date.now()}`, ok, title, body }].slice(-30));
  }

  function anotarProva(result: unknown, text: string, ok: boolean) {
    const extra = extraPlay(result, text);
    setPlay((atual) => receberProva(atual, { ok, text, prova: extra.prova, proposta: extra.proposta }));
  }

  async function post(method: string, params: Record<string, unknown>) {
    const id = seq;
    setSeq(id + 1);
    const envelope = { jsonrpc: "2.0", id, method, params };
    const testando = method === "tools/call" && ehProva(params.name);
    if (testando) setPlay((atual) => comecarTeste(atual, segundosPedidos(params)));
    setBusy(true);
    try {
      if (web) {
        const local = responderNoNavegador(envelope);
        const one = Array.isArray(local) ? local[0] : local;
        if (one?.error) {
          pushLog(false, method, one.error.message);
          if (testando) anotarProva(null, one.error.message, false);
          return;
        }
        const next = jogoFromResult(one?.result);
        if (next && !testando) remember(next);
        const result = one?.result as
          { content?: Array<{ text?: string }>; isError?: boolean } | undefined;
        const text = result?.content?.[0]?.text ?? "";
        if (testando) anotarProva(one?.result, text, !result?.isError);
        pushLog(!result?.isError, `${method} #${id}`, text || pretty(one?.result).slice(0, 1200));
        return;
      }
      const response = await fetchAutenticado("/api/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(envelope),
      });
      const payload = (await response.json()) as RpcResponse & { erro?: string };
      if (!response.ok || payload.error) {
        const mensagem = mensagemDaResposta(response.status, payload, frasesRef.current);
        pushLog(false, method, mensagem);
        if (testando) anotarProva(null, mensagem, false);
        return;
      }
      const next = jogoFromResult(payload.result);
      if (next && !testando) remember(next);
      const result = payload.result as
        { content?: Array<{ text?: string }>; isError?: boolean } | undefined;
      const text = result?.content?.[0]?.text ?? "";
      if (testando) anotarProva(payload.result, text, !result?.isError);
      const shown = text || pretty(payload.result).slice(0, 1200);
      pushLog(!result?.isError, `${method} #${id}`, shown);
    } catch {
      const local = handleRpc(envelope);
      const one = Array.isArray(local) ? local[0] : local;
      const mensagem = one.error?.message ?? frasesRef.current.semResposta;
      pushLog(false, method, mensagem);
      if (testando) anotarProva(null, mensagem, false);
    } finally {
      setBusy(false);
    }
  }

  async function sendCall() {
    let args: unknown;
    try {
      args = JSON.parse(argsText) as unknown;
    } catch {
      pushLog(false, tool, frasesRef.current.jsonInvalido);
      setTab("ia");
      return;
    }
    if (!args || typeof args !== "object" || Array.isArray(args)) {
      pushLog(false, tool, frasesRef.current.argsObjeto);
      return;
    }
    await post("tools/call", { name: tool, arguments: args, jogo });
  }

  async function rodarEquipe() {
    if (web) {
      setNote(frasesRef.current.notaEquipeWeb);
      return;
    }
    if (!pedido.trim() || !equipe.length) {
      setNote(frasesRef.current.pedidoVazio);
      return;
    }
    setBusy(true);
    setRelatos(
      EQUIPE.filter((agente) => equipe.includes(agente.id)).map((agente) => ({
        id: agente.id,
        nome: agente.nome,
        ok: true,
        texto: frasesRef.current.trabalhando,
      })),
    );
    try {
      const resposta = await fetchAutenticado("/api/agentes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pedido, agentes: equipe, jogo }),
      });
      const data = (await resposta.json()) as {
        ok?: boolean;
        texto?: string;
        erro?: string;
        codigo?: string;
        jogo?: unknown;
        agentes?: Array<{ id: string; nome: string; ok: boolean; texto: string }>;
      };
      const next = sanitizeJogo(data.jogo);
      if (next) remember(next);
      const frasesAtuais = frasesRef.current;
      const nota = notaAposRodar(
        {
          status: resposta.status,
          ok: data.ok === true,
          texto: data.texto || data.erro || "",
          codigo: typeof data.codigo === "string" ? data.codigo : undefined,
        },
        frasesAtuais,
      );
      const lista = (data.agentes ?? []).map((relato) =>
        relato.ok ? relato : { ...relato, texto: frasesAtuais.equipeFalhou },
      );
      const falhaIa =
        resposta.status === 502 || resposta.status === 503 || (!data.ok && resposta.status >= 500);
      setRelatos(resposta.status === 503 ? [] : lista);
      setNote(falhaIa ? nota : lista.length ? lista.map((item) => `${item.nome}: ${item.texto}`).join(" | ") : nota);
    } catch {
      setNote(notaAposRodar({ status: 0, ok: false, texto: "" }, frasesRef.current));
      setRelatos([]);
    } finally {
      setBusy(false);
    }
  }

  function melhorarAgora() {
    const motor = melhorarMotor();
    try {
      localStorage.setItem(PERFIL_KEY, JSON.stringify(perfilAtual()));
    } catch {
      /* cota */
    }
    pushLog(
      motor.achados.every((item) => item.ok),
      frasesRef.current.revisao,
      motor.texto,
    );
    void post("tools/call", { name: "motor.melhorar", arguments: {}, jogo });
  }

  function abrirSalvo(id: string, nome: string, quando: string) {
    const texto = textoConfirmacao(nome, quando, linguaRef.current);
    guardarAviso({ id, texto });
    setNote(texto);
    window.location.assign(`/jogar/${id}`);
  }

  async function publicar() {
    if (web) {
      try {
        const salvo = guardarJogo(jogo.titulo || "jogo", jogo);
        abrirSalvo(salvo.id, salvo.nome, salvo.atualizado || new Date().toISOString());
      } catch {
        setNote(frasesRef.current.guardarNavegador);
      }
      return;
    }
    setBusy(true);
    try {
      const resposta = await fetchAutenticado("/api/projetos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ nome: jogo.titulo || "jogo", jogo }),
      });
      const data = (await resposta.json()) as { id?: string; nome?: string; erro?: string; atualizado?: string };
      if (!resposta.ok || !data.id) {
        setNote(data.erro || frasesRef.current.guardarJogo);
        return;
      }
      abrirSalvo(data.id, data.nome || jogo.titulo || "jogo", data.atualizado || new Date().toISOString());
    } catch {
      setNote(frasesRef.current.guardarRede);
    } finally {
      setBusy(false);
    }
  }

  async function copyDoc() {
    const text = pretty(jogo);
    try {
      await navigator.clipboard.writeText(text);
      setNote(frasesRef.current.copiado);
    } catch {
      setNote(frasesRef.current.copiarFalhou);
    }
  }

  const situacao = situacaoDoBotao({ publico: web, conectada, leitura: leituraStatus });
  const bloco = blocoDoBotao(situacao);

  return (
    <div className="mcp">
      <header className="mcp-top">
        <a className="mcp-brand" href="/">
          <span className="mcp-mark" aria-hidden />
          <div>
            <strong>NeuralGames</strong>
            <em>Engine</em>
          </div>
        </a>
        <p className="mcp-lead">{frases.lead}</p>
        <div className="mcp-pages">
          <button
            type="button"
            className={tab === "ia" ? "is-on" : ""}
            onClick={() => setTab("ia")}
          >
            {frases.abas.mesa}
          </button>
          <button
            type="button"
            className={tab === "codigo" ? "is-on" : ""}
            onClick={() => setTab("codigo")}
          >
            {frases.abas.codigo}
          </button>
          <button
            type="button"
            className={tab === "ver" ? "is-on" : ""}
            onClick={() => setTab("ver")}
          >
            {frases.abas.previa}
          </button>
          <button
            type="button"
            className={tab === "packs" ? "is-on" : ""}
            aria-pressed={tab === "packs"}
            onClick={() => setTab("packs")}
          >
            {frases.abas.packs}
          </button>
          <button
            type="button"
            className={tab === "origem" ? "is-on" : ""}
            aria-pressed={tab === "origem"}
            onClick={() => setTab("origem")}
          >
            {frases.abas.origem}
          </button>
          <button
            type="button"
            className={tab === "conferencia" ? "is-on" : ""}
            aria-pressed={tab === "conferencia"}
            onClick={() => setTab("conferencia")}
          >
            {TEXTOS[linguaUi].conferencia.aba}
          </button>
          <button
            type="button"
            className={tab === "sons" ? "is-on mcp-alvo" : "mcp-alvo"}
            aria-pressed={tab === "sons"}
            onClick={() => setTab("sons")}
          >
            {frases.abas.sons}
          </button>
        </div>
        <div className="mcp-top-actions">
          <div role="group" aria-label={frases.idioma}>
            <button type="button" aria-pressed={linguaUi === "pt"} onClick={() => escolherLingua("pt")}>
              Português
            </button>
            <button type="button" aria-pressed={linguaUi === "en"} onClick={() => escolherLingua("en")}>
              English
            </button>
          </div>
          <button type="button" aria-label={frases.desfazer} onClick={undo} disabled={!past.length}>
            <Undo2 />
          </button>
          <button type="button" onClick={melhorarAgora} disabled={busy}>
            {frases.melhorar}
          </button>
          <button type="button" onClick={() => void publicar()} disabled={busy}>
            {frases.guardar}
          </button>
          <a href="/biblioteca">{frases.biblioteca}</a>
          <a href="/protocolo">{frases.protocolo}</a>
          <button type="button" onClick={() => void post("initialize", {})} disabled={busy}>
            <Server />
            {frases.iniciar}
          </button>
        </div>
      </header>
      {note ? (
        <p className="mcp-guardado" role="status">
          {note}
        </p>
      ) : null}
      <div className="mcp-split">
        <section className={tab === "ver" ? "mcp-ver is-on" : "mcp-ver"} aria-label={frases.verAria}>
          <AjusteFino
            jogo={jogo}
            sessao={sessao}
            onSessao={setSessao}
            onSalvar={salvarAjuste}
            lado={isSide(jogo)}
            mostrarArco={isSide(jogo) && vista === "2d"}
            onArco={setArco}
          >
            <p className="mcp-side">
              {frases.previaDe.replace("{titulo}", jogo.titulo || jogo.dimensao).replace("{vista}", vista === "3d" ? "3D" : "2D")}
            </p>
          <button
            type="button"
            className={jogo.titulo === "Maré" ? "is-on" : ""}
            onClick={() => remember(MARE)}
          >
            Maré
          </button>
          <button
            type="button"
            className={jogo.titulo === "Pátio" ? "is-on" : ""}
            onClick={() => remember(PATIO)}
          >
            Pátio
          </button>
          <div className="mcp-vistas">
            <button
              type="button"
              className={jogo.genero === "plataforma" ? "is-on" : ""}
              onClick={() => remember({ ...jogo, genero: "plataforma", dimensao: "2d" })}
            >
              {frases.lado}
            </button>
            <button
              type="button"
              className={jogo.genero === "topdown" ? "is-on" : ""}
              onClick={() => remember({ ...jogo, genero: "topdown", dimensao: "2d" })}
            >
              {frases.direcoes}
            </button>
            <button
              type="button"
              className={jogo.genero === "direcao" ? "is-on" : ""}
              onClick={() => remember({ ...jogo, genero: "direcao", dimensao: "2d" })}
            >
              {frases.volante}
            </button>
          </div>
          <button
            type="button"
            className={vista === "3d" ? "mcp-dim is-on" : "mcp-dim"}
            aria-pressed={vista === "3d"}
            onClick={() => setVista(vista === "3d" ? "2d" : "3d")}
          >
            {vista === "3d" ? frases.ver2d : frases.ver3d}
          </button>
            <div className="mcp-palco-caixa">
              {vista === "3d" ? (
                <Stage3D jogo={jogo} jogar sentir={sentido} />
              ) : (
                <Stage
                  jogo={jogo}
                  jogar
                  sentir={sentido}
                  arco={arco}
                  teste={testePalco}
                  rotulo={rotuloPalco}
                  marcas={
                    tab === "ver"
                      ? {
                          onMarcas: gravarMarcas,
                          onProposta: (proposta) => setPlay((atual) => abrirProposta(atual, proposta)),
                          onAprovar: aprovarMarca,
                          onRefazer: refazerMarca,
                          avisoNuvem: !web && conectada === true,
                        }
                      : undefined
                  }
                />
              )}
              <PlayTestPainel
                jogo={jogo}
                estado={play}
                vista3d={vista === "3d"}
                camadas={camadas}
                onCamadas={setCamadas}
                onScrub={(quadro) => setQuadroTeste(quadro)}
                onProvar={provarAgora}
                onDeixar={deixarConserto}
                onTestar={testarConserto}
                onRecusar={() => setPlay((atual) => recusarProposta(atual))}
                onGuardar={guardarConserto}
                onSalvar={salvarProjeto}
                onDesfazer={undo}
                onLingua={escolherLingua}
              />
            </div>
          </AjusteFino>
        </section>
        <section className={tab === "codigo" ? "mcp-code is-on" : "mcp-code"} aria-label={frases.codigoAba}>
          <h2>{frases.codigoTitulo}</h2>
          <div className="mcp-pages">
            {(
              [
                ["javascript", "JavaScript"],
                ["python", "Python"],
                ["cpp", "C++"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={lingua === id ? "is-on" : ""}
                onClick={() => setLingua(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <textarea
            ref={fonteRef}
            className="mcp-fonte"
            value={jogo.codigo?.[lingua] ?? ""}
            onChange={(event) =>
              setJogo({ ...jogo, codigo: { ...jogo.codigo, [lingua]: event.target.value } })
            }
            spellCheck={false}
            aria-label={frases.codigoAria}
            suppressHydrationWarning
          />
          <div className="mcp-row">
            <button
              type="button"
              className="is-primary"
              onClick={() => void rodarCodigo()}
              disabled={busy}
            >
              {frases.rodarCodigo}
            </button>
            <button
              type="button"
              className={jogo.cena === lingua ? "is-on" : ""}
              onClick={() => remember({ ...jogo, cena: lingua })}
            >
              {jogo.cena === lingua ? frases.entraCena : frases.usarCena}
            </button>
          </div>
          <pre className="mcp-terminal">{terminal}</pre>
          <p className="mcp-note">
            {frases.notaCodigo}
            {web ? frases.notaCodigoWeb : ""}
          </p>
        </section>
        <section className={tab === "ia" ? "mcp-ia is-on" : "mcp-ia"} aria-label={frases.mesaAria}>
          <h2>{frases.mesaTitulo}</h2>
          <ul className="mcp-contract">
            <li>{frases.contratoDocumento}</li>
            <li>{frases.contratoCodigo}</li>
            <li>{frases.contratoMapa}</li>
            <li>{frases.contratoPeca}</li>
            <li>{frases.contratoRig}</li>
            <li>{frases.contratoMelhorar}</li>
          </ul>
          <div className="mcp-agentes">
            <label>
              {frases.pedido}
              <textarea
                value={pedido}
                onChange={(event) => {
                  pedidoTocado.current = true;
                  setPedido(event.target.value);
                }}
                maxLength={800}
                aria-label={frases.pedido}
                suppressHydrationWarning
              />
            </label>
            <div className="mcp-chips">
              {EQUIPE.map((agente) => (
                <button
                  key={agente.id}
                  type="button"
                  className={equipe.includes(agente.id) ? "is-on" : ""}
                  onClick={() =>
                    setEquipe((atual) =>
                      atual.includes(agente.id)
                        ? atual.filter((id) => id !== agente.id)
                        : [...atual, agente.id],
                    )
                  }
                >
                  {agente.nome}
                </button>
              ))}
            </div>
            {situacao === "publico" ? (
              <p className="mcp-note">
                {frases.notaEquipeWeb}{" "}
                <a href={linguaUi === "en" ? "/en/connect" : "/conectar"}>{frases.conectar}</a>.
              </p>
            ) : null}
            {bloco.aviso ? (
              <p id={AVISO_RODAR_ID} className="mcp-aviso-nuvem">
                {frases.avisoNuvem}
              </p>
            ) : null}
            {bloco.botao ? (
              <button
                type="button"
                className="is-primary"
                aria-describedby={AVISO_RODAR_ID}
                onClick={() => void rodarEquipe()}
                disabled={busy}
              >
                {frases.rodarAgentes}
              </button>
            ) : null}
            {bloco.semIa ? <p className="mcp-aviso-nuvem">{frases.semIa}</p> : null}
            {bloco.leitura ? <p className="mcp-aviso-nuvem">{frasesNota.leituraIa}</p> : null}
            <p className="mcp-note">
              {frases.cadaAgente}
            </p>
            {relatos.length > 0 && (
              <ul className="mcp-log">
                {relatos.map((relato) => (
                  <li key={relato.id} className={relato.ok ? "" : "is-bad"}>
                    <b>{relato.nome}</b>
                    <span>{relato.texto}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <details className="mcp-leitura">
            <summary>{frases.detalhe}</summary>
            <p>{leitura(jogo)}</p>
          </details>
          <label>
            {frases.ferramenta}
            <select
              value={tool}
              onChange={(event) => pickTool(event.target.value)}
              aria-label={frases.ferramenta}
            >
              {TOOLS.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {frases.argumentos}
            <textarea
              value={argsText}
              onChange={(event) => setArgsText(event.target.value)}
              spellCheck={false}
              aria-label={frases.argumentos}
              suppressHydrationWarning
            />
          </label>
          <div className="mcp-row">
            <button
              type="button"
              className="is-primary"
              onClick={() => void sendCall()}
              disabled={busy}
            >
              <Send />
              {frases.enviar}
            </button>
            <button
              type="button"
              onClick={() =>
                void post("tools/call", { name: "motor.provar", arguments: { segundos: 6 }, jogo })
              }
              disabled={busy}
            >
              {frases.provar}
            </button>
          </div>
          <div className="mcp-chips">
            {EXAMPLES.map((example) => (
              <button
                key={example.id}
                type="button"
                onClick={() => {
                  setTool(example.tool);
                  setArgsText(pretty(example.arguments));
                  setTab("ia");
                }}
              >
                {frases.lote.replace("{label}", example.label)}
              </button>
            ))}
          </div>
          <ul className="mcp-log">
            {[...log].reverse().map((line) => (
              <li key={line.id} className={line.ok ? "" : "is-bad"}>
                <b>{line.title}</b>
                <span>{line.body}</span>
              </li>
            ))}
          </ul>
          {issues.length > 0 && (
            <ul className="mcp-rules">
              {issues.map((issue) => (
                <li key={issue.texto} className={issue.nivel === "erro" ? "is-bad" : ""}>
                  <b>{issue.nivel === "erro" ? frases.seloErro : frases.seloAviso}</b>
                  <span>{issue.texto}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mcp-row">
            <button type="button" onClick={() => void copyDoc()}>
              <Copy />
              {frases.copiar}
            </button>
            <button
              type="button"
              onClick={() => void post("tools/call", { name: "jogo.limpar", arguments: {}, jogo })}
              disabled={busy}
            >
              <Trash2 />
              {frases.limpar}
            </button>
          </div>
        </section>
        <section className={tab === "packs" ? "mcp-packs is-on" : "mcp-packs"} aria-label={frases.abas.packs}>
          <PacksPainel
            onOrigens={(registros) => {
              const proximo = aplicarRegistros(jogo, registros, "pack");
              if (proximo !== jogo) remember(proximo);
            }}
          />
        </section>
        <section className={tab === "origem" ? "mcp-origem is-on" : "mcp-origem"} aria-label={frases.abas.origem}>
          <OrigemPainel
            jogo={jogo}
            onImportar={(arquivos) => remember(registrarImportado(jogo, arquivos, dataLocal()))}
          />
        </section>
        <section
          className={tab === "conferencia" ? "mcp-conferencia is-on" : "mcp-conferencia"}
          aria-label={TEXTOS[linguaUi].conferencia.aba}
        >
          <ConferenciaPainel
            codigo={jogo.codigo}
            onMostrarCodigo={(arquivo, linha) => {
              const proxima = linguaDoArquivo(arquivo);
              if (proxima) setLingua(proxima);
              setFocoCodigo({ linha, seq: Date.now() });
              setTab("codigo");
            }}
          />
        </section>
        <section className={tab === "sons" ? "mcp-sons is-on" : "mcp-sons"} aria-label={frases.abas.sons}>
          <SonsPainel escolhas={jogo.som.eventos} onEscolha={escolherSom} />
        </section>
      </div>

      <nav className="mcp-dock" aria-label={linguaUi === "en" ? "Sections" : "Seções"}>
        <button type="button" className={tab === "ia" ? "is-on" : ""} onClick={() => setTab("ia")}>
          {frases.abas.mesa}
        </button>
        <button
          type="button"
          className={tab === "codigo" ? "is-on" : ""}
          onClick={() => setTab("codigo")}
        >
          {frases.abas.codigo}
        </button>
        <button
          type="button"
          className={tab === "ver" ? "is-on" : ""}
          onClick={() => setTab("ver")}
        >
          {frases.abas.previa}
        </button>
        <button
          type="button"
          className={tab === "packs" ? "is-on" : ""}
          aria-pressed={tab === "packs"}
          onClick={() => setTab("packs")}
        >
          {frases.abas.packs}
        </button>
        <button
          type="button"
          className={tab === "origem" ? "is-on" : ""}
          aria-pressed={tab === "origem"}
          onClick={() => setTab("origem")}
        >
          {frases.abas.origem}
        </button>
        <button
          type="button"
          className={tab === "conferencia" ? "is-on" : ""}
          aria-pressed={tab === "conferencia"}
          onClick={() => setTab("conferencia")}
        >
          {TEXTOS[linguaUi].conferencia.aba}
        </button>
        <button
          type="button"
          className={tab === "sons" ? "is-on mcp-alvo" : "mcp-alvo"}
          aria-pressed={tab === "sons"}
          onClick={() => setTab("sons")}
        >
          {frases.abas.sons}
        </button>
      </nav>
    </div>
  );
}
