import { createFileRoute } from "@tanstack/react-router";
import { Console } from "@/mcp/Console";

export const Route = createFileRoute("/estudio")({ component: Estudio });

function Estudio() {
  return <Console />;
}
