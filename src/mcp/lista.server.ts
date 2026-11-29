import { deployPublico } from "./publico.ts";

const TABELA = "neuralgames_waitlist";
const TABELA_SAIDA = "neuralgames_waitlist_saida";
const JANELA_MS = 10 * 60 * 1000;
const TETO = 5;

const baldes = new Map<string, number[]>();

export function zerarLimiteLista() {
  baldes.clear();
}

export function listaAberta(env: NodeJS.ProcessEnv = process.env): boolean {
  return urlSupabase(env) !== null && Boolean(env.SUPABASE_ANON_KEY?.trim());
}

function urlSupabase(env: NodeJS.ProcessEnv): string | null {
  const bruto = env.SUPABASE_URL?.trim().replace(/\/+$/, "") ?? "";
  if (!bruto) return null;
  try {
    const url = new URL(bruto);
    if (url.protocol !== "https:") return null;
    if (!url.hostname.endsWith(".supabase.co")) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function normalizarEmail(valor: unknown): string | null {
  if (typeof valor !== "string") return null;
  const email = valor.trim().toLowerCase();
  if (email.length < 6 || email.length > 320) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

function ipDe(request: Request, env: NodeJS.ProcessEnv): string {
  const real = request.headers.get("x-real-ip")?.trim().slice(0, 80) ?? "";
  if (deployPublico(env)) return real || "desconhecido";
  if (real) return real;
  const encaminhado = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  return (encaminhado || "desconhecido").slice(0, 80);
}

export function dentroDoLimite(chave: string, agora = Date.now()): boolean {
  const recentes = (baldes.get(chave) ?? []).filter((marca) => agora - marca < JANELA_MS);
  if (recentes.length >= TETO) {
    baldes.set(chave, recentes);
    return false;
  }
  recentes.push(agora);
  baldes.set(chave, recentes);
  return true;
}

function json(body: unknown, status: number) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

async function lerCampos(request: Request): Promise<Record<string, unknown>> {
  const tipo = (request.headers.get("content-type") ?? "").toLowerCase();
  if (tipo.includes("application/json")) {
    try {
      const data = (await request.json()) as unknown;
      if (data && typeof data === "object" && !Array.isArray(data)) return data as Record<string, unknown>;
    } catch {
      return {};
    }
    return {};
  }
  const bruto = await request.text();
  const params = new URLSearchParams(bruto);
  return {
    email: params.get("email") ?? "",
    lang: params.get("lang") ?? "",
    sair: params.get("sair") ?? "",
    empresa: params.get("empresa") ?? "",
  };
}

/**
 * Grava na lista. Não registra o e-mail em log nem o devolve na resposta.
 * 201 e duplicata (409 / 23505) usam a mesma resposta.
 */
export async function tratarLista(
  request: Request,
  env: NodeJS.ProcessEnv = process.env,
  buscar: typeof fetch = fetch,
): Promise<Response> {
  if (request.method.toUpperCase() === "GET") {
    return json({ aberto: listaAberta(env) }, 200);
  }
  if (request.method.toUpperCase() !== "POST") return json({ ok: false }, 405);
  if (!listaAberta(env)) return json({ aberto: false }, 503);
  if (!dentroDoLimite(ipDe(request, env))) return json({ ok: false, erro: "limite" }, 429);

  const campos = await lerCampos(request);
  if (texto(campos.empresa).trim()) return json({ ok: true }, 200);

  const email = normalizarEmail(campos.email);
  if (!email) return json({ ok: false, erro: "invalido" }, 400);
  const lang = campos.lang === "en" ? "en" : "pt-BR";
  const sair = campos.sair === true || campos.sair === "1" || campos.sair === "on" || campos.sair === "true";
  const origem = urlSupabase(env);
  const chave = env.SUPABASE_ANON_KEY?.trim() ?? "";
  if (!origem || !chave) return json({ aberto: false }, 503);

  const tabela = sair ? TABELA_SAIDA : TABELA;
  const destino = `${origem}/rest/v1/${tabela}`;
  let resposta: Response;
  try {
    resposta = await buscar(destino, {
      method: "POST",
      headers: {
        apikey: chave,
        "content-type": "application/json",
        prefer: "return=minimal",
      },
      body: JSON.stringify({ email, lang, source: "neuron-hub" }),
    });
  } catch {
    return json({ ok: false, erro: "falha" }, 502);
  }

  if (resposta.status === 201 || resposta.status === 204) return json({ ok: true }, 200);
  if (resposta.status === 409) return json({ ok: true }, 200);
  let codigo = "";
  try {
    const corpo = (await resposta.json()) as { code?: unknown };
    codigo = typeof corpo.code === "string" ? corpo.code : "";
  } catch {
    codigo = "";
  }
  if (codigo === "23505") return json({ ok: true }, 200);
  return json({ ok: false, erro: "falha" }, 502);
}
