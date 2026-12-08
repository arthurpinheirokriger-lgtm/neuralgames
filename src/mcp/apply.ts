import {
  alvosDaCena,
  condicaoDispara,
  efeitoEntendido,
  emptyJogo,
  GENEROS,
  paint,
  PAPEIS,
  quandoEntendido,
  uid,
  validateJogo,
  type Clipe,
  type Dimensao,
  type Entidade,
  type Fase,
  type Forma,
  type Genero,
  type Jogo,
  type Papel,
  type PoseOsso,
  type QuadroRig,
  type Regra,
} from "./document";
import { resolveTool } from "./schema";
import { leitura, provar, testar } from "./sim";
import { montarProposta, vistaDaProva, type Proposta, type ProvaVista } from "./playtest";
import { carimbar, fichaProducao } from "./producao";
import { listarAssets, resolverAsset } from "./assets";
import { acharRepertorio, buscarRepertorio } from "./repertorio";
import { codigoDoItem } from "./itens";
import { limparGrade } from "./pixel";
import { TIPOS_EFEITO } from "./vfx";
import { rodarJavaScript } from "./script";
import { aplicarMapa } from "./mapa";
import { listarPlugins } from "./plugin";
import { gravarFisicaDaIa } from "./ajustes";
import { melhorarJogo, melhorarMotor } from "./melhoria";
import { arquivoNovoDeCodigo, registrarIa, type TipoArquivo } from "./origem";

export type ApplyResult = { ok: boolean; text: string; jogo: Jogo; prova?: ProvaVista; proposta?: Proposta };

export type AutorIa = { ia?: string; modelo?: string; data?: string };

function autorDaFerramenta(nome: string, autor?: AutorIa): { ia: string; modelo?: string; data?: string } {
  if (autor?.ia) return { ia: autor.ia, modelo: autor.modelo, data: autor.data };
  if (nome === "pixel.criar") return { ia: "imagem", data: autor?.data };
  if (nome === "fala.criar") return { ia: "chat", data: autor?.data };
  return { ia: "conectada", modelo: autor?.modelo, data: autor?.data };
}

function gravarArquivoIa(jogo: Jogo, caminho: string, tipo: TipoArquivo, ferramenta: string, autor?: AutorIa): Jogo {
  return registrarIa(jogo, [{ caminho, tipo }], autorDaFerramenta(ferramenta, autor));
}

function semControle(value: string, manterQuebra: boolean): string {
  let limpo = "";
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code >= 32) limpo += char;
    else if (manterQuebra && (code === 9 || code === 10 || code === 13)) limpo += char;
  }
  return limpo;
}

function fonte(value: unknown): string {
  if (typeof value !== "string") return "";
  return semControle(value, true).slice(0, 12000);
}

