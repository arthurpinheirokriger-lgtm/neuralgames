import { useEffect, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { emptyJogo, type Jogo } from "./document";
import {
  CLASSES_ORIGEM,
  ICONE_ORIGEM,
  TIPOS_ARQUIVO,
  contagens,
  dataLocal,
  detalheLinha,
  filtrarLinhas,
  gerarFicha,
  listarArquivos,
  preencher,
  tipoPelaExtensao,
  type ClasseOrigem,
  type TipoArquivo,
} from "./origem";
import { TEXTOS, type Lingua } from "../web/textos";

const CHAVE = "neuralgames.packs.lingua";

function Etiqueta({ origem, lingua }: { origem: ClasseOrigem; lingua: Lingua }) {
  const copia = TEXTOS[lingua].origem;
  return (
    <span className={`mcp-origem-etiqueta is-${origem}`}>
      <span className="mcp-origem-icone" aria-hidden="true">
        {ICONE_ORIGEM[origem]}
      </span>
      <span>{copia.etiquetas[origem]}</span>
    </span>
  );
}

export function OrigemPainel({
  jogo,
  onImportar,
}: {
  jogo: Jogo;
  onImportar: (arquivos: Array<{ caminho: string; tipo: TipoArquivo }>) => void;
}) {
  const [lingua, setLingua] = useState<Lingua>("pt");
  const [filtro, setFiltro] = useState<"todos" | ClasseOrigem>("todos");
  const [tipo, setTipo] = useState<"todos" | TipoArquivo>("todos");
  const [selecionado, setSelecionado] = useState("");
  const [aviso, setAviso] = useState("");
  const t = TEXTOS[lingua].origem;
  const todas = listarArquivos(jogo, emptyJogo().codigo);
  const porTipo = filtrarLinhas(todas, "todos", tipo);
  const nums = contagens(porTipo);
  const visiveis = filtrarLinhas(porTipo, filtro, "todos");
  const ficha = gerarFicha(todas, t, {
    titulo: jogo.titulo,
    data: dataLocal(),
    lingua,
    packsOmitidos: jogo.origem?.packsOmitidos ?? 0,
  });
  const selecionadaVisivel = visiveis.some((linha) => linha.caminho === selecionado);
  const desc = contagens(todas).desconhecida;

  useEffect(() => {
    try {
      const guardada = localStorage.getItem(CHAVE);
      if (guardada === "en" || guardada === "pt") setLingua(guardada);
    } catch {
      /* segue em português */
    }
  }, []);

  function escolherLingua(proxima: Lingua) {
    setLingua(proxima);
    try {
      localStorage.setItem(CHAVE, proxima);
    } catch {
      /* navegador sem armazenamento */
    }
  }

  function tecla(event: KeyboardEvent<HTMLTableRowElement>, indice: number) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const proximo = visiveis[indice + (event.key === "ArrowDown" ? 1 : -1)];
    if (!proximo) return;
    setSelecionado(proximo.caminho);
    const linha = event.currentTarget.parentElement?.children[indice + (event.key === "ArrowDown" ? 1 : -1)];
    if (linha instanceof HTMLElement) linha.focus();
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(ficha);
      setAviso(t.copiado);
    } catch {
      setAviso(t.copiarFalha);
    }
  }

  function salvar() {
    const blob = new Blob([ficha], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "USO-DE-IA.md";
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setAviso(t.salvo);
  }

  function aoImportar(event: ChangeEvent<HTMLInputElement>) {
    const lista = event.target.files;
    if (!lista?.length) return;
    const arquivos = [...lista].flatMap((arquivo) => {
      const caminho = (arquivo.webkitRelativePath || arquivo.name).replace(/\\/g, "/");
      if (!caminho) return [];
      return [{ caminho, tipo: tipoPelaExtensao(caminho) }];
    });
    if (arquivos.length) onImportar(arquivos);
    event.target.value = "";
  }

  const avisoDesc =
    desc === 0 ? t.avisoDesconhecidaZero : desc === 1 ? t.avisoDesconhecidaUm : preencher(t.avisoDesconhecida, { n: desc });

  return (
    <div className="mcp-origem-corpo">
      <div className="mcp-origem-lista">
        <div className="mcp-origem-topo">
          <h2 id="origem-titulo">{t.titulo}</h2>
          <div role="group" aria-label={t.idioma}>
            <button type="button" aria-pressed={lingua === "pt"} onClick={() => escolherLingua("pt")}>
              Português
            </button>
            <button type="button" aria-pressed={lingua === "en"} onClick={() => escolherLingua("en")}>
              English
            </button>
          </div>
        </div>
        <p>{t.intro}</p>
        <div className="mcp-origem-filtros" role="group" aria-label={t.colunas.origem}>
          <button type="button" aria-pressed={filtro === "todos"} className={filtro === "todos" ? "is-on" : ""} onClick={() => setFiltro("todos")}>
            {t.filtros.todos} · {nums.todos}
          </button>
          {CLASSES_ORIGEM.map((classe) => (
            <button
              key={classe}
              type="button"
              aria-pressed={filtro === classe}
              className={filtro === classe ? "is-on" : ""}
              onClick={() => setFiltro(classe)}
            >
              <span aria-hidden="true">{ICONE_ORIGEM[classe]}</span> {t.filtros[classe]} · {nums[classe]}
            </button>
          ))}
          <label>
            {t.tipo}
            <select aria-label={t.tipo} value={tipo} onChange={(event) => setTipo(event.target.value as "todos" | TipoArquivo)}>
              <option value="todos">{t.tipoTodos}</option>
              {TIPOS_ARQUIVO.map((item) => (
                <option key={item} value={item}>
                  {t.tipos[item]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mcp-origem-tabela-rolagem">
          <table className="mcp-origem-tabela">
            <caption className="mcp-origem-oculta">{t.titulo}</caption>
            <thead>
              <tr>
                <th scope="col">{t.colunas.arquivo}</th>
                <th scope="col">{t.colunas.tipo}</th>
                <th scope="col">{t.colunas.origem}</th>
                <th scope="col">{t.colunas.detalhe}</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.length === 0 ? (
                <tr>
                  <td colSpan={4}>{t.vazio}</td>
                </tr>
              ) : (
                visiveis.map((linha, indice) => (
                  <tr
                    key={linha.caminho}
                    tabIndex={(selecionadaVisivel ? linha.caminho === selecionado : indice === 0) ? 0 : -1}
                    aria-current={linha.caminho === selecionado ? "true" : undefined}
                    className={linha.caminho === selecionado ? "is-on" : ""}
                    onClick={() => setSelecionado(linha.caminho)}
                    onKeyDown={(event) => tecla(event, indice)}
                  >
                    <th scope="row">{linha.caminho}</th>
                    <td>{t.tipos[linha.tipo]}</td>
                    <td>
                      <Etiqueta origem={linha.origem} lingua={lingua} />
                    </td>
                    <td>{detalheLinha(linha, t, lingua)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <p className="mcp-origem-nota">
          {preencher(t.mostrando, { n: visiveis.length, total: todas.length })} · {t.teclas}
        </p>
        <p className="mcp-origem-nota">{t.nota}</p>
        <label className="mcp-origem-importar">
          {t.importar}
          <input type="file" multiple onChange={aoImportar} />
        </label>
        <p className="mcp-origem-nota">{t.importarNota}</p>
      </div>
      <aside className="mcp-origem-ficha" aria-labelledby="origem-ficha-titulo">
        <h2 id="origem-ficha-titulo">{t.fichaTitulo}</h2>
        <p>{t.fichaIntro}</p>
        <pre className="mcp-origem-texto">{ficha}</pre>
        <div className="mcp-origem-acoes">
          <button type="button" className="is-primary" onClick={() => void copiar()}>
            {t.copiar}
          </button>
          <button type="button" onClick={salvar}>
            {t.salvar}
          </button>
        </div>
        <p className="mcp-origem-status" role="status" aria-live="polite">
          {aviso}
        </p>
        <div className="mcp-origem-aviso" role="note">
          <p>
            <strong>{t.avisoTitulo}</strong>
          </p>
          <p>{t.avisoEnvio}</p>
          <p>{avisoDesc}</p>
        </div>
      </aside>
    </div>
  );
}
