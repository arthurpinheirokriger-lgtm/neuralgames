import { createHash, timingSafeEqual } from "node:crypto";
import { deployPublico, hostsPublicos } from "./publico.ts";

const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1"]);

export type Acesso = {
  token: string;
  hosts: string[];
  origens: string[];
  cors: string[];
};

export type Decisao =
  | { ok: true; cors: Headers }
  | { ok: false; status: 401 | 403 | 415; mensagem: string; cors: Headers };

function lista(valor: string | undefined): string[] {
  return (valor ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function acessoDoAmbiente(env: NodeJS.ProcessEnv = process.env): Acesso {
  return {
    token: env.NEURALGAMES_MCP_TOKEN?.trim() ?? "",
    hosts: [...new Set([...lista(env.NEURALGAMES_HOST_ALLOWLIST).map((item) => item.toLowerCase()), ...hostsPublicos(env)])],
    origens: lista(env.NEURALGAMES_ORIGIN_ALLOWLIST),
    cors: lista(env.NEURALGAMES_CORS_ALLOWLIST).map((item) => item.replace(/\/+$/, "")),
  };
}

export function normalizarHost(valor: string): string {
  const host = valor.trim().toLowerCase();
  if (host.startsWith("[") && host.endsWith("]")) return host.slice(1, -1);
  return host;
}

/** Host de um cabeçalho `Host` (`127.0.0.1:8080`, `[::1]:8080`) ou de um hostname. */
export function nomeHost(valor: string | null | undefined): string {
  if (!valor) return "";
  const bruto = valor.trim().toLowerCase();
  if (bruto.startsWith("[")) {
    const fim = bruto.indexOf("]");
    return fim === -1 ? "" : bruto.slice(1, fim);
  }
  const corte = bruto.lastIndexOf(":");
  if (corte > -1 && /^\d+$/.test(bruto.slice(corte + 1))) return bruto.slice(0, corte);
  return bruto;
}

export function hostDaOrigem(origin: string): string {
  try {
    return normalizarHost(new URL(origin).hostname);
  } catch {
    return "";
  }
}

function hostPermitido(host: string, acesso: Acesso): boolean {
  return LOOPBACK.has(host) || acesso.hosts.includes(host);
}

function origemPermitida(origin: string, acesso: Acesso): boolean {
  const host = hostDaOrigem(origin);
  if (host && hostPermitido(host, acesso)) return true;
  const limpa = origin.replace(/\/+$/, "");
  return acesso.origens.some((item) => {
    if (item.includes("://")) return item.replace(/\/+$/, "") === limpa;
    return item.toLowerCase() === host;
  });
}

export function tokenConfere(recebido: string, esperado: string): boolean {
  if (!esperado || !recebido) return false;
  const a = createHash("sha256").update(recebido).digest();
  const b = createHash("sha256").update(esperado).digest();
  return timingSafeEqual(a, b);
}

function bearer(authorization: string | null): string {
  if (!authorization) return "";
  const match = /^Bearer\s+(\S+)\s*$/i.exec(authorization);
  return match?.[1] ?? "";
}

function ehJson(contentType: string | null): boolean {
  if (!contentType) return false;
  return contentType.split(";", 1)[0]?.trim().toLowerCase() === "application/json";
}

function corsDe(origin: string | null, acesso: Acesso): Headers {
  const headers = new Headers();
  if (!origin) return headers;
  const limpa = origin.replace(/\/+$/, "");
  if (!acesso.cors.includes(limpa)) return headers;
  headers.set("access-control-allow-origin", limpa);
  headers.set("access-control-allow-methods", "GET, POST, OPTIONS");
  headers.set("access-control-allow-headers", "Content-Type, Accept, Authorization");
  headers.set("vary", "Origin");
  return headers;
}

const TOKEN = {
  pt: { ausente: "token ausente", invalido: "token inválido" },
  en: { ausente: "missing token", invalido: "invalid token" },
} as const;

export function linguaDoPedido(acceptLanguage: string | null | undefined): "pt" | "en" {
  const primeiro = (acceptLanguage ?? "").split(",")[0]?.trim().toLowerCase().split(";")[0] ?? "";
  if (primeiro.startsWith("en")) return "en";
  return "pt";
}

export function decidirAcesso(input: {
  method: string;
  host: string | null;
  origin: string | null;
  contentType: string | null;
  authorization: string | null;
  sessao: boolean;
  acesso: Acesso;
  exigeJson: boolean;
  preflight: boolean;
  lingua?: "pt" | "en";
}): Decisao {
  const cors = corsDe(input.origin, input.acesso);
  const host = nomeHost(input.host);
  if (!host || !hostPermitido(host, input.acesso)) {
    return { ok: false, status: 403, mensagem: "origem recusada", cors };
  }
  if (input.origin && !origemPermitida(input.origin, input.acesso)) {
    return { ok: false, status: 403, mensagem: "origem recusada", cors };
  }
  if (input.exigeJson && !ehJson(input.contentType)) {
    return { ok: false, status: 415, mensagem: "content-type deve ser application/json", cors };
  }
  if (!input.preflight && !input.sessao) {
    const copia = TOKEN[input.lingua ?? "pt"];
    const recebido = bearer(input.authorization);
    if (!recebido) return { ok: false, status: 401, mensagem: copia.ausente, cors };
    if (!tokenConfere(recebido, input.acesso.token)) return { ok: false, status: 401, mensagem: copia.invalido, cors };
  }
  return { ok: true, cors };
}

function aplicarCors(response: Response, cors: Headers): Response {
  if ([...cors.keys()].length === 0) return response;
  const headers = new Headers(response.headers);
  cors.forEach((valor, chave) => headers.set(chave, valor));
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function recusa(status: number, mensagem: string, cors: Headers): Response {
  return aplicarCors(Response.json({ erro: mensagem }, { status }), cors);
}

export async function sessaoHttp(request: Request): Promise<boolean> {
  if (process.env.VITE_AUTH_ENABLED === "false") return false;
  const cookie = request.headers.get("cookie") ?? "";
  if (!cookie.includes("grok-auth.session")) return false;
  try {
    const { auth, authConfigured } = await import("../lib/auth/server");
    if (!authConfigured) return false;
    const session = await auth.api.getSession({ headers: request.headers });
    return Boolean(session?.user);
  } catch {
    return false;
  }
}

function hostDoPedido(request: Request): string | null {
  return request.headers.get("host") ?? new URL(request.url).host;
}

export async function guardar(
  request: Request,
  next: () => Promise<Response> | Response,
  opcoes: { acesso?: Acesso; sessao?: () => Promise<boolean>; json?: boolean; preflight?: boolean } = {},
): Promise<Response> {
  const metodo = request.method.toUpperCase();
  const preflight = opcoes.preflight ?? metodo === "OPTIONS";
  const exigeJson = opcoes.json ?? (!preflight && (metodo === "POST" || metodo === "PUT" || metodo === "PATCH"));
  const sessaoPedida = opcoes.sessao ? await opcoes.sessao() : await sessaoHttp(request);
  const sessao = deployPublico() ? false : sessaoPedida;
  const decisao = decidirAcesso({
    method: metodo,
    host: hostDoPedido(request),
    origin: request.headers.get("origin"),
    contentType: request.headers.get("content-type"),
    authorization: request.headers.get("authorization"),
    sessao,
    acesso: opcoes.acesso ?? acessoDoAmbiente(),
    exigeJson,
    preflight,
    lingua: linguaDoPedido(request.headers.get("accept-language")),
  });
  if (!decisao.ok) return recusa(decisao.status, decisao.mensagem, decisao.cors);
  return aplicarCors(await next(), decisao.cors);
}

/** Pedido vindo da página no loopback. O navegador marca Sec-Fetch-Site e o script da página não altera isso. */
export function pedidoVeioDaMesa(request: Request): boolean {
  const host = nomeHost(hostDoPedido(request));
  const origin = request.headers.get("origin");
  const site = (request.headers.get("sec-fetch-site") ?? "").trim().toLowerCase();
  const referer = request.headers.get("referer");
  const hostOrigem = origin ? hostDaOrigem(origin) : "";
  const hostReferer = referer ? hostDaOrigem(referer) : "";
  // O Chrome omite Origin no GET same-origin e manda Referer do próprio host.
  const origemOk = hostOrigem === host || (!origin && hostReferer === host);
  return LOOPBACK.has(host) && origemOk && site === "same-origin";
}

/** Token só para a página da mesa, no mesmo host loopback. Sem CORS. No deploy público, 404. */
export function responderCredencial(request: Request, acesso: Acesso = acessoDoAmbiente()): Response {
  if (deployPublico()) return new Response(null, { status: 404 });
  if (!pedidoVeioDaMesa(request)) return Response.json({ erro: "origem recusada" }, { status: 403 });
  if (!acesso.token) return Response.json({ erro: "NEURALGAMES_MCP_TOKEN não definido" }, { status: 401 });
  return Response.json({ token: acesso.token });
}
