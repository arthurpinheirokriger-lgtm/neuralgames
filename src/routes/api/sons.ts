import { createFileRoute } from "@tanstack/react-router";
import { contextoPacksDoAmbiente } from "@/mcp/packs-remotos";
import { guardar } from "@/mcp/porta.server";
import { ausenteNoPublico } from "@/mcp/publico";
import { tratarSonsHttp } from "@/mcp/sons-disco";

export const Route = createFileRoute("/api/sons")({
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
        return guardar(request, () => tratarSonsHttp(request, contextoPacksDoAmbiente()));
      },
      POST: async ({ request }) => {
        const ausente = ausenteNoPublico();
        if (ausente) return ausente;
        return guardar(request, () => tratarSonsHttp(request, contextoPacksDoAmbiente()));
      },
    },
  },
});
