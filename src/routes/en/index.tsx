import { createFileRoute } from "@tanstack/react-router";
import { Home } from "@/web/home";
import { TEXTOS } from "@/web/textos";

export const Route = createFileRoute("/en/")({
  head: () => ({
    meta: [
      { title: "Neuron Hub" },
      { name: "description", content: TEXTOS.en.sub },
    ],
  }),
  component: () => <Home lingua="en" />,
});
