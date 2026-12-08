import { useEffect, useRef, useState, type RefObject } from "react";
import type { Jogo, MarcaPrevia } from "./document";
import { fetchAutenticado } from "./cliente";
import { notaAposRodar } from "./aviso-agentes";
import { useLinguaUi } from "./lingua-ui";
import {
  AVISO_MARCAS_ID,
  LIMITE_MARCAS,
  acaoMarca,
  anuncioAlfinete,
  idMarca,
  moverAlfinete,
  mundoParaTela,
  pecaNoPonto,
  pontoDaPeca,
  pontoDentro,
  propostaDaMarca,
  rotuloDaMarca,
  telaParaMundo,
  type CaixaPeca,
  type CameraMarca,
} from "./marcas";
import { preencher, segundosTexto, type Proposta } from "./playtest";
import { TEXTOS } from "../web/textos";

export function MarcasCamada({
  jogo,
  marcando,
  pausa,
  pecas,
  lerCamera,
  palcoRef,
  onMarcar,
  onMarcas,
  onProposta,
  onAprovar,
  onRefazer,
  avisoNuvem,
}: {
  jogo: Jogo;
  marcando: boolean;
  pausa: { quadro: number; tempo: number } | null;
  pecas: CaixaPeca[];
  lerCamera: () => CameraMarca;
  palcoRef: RefObject<HTMLDivElement | null>;
  onMarcar: () => void;
  onMarcas: (marcas: MarcaPrevia[], historico: boolean) => void;
  onProposta: (proposta: Proposta) => void;
  onAprovar: (proposta: Proposta) => void;
  onRefazer: (proposta: Proposta) => { ok: boolean; resultado: string };
  avisoNuvem: boolean;
}) {
  const [lingua] = useLinguaUi();
  const t = TEXTOS[lingua].marcas;
  const estudio = TEXTOS[lingua].estudio;
  const marcas = jogo.marcas ?? [];
  const catalogo: CaixaPeca[] = pecas.length
    ? pecas
    : jogo.entidades.map((entidade) => ({
        id: entidade.id,
        nome: entidade.nome,
        papel: entidade.papel,
        x: entidade.x,
        y: entidade.y,
        largura: entidade.largura,
        altura: entidade.altura,
      }));
  const [ferramenta, setFerramenta] = useState<"alfinete" | "apagar">("alfinete");
  const [semArrastar, setSemArrastar] = useState(false);
  const [atalhos, setAtalhos] = useState(true);
  const [indice, setIndice] = useState(-1);
  const [editando, setEditando] = useState(false);
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const [proposta, setProposta] = useState<Proposta | null>(null);
  const [provas, setProvas] = useState<Record<string, string>>({});
  const [camera, setCamera] = useState<CameraMarca>({ zoom: 1, left: 0, top: 0 });
  const botoes = useRef<Array<HTMLButtonElement | null>>([]);
  const listaRef = useRef<HTMLElement>(null);
  const vivo = useRef({ marcando, atalhos, editando, indice, semArrastar, ferramenta, marcas, pecas });
  vivo.current = { marcando, atalhos, editando, indice, semArrastar, ferramenta, marcas, pecas };
  const jogoRef = useRef(jogo);
  jogoRef.current = jogo;
  const pausaRef = useRef(pausa);
  pausaRef.current = pausa;
  const onMarcasRef = useRef(onMarcas);
  onMarcasRef.current = onMarcas;

  useEffect(() => {
    if (!marcando) return;
    const palco = palcoRef.current;
    if (!palco) return;
    const ler = () => setCamera(lerCamera());
    ler();
    const obs = new ResizeObserver(ler);
    obs.observe(palco);
    return () => obs.disconnect();
  }, [marcando, lerCamera, palcoRef]);

  useEffect(() => {
    const palco = palcoRef.current;
    if (!palco) return;
    const raiz = palco;
    let arrastando: { id: string; dx: number; dy: number } | null = null;
    let criando = false;

    function mundoDe(event: PointerEvent) {
      const rect = raiz.getBoundingClientRect();
      return telaParaMundo(lerCamera(), event.clientX - rect.left, event.clientY - rect.top);
    }

    function gravar(id: string, x: number, y: number) {
      const peca = pecaNoPonto(vivo.current.pecas, x, y);
      const proximas = (jogoRef.current.marcas ?? []).map((marca) =>
        marca.id === id ? { ...marca, x, y, entidadeId: peca?.id ?? "" } : marca,
      );
      onMarcasRef.current(proximas, false);
    }

    function criar(x: number, y: number) {
      const atuais = jogoRef.current.marcas ?? [];
      if (atuais.length >= LIMITE_MARCAS) return;
      const peca = pecaNoPonto(vivo.current.pecas, x, y);
      const marca: MarcaPrevia = {
        id: idMarca(atuais),
        x,
        y,
        frase: "",
        entidadeId: peca?.id ?? "",
        quadro: pausaRef.current?.quadro ?? 0,
        tempo: pausaRef.current?.tempo ?? 0,
      };
      onMarcasRef.current([...atuais, marca], true);
      setIndice(atuais.length);
      setEditando(true);
    }

    function down(event: PointerEvent) {
      if (!vivo.current.marcando) return;
      const alvo = event.target instanceof Element ? event.target : null;
      const pino = alvo?.closest("[data-marca]");
      if (pino instanceof HTMLElement && !vivo.current.semArrastar && vivo.current.ferramenta === "alfinete") {
        const id = pino.dataset.marca || "";
        const marca = (jogoRef.current.marcas ?? []).find((item) => item.id === id);
        if (!marca) return;
        const ponto = mundoDe(event);
        arrastando = { id, dx: marca.x - ponto.x, dy: marca.y - ponto.y };
        return;
      }
      if (alvo?.closest("button, input, select, textarea, a, label")) return;
      raiz.focus();
      if (vivo.current.semArrastar || vivo.current.ferramenta !== "alfinete") return;
      criando = true;
    }

    function dentro(event: PointerEvent) {
      return pontoDentro(raiz.getBoundingClientRect(), event.clientX, event.clientY);
    }

    function up(event: PointerEvent) {
      const gesto = arrastando;
      const cria = criando;
      arrastando = null;
      criando = false;
      if (!dentro(event)) return;
      if (gesto) {
        const ponto = mundoDe(event);
        gravar(gesto.id, ponto.x + gesto.dx, ponto.y + gesto.dy);
        return;
      }
      if (!cria) return;
      const ponto = mundoDe(event);
      criar(ponto.x, ponto.y);
    }

    function cancelar() {
      arrastando = null;
      criando = false;
    }

    palco.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancelar);
    return () => {
      palco.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancelar);
    };
  }, [lerCamera, palcoRef]);

  useEffect(() => {
    const palco = palcoRef.current;
    if (!palco) return;
    const raiz = palco;

    function aoTecla(event: KeyboardEvent) {
      if (!vivo.current.marcando) return;
      const alvo = event.target instanceof HTMLElement ? event.target : null;
      const campo = alvo && (alvo.tagName === "INPUT" || alvo.tagName === "TEXTAREA" || alvo.tagName === "SELECT");
      if (campo) {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          setEditando(false);
        }
        return;
      }
      const lista = listaRef.current;
      const noPalco = Boolean(alvo && raiz.contains(alvo) && !(lista && lista.contains(alvo)));
      const noPino = Boolean(alvo?.closest(".mcp-marca-pin"));
      const acao = acaoMarca({
        tecla: event.key,
        shift: event.shiftKey,
        focoPalco: noPalco && (alvo === raiz || noPino || alvo?.closest(".mcp-marcas-barra") !== null),
        atalhos: vivo.current.atalhos,
        editando: vivo.current.editando,
        indice: vivo.current.indice,
        total: vivo.current.marcas.length,
      });
      if (acao.tipo === "ignorar") return;
      if ((event.key === "Tab" || event.key.startsWith("Arrow") || event.key === "Enter") && !noPino && alvo !== raiz) return;
      event.preventDefault();
      event.stopPropagation();
      if (acao.tipo === "fechar") {
        setEditando(false);
        return;
      }
      if (acao.tipo === "ferramenta") {
        if (acao.qual === "apagar") {
          const atual = vivo.current.marcas[vivo.current.indice];
          if (!atual) return;
          onMarcasRef.current(
            vivo.current.marcas.filter((marca) => marca.id !== atual.id),
            true,
          );
          setEditando(false);
          setIndice((valor) => Math.max(-1, valor - 1));
          return;
        }
        setFerramenta(acao.qual);
        return;
      }
      if (acao.tipo === "foco") {
        setIndice(acao.indice);
        setEditando(false);
        botoes.current[acao.indice]?.focus();
        return;
      }
      if (acao.tipo === "editar") {
        setEditando(true);
        return;
      }
      const atual = vivo.current.marcas[vivo.current.indice];
      if (!atual) return;
      const movida = moverAlfinete(atual, acao.dx, acao.dy);
      const peca = pecaNoPonto(vivo.current.pecas, movida.x, movida.y);
      onMarcasRef.current(
        vivo.current.marcas.map((marca) =>
          marca.id === atual.id ? { ...movida, entidadeId: peca?.id ?? "" } : marca,
        ),
        false,
      );
    }

    palco.addEventListener("keydown", aoTecla);
    return () => palco.removeEventListener("keydown", aoTecla);
  }, [palcoRef]);

  function soltar(id: string) {
    if (!marcando) return;
    const peca = catalogo.find((item) => item.id === id);
    if (!peca || marcas.length >= LIMITE_MARCAS) return;
    const ponto = pontoDaPeca(peca);
    const marca: MarcaPrevia = {
      id: idMarca(marcas),
      x: ponto.x,
      y: ponto.y,
      frase: "",
      entidadeId: peca.id,
      quadro: pausa?.quadro ?? 0,
      tempo: pausa?.tempo ?? 0,
    };
    onMarcas([...marcas, marca], true);
    setIndice(marcas.length);
    setEditando(true);
  }

  function trocarPeca(id: string, entidadeId: string) {
    onMarcas(
      marcas.map((marca) => (marca.id === id ? { ...marca, entidadeId } : marca)),
      true,
    );
  }

  function escrever(id: string, frase: string) {
    onMarcas(
      marcas.map((marca) => (marca.id === id ? { ...marca, frase: frase.slice(0, 180) } : marca)),
      false,
    );
  }

  async function mandar() {
    if (!marcas.length || busy) return;
    setBusy(true);
    setErro("");
    try {
      const resposta = await fetchAutenticado("/api/agentes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ marcas: true, lingua, jogo: jogoRef.current }),
      });
      const data = (await resposta.json()) as {
        ok?: boolean;
        codigo?: string;
        texto?: string;
        erro?: string;
        proposta?: Proposta;
      };
      if (data.codigo === "ia_sem_chave" || resposta.status === 503) {
        setErro(estudio.semIa);
        return;
      }
      if (!resposta.ok || data.ok !== true || !data.proposta) {
        setErro(
          data.codigo === "ia_falhou" || resposta.status === 502
            ? estudio.equipeFalhou
            : notaAposRodar(
                { status: resposta.status, ok: false, texto: data.texto || data.erro || "" },
                { equipeFalhou: estudio.equipeFalhou, semIa: estudio.semIa, equipeCalada: estudio.equipeCalada },
              ),
        );
        return;
      }
      setProposta(data.proposta);
      onProposta(data.proposta);
    } catch {
      setErro(estudio.equipeFalhou);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mcp-marcas-barra" role="toolbar" aria-label={t.marcar}>
        <button type="button" aria-pressed={marcando} aria-label={t.marcarAria} onClick={onMarcar}>
          {t.marcar}
        </button>
        <button
          type="button"
          aria-pressed={ferramenta === "alfinete"}
          aria-keyshortcuts={atalhos ? "A" : undefined}
          disabled={!marcando}
          onClick={() => setFerramenta("alfinete")}
        >
          {t.alfinete}
        </button>
        <button
          type="button"
          aria-pressed={ferramenta === "apagar"}
          disabled={!marcando}
          onClick={() => setFerramenta("apagar")}
        >
          {t.apagar}
        </button>
        <label className="mcp-marcas-opcao">
          <input type="checkbox" checked={semArrastar} onChange={(event) => setSemArrastar(event.target.checked)} />
          {t.semArrastar}
        </label>
        <label className="mcp-marcas-opcao">
          <input type="checkbox" checked={atalhos} onChange={(event) => setAtalhos(event.target.checked)} />
          {t.atalhos}
        </label>
        {semArrastar ? (
          <label className="mcp-marcas-opcao">
            {t.soltar}
            <select
              aria-label={t.soltar}
              value=""
              disabled={!marcando}
              onChange={(event) => {
                if (event.target.value) soltar(event.target.value);
              }}
            >
              <option value="">{t.nenhumaPeca}</option>
              {catalogo.map((peca) => (
                <option key={peca.id} value={peca.id}>
                  {peca.nome} {peca.id}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      {marcando && pausa ? (
        <p className="mcp-marca-selo" role="status">
          {preencher(t.pausado, { quadro: pausa.quadro, tempo: `${segundosTexto(pausa.tempo, lingua)} s` })}
        </p>
      ) : null}
      {marcando ? (
        <div className="mcp-marca-pins" dir="ltr">
          {marcas.map((marca, i) => {
            const pos = mundoParaTela(camera, marca.x, marca.y);
            const rotulo = rotuloDaMarca(marca, catalogo, t.quadro);
            const anuncio = anuncioAlfinete(t.anuncio, i + 1, marcas.length, rotulo, marca.frase);
            return (
              <div key={marca.id} className="mcp-marca-pin" data-marca={marca.id} style={{ left: pos.x, top: pos.y }}>
                {editando && indice === i ? (
                  <label className="mcp-marca-balao">
                    {t.frase}
                    <input
                      autoFocus
                      dir="auto"
                      value={marca.frase}
                      maxLength={180}
                      aria-label={t.frase}
                      onChange={(event) => escrever(marca.id, event.target.value)}
                    />
                  </label>
                ) : marca.frase ? (
                  <p className="mcp-marca-balao" dir="auto">
                    {marca.frase}
                  </p>
                ) : null}
                <button
                  type="button"
                  className="mcp-marca-alfinete"
                  dir="ltr"
                  tabIndex={indice === i ? 0 : -1}
                  aria-label={anuncio}
                  aria-current={indice === i ? "true" : undefined}
                  ref={(el) => {
                    botoes.current[i] = el;
                  }}
                  onClick={() => {
                    if (ferramenta === "apagar") {
                      onMarcas(
                        marcas.filter((item) => item.id !== marca.id),
                        true,
                      );
                      setEditando(false);
                      return;
                    }
                    setIndice(i);
                  }}
                >
                  <span className="mcp-marca-num" dir="ltr">
                    {i + 1}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      ) : null}
      <aside className="mcp-marcas-lista" ref={listaRef} aria-labelledby="marcas-titulo">
        <h2 id="marcas-titulo">{preencher(t.lista, { n: marcas.length })}</h2>
        {marcas.length === 0 ? <p>{t.vazio}</p> : null}
        <ol>
          {marcas.map((marca, i) => {
            const rotulo = rotuloDaMarca(marca, catalogo, t.quadro);
            const sub = proposta ? propostaDaMarca(proposta, marca.id) : null;
            return (
              <li key={marca.id}>
                <p className="mcp-marca-rotulo" dir="ltr">
                  <span className="mcp-marca-num" dir="ltr">
                    {i + 1}
                  </span>{" "}
                  {rotulo}
                </p>
                {marca.frase ? <p dir="auto">{marca.frase}</p> : null}
                <label>
                  {t.escolher}
                  <select
                    aria-label={`${t.escolher} ${i + 1}`}
                    value={marca.entidadeId}
                    onChange={(event) => trocarPeca(marca.id, event.target.value)}
                  >
                    <option value="">{t.nenhumaPeca}</option>
                    {catalogo.map((peca) => (
                      <option key={peca.id} value={peca.id}>
                        {peca.nome} {peca.id}
                      </option>
                    ))}
                  </select>
                </label>
                {sub ? (
                  <div className="mcp-marca-linha">
                    <p>
                      {sub.mudancas.map((mudanca) => `${mudanca.id} · ${mudanca.campo}`).join(", ")}
                    </p>
                    <button type="button" onClick={() => onAprovar(sub)}>
                      {t.aprovar}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const resultado = onRefazer(sub);
                        setProvas((atual) => ({
                          ...atual,
                          [marca.id]: resultado.ok && resultado.resultado === "vitoria" ? t.passou : t.falhouProva,
                        }));
                      }}
                    >
                      {t.refazer}
                    </button>
                  </div>
                ) : null}
                {provas[marca.id] ? (
                  <p role="status">{provas[marca.id]}</p>
                ) : null}
              </li>
            );
          })}
        </ol>
        {avisoNuvem ? (
          <p id={AVISO_MARCAS_ID} className="mcp-aviso-nuvem">
            {estudio.avisoNuvem}
          </p>
        ) : null}
        <button
          type="button"
          disabled={!marcas.length || busy}
          aria-describedby={avisoNuvem ? AVISO_MARCAS_ID : undefined}
          onClick={() => void mandar()}
        >
          {busy ? t.enviando : marcas.length === 1 ? t.mandarUm : preencher(t.mandar, { n: marcas.length })}
        </button>
        {erro ? (
          <p role="alert">{erro}</p>
        ) : null}
      </aside>
    </>
  );
}
