import { createFileRoute } from "@tanstack/react-router";
import { Console } from "@/mcp/Console";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <Console />;
}
