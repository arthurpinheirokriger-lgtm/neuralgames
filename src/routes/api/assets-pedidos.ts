import { createFileRoute } from "@tanstack/react-router";
import { contextoDoAmbiente, tratarPedidosHttp } from "@/mcp/asset-packs";
import { guardar } from "@/mcp/porta.server";

export const Route = createFileRoute("/api/assets-pedidos")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => guardar(request, () => new Response(null, { status: 204 })),
      GET: async ({ request }) =>
        guardar(request, () => tratarPedidosHttp(request, contextoDoAmbiente())),
      POST: async ({ request }) =>
        guardar(request, () => tratarPedidosHttp(request, contextoDoAmbiente())),
    },
  },
});
