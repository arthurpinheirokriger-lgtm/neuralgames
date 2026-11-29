let pendente: Promise<string | null> | null = null;

export function tokenDaMesa(): Promise<string | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  pendente ??= fetch("/api/credencial", { headers: { accept: "application/json" } })
    .then(async (resposta) => {
      if (!resposta.ok) return null;
      const data = (await resposta.json()) as { token?: string };
      return data.token || null;
    })
    .catch(() => null);
  return pendente;
}

export async function fetchAutenticado(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (!headers.has("accept")) headers.set("accept", "application/json");
  const token = await tokenDaMesa();
  if (token && !headers.has("authorization")) headers.set("authorization", `Bearer ${token}`);
  return fetch(url, { ...init, headers });
}