function linguagem(value: unknown): "javascript" | "python" | "cpp" | null {
  const nome = text(value, 20).toLowerCase();
  if (nome === "javascript" || nome === "js") return "javascript";
  if (nome === "python" || nome === "py") return "python";
  if (nome === "cpp" || nome === "c++") return "cpp";
  return null;
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function text(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return semControle(value, false).trim().slice(0, max);
}

function num(value: unknown): number | undefined {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) ? n : undefined;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

const TETO_PROVA = 12;

function segundosDaProva(args: Record<string, unknown>): { ok: true; segundos: number } | { ok: false; text: string } {
  if (!Object.prototype.hasOwnProperty.call(args, "segundos") || args.segundos === undefined) return { ok: true, segundos: 6 };
  const segundos = num(args.segundos);
  if (segundos === undefined || segundos <= 0 || segundos > TETO_PROVA) {
    return { ok: false, text: "segundos inválido. Use um número maior que 0 e até 12." };
  }
  return { ok: true, segundos };
}

function numeroCampo(campo: string, value: unknown, min: number, max: number): { ok: true; valor: number } | { ok: false; text: string } {
  const n = num(value);
  if (n === undefined) return { ok: false, text: `valor inválido para ${campo}. Nada foi mudado.` };
  return { ok: true, valor: clamp(n, min, max) };
}

function poseDe(raw: unknown): PoseOsso | null {
  const data = record(raw);
  const osso = text(data.osso, 16).toLowerCase();
  if (!osso) return null;
  return {
    osso,
    x: clamp(num(data.x) ?? 0, -180, 180),
    y: clamp(num(data.y) ?? 0, -180, 180),
    z: clamp(num(data.z) ?? 0, -180, 180),
  };
}

function posesDeOssos(raw: unknown): PoseOsso[] {
  const data = record(raw);
  const poses: PoseOsso[] = [];
  for (const [osso, valor] of Object.entries(data).slice(0, 12)) {
    const nome = text(osso, 16).toLowerCase();
    if (!nome) continue;
    if (typeof valor === "number") poses.push({ osso: nome, x: clamp(valor, -180, 180), y: 0, z: 0 });
    else poses.push({ osso: nome, x: clamp(num(record(valor).x) ?? 0, -180, 180), y: clamp(num(record(valor).y) ?? 0, -180, 180), z: clamp(num(record(valor).z) ?? 0, -180, 180) });
  }
  return poses;
}

export function applyTool(
  jogo: Jogo,
  rawName: string,
  rawArgs: unknown,
  autor?: AutorIa,
  opcoes?: { emLote?: boolean },
): ApplyResult {
  const name = resolveTool(rawName);
  const args = record(rawArgs);

  if (name === "lote") {
    const calls = Array.isArray(args.calls) ? args.calls : [];
    if (!calls.length) return { ok: false, text: "lote sem calls", jogo };
    let current = jogo;
    const lines: string[] = [];
    for (const item of calls) {
      const call = record(item);
      const callName = typeof call.name === "string" ? call.name : "";
      if (!callName || resolveTool(callName) === "lote") {
        return { ok: false, text: `${lines.length} ok · lote aninhado ou sem nome`, jogo: current };
      }
      const step = applyTool(current, callName, call.arguments ?? {}, autor, { emLote: true });
      lines.push(step.text);
      current = step.jogo;
      if (!step.ok) return { ok: false, text: lines.join(" · "), jogo: current };
    }
    return { ok: true, text: lines.join(" · "), jogo: current };
  }

  if (name === "plugin.listar") {
    const lista = listarPlugins();
    return { ok: true, text: lista.length ? lista.map((item) => `${item.nome}@${item.versao}`).join(" ") : "nenhum plugin", jogo };
  }

  if (name === "motor.melhorar") {
    const motor = melhorarMotor();
    const doc = melhorarJogo(jogo);
    const notas = doc.notas.length ? doc.notas.join(", ") : "documento já no ponto";
    const fisicaMudou = doc.jogo.fisica.pulo !== jogo.fisica.pulo || doc.jogo.fisica.gravidade !== jogo.fisica.gravidade;
    return { ok: true, text: `${motor.texto} | documento: ${notas}`, jogo: fisicaMudou ? gravarFisicaDaIa(doc.jogo) : doc.jogo };
  }

  if (name === "jogo.limpar") return { ok: true, text: "documento vazio", jogo: emptyJogo() };

  if (name === "jogo.ler") {
    return { ok: true, text: leitura(jogo), jogo };
  }

  if (name === "motor.provar" || name === "play_test") {
    const pedido = segundosDaProva(args);
    if (!pedido.ok) return { ok: false, text: pedido.text, jogo };
    const fase = text(args.fase, 40);
    if (fase && !jogo.fases.some((item) => item.id === fase)) return { ok: false, text: "fase não encontrada", jogo };
    const prova = vistaDaProva(provar(jogo, pedido.segundos, fase));
    if (name === "motor.provar") return { ok: true, text: prova.texto, jogo, prova };
    const montada = montarProposta(jogo, args, applyTool);
    if (!montada.ok) return { ok: true, text: `${prova.texto} · ${montada.erro} Nada foi gravado.`, jogo, prova };
    if (!montada.proposta) return { ok: true, text: prova.texto, jogo, prova };
    return {
      ok: true,
      text: `${prova.texto} · proposta nesta resposta: ${montada.proposta.mudancas.length === 1 ? "1 mudança" : `${montada.proposta.mudancas.length} mudanças`}. Nada foi gravado.`,
      jogo,
      prova,
      proposta: montada.proposta,
    };
  }

  if (name === "jogo.validar") {
    const issues = validateJogo(jogo);
    const erros = issues.filter((issue) => issue.nivel === "erro");
    if (!issues.length) return { ok: true, text: "documento íntegro", jogo };
    const resumo = issues.map((issue) => `${issue.nivel}: ${issue.texto}`).join(" · ");
    return { ok: erros.length === 0, text: resumo, jogo };
  }

  if (name === "asset.listar") {
    const limite = clamp(num(args.limite) ?? 8, 1, 8);
    return { ok: true, text: listarAssets(text(args.busca, 40), limite), jogo };
  }

  if (name === "codigo.escrever") {
    const lingua = linguagem(args.linguagem);
    if (!lingua) return { ok: false, text: "linguagem deve ser javascript, python ou cpp", jogo };
    const corpo = fonte(args.texto);
    if (!corpo.trim()) return { ok: false, text: "texto vazio", jogo };
    const anterior = jogo.codigo[lingua] ?? "";
    const modelo = emptyJogo().codigo[lingua];
    let next = { ...jogo, codigo: { ...jogo.codigo, [lingua]: corpo } };
    if (lingua === "javascript" && /function\s+tick\s*\(/.test(corpo)) next.cena = "javascript";
    if (lingua === "python" && /def\s+tick\s*\(/.test(corpo)) next.cena = "python";
    if (lingua === "cpp" && /tick\s*\(/.test(corpo)) next.cena = "cpp";
    const ext = lingua === "python" ? "py" : lingua === "cpp" ? "cpp" : "js";
    if (arquivoNovoDeCodigo(anterior, corpo, modelo)) {
      next = gravarArquivoIa(next, `codigo/${lingua}.${ext}`, "codigo", "codigo.escrever", autor);
    }
    const aviso =
      next.cena === lingua ? `${lingua} gravado na cena` : `${lingua} gravado no terminal. a cena está em ${next.cena}`;
    return { ok: true, text: `${aviso} | ${leitura(next)}`, jogo: next };
  }

  if (name === "codigo.rodar") {
    const lingua = linguagem(args.linguagem) ?? "javascript";
    if (lingua === "cpp") return { ok: false, text: "cpp é terminal. a cena aceita javascript ou python com tick", jogo };
    const corpo = fonte(args.texto) || jogo.codigo[lingua];
    if (lingua === "python") {
      return { ok: true, text: /def\s+tick\s*\(/.test(corpo) ? "python com tick entra na cena" : "python sem tick é terminal", jogo };
    }
    const saida = rodarJavaScript(corpo);
    return { ok: saida.ok, text: saida.text, jogo };
  }

  if (name === "jogo.definir") {
    const next: Jogo = {
      ...jogo,
      tela: { ...jogo.tela },
      luz: { ...jogo.luz },
      entidades: jogo.entidades,
      regras: jogo.regras,
      fases: jogo.fases,
    };
    if ("titulo" in args) next.titulo = text(args.titulo, 80);
    if ("resumo" in args) next.resumo = text(args.resumo, 400);
    if ("vitoria" in args) next.vitoria = text(args.vitoria, 240);
    if ("derrota" in args) next.derrota = text(args.derrota, 240);
    if ("genero" in args) {
      const genero = text(args.genero, 20) as Genero;
      if (!GENEROS.includes(genero)) return { ok: false, text: "gênero inválido", jogo };
      next.genero = genero;
    }
    if ("dimensao" in args) {
      const dimensao = text(args.dimensao, 2);
      if (dimensao !== "2d" && dimensao !== "3d") return { ok: false, text: "dimensão deve ser 2d ou 3d", jogo };
      next.dimensao = dimensao as Dimensao;
    }
    if ("largura" in args) {
      const largura = num(args.largura);
      if (largura === undefined) return { ok: false, text: "largura inválida", jogo };
      next.tela.largura = clamp(largura, 64, 131072);
    }
    if ("altura" in args) {
      const altura = num(args.altura);
      if (altura === undefined) return { ok: false, text: "altura inválida", jogo };
      next.tela.altura = clamp(altura, 64, 131072);
    }
    if ("fundo" in args) next.tela.fundo = paint(text(args.fundo, 32) || jogo.tela.fundo);
    if ("sol" in args) {
      const sol = num(args.sol);
      if (sol === undefined) return { ok: false, text: "sol inválido", jogo };
      next.luz.sol = clamp(sol, 0, 1);
    }
    if ("forca" in args) {
      const forca = num(args.forca);
      if (forca === undefined) return { ok: false, text: "forca inválida", jogo };
      next.luz.forca = clamp(forca, 0, 1);
    }
    if ("reflexo" in args) {
      const reflexo = num(args.reflexo);
      if (reflexo === undefined) return { ok: false, text: "reflexo inválido", jogo };
      next.luz.reflexo = clamp(reflexo, 0, 1);
    }
    if ("gravidade" in args || "pulo" in args) next.fisica = { ...jogo.fisica };
    if ("gravidade" in args) {
      const gravidade = num(args.gravidade);
      if (gravidade === undefined) return { ok: false, text: "gravidade inválida", jogo };
      next.fisica.gravidade = clamp(gravidade, 200, 4000);
    }
    if ("pulo" in args) {
      const pulo = num(args.pulo);
      if (pulo === undefined) return { ok: false, text: "pulo inválido", jogo };
      next.fisica.pulo = clamp(pulo, 80, 900);
    }
    if ("cena" in args) {
      const cena = text(args.cena, 12);
      if (cena !== "javascript" && cena !== "python" && cena !== "cpp") return { ok: false, text: "cena deve ser javascript, python ou cpp", jogo };
      next.cena = cena;
    }
    if (!next.titulo) return { ok: false, text: "titulo é obrigatório", jogo };
    const definido = "gravidade" in args || "pulo" in args ? gravarFisicaDaIa(next) : next;
    return { ok: true, text: `jogo ${definido.titulo}`, jogo: definido };
  }

  if (name === "entidade.criar") {
    const nome = text(args.nome, 60);
    if (!nome) return { ok: false, text: "nome é obrigatório", jogo };
    const papel = text(args.papel, 20) as Papel;
    if (args.papel !== undefined && !PAPEIS.includes(papel)) return { ok: false, text: "papel inválido", jogo };
    const forma = text(args.forma, 20);
    if (args.forma !== undefined && forma !== "retangulo" && forma !== "circulo" && forma !== "capsula") {
      return { ok: false, text: "forma inválida", jogo };
    }
    const id = text(args.id, 40) || uid(nome);
    // No lote, um id que já existe é atualização. Isso tem de valer mesmo no
    // teto: o limite só barra uma peça nova.
    if (jogo.entidades.some((entidade) => entidade.id === id)) {
      if (opcoes?.emLote) {
        const atualizado = applyTool(jogo, "entidade.atualizar", { ...args, id }, autor);
        if (!atualizado.ok) return atualizado;
        return { ok: true, text: `entidade ${id} atualizada`, jogo: atualizado.jogo };
      }
      return { ok: false, text: `id já existe: ${id}`, jogo };
    }
    if (jogo.entidades.length >= 1200) return { ok: false, text: "limite de 1200 entidades", jogo };
    const papelFinal = PAPEIS.includes(papel) ? papel : "decoracao";
    let asset = "";
    if ("asset" in args) {
      const resolved = resolverAsset(text(args.asset, 80));
      if (resolved === null) return { ok: false, text: "asset desconhecido. Chame asset.listar.", jogo };
      asset = resolved;
    }
    const entidade: Entidade = {
      id,
      nome,
      papel: papelFinal,
      forma: (forma || "retangulo") as Forma,
      x: clamp(num(args.x) ?? 0, -200000, 200000),
      y: clamp(num(args.y) ?? 0, -200000, 200000),
      z: clamp(num(args.z) ?? 0, -200000, 200000),
      largura: clamp(num(args.largura) ?? 32, 2, 2000),
      altura: clamp(num(args.altura) ?? 32, 2, 2000),
      profundidade: clamp(num(args.profundidade) ?? 32, 2, 2000),
      cor: paint(text(args.cor, 32) || "osso"),
      asset,
      solido: typeof args.solido === "boolean" ? args.solido : papelFinal !== "decoracao",
      notas: text(args.notas, 200),
      rig: "",
    };
    return { ok: true, text: `entidade ${entidade.id}`, jogo: { ...jogo, entidades: [...jogo.entidades, entidade] } };
  }

  if (name === "entidade.atualizar") {
    const id = text(args.id, 40);
    const index = jogo.entidades.findIndex((entidade) => entidade.id === id);
    if (index < 0) return { ok: false, text: "entidade não encontrada", jogo };
    const current = jogo.entidades[index];
    const next: Entidade = { ...current };
    if ("nome" in args) {
      const nome = text(args.nome, 60);
      if (!nome) return { ok: false, text: "nome vazio", jogo };
      next.nome = nome;
    }
    if ("papel" in args) {
      const papel = text(args.papel, 20) as Papel;
      if (!PAPEIS.includes(papel)) return { ok: false, text: "papel inválido", jogo };
      next.papel = papel;
    }
    if ("forma" in args) {
      const forma = text(args.forma, 20);
      if (forma !== "retangulo" && forma !== "circulo" && forma !== "capsula") return { ok: false, text: "forma inválida", jogo };
      next.forma = forma;
    }
    if ("x" in args) {
      const lido = numeroCampo("x", args.x, -200000, 200000);
      if (!lido.ok) return { ok: false, text: lido.text, jogo };
      next.x = lido.valor;
    }
    if ("y" in args) {
      const lido = numeroCampo("y", args.y, -200000, 200000);
      if (!lido.ok) return { ok: false, text: lido.text, jogo };
      next.y = lido.valor;
    }
    if ("z" in args) {
      const lido = numeroCampo("z", args.z, -200000, 200000);
      if (!lido.ok) return { ok: false, text: lido.text, jogo };
      next.z = lido.valor;
    }
    if ("largura" in args) {
      const lido = numeroCampo("largura", args.largura, 2, 2000);
      if (!lido.ok) return { ok: false, text: lido.text, jogo };
      next.largura = lido.valor;
    }
    if ("altura" in args) {
      const lido = numeroCampo("altura", args.altura, 2, 2000);
      if (!lido.ok) return { ok: false, text: lido.text, jogo };
      next.altura = lido.valor;
    }
    if ("profundidade" in args) {
      const lido = numeroCampo("profundidade", args.profundidade, 2, 2000);
      if (!lido.ok) return { ok: false, text: lido.text, jogo };
      next.profundidade = lido.valor;
    }
    if ("cor" in args) next.cor = paint(text(args.cor, 32) || current.cor);
    if ("asset" in args) {
      const resolved = resolverAsset(text(args.asset, 80));
      if (resolved === null) return { ok: false, text: "asset desconhecido. Chame asset.listar.", jogo };
      next.asset = resolved;
    }
    if ("solido" in args) {
      if (typeof args.solido !== "boolean") return { ok: false, text: "valor inválido para solido. Nada foi mudado.", jogo };
      next.solido = args.solido;
    }
    if ("notas" in args) next.notas = text(args.notas, 200);
    const entidades = jogo.entidades.slice();
    entidades[index] = next;
    const atualizado = { ...jogo, entidades };
    return { ok: true, text: `atualizada ${id} | ${leitura(atualizado)}`, jogo: atualizado };
  }

  if (name === "entidade.remover") {
    const id = text(args.id, 40);
    if (!jogo.entidades.some((entidade) => entidade.id === id)) return { ok: false, text: "entidade não encontrada", jogo };
    return {
      ok: true,
      text: `removida ${id}`,
      jogo: {
        ...jogo,
        entidades: jogo.entidades.filter((entidade) => entidade.id !== id),
        fases: jogo.fases.map((fase) => ({ ...fase, entidades: fase.entidades.filter((item) => item !== id) })),
      },
    };
  }

  if (name === "regra.criar") {
    if (jogo.regras.length >= 40) return { ok: false, text: "limite de 40 regras", jogo };
    const quando = text(args.quando, 240);
    const entao = text(args.entao, 240);
    if (!quando || !entao) return { ok: false, text: "quando e entao são obrigatórios", jogo };
    if (!quandoEntendido(quando)) {
      return {
        ok: false,
        text: `condição não entendida: «${quando}». Use toca meta, toca inimigo, toca item, toca <id> ou cai. A regra não foi gravada.`,
        jogo,
      };
    }
    if (!efeitoEntendido(entao)) {
      return {
        ok: false,
        text: `efeito não entendido: «${entao}». Use vitoria, derrota, proxima ou esconde. A regra não foi gravada.`,
        jogo,
      };
    }
    const nome = text(args.nome, 60) || quando.slice(0, 32);
    const id = text(args.id, 40) || uid(nome);
    const regra: Regra = { id, nome, quando, entao };
    const regras = jogo.regras.some((item) => item.id === id)
      ? jogo.regras.map((item) => (item.id === id ? regra : item))
      : [...jogo.regras, regra];
    const aviso = condicaoDispara(quando, entao, alvosDaCena(jogo.entidades)) ? "" : " aviso: a peça citada não está na cena.";
    return { ok: true, text: `regra ${id}${aviso}`, jogo: { ...jogo, regras } };
  }

  if (name === "regra.remover") {
    const id = text(args.id, 40);
    if (!jogo.regras.some((regra) => regra.id === id)) return { ok: false, text: "regra não encontrada", jogo };
    return { ok: true, text: `regra removida ${id}`, jogo: { ...jogo, regras: jogo.regras.filter((regra) => regra.id !== id) } };
  }

  if (name === "fase.criar") {
    if (jogo.fases.length >= 16) return { ok: false, text: "limite de 16 fases", jogo };
    const nome = text(args.nome, 60);
    if (!nome) return { ok: false, text: "nome é obrigatório", jogo };
    const id = text(args.id, 40) || uid(nome);
    const entidades = Array.isArray(args.entidades)
      ? args.entidades.filter((item) => typeof item === "string").map((item) => text(item, 40)).filter(Boolean).slice(0, 40)
      : [];
    const fase: Fase = { id, nome, objetivo: text(args.objetivo, 240), entidades };
    const fases = jogo.fases.some((item) => item.id === id)
      ? jogo.fases.map((item) => (item.id === id ? fase : item))
      : [...jogo.fases, fase];
    return { ok: true, text: `fase ${id}`, jogo: { ...jogo, fases, faseAtual: jogo.faseAtual || id } };
  }

  if (name === "fase.usar") {
    const id = text(args.id, 40);
    if (!jogo.fases.some((fase) => fase.id === id)) return { ok: false, text: "fase não encontrada", jogo };
    const next = { ...jogo, faseAtual: id };
    return { ok: true, text: `fase ${id} | ${leitura(next)}`, jogo: next };
  }

  if (name === "peca.mudar") {
    const campo = text(args.campo, 20);
    const permitidos = ["x", "y", "z", "asset", "papel", "solido", "largura", "altura", "cor", "nome", "notas"];
    if (!permitidos.includes(campo)) return { ok: false, text: `campo deve ser ${permitidos.join(" ")}`, jogo };
    return applyTool(jogo, "entidade.atualizar", { id: args.id, [campo]: args.valor });
  }

  if (name === "mapa.definir") {
    const grade = Array.isArray(args.grade)
      ? args.grade.filter((item) => typeof item === "string")
      : text(args.grade, 2000).split("\n");
    const andares = Array.isArray(args.andares)
      ? args.andares
          .filter((andar) => Array.isArray(andar))
          .map((andar) => andar.filter((item) => typeof item === "string"))
      : undefined;
    const celula = num(args.celula);
    const feito = aplicarMapa(jogo, grade, celula, andares);
    if (!feito.ok) return feito;
    return { ok: true, text: `${feito.text} | ${leitura(feito.jogo)}`, jogo: feito.jogo };
  }

  if (name === "fase.remover") {
    const id = text(args.id, 40);
    if (!jogo.fases.some((fase) => fase.id === id)) return { ok: false, text: "fase não encontrada", jogo };
    const fases = jogo.fases.filter((fase) => fase.id !== id);
    return { ok: true, text: `fase removida ${id}`, jogo: { ...jogo, fases, faseAtual: jogo.faseAtual === id ? "" : jogo.faseAtual } };
  }

  if (name === "rig.criar") {
    const id = text(args.id, 40);
    const index = jogo.entidades.findIndex((entidade) => entidade.id === id);
    if (index < 0) return { ok: false, text: "entidade não encontrada", jogo };
    const entidades = jogo.entidades.slice();
    entidades[index] = { ...entidades[index], rig: "humano" };
    const next = { ...jogo, entidades };
    return {
      ok: true,
      text: `rig humano em ${id}. ossos: quadril tronco cabeca braco-e braco-d perna-e perna-d | ${leitura(next)}`,
      jogo: next,
    };
  }

  if (name === "rig.ler") {
    const id = text(args.id, 40);
    const entidade = jogo.entidades.find((item) => item.id === id);
    const clipes = jogo.clipes.map((clipe) => `${clipe.id}:${clipe.estado}`).join(" ") || "nenhum";
    return {
      ok: true,
      text: `ossos quadril tronco cabeca braco-e braco-d perna-e perna-d. ${entidade ? `${entidade.id} rig=${entidade.rig || "auto"}` : "sem entidade"}. clipes ${clipes}`,
      jogo,
    };
  }

  if (name === "animacao.criar") {
    if (jogo.clipes.length >= 24 && !jogo.clipes.some((clipe) => clipe.id === text(args.id, 40))) {
      return { ok: false, text: "limite de 24 clipes", jogo };
    }
    const estado = text(args.estado, 16).toLowerCase() || "anda";
    const id = text(args.id, 40) || estado;
    const duracao = clamp(num(args.duracao) ?? 0.6, 0.05, 8);
    let quadros: QuadroRig[] = [];
    if (Array.isArray(args.quadros)) {
      quadros = args.quadros.slice(0, 8).map((item) => {
        const quadro = record(item);
        const poses = Array.isArray(quadro.poses) ? quadro.poses.map(poseDe).filter((pose) => pose !== null) : [];
        return { t: clamp(num(quadro.t) ?? 0, 0, 8), poses };
      }).filter((quadro) => quadro.poses.length);
    } else if (args.ossos) {
      const ida = posesDeOssos(args.ossos);
      if (!ida.length) return { ok: false, text: "ossos vazio", jogo };
      const volta = ida.map((pose) => ({ ...pose, x: -pose.x, y: -pose.y, z: -pose.z }));
      quadros = [
        { t: 0, poses: ida },
        { t: duracao / 2, poses: volta },
        { t: duracao, poses: ida },
      ];
    }
    if (!quadros.length) return { ok: false, text: "mande ossos ou quadros", jogo };
    const clipe: Clipe = { id, estado, loop: args.loop !== false, duracao, quadros };
    const clipes = jogo.clipes.some((item) => item.id === id)
      ? jogo.clipes.map((item) => (item.id === id ? clipe : item))
      : [...jogo.clipes, clipe];
    const next = { ...jogo, clipes };
    return { ok: true, text: `clipe ${id} estado ${estado} | ${leitura(next)}`, jogo: next };
  }

  if (name === "animacao.remover") {
    const id = text(args.id, 40);
    if (!jogo.clipes.some((clipe) => clipe.id === id)) return { ok: false, text: "clipe não encontrado", jogo };
    return { ok: true, text: `clipe removido ${id}`, jogo: { ...jogo, clipes: jogo.clipes.filter((clipe) => clipe.id !== id) } };
  }

  if (name === "som.definir") {
    const ativo = typeof args.ativo === "boolean" ? args.ativo : jogo.som.ativo;
    const musica = "musica" in args ? text(args.musica, 80) : jogo.som.musica;
    if (musica && !acharRepertorio(musica)) return { ok: false, text: `musica desconhecida. ${buscarRepertorio("musica", 6)}`, jogo };
    const musicaVolume = clamp(num(args.musicaVolume) ?? jogo.som.musicaVolume ?? 0.22, 0, 1);
    const efeitoVolume = clamp(num(args.efeitoVolume) ?? jogo.som.efeitoVolume ?? 0.4, 0, 1);
    const next = { ...jogo, som: { ativo, musica, musicaVolume, efeitoVolume } };
    return { ok: true, text: `som ${ativo ? "ligado" : "desligado"} musica ${musica || "nenhuma"} volumes ${musicaVolume}/${efeitoVolume} | ${leitura(next)}`, jogo: next };
  }

  if (name === "efeito.criar") {
    const tipo = text(args.tipo, 24).toLowerCase();
    if (!TIPOS_EFEITO.includes(tipo)) return { ok: false, text: `tipo deve ser ${TIPOS_EFEITO.join(", ")}`, jogo };
    const id = text(args.id, 40) || uid(tipo);
    const efeito = { id, tipo, x: clamp(num(args.x) ?? 0, -4000, 8000), y: clamp(num(args.y) ?? 0, -4000, 8000), z: clamp(num(args.z) ?? 0, -4000, 8000), quem: text(args.quem, 40) };
    const efeitos = jogo.efeitos.some((item) => item.id === id)
      ? jogo.efeitos.map((item) => (item.id === id ? efeito : item))
      : [...jogo.efeitos, efeito].slice(0, 80);
    const next = { ...jogo, efeitos };
    return { ok: true, text: `efeito ${id} ${tipo} | ${leitura(next)}`, jogo: next };
  }

  if (name === "pixel.criar") {
    const nome = text(args.nome, 40);
    const bruto = Array.isArray(args.grade) ? args.grade.map((linha) => text(linha, 32)) : text(args.grade, 1200).split("\n");
    const grade = limparGrade(bruto);
    if (!nome || !grade.length) return { ok: false, text: "pixel precisa de nome e grade. Use letras kwr g b y o p n c e s m e ponto para vazio.", jogo };
    const id = text(args.id, 40) || `pixel/${uid(nome)}`;
    const lista = jogo.pixels ?? [];
    const jaExistia = lista.some((item) => item.id === id);
    const pixel = { id, nome, grade };
    const pixels = jaExistia ? lista.map((item) => (item.id === id ? pixel : item)) : [...lista, pixel].slice(0, 24);
    const entrou = pixels.some((item) => item.id === id);
    const base = { ...jogo, pixels };
    const next = entrou && !jaExistia ? gravarArquivoIa(base, `sprites/${id}.png`, "arte", "pixel.criar", autor) : base;
    return { ok: true, text: `pixel ${id} ${grade[0].length}x${grade.length}. Use o asset "${id}" numa entidade. | ${leitura(next)}`, jogo: next };
  }

  if (name === "item.definir") {
    const nome = text(args.nome, 40);
    if (!nome) return { ok: false, text: "item precisa de nome", jogo };
    const efeito = text(args.efeito, 24).toLowerCase() || "impacto";
    if (!TIPOS_EFEITO.includes(efeito)) return { ok: false, text: `efeito deve ser ${TIPOS_EFEITO.join(", ")}`, jogo };
    const evento = text(args.evento, 16).toLowerCase();
    const item = {
      id: text(args.id, 40) || uid(nome),
      nome,
      dano: clamp(num(args.dano) ?? 1, 0, 99),
      area: clamp(num(args.area) ?? 36, 4, 240),
      recarga: clamp(num(args.recarga) ?? 0.45, 0.05, 20),
      evento: evento === "toca" || evento === "inimigo" ? evento : "usa",
      efeito,
    };
    const itens = (jogo.itens ?? []).some((atual) => atual.id === item.id)
      ? (jogo.itens ?? []).map((atual) => (atual.id === item.id ? item : atual))
      : [...(jogo.itens ?? []), item].slice(0, 24);
    const next = { ...jogo, itens };
    return { ok: true, text: `item ${item.id} dano ${item.dano} area ${item.area} recarga ${item.recarga}s efeito ${item.efeito} evento ${item.evento}\n${codigoDoItem(item)} | ${leitura(next)}`, jogo: next };
  }

  if (name === "camera.definir") {
    const modo = text(args.modo, 12);
    const camera = {
      modo: modo === "fixa" || modo === "sala" ? modo : "seguir",
      zoom: clamp(num(args.zoom) ?? jogo.camera?.zoom ?? 0, 0, 4),
      folga: clamp(num(args.folga) ?? jogo.camera?.folga ?? 0.12, 0, 0.6),
      tremor: clamp(num(args.tremor) ?? jogo.camera?.tremor ?? 5, 0, 24),
      margem: clamp(num(args.margem) ?? jogo.camera?.margem ?? 0.18, 0, 0.45),
    } as const;
    const next = { ...jogo, camera };
    return { ok: true, text: `camera ${camera.modo} zoom ${camera.zoom || "auto"} folga ${camera.folga} margem ${camera.margem} | ${leitura(next)}`, jogo: next };
  }

  if (name === "fundo.criar") {
    const id = text(args.id, 40) || uid("fundo");
    const fundo = {
      id,
      cor: paint(text(args.cor, 32) || "ceu"),
      fator: clamp(num(args.fator) ?? 0.35, 0, 1),
      y: clamp(num(args.y) ?? 48, -400, 2000),
      altura: clamp(num(args.altura) ?? 90, 8, 800),
    };
    const fundos = (jogo.fundos ?? []).some((item) => item.id === id)
      ? (jogo.fundos ?? []).map((item) => (item.id === id ? fundo : item))
      : [...(jogo.fundos ?? []), fundo].slice(0, 6);
    const next = { ...jogo, fundos };
    return { ok: true, text: `parallax ${id} fator ${fundo.fator} | ${leitura(next)}`, jogo: next };
  }

  if (name === "luz.criar") {
    const id = text(args.id, 40) || uid("luz");
    const luz = {
      id,
      x: clamp(num(args.x) ?? 0, -200000, 200000),
      y: clamp(num(args.y) ?? 0, -200000, 200000),
      z: clamp(num(args.z) ?? 40, -200000, 200000),
      cor: paint(text(args.cor, 32) || "ambar"),
      raio: clamp(num(args.raio) ?? 140, 8, 800),
      forca: clamp(num(args.forca) ?? 1.2, 0, 4),
    };
    const luzes = (jogo.luzes ?? []).some((item) => item.id === id)
      ? (jogo.luzes ?? []).map((item) => (item.id === id ? luz : item))
      : [...(jogo.luzes ?? []), luz].slice(0, 16);
    const next = { ...jogo, luzes };
    return { ok: true, text: `luz ${id} raio ${luz.raio} | ${leitura(next)}`, jogo: next };
  }

  if (name === "marco.criar") {
    const nome = text(args.nome, 40) || "checkpoint";
    const id = text(args.id, 40) || uid(nome);
    const marco = {
      id,
      nome,
      x: clamp(num(args.x) ?? 0, -200000, 200000),
      y: clamp(num(args.y) ?? 0, -200000, 200000),
      largura: clamp(num(args.largura) ?? 28, 8, 400),
      altura: clamp(num(args.altura) ?? 48, 8, 400),
    };
    const marcos = (jogo.marcos ?? []).some((item) => item.id === id)
      ? (jogo.marcos ?? []).map((item) => (item.id === id ? marco : item))
      : [...(jogo.marcos ?? []), marco].slice(0, 32);
    const next = { ...jogo, marcos };
    return { ok: true, text: `checkpoint ${id} em ${marco.x},${marco.y}. De novo volta aqui. | ${leitura(next)}`, jogo: next };
  }

  if (name === "prefab.criar") {
    const nome = text(args.nome, 40);
    const pecas = Array.isArray(args.pecas) ? args.pecas.slice(0, 12).map((bruta) => {
      const peca = bruta && typeof bruta === "object" ? (bruta as Record<string, unknown>) : {};
      const papel = text(peca.papel, 20) as Papel;
      return {
        nome: text(peca.nome, 40) || nome,
        papel: PAPEIS.includes(papel) ? papel : "decoracao",
        x: clamp(num(peca.x) ?? 0, -2000, 2000),
        y: clamp(num(peca.y) ?? 0, -2000, 2000),
        z: clamp(num(peca.z) ?? 0, -2000, 2000),
        largura: clamp(num(peca.largura) ?? 32, 2, 400),
        altura: clamp(num(peca.altura) ?? 32, 2, 400),
        cor: paint(text(peca.cor, 32) || "osso"),
        asset: text(peca.asset, 80).toLowerCase(),
        solido: typeof peca.solido === "boolean" ? peca.solido : true,
      };
    }).filter((peca) => peca.nome) : [];
    if (!nome || !pecas.length) return { ok: false, text: "prefab precisa de nome e pecas", jogo };
    const id = text(args.id, 40) || uid(nome);
    const prefab = { id, nome, pecas };
    const prefabs = (jogo.prefabs ?? []).some((item) => item.id === id)
      ? (jogo.prefabs ?? []).map((item) => (item.id === id ? prefab : item))
      : [...(jogo.prefabs ?? []), prefab].slice(0, 24);
    const next = { ...jogo, prefabs };
    return { ok: true, text: `prefab ${id} com ${pecas.length} peças | ${leitura(next)}`, jogo: next };
  }

  if (name === "prefab.colocar") {
    const id = text(args.id, 40);
    const prefab = (jogo.prefabs ?? []).find((item) => item.id === id);
    if (!prefab) return { ok: false, text: "prefab não encontrado", jogo };
    if (jogo.entidades.length + prefab.pecas.length > 1200) return { ok: false, text: "limite de 1200 entidades", jogo };
    for (const peca of prefab.pecas) {
      if (peca.asset && !peca.asset.startsWith("pixel/") && resolverAsset(peca.asset) === null) return { ok: false, text: `asset desconhecido: ${peca.asset}`, jogo };
    }
    const usados = new Set(jogo.entidades.map((entidade) => entidade.id));
    const novas = carimbar(prefab.pecas, clamp(num(args.x) ?? 0, -200000, 200000), clamp(num(args.y) ?? 0, -200000, 200000), usados);
    const next = { ...jogo, entidades: [...jogo.entidades, ...novas] };
    return { ok: true, text: `colocadas ${novas.length} peças de ${id} | ${leitura(next)}`, jogo: next };
  }

  if (name === "producao.ler") {
    return { ok: true, text: `${fichaProducao(jogo)} | ${leitura(jogo)}`, jogo };
  }

  if (name === "repertorio.listar") {
    return { ok: true, text: buscarRepertorio(text(args.busca, 40), clamp(num(args.limite) ?? 8, 1, 12)), jogo };
  }

  if (name === "painel.criar") {
    const id = text(args.id, 40) || uid(text(args.texto, 20) || "painel");
    const texto = text(args.texto, 80);
    if (!texto) return { ok: false, text: "texto é obrigatório", jogo };
    const tipo = text(args.tipo, 12);
    if (tipo && tipo !== "texto" && tipo !== "barra" && tipo !== "botao") return { ok: false, text: "tipo deve ser texto, barra ou botao", jogo };
    const painel = {
      id,
      tipo: (tipo || "texto") as "texto" | "barra" | "botao",
      texto,
      x: clamp(num(args.x) ?? 4, 0, 100),
      y: clamp(num(args.y) ?? 8, 0, 100),
      valor: clamp(num(args.valor) ?? 0, 0, 9999),
      maximo: clamp(num(args.maximo) ?? 1, 1, 9999),
    };
    const paineis = jogo.paineis.some((item) => item.id === id)
      ? jogo.paineis.map((item) => (item.id === id ? painel : item))
      : [...jogo.paineis, painel].slice(0, 16);
    const next = { ...jogo, paineis };
    return { ok: true, text: `painel ${id} | ${leitura(next)}`, jogo: next };
  }

  if (name === "fala.criar") {
    const quem = text(args.quem, 40);
    const texto = text(args.texto, 240);
    if (!quem || !texto) return { ok: false, text: "quem e texto são obrigatórios", jogo };
    const id = text(args.id, 40) || uid(quem);
    const jaExistia = jogo.falas.some((item) => item.id === id);
    const fala = { id, quem, texto, quando: text(args.quando, 80) || `toca ${quem}` };
    const falas = jaExistia ? jogo.falas.map((item) => (item.id === id ? fala : item)) : [...jogo.falas, fala].slice(0, 24);
    const entrou = falas.some((item) => item.id === id);
    const base = { ...jogo, falas };
    const next = entrou && !jaExistia ? gravarArquivoIa(base, `textos/${id}.json`, "texto", "fala.criar", autor) : base;
    return { ok: true, text: `fala ${id} | ${leitura(next)}`, jogo: next };
  }

  if (name === "teste.criar") {
    const ate = text(args.ate, 40).toLowerCase();
    if (!ate) return { ok: false, text: "ate é obrigatório: vitoria, derrota ou o id de uma entidade", jogo };
    const id = text(args.id, 40) || uid(ate);
    const acoes = new Set(["direita", "esquerda", "cima", "baixo", "pular", "esperar"]);
    const passos = Array.isArray(args.passos)
      ? args.passos.slice(0, 8).flatMap((item) => {
          const passo = record(item);
          const acao = text(passo.acao, 16).toLowerCase();
          if (!acoes.has(acao)) return [];
          return [{ acao: acao as "direita" | "esquerda" | "cima" | "baixo" | "pular" | "esperar", segundos: clamp(num(passo.segundos) ?? 0.4, 0.1, 4) }];
        })
      : [];
    const teste = { id, ate, segundos: clamp(num(args.segundos) ?? 6, 1, 12), passos };
    const testes = jogo.testes.some((item) => item.id === id)
      ? jogo.testes.map((item) => (item.id === id ? teste : item))
      : [...jogo.testes, teste].slice(0, 16);
    const next = { ...jogo, testes };
    return { ok: true, text: `teste ${id} | ${leitura(next)}`, jogo: next };
  }

  if (name === "motor.testar") {
    return { ok: true, text: testar(jogo), jogo };
  }

  if (
    name === "projeto.salvar" ||
    name === "projeto.abrir" ||
    name === "projeto.listar" ||
    name === "agentes.rodar" ||
    name === "assets_list_packs" ||
    name === "assets_search" ||
    name === "assets_request_install" ||
    name === "assets_install" ||
    name === "packs_list" ||
    name === "install_pack"
  ) {
    return { ok: false, text: `${name} roda no servidor`, jogo };
  }

  return { ok: false, text: `ferramenta desconhecida: ${rawName}`, jogo };
}
