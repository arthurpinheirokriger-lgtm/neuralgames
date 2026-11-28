import { createFileRoute } from "@tanstack/react-router";
import { abrirProjeto } from "@/mcp/projetos.server";
import { guardar } from "@/mcp/porta.server";

export const Route = createFileRoute("/api/projetos/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        guardar(request, async () => {
          const projeto = await abrirProjeto(params.id);
          if (!projeto) return Response.json({ erro: "projeto não encontrado" }, { status: 404 });
          return Response.json(projeto);
        }),
    },
  },
});
