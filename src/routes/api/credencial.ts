import { createFileRoute } from "@tanstack/react-router";
import { responderCredencial } from "@/mcp/porta.server";
import { ausenteNoPublico } from "@/mcp/publico";

export const Route = createFileRoute("/api/credencial")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const ausente = ausenteNoPublico();
        if (ausente) return ausente;
        return responderCredencial(request);
      },
    },
  },
});
