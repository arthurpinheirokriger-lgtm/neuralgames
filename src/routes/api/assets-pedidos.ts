import { createFileRoute } from "@tanstack/react-router";
import { contextoDoAmbiente, tratarPedidosHttp } from "@/mcp/asset-packs";
import { guardar } from "@/mcp/porta.server";
import { ausenteNoPublico } from "@/mcp/publico";

export const Route = createFileRoute("/api/assets-pedidos")({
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
        return guardar(request, () => tratarPedidosHttp(request, contextoDoAmbiente()));
      },
      POST: async ({ request }) => {
        const ausente = ausenteNoPublico();
        if (ausente) return ausente;
        return guardar(request, () => tratarPedidosHttp(request, contextoDoAmbiente()));
      },
    },
  },
});
