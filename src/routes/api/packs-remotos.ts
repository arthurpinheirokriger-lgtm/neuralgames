import { createFileRoute } from "@tanstack/react-router";
import { contextoPacksDoAmbiente, tratarPacksHttp } from "@/mcp/packs-remotos";
import { guardar } from "@/mcp/porta.server";
import { ausenteNoPublico } from "@/mcp/publico";

export const Route = createFileRoute("/api/packs-remotos")({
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
        return guardar(request, () => tratarPacksHttp(request, contextoPacksDoAmbiente()));
      },
      POST: async ({ request }) => {
        const ausente = ausenteNoPublico();
        if (ausente) return ausente;
        return guardar(request, () => tratarPacksHttp(request, contextoPacksDoAmbiente()));
      },
    },
  },
});
