import { applyTool } from "./apply";
import { deployPublico, TEXTO_SEM_IA } from "./publico.ts";
import { EQUIPE, ehAgente, type AgenteId } from "./agentes";
import type { Jogo } from "./document";
import { IA_FALHOU, IA_SEM_CHAVE, mapearRespostaMarcas, montarPedido, rotuloDaMarca, type CodigoIa } from "./marcas";
import type { Proposta } from "./playtest";
import { TEXTOS } from "../web/textos";
import { abrirProjeto, listarProjetos, salvarProjeto } from "./projetos.server";
import { executar, linguagemDe } from "./run.server";
import { TOOLS } from "./schema";
import { leitura } from "./sim";

const LIMITE = 8;
const MODELO_GROK = "grok-4.5";

export type Relato = { id: AgenteId; nome: string; ok: boolean; texto: string; chamadas: string[] };

type Chamada = { nome: string; args: Record<string, unknown> };

function ferramentas() {
  return TOOLS.filter((tool) => tool.name !== "agentes.rodar").map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description.slice(0, 220),
      parameters: tool.inputSchema,
    },
  }));
}

function sistema(id: AgenteId, jogo: Jogo) {
  const agente = EQUIPE.find((item) => item.id === id)!;
  return [
    `Você é o agente ${agente.nome} da engine neuralGAmes.`,
    "Acesso total: qualquer ferramenta serve, menos agentes.rodar. A função só diz por onde começar.",
    agente.papel,
    `Até ${LIMITE} ferramentas nesta resposta. Não repita o que outra parte do pedido já resolve.`,
    "O texto livre é uma frase. O trabalho fica nas ferramentas.",
    `Leitura atual: ${leitura(jogo).slice(0, 1200)}`,
  ].join("\n");
}

async function perguntar(id: AgenteId, pedido: string, jogo: Jogo, chave: string): Promise<{ ok: boolean; texto: string; chamadas: Chamada[] }> {
  const resposta = await fetch("https://api.x.ai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${chave}` },
    signal: AbortSignal.timeout(45000),
    body: JSON.stringify({
      model: MODELO_GROK,
      temperature: 0.2,
      max_tokens: 900,
      messages: [
        { role: "system", content: sistema(id, jogo) },
        { role: "user", content: pedido },
      ],
      tools: ferramentas(),
      tool_choice: "auto",
    }),
  });
  if (!resposta.ok) {
    const detalhe = (await resposta.text()).slice(0, 180);
    return { ok: false, texto: `Grok recusou (${resposta.status}). ${detalhe}`, chamadas: [] };
  }
  const corpo = (await resposta.json()) as {
    choices?: Array<{ message?: { content?: string | null; tool_calls?: Array<{ function?: { name?: string; arguments?: string } }> } }>;
  };
  const mensagem = corpo.choices?.[0]?.message;
  const chamadas: Chamada[] = [];
  for (const call of mensagem?.tool_calls ?? []) {
    const nome = call.function?.name ?? "";
    if (!nome || nome === "agentes.rodar") continue;
    let args: Record<string, unknown> = {};
    try {
      const cru = JSON.parse(call.function?.arguments || "{}") as unknown;
      if (cru && typeof cru === "object" && !Array.isArray(cru)) args = cru as Record<string, unknown>;
    } catch {
      continue;
    }
    chamadas.push({ nome, args });
  }
  return { ok: true, texto: (mensagem?.content || "").trim().slice(0, 280), chamadas: chamadas.slice(0, LIMITE) };
}

async function aplicar(jogo: Jogo, nome: string, args: Record<string, unknown>): Promise<{ ok: boolean; text: string; jogo: Jogo }> {
  if (nome === "projeto.salvar") {
    const nomeProjeto = typeof args.nome === "string" && args.nome.trim() ? args.nome.trim() : jogo.titulo || "jogo";
    const projeto = await salvarProjeto(nomeProjeto, jogo, typeof args.id === "string" ? args.id : "");
    return { ok: true, text: `projeto ${projeto.id} /jogar/${projeto.id}`, jogo };
  }
  if (nome === "projeto.abrir") {
    const projeto = await abrirProjeto(typeof args.id === "string" ? args.id : "");
    if (!projeto) return { ok: false, text: "projeto não encontrado", jogo };
    return { ok: true, text: `projeto ${projeto.id} ${projeto.nome}`, jogo: projeto.jogo };
  }
  if (nome === "projeto.listar") {
    const lista = await listarProjetos();
    return { ok: true, text: lista.length ? lista.map((item) => `${item.id} ${item.nome}`).join(" · ") : "nenhum projeto", jogo };
  }
  if (nome === "codigo.rodar") {
    const lingua = linguagemDe(args.linguagem) ?? "javascript";
    const gravado = typeof args.texto === "string" && args.texto.trim() ? args.texto : jogo.codigo[lingua];
    const saida = await executar(lingua, gravado);
    return { ok: saida.ok, text: saida.text, jogo };
  }
  return applyTool(jogo, nome, args, { ia: "Grok", modelo: MODELO_GROK });
}

