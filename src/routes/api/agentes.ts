import { createFileRoute } from "@tanstack/react-router";
import { pedirConsertoMarcas, rodarAgentes } from "@/mcp/agentes.server";
import { IA_SEM_CHAVE } from "@/mcp/marcas";
import { sanitizeJogo } from "@/mcp/document";
import { iaConectada } from "@/mcp/ia-conectada";
import { guardar } from "@/mcp/porta.server";
import { recusarAgentesPublicos } from "@/mcp/publico";

export const Route = createFileRoute("/api/agentes")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const bloqueio = recusarAgentesPublicos();
        if (bloqueio) return bloqueio;
        return guardar(request, () => Response.json({ conectada: iaConectada() }));
      },
      POST: async ({ request }) => {
        const bloqueio = recusarAgentesPublicos();
        if (bloqueio) return bloqueio;
        return guardar(request, async () => {
          let body: unknown;
          try {
            body = await request.json();
          } catch {
            return Response.json({ ok: false, erro: "JSON inválido" }, { status: 400 });
          }
          const data = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
          const jogo = sanitizeJogo(data.jogo);
          if (!jogo) return Response.json({ ok: false, erro: "documento inválido" }, { status: 400 });
          if (data.marcas === true) {
            const lingua = data.lingua === "en" ? "en" : "pt";
            const resultado = await pedirConsertoMarcas(jogo, lingua);
            const status = resultado.ok ? 200 : resultado.codigo === IA_SEM_CHAVE ? 503 : 502;
            return Response.json(
              { ok: resultado.ok, codigo: resultado.codigo, texto: resultado.texto, proposta: resultado.proposta },
              { status },
            );
          }
          const pedido = typeof data.pedido === "string" ? data.pedido : "";
          const agentes = Array.isArray(data.agentes) ? data.agentes.filter((item) => typeof item === "string") : [];
          const resultado = await rodarAgentes(pedido, agentes, jogo);
          const vazio = resultado.agentes.length === 0;
          const status = resultado.ok ? 200 : vazio ? (resultado.texto.includes("não está") ? 503 : 400) : 502;
          return Response.json(
            { ok: resultado.ok, texto: resultado.texto, jogo: resultado.jogo, agentes: resultado.agentes },
            { status },
          );
        });
      },
    },
  },
});
