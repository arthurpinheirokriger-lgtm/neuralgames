import { TEXTOS } from "../web/textos";
import { applyTool } from "./apply";
import { sanitizeJogo, type Jogo } from "./document";
import {
  IA_FALHOU,
  IA_SEM_CHAVE,
  cortarParaNuvem,
  mapearRespostaMarcas,
  montarPedido,
  rotuloDaMarca,
  statusDasMarcas,
  type CodigoIa,
} from "./marcas";
import type { Proposta } from "./playtest";

const MODELO = "grok-4.5";

function sistemaMarcas(lingua: "pt" | "en"): string {
  if (lingua === "en") {
    return "Reply with JSON only. causa is one sentence. proposta has one call per pin, in order, with marca equal to the id. Tools: entidade.atualizar, entidade.criar, peca.mudar. Do not save.";
  }
  return "Responda só com JSON. causa é uma frase. proposta tem uma chamada por alfinete, na ordem, com marca igual ao id. Ferramentas: entidade.atualizar, entidade.criar, peca.mudar. Não grave.";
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
  const enviado = cortarParaNuvem(sistemaMarcas(lingua), pedido);
  try {
    const resposta = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${chave}` },
      signal: AbortSignal.timeout(45000),
      body: JSON.stringify({
        model: MODELO,
        temperature: 0.2,
        max_tokens: 900,
        messages: [
          { role: "system", content: enviado.sistema },
          { role: "user", content: enviado.pedido },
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

export async function respostaDasMarcas(data: Record<string, unknown>): Promise<Response | null> {
  if (data.marcas !== true) return null;
  const jogo = sanitizeJogo(data.jogo);
  if (!jogo) return Response.json({ ok: false, erro: "documento inválido" }, { status: 400 });
  const lingua = data.lingua === "en" ? "en" : "pt";
  const resultado = await pedirConsertoMarcas(jogo, lingua);
  return Response.json(
    { ok: resultado.ok, codigo: resultado.codigo, texto: resultado.texto, proposta: resultado.proposta },
    { status: statusDasMarcas(resultado) },
  );
}
