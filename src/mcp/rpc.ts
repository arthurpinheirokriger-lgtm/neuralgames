import { applyTool } from "./apply";
import { emptyJogo, sanitizeJogo, type Jogo } from "./document";
import type { Proposta, ProvaVista } from "./playtest";
import { PROTOCOLO, TOOLS } from "./schema";

export type RpcId = string | number | null;

export type RpcResponse = {
  jsonrpc: "2.0";
  id: RpcId;
  result?: unknown;
  error?: { code: number; message: string };
};

const INSTRUCTIONS =
  `NeuralGames ${PROTOCOLO} é uma engine de jogos e IA. agentes.rodar manda um pedido à IA conectada. Cada agente tem acesso a todas as ferramentas e eles trabalham ao mesmo tempo. projeto.salvar guarda o jogo. javascript, python com def tick e c++ com void tick() entram na cena. play_test prova sem desenhar. A proposta volta só na resposta desta chamada: não é gravada nem fica guardada. A pessoa testa o conserto na prévia. A IA não grava o conserto. Packs do SSD: assets_list_packs, assets_search, assets_request_install e assets_install. Packs do manifesto: packs_list e install_pack. install_pack só abre pedido. A pessoa aprova na aba Packs do estúdio. A IA não aprova.`;

function fail(id: RpcId, code: number, message: string): RpcResponse {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

function ok(id: RpcId, result: unknown): RpcResponse {
  return { jsonrpc: "2.0", id, result };
}

function readJogo(params: Record<string, unknown>): { jogo: Jogo; erro: string | null } {
  if (params.jogo === undefined) return { jogo: emptyJogo(), erro: null };
  const jogo = sanitizeJogo(params.jogo);
  if (!jogo) return { jogo: emptyJogo(), erro: "params.jogo não é um documento version 1" };
  return { jogo, erro: null };
}

function toolResult(
  id: RpcId,
  text: string,
  jogo: Jogo,
  isError: boolean,
  extra?: { prova?: ProvaVista; proposta?: Proposta },
): RpcResponse {
  const structured: { jogo: Jogo; prova?: ProvaVista; proposta?: Proposta } = { jogo };
  if (extra?.prova) structured.prova = extra.prova;
  if (extra?.proposta) structured.proposta = extra.proposta;
  return ok(id, {
    content: [{ type: "text", text }],
    structuredContent: structured,
    isError,
  });
}

export function handleRpc(body: unknown): RpcResponse | RpcResponse[] {
  if (Array.isArray(body)) {
    if (!body.length || body.length > 20) return fail(null, -32600, "lote JSON-RPC vazio ou grande demais");
    return body.map((item) => {
      const one = handleRpc(item);
      return Array.isArray(one) ? fail(null, -32600, "lote aninhado") : one;
    });
  }
  const data = body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  if (!data || data.jsonrpc !== "2.0" || typeof data.method !== "string") {
    return fail(null, -32600, "pedido JSON-RPC inválido");
  }
  const id = (typeof data.id === "string" || typeof data.id === "number" ? data.id : null) as RpcId;
  const params = data.params && typeof data.params === "object" && !Array.isArray(data.params) ? (data.params as Record<string, unknown>) : {};
  const method = data.method;

  if (method === "initialize") {
    return ok(id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: { listChanged: false }, resources: {}, prompts: {} },
      serverInfo: { name: "neuralgames-mcp", version: PROTOCOLO, title: "NeuralGames" },
      instructions: INSTRUCTIONS,
    });
  }

  if (method === "ping" || method === "notifications/initialized") return ok(id, {});

  if (method === "tools/list") {
    return ok(id, {
      tools: TOOLS.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    });
  }

  if (method === "tools/call") {
    const name = typeof params.name === "string" ? params.name : "";
    if (!name) return fail(id, -32602, "params.name é obrigatório");
    const loaded = readJogo(params);
    if (loaded.erro) return toolResult(id, loaded.erro, loaded.jogo, true);
    const result = applyTool(loaded.jogo, name, params.arguments ?? {});
    return toolResult(id, result.text, result.jogo, !result.ok, { prova: result.prova, proposta: result.proposta });
  }

  if (method === "resources/list") {
    return ok(id, {
      resources: [
        {
          uri: "jogo://documento",
          name: "Documento do jogo",
          description: "Ficha genérica gravada pelo MCP. Não é um executável.",
          mimeType: "application/json",
        },
      ],
    });
  }

  if (method === "resources/read") {
    const loaded = readJogo(params);
    if (loaded.erro) return fail(id, -32602, loaded.erro);
    return ok(id, {
      contents: [{ uri: "jogo://documento", mimeType: "application/json", text: JSON.stringify(loaded.jogo) }],
    });
  }

  if (method === "prompts/list") {
    return ok(id, {
      prompts: [
        {
          name: "criar-jogo",
          description: "Como gravar um jogo genérico neste MCP, sem executá-lo.",
          arguments: [{ name: "genero", description: "Gênero desejado", required: false }],
        },
      ],
    });
  }

  if (method === "prompts/get") {
    const nome = typeof params.name === "string" ? params.name : "";
    if (nome !== "criar-jogo") return fail(id, -32602, "prompt desconhecido");
    const args = params.arguments && typeof params.arguments === "object" ? (params.arguments as Record<string, unknown>) : {};
    const genero = typeof args.genero === "string" ? args.genero : "outro";
    return ok(id, {
      description: "Roteiro para gravar um jogo",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Grave um jogo de gênero ${genero}. Comece com jogo.definir, depois as entidades. Feche com motor.provar e leia a linha: se travado ou sem_fim, corrija a posição. Mande params.jogo em toda chamada.`,
          },
        },
      ],
    });
  }

  return fail(id, -32601, `método desconhecido: ${method}`);
}

export function jogoFromResult(result: unknown): Jogo | null {
  if (!result || typeof result !== "object") return null;
  const structured = (result as { structuredContent?: { jogo?: unknown } }).structuredContent;
  return structured ? sanitizeJogo(structured.jogo) : null;
}
