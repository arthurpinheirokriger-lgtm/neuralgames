import { createFileRoute, Link } from "@tanstack/react-router";
import { PROTOCOLO, TOOLS } from "@/mcp/schema";
import { linguaDaMesa, tituloDaPagina } from "@/mcp/titulos-pagina";
import { useTituloPagina } from "@/mcp/use-titulo-pagina";

export const Route = createFileRoute("/protocolo")({
  head: () => {
    const titulo = tituloDaPagina("protocolo", linguaDaMesa());
    return {
      meta: [
        { title: titulo.documento },
        { name: "description", content: titulo.descricao },
      ],
    };
  },
  component: Protocolo,
});

function Protocolo() {
  const titulo = useTituloPagina("protocolo");
  return (
    <main className="mcp-doc">
      <p><a href="/estudio">Voltar à mesa</a></p>
      <h1>{titulo.cabeca}</h1>
      <p>NeuralGames {PROTOCOLO}</p>
      <p>Protocolo para uma IA criar o jogo. O documento vai em <code>params.jogo</code> e volta em <code>structuredContent.jogo</code>.</p>
      <ol>
        <li><code>POST /api/mcp</code> com <code>initialize</code>, <code>tools/list</code> ou <code>tools/call</code>.</li>
        <li><code>projeto.salvar</code> devolve um id. Outra IA chama <code>projeto.abrir</code>.</li>
        <li>A pessoa abre o jogo na biblioteca. O motor é o mesmo da prévia.</li>
        <li>O SDK está em <a href="/sdk/neuralgames.js">/sdk/neuralgames.js</a>.</li>
        <li>
          Packs do SSD ficam fora do repo. A pessoa autoriza em <Link to="/assets-pedidos">/assets-pedidos</Link>. A IA não aprova.
        </li>
      </ol>
      <h2>Ferramentas</h2>
      <ul>
        {TOOLS.map((tool) => (
          <li key={tool.name}><code>{tool.name}</code> — {tool.description}</li>
        ))}
      </ul>
    </main>
  );
}
