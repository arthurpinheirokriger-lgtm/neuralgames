import { createFileRoute } from "@tanstack/react-router";
import { abrirProjeto } from "@/mcp/projetos.server";

const CORS = { "Access-Control-Allow-Origin": "*" };

export const Route = createFileRoute("/api/projetos/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const projeto = await abrirProjeto(params.id);
        if (!projeto) return Response.json({ erro: "projeto não encontrado" }, { status: 404, headers: CORS });
        return Response.json(projeto, { headers: CORS });
      },
    },
  },
});
