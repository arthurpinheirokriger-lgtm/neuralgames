import { useEffect, useState } from "react";
import { createRootRoute, HeadContent, Outlet, Scripts, useRouterState } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { EVENTO_LINGUA, langDoDocumento, lerLinguaGuardada } from "@/mcp/lingua-ui";
import { PaginaNaoEncontrada } from "@/web/nao-encontrada";
import type { Lingua } from "@/web/textos";
import appCss from "../styles.css?url";

const TEMA_BOOT = `try{var t=localStorage.getItem("neuralgames.tema");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

function Documento() {
  const pathname = useRouterState({ select: (estado) => estado.location.pathname });
  const [escolhida, setEscolhida] = useState<Lingua | null>(null);
  useEffect(() => {
    const aoMudar = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (detail === "en" || detail === "pt") setEscolhida(detail);
    };
    window.addEventListener(EVENTO_LINGUA, aoMudar);
    return () => window.removeEventListener(EVENTO_LINGUA, aoMudar);
  }, []);
  // No servidor não há idioma guardado. No cliente a leitura entra no primeiro
  // render, e o evento acompanha o seletor da mesa.
  const guardada = escolhida ?? (typeof window === "undefined" ? null : lerLinguaGuardada());
  return (
    <html lang={langDoDocumento(pathname, guardada)} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEMA_BOOT }} />
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <AuthProvider>
          <Outlet />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Neuron Hub" },
      { name: "theme-color", content: "#0b0d12" },
      { name: "description", content: "Um estúdio onde as IAs trabalham juntas." },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/__grok/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/__grok/icon-180.png" },
    ],
  }),
  component: Documento,
  notFoundComponent: PaginaNaoEncontrada,
});