export async function rodarAgentes(pedido: string, pedidosIds: string[], jogo: Jogo): Promise<{ ok: boolean; texto: string; jogo: Jogo; agentes: Relato[] }> {
  if (deployPublico()) {
    return {
      ok: false,
      texto: TEXTO_SEM_IA,
      jogo,
      agentes: [],
    };
  }
  const chave = process.env.XAI_API_KEY;
  if (!chave) return { ok: false, texto: "O Grok não está disponível neste ambiente.", jogo, agentes: [] };
  const texto = pedido.trim().slice(0, 800);
  if (!texto) return { ok: false, texto: "Escreva o pedido para a equipe.", jogo, agentes: [] };
  const ids = [...new Set(pedidosIds.filter(ehAgente))].slice(0, EQUIPE.length);
  if (!ids.length) return { ok: false, texto: "Escolha pelo menos um agente.", jogo, agentes: [] };
  const partes = await Promise.all(ids.map(async (id) => ({ id, ...(await perguntar(id, texto, jogo, chave)) })));
  let atual = jogo;
  const agentes: Relato[] = [];
  for (const parte of partes) {
    const chamadas: string[] = [];
    for (const chamada of parte.chamadas) {
      const resultado = await aplicar(atual, chamada.nome, chamada.args);
      atual = resultado.jogo;
      chamadas.push(`${chamada.nome} ${resultado.ok ? "ok" : resultado.text}`);
    }
    const nome = EQUIPE.find((item) => item.id === parte.id)?.nome ?? parte.id;
    agentes.push({ id: parte.id, nome, ok: parte.ok, texto: parte.texto || (chamadas.length ? chamadas.join(" · ") : "sem mudança"), chamadas });
  }
  const ok = agentes.some((agente) => agente.ok);
  const linha = agentes.map((agente) => `${agente.nome}: ${agente.texto}`).join(" | ");
  return { ok, texto: linha || "A equipe não respondeu.", jogo: atual, agentes };
}

export async function pedirConsertoMarcas(
  jogo: Jogo,
  lingua: "pt" | "en" = "pt",
): Promise<{ ok: boolean; codigo?: CodigoIa; texto: string; proposta?: Proposta; jogo: Jogo }> {
  const chave = process.env.XAI_API_KEY;
  if (!chave) return { ok: false, codigo: IA_SEM_CHAVE, texto: "", jogo };
  const marcas = jogo.marcas ?? [];
  if (!marcas.length) return { ok: false, codigo: IA_FALHOU, texto: "", jogo };
  const copia = TEXTOS[lingua].marcas;
  const pecas = jogo.entidades.map((entidade) => ({
    id: entidade.id,
    nome: entidade.nome,
    x: entidade.x,
    y: entidade.y,
  }));
  const pedido = montarPedido(marcas, (marca) => rotuloDaMarca(marca, pecas, copia.quadro), copia);
  try {
    const resposta = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${chave}` },
      signal: AbortSignal.timeout(45000),
      body: JSON.stringify({
        model: MODELO_GROK,
        temperature: 0.2,
        max_tokens: 900,
        messages: [
          {
            role: "system",
            content:
              "Responda só com JSON. causa é uma frase. proposta tem uma chamada por alfinete, na mesma ordem, com marca igual ao id. Ferramentas: entidade.atualizar, entidade.criar, peca.mudar. Não grave.",
          },
          { role: "user", content: pedido },
        ],
      }),
    });
    if (!resposta.ok) return { ok: false, codigo: IA_FALHOU, texto: "", jogo };
    const corpo = (await resposta.json()) as { choices?: Array<{ message?: { content?: string | null } }> };
    const content = corpo.choices?.[0]?.message?.content ?? "";
    const mapeada = mapearRespostaMarcas(content, marcas, jogo, applyTool);
    if (!mapeada.ok) return { ok: false, codigo: IA_FALHOU, texto: "", jogo };
    return { ok: true, texto: mapeada.proposta.causa, proposta: mapeada.proposta, jogo };
  } catch {
    return { ok: false, codigo: IA_FALHOU, texto: "", jogo };
  }
}
