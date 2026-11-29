import { createFileRoute } from "@tanstack/react-router";
import { Home } from "@/web/home";
import { TEXTOS } from "@/web/textos";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Neuron Hub" },
      { name: "description", content: TEXTOS.pt.sub },
    ],
  }),
  component: () => <Home lingua="pt" />,
});
