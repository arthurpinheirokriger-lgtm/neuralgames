import { useCallback, useEffect, useState } from "react";
import { fetchAutenticado } from "./cliente";
import { enderecoLocal } from "./publico";
import { rotuloLicenca, TEXTOS_PACKS, type LinguaPacks } from "./packs-textos";
import type { RegistroOrigem } from "./origem";

type Cor = "verde" | "amarela" | "vermelha";

type Pedido = {
  id: string;
  nome: string;
  pack: string;
  tipo: string;
  status: string;
  cor: Cor;
  credito: string;
  tamanho: number | null;
  destino_final: string;
  creditos_arquivo: string;
  motivo: string;
};

type Pack = {
  id: string;
  nome: string;
  tipo: string;
  exemplo: boolean;
  cor: Cor;
  tamanho: number | null;
  nota: string;
  instalavel: boolean;
};

const CHAVE = "neuralgames.packs.lingua";

function formatar(n: number | null, ausente: string) {
  if (n === null) return ausente;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function Licenca({ cor, lingua }: { cor: Cor; lingua: LinguaPacks }) {
  return (
    <span className={`mcp-licenca is-${cor}`}>
      <span className="mcp-licenca-marca" aria-hidden="true" />
      {rotuloLicenca(lingua, cor)}
    </span>
  );
}

export function PacksPainel({ onOrigens }: { onOrigens?: (registros: RegistroOrigem[]) => void } = {}) {
  const web = !enderecoLocal();
  const [lingua, setLingua] = useState<LinguaPacks>("pt");
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [packs, setPacks] = useState<Pack[]>([]);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [pronto, setPronto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const t = TEXTOS_PACKS[lingua];

  const escolher = useCallback((proxima: LinguaPacks) => {
    setLingua(proxima);
    try {
      localStorage.setItem(CHAVE, proxima);
    } catch {
      /* navegador sem armazenamento */
    }
  }, []);

  const carregar = useCallback(() => {
    return fetchAutenticado("/api/packs-remotos")
      .then(async (resposta) => {
        if (!resposta.ok) throw new Error("lista");
        const data = (await resposta.json()) as { pedidos?: Pedido[]; packs?: Pack[] };
        setPedidos(data.pedidos ?? []);
        setPacks(data.packs ?? []);
        setErro("");
      })
      .catch(() => {
        setErro("lista");
      })
      .finally(() => setPronto(true));
  }, []);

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
    void carregar();
  }, [carregar, web]);

  async function decidir(id: string, decisao: "aprovar" | "negar") {
    setOcupado(true);
    setAviso("");
    try {
      const resposta = await fetchAutenticado("/api/packs-remotos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, decisao }),
      });
      const data = (await resposta.json()) as { mensagem?: string; origens?: RegistroOrigem[] };
      setAviso(data.mensagem || "");
      if (resposta.ok && decisao === "aprovar" && Array.isArray(data.origens)) onOrigens?.(data.origens);
      await carregar();
    } catch {
      setAviso("");
      setErro("lista");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="mcp-packs-corpo">
      <div className="mcp-packs-topo">
        <h2 id="packs-titulo">{t.titulo}</h2>
        <div role="group" aria-label={t.idioma}>
          <button type="button" aria-pressed={lingua === "pt"} onClick={() => escolher("pt")}>
            Português
          </button>
          <button type="button" aria-pressed={lingua === "en"} onClick={() => escolher("en")}>
            English
          </button>
        </div>
      </div>
      <p>{web ? t.publico : t.intro}</p>
      <p className="mcp-empty">{t.legenda}</p>
      {aviso ? (
        <p role="status" aria-live="polite">
          {aviso}
        </p>
      ) : null}
      {erro && !web ? <p role="alert">{t.erroLista}</p> : null}
      {web ? null : (
        <>
          <h3>{t.pedidos}</h3>
          {pronto && pedidos.length === 0 && !erro ? (
            <p className="mcp-empty">{t.vazioPedidos}</p>
          ) : null}
          <ul className="mcp-prateleira">
            {pedidos.map((pedido) => (
              <li key={pedido.id}>
                <div>
                  <strong>{pedido.nome}</strong>
                  <p>
                    <Licenca cor={pedido.cor} lingua={lingua} />
                    {" · "}
                    {t.tipos[pedido.tipo] ?? pedido.tipo}
                    {" · "}
                    {t.status[pedido.status] ?? pedido.status}
                  </p>
                  <p>
                    {t.destino}: {pedido.destino_final}
                  </p>
                  <p>
                    {t.tamanho}: {formatar(pedido.tamanho, t.tamanhoAusente)}
                  </p>
                  <p>
                    {t.creditos}: {pedido.creditos_arquivo}
                  </p>
                  {pedido.credito ? <p>{pedido.credito}</p> : null}
                  {pedido.motivo ? <p>{pedido.motivo}</p> : null}
                </div>
                {pedido.status === "pendente" ? (
                  <span className="mcp-pedidos-acoes">
                    <button
                      type="button"
                      className="is-primary"
                      disabled={ocupado}
                      aria-label={`${t.aprovar} ${pedido.nome}`}
                      onClick={() => void decidir(pedido.id, "aprovar")}
                    >
                      {t.aprovar}
                    </button>
                    <button
                      type="button"
                      disabled={ocupado}
                      aria-label={`${t.recusar} ${pedido.nome}`}
                      onClick={() => void decidir(pedido.id, "negar")}
                    >
                      {t.recusar}
                    </button>
                  </span>
                ) : (
                  <span>{t.status[pedido.status] ?? pedido.status}</span>
                )}
              </li>
            ))}
          </ul>
          <h3>{t.catalogo}</h3>
          {pronto && packs.length === 0 && !erro ? (
            <p className="mcp-empty">{t.vazioCatalogo}</p>
          ) : null}
          <ul className="mcp-prateleira">
            {packs.map((pack) => (
              <li key={pack.id}>
                <div>
                  <strong>{pack.nome}</strong>
                  <p>
                    <Licenca cor={pack.cor} lingua={lingua} />
                    {" · "}
                    {t.tipos[pack.tipo] ?? pack.tipo}
                    {" · "}
                    {formatar(pack.tamanho, t.tamanhoAusente)}
                  </p>
                  {pack.exemplo ? <p>{t.exemplo}</p> : null}
                  {!pack.instalavel ? <p>{t.naoInstala}</p> : null}
                  {pack.nota ? <p>{pack.nota}</p> : null}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
