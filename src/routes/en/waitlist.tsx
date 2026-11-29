import { createFileRoute } from "@tanstack/react-router";
import { PaginaLista } from "@/web/pagina-lista";
import { TEXTOS } from "@/web/textos";

export const Route = createFileRoute("/en/waitlist")({
  head: () => ({
    meta: [
      { title: `${TEXTOS.en.cta} — Neuron Hub` },
      { name: "description", content: TEXTOS.en.nota },
    ],
  }),
  component: () => <PaginaLista lingua="en" />,
});