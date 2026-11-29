import { createFileRoute } from "@tanstack/react-router";
import { tratarLista } from "@/mcp/lista.server";

export const Route = createFileRoute("/api/lista")({
  server: {
    handlers: {
      GET: async ({ request }) => tratarLista(request),
      POST: async ({ request }) => tratarLista(request),
    },
  },
});
