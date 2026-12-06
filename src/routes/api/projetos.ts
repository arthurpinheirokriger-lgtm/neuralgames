import { createFileRoute } from "@tanstack/react-router";
import { sanitizeJogo } from "@/mcp/document";
import { listarProjetos, salvarProjeto } from "@/mcp/projetos.server";
import { guardar } from "@/mcp/porta.server";
import { ausenteNoPublico } from "@/mcp/publico";

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export const Route = createFileRoute("/api/projetos")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => {
        const ausente = ausenteNoPublico();
        if (ausente) return ausente;
        return guardar(request, () => new Response(null, { status: 204 }));
      },
      GET: async ({ request }) => {
        const ausente = ausenteNoPublico();
        if (ausente) return ausente;
        return guardar(request, async () => json({ projetos: await listarProjetos() }));
      },
      POST: async ({ request }) => {
        const ausente = ausenteNoPublico();
        if (ausente) return ausente;
        return guardar(request, async () => {
          let body: unknown;
          try {
            body = await request.json();
          } catch {
            return json({ erro: "JSON inválido" }, 400);
          }
          const data = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
          const jogo = sanitizeJogo(data.jogo);
          if (!jogo) return json({ erro: "documento inválido" }, 400);
          const nome = typeof data.nome === "string" && data.nome.trim() ? data.nome.trim() : jogo.titulo || "jogo";
          const id = typeof data.id === "string" ? data.id : "";
          const projeto = await salvarProjeto(nome, jogo, id);
          return json({
            id: projeto.id,
            nome: projeto.nome,
            url: `/jogar/${projeto.id}`,
            atualizado: projeto.atualizado,
          });
        });
      },
    },
  },
});
