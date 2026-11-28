import { createFileRoute } from "@tanstack/react-router";
import { responderCredencial } from "@/mcp/porta.server";

export const Route = createFileRoute("/api/credencial")({
  server: {
    handlers: {
      GET: async ({ request }) => responderCredencial(request),
    },
  },
});
