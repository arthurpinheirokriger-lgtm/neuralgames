import { createFileRoute } from "@tanstack/react-router";
import { PaginaJogos } from "@/web/pagina-jogos";
import { TEXTOS } from "@/web/textos";

export const Route = createFileRoute("/en/neuralgames")({
  head: () => ({
    meta: [
      { title: "NeuralGames — Neuron Hub" },
      { name: "description", content: TEXTOS.en.jogosApoio },
    ],
  }),
  component: () => <PaginaJogos lingua="en" />,
});
