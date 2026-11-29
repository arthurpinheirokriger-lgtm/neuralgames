import { createFileRoute } from "@tanstack/react-router";
import { executar, linguagemDe } from "@/mcp/run.server";
import { guardar } from "@/mcp/porta.server";
import { ausenteNoPublico } from "@/mcp/publico";

export const Route = createFileRoute("/api/run")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const ausente = ausenteNoPublico();
        if (ausente) return ausente;
        return guardar(request, async () => {
          let body: unknown;
          try {
            body = await request.json();
          } catch {
            return Response.json({ ok: false, text: "JSON inválido" }, { status: 400 });
          }
          const data = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
          const lingua = linguagemDe(data.linguagem);
          if (!lingua) return Response.json({ ok: false, text: "linguagem inválida" }, { status: 400 });
          const fonte = typeof data.fonte === "string" ? data.fonte : "";
          const saida = await executar(lingua, fonte);
          return Response.json(saida);
        });
      },
    },
  },
});
