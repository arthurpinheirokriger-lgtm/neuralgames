/**
 * Deploy público na Vercel. `VERCEL=1` é da própria plataforma.
 * Sem essa variável o comportamento local não muda.
 */

type Env = {
  VERCEL?: string;
  VERCEL_URL?: string;
  VERCEL_BRANCH_URL?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
};

function ambiente(env?: Env): Env {
  if (env) return env;
  if (typeof process === "undefined") return {};
  return process.env;
}

export function deployPublico(env?: Env): boolean {
  return ambiente(env).VERCEL === "1";
}

/** Hosts do próprio deploy. Fora da Vercel a lista é vazia. */
export function hostsPublicos(env?: Env): string[] {
  const atual = ambiente(env);
  if (!deployPublico(atual)) return [];
  const brutos = [atual.VERCEL_URL, atual.VERCEL_BRANCH_URL, atual.VERCEL_PROJECT_PRODUCTION_URL];
  const hosts: string[] = [];
  for (const item of brutos) {
    const limpo = (item ?? "")
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .split("/")[0]
      ?.replace(/:\d+$/, "");
    if (limpo) hosts.push(limpo);
  }
  return [...new Set(hosts)];
}

export const TEXTO_SEM_IA =
  "Neste endereço a equipe não chama um servidor de IA. Conecte as IAs no seu computador.";

/** 403 no deploy público. Fora dele, null, e a rota segue como hoje. */
export function recusarAgentesPublicos(): Response | null {
  if (!deployPublico()) return null;
  return Response.json({ ok: false, erro: "Neste endereço a equipe não chama um servidor de IA." }, { status: 403 });
}

/** Resposta das ferramentas que não podem tocar no SSD nem num servidor de IA. */
export function textoFerramentaPublica(nome: string): { texto: string; erro: boolean } | null {
  if (nome === "agentes.rodar" || nome === "agents.run") return { texto: TEXTO_SEM_IA, erro: true };
  if (nome === "assets_list_packs" || nome === "assets_search") return { texto: "Nenhum pack no catálogo.", erro: false };
  if (nome === "assets_request_install" || nome === "assets_install") {
    return { texto: "Instalação de assets desligada neste endereço. Nada foi copiado.", erro: true };
  }
  return null;
}

/** true no loopback e em qualquer processo que não seja o deploy público. */
export function enderecoLocal(): boolean {
  if (typeof window === "undefined") return !deployPublico();
  const host = window.location.hostname.replace(/^\[|\]$/g, "");
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}
