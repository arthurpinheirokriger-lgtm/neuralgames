import { createFileRoute } from "@tanstack/react-router";
import { PaginaLista } from "@/web/pagina-lista";
import { TEXTOS } from "@/web/textos";

export const Route = createFileRoute("/lista")({
  head: () => ({
    meta: [
      { title: `${TEXTOS.pt.cta} — Neuron Hub` },
      { name: "description", content: TEXTOS.pt.nota },
    ],
  }),
  component: () => <PaginaLista lingua="pt" />,
});
