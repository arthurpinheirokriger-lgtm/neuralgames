import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { fetchAutenticado } from "@/mcp/cliente";
import { enderecoLocal } from "@/mcp/publico";
import { linguaDaMesa, tituloDaPagina } from "@/mcp/titulos-pagina";
import { useTituloPagina } from "@/mcp/use-titulo-pagina";

type Pedido = {
  id: string;
  pack: string;
  nome: string;
  status: string;
  licenca: string;
  fonte: string;
  credito_obrigatorio: boolean;
  revisar_ip: boolean;
  creditos: string[];
  aviso: string;
  tamanho: number;
  limite: number;
  excede: boolean;
  modo: string;
  destino: string;
};

export const Route = createFileRoute("/assets-pedidos")({
  head: () => {
    const titulo = tituloDaPagina("pedidos", linguaDaMesa());
    return {
      meta: [
        { title: titulo.documento },
        { name: "description", content: titulo.descricao },
      ],
    };
  },
  component: PedidosAssets,
});

function formatar(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function PedidosAssets() {
  const titulo = useTituloPagina("pedidos");
  const web = !enderecoLocal();
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");

  const carregar = useCallback(() => {
    return fetchAutenticado("/api/assets-pedidos")
      .then(async (resposta) => {
        if (!resposta.ok)
          throw new Error("A lista não abriu. Confira o token e o endereço 127.0.0.1.");
        const data = (await resposta.json()) as { pedidos?: Pedido[] };
        setPedidos(data.pedidos ?? []);
        setErro("");
      })
      .catch((falha: unknown) => {
        setErro(falha instanceof Error ? falha.message : "A lista não abriu.");
      });
  }, []);

  useEffect(() => {
    if (web) return;
    void carregar();
  }, [carregar, web]);

  async function decidir(id: string, decisao: "aprovar" | "negar") {
    setAviso("");
    const resposta = await fetchAutenticado("/api/assets-pedidos", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id, decisao }),
    });
    const data = (await resposta.json()) as { mensagem?: string };
    setAviso(
      data.mensagem || (resposta.ok ? "Decisão gravada." : "Não foi possível gravar a decisão."),
    );
    await carregar();
  }

  return (
    <main className="mcp-doc mcp-pedidos">
      <p>
        <Link to="/estudio">Mesa</Link>
      </p>
      <h1>{titulo.cabeca}</h1>
      {web ? (
        <p className="mcp-empty">Nenhum pedido. A instalação a partir do SSD fica no seu computador. Neste endereço não há catálogo, e nada é copiado.</p>
      ) : null}
      {web ? null : (
        <p>
          A IA pede a cópia. Você aprova ou recusa. Nada entra no projeto antes disso, e o SSD não é
          alterado.
        </p>
      )}
      {erro && !web ? <p>{erro}</p> : null}
      {aviso ? <p>{aviso}</p> : null}
      {pedidos.length === 0 && !erro && !web ? <p className="mcp-empty">Nenhum pedido.</p> : null}
      <ul className="mcp-prateleira">
        {pedidos.map((pedido) => (
          <li key={pedido.id}>
            <div>
              <strong>{pedido.nome}</strong>
              <p>
                {pedido.pack} · {pedido.licenca} · {pedido.fonte} · {formatar(pedido.tamanho)} ·{" "}
                {pedido.modo} · {pedido.status}
              </p>
              {pedido.credito_obrigatorio ? (
                <p>Crédito obrigatório. {pedido.creditos.join(" ")}</p>
              ) : null}
              {pedido.revisar_ip ? <p>Revisão de IP: pode copiar marcas ou personagens.</p> : null}
              {pedido.aviso ? <p>{pedido.aviso}</p> : null}
              {pedido.excede ? (
                <p>
                  Acima do limite ({formatar(pedido.tamanho)} &gt; {formatar(pedido.limite)}).
                  Aprovar aceita o tamanho.
                </p>
              ) : null}
              <p>Destino: {pedido.destino}</p>
            </div>
            {pedido.status === "pendente" ? (
              <span className="mcp-pedidos-acoes">
                <button
                  type="button"
                  className="is-primary"
                  onClick={() => void decidir(pedido.id, "aprovar")}
                >
                  Aprovar
                </button>
                <button type="button" onClick={() => void decidir(pedido.id, "negar")}>
                  Negar
                </button>
              </span>
            ) : (
              <span>{pedido.status}</span>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
