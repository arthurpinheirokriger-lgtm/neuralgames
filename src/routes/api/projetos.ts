import { createFileRoute } from "@tanstack/react-router";
import { sanitizeJogo } from "@/mcp/document";
import { listarProjetos, salvarProjeto } from "@/mcp/projetos.server";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept",
};

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: CORS });
}

export const Route = createFileRoute("/api/projetos")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async () => json({ projetos: await listarProjetos() }),
      POST: async ({ request }) => {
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
        return json({ id: projeto.id, nome: projeto.nome, url: `/jogar/${projeto.id}` });
      },
    },
  },
});
