import { createFileRoute } from "@tanstack/react-router";
import { handleRpc, type RpcResponse } from "@/mcp/rpc";
import { sanitizeJogo, type Jogo } from "@/mcp/document";
import { executar, linguagemDe } from "@/mcp/run.server";
import { rodarAgentes } from "@/mcp/agentes.server";
import { abrirProjeto, listarProjetos, salvarProjeto } from "@/mcp/projetos.server";
import { guardar, linguaDoPedido } from "@/mcp/porta.server";
import { ehFerramentaAsset, executarFerramentaAssets } from "@/mcp/asset-packs";
import { ehFerramentaPack, executarFerramentaPacks } from "@/mcp/packs-remotos";
import { ausenteNoPublico } from "@/mcp/publico";
import { aplicarRegistros } from "@/mcp/origem";
import { PROTOCOLO, resolveTool } from "@/mcp/schema";
import { ehCodigoAgente, textoDoCodigo } from "@/mcp/erros-agentes";
import type { LinguaEquipe } from "@/web/textos-estudio";

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

function comoTexto(valor: unknown) {
  return typeof valor === "string" ? valor : "";
}

function resposta(id: RpcResponse["id"], text: string, jogo: Jogo | null, isError = false, codigo?: string): RpcResponse {
  const structured: { jogo: Jogo | null; codigo?: string } = { jogo };
  if (codigo) structured.codigo = codigo;
  return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text }], structuredContent: structured, isError } };
}

async function despacharProjeto(
  nome: string,
  args: Record<string, unknown>,
  jogo: Jogo | null,
  id: RpcResponse["id"],
  lingua: LinguaEquipe,
): Promise<RpcResponse | null> {
  if (nome !== "projeto.salvar" && nome !== "projeto.abrir" && nome !== "projeto.listar" && nome !== "project.save" && nome !== "project.open" && nome !== "project.list") {
    return null;
  }
  if (nome === "projeto.listar" || nome === "project.list") {
    const lista = await listarProjetos();
    return resposta(id, lista.length ? lista.map((item) => `${item.id} ${item.nome}`).join(" · ") : "nenhum projeto", jogo);
  }
  if (nome === "projeto.abrir" || nome === "project.open") {
    const projeto = await abrirProjeto(comoTexto(args.id));
    if (!projeto) return resposta(id, "projeto não encontrado", jogo, true);
    return resposta(id, `projeto ${projeto.id} ${projeto.nome} /jogar/${projeto.id}`, projeto.jogo);
  }
  if (!jogo) return resposta(id, textoDoCodigo("documento_invalido", lingua), null, true, "documento_invalido");
  const projeto = await salvarProjeto(comoTexto(args.nome) || jogo.titulo || "jogo", jogo, comoTexto(args.id));
  return resposta(id, `projeto ${projeto.id} /jogar/${projeto.id}`, jogo);
}

async function despachar(body: unknown, linguaMensagem: LinguaEquipe): Promise<RpcResponse | RpcResponse[]> {
  if (!body || typeof body !== "object" || Array.isArray(body)) return handleRpc(body);
  const data = body as Record<string, unknown>;
  const params = data.params && typeof data.params === "object" && !Array.isArray(data.params) ? (data.params as Record<string, unknown>) : null;
  const nome = params && typeof params.name === "string" ? params.name : "";
  const id = typeof data.id === "string" || typeof data.id === "number" ? data.id : null;
  if (data.method === "tools/call" && params) {
    const args = params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments) ? (params.arguments as Record<string, unknown>) : {};
    const jogo = sanitizeJogo(params.jogo);
    const canonico = resolveTool(nome);
    if (ehFerramentaPack(canonico)) {
      const saida = await executarFerramentaPacks(canonico, args);
      return resposta(id, saida.texto, jogo, !saida.ok);
    }
    if (ehFerramentaAsset(nome) || ehFerramentaAsset(canonico)) {
      const saida = await executarFerramentaAssets(canonico, args);
      const comOrigem = jogo && saida.origens?.length ? aplicarRegistros(jogo, saida.origens, "pack") : jogo;
      return resposta(id, saida.texto, comOrigem, !saida.ok);
    }
    const projeto = await despacharProjeto(nome, args, jogo, id, linguaMensagem);
    if (projeto) return projeto;
    if ((nome === "agentes.rodar" || nome === "agents.run") && jogo) {
      const pedido = comoTexto(args.pedido);
      const escolhidos = Array.isArray(args.agentes) ? args.agentes.filter((item) => typeof item === "string") : ["codigo", "design", "mapa", "narrativa", "teste"];
      const equipe = await rodarAgentes(pedido, escolhidos, jogo);
      const texto = equipe.codigo && ehCodigoAgente(equipe.codigo) ? textoDoCodigo(equipe.codigo, linguaMensagem) : equipe.texto;
      return resposta(id, texto, equipe.jogo, !equipe.ok, equipe.codigo);
    }
  }
  if (data.method !== "tools/call" || (nome !== "codigo.rodar" && nome !== "code.run") || !params) return handleRpc(body);
  const args = params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments) ? (params.arguments as Record<string, unknown>) : {};
  const lingua = linguagemDe(args.linguagem) ?? "javascript";
  const jogo = sanitizeJogo(params.jogo);
  const gravado = jogo?.codigo[lingua] ?? "";
  const texto = typeof args.texto === "string" ? args.texto : gravado;
  const saida = await executar(lingua, texto);
  const tickCena = (lingua === "python" && /def\s+tick\s*\(/.test(texto)) || (lingua === "cpp" && /tick\s*\(/.test(texto));
  const aviso = tickCena || lingua === "javascript" ? "" : `terminal ${lingua}, não entra na cena. `;
  return {
    jsonrpc: "2.0",
    id,
    result: {
      content: [{ type: "text", text: `${aviso}${saida.text}` }],
      structuredContent: { jogo },
      isError: !saida.ok,
    },
  };
}

export const Route = createFileRoute("/api/mcp")({
  server: {
    handlers: {
      OPTIONS: async ({ request }) => {
        const ausente = ausenteNoPublico();
        if (ausente) return ausente;
        return guardar(request, () => new Response(null, { status: 204 }));
      },
      GET: async ({ request }) => {
        const ausente = ausenteNoPublico();
        if (ausente) return ausente;
        return guardar(request, () =>
          json({
            name: "neuralgames-mcp",
            protocol: PROTOCOLO,
            transport: "POST JSON-RPC",
            sdk: "/sdk/neuralgames.js",
            instructions:
              "Authorization: Bearer com NEURALGAMES_MCP_TOKEN. Envie initialize, tools/list ou tools/call. O documento vai em params.jogo. projeto.salvar devolve o id para /jogar/id.",
          }),
        );
      },
      POST: async ({ request }) => {
        const ausente = ausenteNoPublico();
        if (ausente) return ausente;
        return guardar(request, async () => {
          const lingua = linguaDoPedido(request.headers.get("accept-language"));
          let body: unknown;
          try {
            body = await request.json();
          } catch {
            return json(
              {
                jsonrpc: "2.0",
                id: null,
                error: { code: -32700, message: textoDoCodigo("json_invalido", lingua), data: { codigo: "json_invalido" } },
              },
              400,
            );
          }
          return json(await despachar(body, lingua));
        });
      },
    },
  },
});
