import { createFileRoute } from "@tanstack/react-router";
import { PaginaConectar } from "@/web/pagina-conectar";

export const Route = createFileRoute("/en/connect")({
  head: () => ({
    meta: [
      { title: "Connect — Neuron Hub" },
      { name: "description", content: "Connect ChatGPT, Claude or Grok to the engine on your computer." },
    ],
  }),
  component: () => <PaginaConectar lingua="en" />,
});
