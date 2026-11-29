import { createFileRoute } from "@tanstack/react-router";
import { PaginaConectar } from "@/web/pagina-conectar";

export const Route = createFileRoute("/conectar")({
  head: () => ({
    meta: [
      { title: "Conectar — Neuron Hub" },
      { name: "description", content: "Conectar ChatGPT, Claude ou Grok ao motor no seu computador." },
    ],
  }),
  component: () => <PaginaConectar lingua="pt" />,
});
