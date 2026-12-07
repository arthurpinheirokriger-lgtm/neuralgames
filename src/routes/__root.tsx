import { createRootRoute, HeadContent, Outlet, Scripts, useRouterState } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { PaginaNaoEncontrada } from "@/web/nao-encontrada";
import appCss from "../styles.css?url";

const TEMA_BOOT = `try{var t=localStorage.getItem("neuralgames.tema");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

function Documento() {
  const pathname = useRouterState({ select: (estado) => estado.location.pathname });
  const ingles = pathname === "/en" || pathname.startsWith("/en/");
  return (
    <html lang={ingles ? "en" : "pt"} suppressHydrationWarning>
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
