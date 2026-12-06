import { sanitizeJogo, type Jogo } from "./document";
import { resolveTool } from "./schema";
import { handleRpc, type RpcId, type RpcResponse } from "./rpc";
import { textoFerramentaPublica } from "./publico";
import {
  abrirGuardado,
  guardarJogo,
  listarGuardados,
  memoriaDoNavegador,
  type ItemGuardado,
  type Memoria,
} from "./biblioteca-local";

export { abrirGuardado, guardarJogo, listarGuardados, type ItemGuardado };

function idDe(data: Record<string, unknown>): RpcId {
  return typeof data.id === "string" || typeof data.id === "number" ? data.id : null;
}

function resposta(id: RpcId, text: string, jogo: Jogo | null, isError = false): RpcResponse {
  return {
    jsonrpc: "2.0",
    id,
    result: { content: [{ type: "text", text }], structuredContent: { jogo }, isError },
  };
}

/**
 * Ferramentas que, no endereço público, rodam no navegador.
 * Não chama /api/mcp e não lê token.
 */
export function responderNoNavegador(body: unknown, memoria: Memoria | null = memoriaDoNavegador()): RpcResponse | RpcResponse[] {
  if (!body || typeof body !== "object" || Array.isArray(body)) return handleRpc(body);
  const data = body as Record<string, unknown>;
  if (data.method !== "tools/call") return handleRpc(body);
  const params =
    data.params && typeof data.params === "object" && !Array.isArray(data.params)
      ? (data.params as Record<string, unknown>)
      : {};
  const nome = resolveTool(typeof params.name === "string" ? params.name : "");
  const args =
    params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments)
      ? (params.arguments as Record<string, unknown>)
      : {};
  const id = idDe(data);
  const jogo = sanitizeJogo(params.jogo);

  if (nome === "projeto.salvar") {
    if (!jogo) return resposta(id, "documento inválido", null, true);
    try {
      const salvo = guardarJogo(
        typeof args.nome === "string" && args.nome.trim() ? args.nome : jogo.titulo || "jogo",
        jogo,
        typeof args.id === "string" ? args.id : "",
        memoria,
      );
      return resposta(id, `projeto ${salvo.id} /jogar/${salvo.id}`, jogo);
    } catch {
      return resposta(id, "Não foi possível guardar neste navegador.", jogo, true);
    }
  }
  if (nome === "projeto.abrir") {
    const aberto = abrirGuardado(typeof args.id === "string" ? args.id : "", memoria);
    if (!aberto) return resposta(id, "projeto não encontrado", jogo, true);
    return resposta(id, `projeto ${aberto.id} ${aberto.nome} /jogar/${aberto.id}`, aberto.jogo);
  }
  if (nome === "projeto.listar") {
    const lista = listarGuardados(memoria);
    return resposta(id, lista.length ? lista.map((item) => `${item.id} ${item.nome}`).join(" · ") : "nenhum projeto", jogo);
  }
  const especial = textoFerramentaPublica(nome, args);
  if (especial) return resposta(id, especial.texto, jogo, especial.erro);
  return handleRpc(body);
}
