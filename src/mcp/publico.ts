/**
 * Deploy público na Vercel. Qualquer uma de VERCEL, VERCEL_ENV ou VERCEL_URL
 * já basta. NEURALGAMES_LOCAL não desliga esse modo.
 * Sem variável da Vercel, o comportamento local não muda.
 */

type Env = {
  VERCEL?: string;
  VERCEL_ENV?: string;
  VERCEL_URL?: string;
  VERCEL_BRANCH_URL?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
  NEURALGAMES_LOCAL?: string;
};

function ambiente(env?: Env): Env {
  if (env) return env;
  if (typeof process === "undefined") return {};
  return process.env;
}

function definido(valor: string | undefined): boolean {
  return typeof valor === "string" && valor.trim() !== "";
}

export function deployPublico(env?: Env): boolean {
  const atual = ambiente(env);
  // NEURALGAMES_LOCAL é ignorado de propósito: não reabre o modo local na Vercel.
  return definido(atual.VERCEL) || definido(atual.VERCEL_ENV) || definido(atual.VERCEL_URL);
}

/** 404 no deploy público. Fora dele, null. */
export function ausenteNoPublico(): Response | null {
  if (!deployPublico()) return null;
  return new Response(null, { status: 404 });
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

export type LinguaMensagem = "pt" | "en";

export function linguaPedida(valor: unknown): LinguaMensagem {
  const texto = typeof valor === "string" ? valor.trim().toLowerCase() : "";
  if (texto === "en" || texto.startsWith("en-")) return "en";
  return "pt";
}

export function mensagemBuscaVazia(lingua: LinguaMensagem = "pt"): string {
  return lingua === "en" ? "No pack matches the search." : "Nenhum pack corresponde à busca.";
}

export function mensagemCatalogoVazio(lingua: LinguaMensagem = "pt"): string {
  return lingua === "en" ? "No packs in the catalog." : "Nenhum pack no catálogo.";
}

/** Resposta das ferramentas que não podem tocar no SSD nem num servidor de IA. */
export function textoFerramentaPublica(
  nome: string,
  args?: Record<string, unknown>,
): { texto: string; erro: boolean } | null {
  const lingua = linguaPedida(args?.lingua);
  if (nome === "agentes.rodar" || nome === "agents.run") return { texto: TEXTO_SEM_IA, erro: true };
  if (nome === "assets_search") return { texto: mensagemBuscaVazia(lingua), erro: false };
  if (nome === "assets_list_packs") return { texto: mensagemCatalogoVazio(lingua), erro: false };
  if (nome === "assets_request_install" || nome === "assets_install") {
    return { texto: "Instalação de assets desligada neste endereço. Nada foi copiado.", erro: true };
  }
  if (nome === "packs_list") {
    const busca = typeof args?.busca === "string" ? args.busca.trim() : "";
    return { texto: busca ? mensagemBuscaVazia(lingua) : mensagemCatalogoVazio(lingua), erro: false };
  }
  if (nome === "install_pack") {
    return { texto: "Instalação de assets desligada neste endereço. Nada foi baixado.", erro: true };
  }
  return null;
}

/** true no loopback e em qualquer processo que não seja o deploy público. */
export function enderecoLocal(): boolean {
  if (typeof window === "undefined") return !deployPublico();
  const host = window.location.hostname.replace(/^\[|\]$/g, "");
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}
