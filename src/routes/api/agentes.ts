import { createFileRoute } from "@tanstack/react-router";
import { rodarAgentes } from "@/mcp/agentes.server";
import { respostaDasMarcas } from "@/mcp/marcas-pedido";
import { sanitizeJogo } from "@/mcp/document";
import { ehCodigoAgente, respostaStatusIa, statusDaEquipe, textoDoCodigo } from "@/mcp/erros-agentes";
import { iaConectada } from "@/mcp/ia-conectada";
import { guardar, linguaDoPedido } from "@/mcp/porta.server";
import { recusarAgentesPublicos } from "@/mcp/publico";

export const Route = createFileRoute("/api/agentes")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const bloqueio = recusarAgentesPublicos();
        if (bloqueio) return bloqueio;
        return guardar(request, () => respostaStatusIa(iaConectada()));
      },
      POST: async ({ request }) => {
        const bloqueio = recusarAgentesPublicos();
        if (bloqueio) return bloqueio;
        const lingua = linguaDoPedido(request.headers.get("accept-language"));
        return guardar(request, async () => {
          let body: unknown;
          try {
            body = await request.json();
          } catch {
            return Response.json(
              { ok: false, codigo: "json_invalido", erro: textoDoCodigo("json_invalido", lingua) },
              { status: 400 },
            );
          }
          const data = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
          const jogo = sanitizeJogo(data.jogo);
          if (!jogo) {
            return Response.json(
              { ok: false, codigo: "documento_invalido", erro: textoDoCodigo("documento_invalido", lingua) },
              { status: 400 },
            );
          }
          const marcas = await respostaDasMarcas(data);
          if (marcas) return marcas;
          const pedido = typeof data.pedido === "string" ? data.pedido : "";
          const agentes = Array.isArray(data.agentes) ? data.agentes.filter((item) => typeof item === "string") : [];
          const resultado = await rodarAgentes(pedido, agentes, jogo);
          const status = statusDaEquipe(resultado);
          const texto =
            resultado.codigo && ehCodigoAgente(resultado.codigo) ? textoDoCodigo(resultado.codigo, lingua) : resultado.texto;
          return Response.json(
            {
              ok: resultado.ok,
              ...(resultado.codigo ? { codigo: resultado.codigo } : {}),
              texto,
              jogo: resultado.jogo,
              agentes: resultado.agentes,
            },
            { status },
          );
        });
      },
    },
  },
});
