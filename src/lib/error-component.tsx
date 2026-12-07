import type { ErrorComponentProps } from "@tanstack/react-router";
import { useRouterState } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { lerLinguaGuardada, linguaDaRota } from "@/mcp/lingua-ui";
import { TEXTOS, type Lingua } from "@/web/textos";

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return fallback;
}

export function AppErrorComponent({ error }: ErrorComponentProps) {
  const pathname = useRouterState({ select: (estado) => estado.location.pathname });
  const [guardada, setGuardada] = useState<Lingua | null>(() =>
    typeof window === "undefined" ? null : lerLinguaGuardada(),
  );
  useEffect(() => {
    const lida = lerLinguaGuardada();
    setGuardada(lida);
    const lingua = linguaDaRota(pathname, lida);
    document.documentElement.lang = lingua === "en" ? "en" : "pt";
  }, [pathname]);
  const t = TEXTOS[linguaDaRota(pathname, guardada)].paginas;
  return (
    <main
      className={
        "flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center " +
        "bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50"
      }
    >
      <span className="text-red-500" aria-hidden="true">
        <TriangleAlert className="size-10" strokeWidth={2} />
      </span>
      <h1 className="text-lg font-semibold">{t.erroTitulo}</h1>
      <p className="max-w-md text-sm break-words text-zinc-500 dark:text-zinc-400">
        {errorMessage(error, t.erroCorpo)}
      </p>
    </main>
  );
}
