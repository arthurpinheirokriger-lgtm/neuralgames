import { createFileRoute } from "@tanstack/react-router";
import { contextoPacksDoAmbiente, tratarPacksHttp } from "@/mcp/packs-remotos";
import { guardar } from "@/mcp/porta.server";

export const Route = createFileRoute("/api/packs-remotos")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => guardar(request, () => new Response(null, { status: 204 })),
      GET: async ({ request }) =>
        guardar(request, () => tratarPacksHttp(request, contextoPacksDoAmbiente())),
      POST: async ({ request }) =>
        guardar(request, () => tratarPacksHttp(request, contextoPacksDoAmbiente())),
    },
  },
});
