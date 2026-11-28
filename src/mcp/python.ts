import type { Impulso } from "./script";

type Expr =
  | { tipo: "tecla"; code: string }
  | { tipo: "chao" }
  | { tipo: "nao"; de: Expr }
  | { tipo: "e"; a: Expr; b: Expr }
  | { tipo: "ou"; a: Expr; b: Expr }
  | { tipo: "cmp"; campo: "x" | "y" | "vx" | "vy"; op: string; n: number }
  | { tipo: "botao"; id: string }
  | { tipo: "bool"; v: boolean };

type Stmt =
  | { tipo: "impulso"; x: number; y: number }
  | { tipo: "pular" }
  | { tipo: "animar"; nome: string }
  | { tipo: "salvar" }
  | { tipo: "carregar" }
  | { tipo: "se"; cond: Expr; corpo: Stmt[]; senao: Stmt[] };

type Linha = { indent: number; text: string };

function limpar(linha: string): string {
  let out = "";
  let quote = "";
  for (const char of linha) {
    if (quote) {
      out += char;
      if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      out += char;
      continue;
    }
    if (char === "#") break;
    out += char;
  }
  return out.trimEnd();
}

function corpoTick(fonte: string): Linha[] | null {
  const brutas = fonte.split(/\r?\n/).map(limpar);
  const inicio = brutas.findIndex((linha) => /^def\s+tick\s*\(/.test(linha.trim()));
  if (inicio < 0) return null;
  const base = brutas[inicio].match(/^ */)?.[0].length ?? 0;
  const linhas: Linha[] = [];
  for (let i = inicio + 1; i < brutas.length; i++) {
    if (!brutas[i].trim()) continue;
    const indent = brutas[i].match(/^ */)?.[0].length ?? 0;
    if (indent <= base) break;
    linhas.push({ indent, text: brutas[i].trim() });
  }
  return linhas;
}

function lerNumero(token: string): number {
  const n = Number(token);
  if (!Number.isFinite(n)) throw new Error(`número inválido: ${token}`);
  return n;
}

function partirOu(texto: string): Expr {
  const partes = texto.split(/\s+or\s+/);
  if (partes.length > 1) return partes.slice(1).reduce<Expr>((acc, parte) => ({ tipo: "ou", a: acc, b: partirE(parte) }), partirE(partes[0]));
  return partirE(texto);
}

function partirE(texto: string): Expr {
  const partes = texto.split(/\s+and\s+/);
  if (partes.length > 1) return partes.slice(1).reduce<Expr>((acc, parte) => ({ tipo: "e", a: acc, b: atomo(parte) }), atomo(partes[0]));
  return atomo(texto);
}

function atomo(texto: string): Expr {
  const cru = texto.trim();
  if (cru.startsWith("not ")) return { tipo: "nao", de: atomo(cru.slice(4)) };
  if (cru === "api.chao" || cru === "api.chão") return { tipo: "chao" };
  if (cru === "True") return { tipo: "bool", v: true };
  if (cru === "False") return { tipo: "bool", v: false };
  const tecla = cru.match(/^api\.tecla\(\s*['"]([A-Za-z0-9]+)['"]\s*\)$/);
  if (tecla) return { tipo: "tecla", code: tecla[1] };
  const botao = cru.match(/^api\.botao\(\s*['"]([a-z0-9-]{1,24})['"]\s*\)$/);
  if (botao) return { tipo: "botao", id: botao[1] };
  const cmp = cru.match(/^api\.jogador\.(x|y|vx|vy)\s*(==|!=|>=|<=|>|<)\s*(-?\d+(?:\.\d+)?)$/);
  if (cmp) return { tipo: "cmp", campo: cmp[1] as "x" | "y" | "vx" | "vy", op: cmp[2], n: Number(cmp[3]) };
  throw new Error(`condição não entendida: ${cru}`);
}

function chamada(texto: string): Stmt {
  const impulso = texto.match(/^api\.impulso\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)$/);
  if (impulso) return { tipo: "impulso", x: lerNumero(impulso[1]), y: lerNumero(impulso[2]) };
  if (texto === "api.pular()") return { tipo: "pular" };
  if (texto === "api.salvar()") return { tipo: "salvar" };
  if (texto === "api.carregar()") return { tipo: "carregar" };
  const animar = texto.match(/^api\.animar\(\s*['"]([a-z0-9-]{1,16})['"]\s*\)$/);
  if (animar) return { tipo: "animar", nome: animar[1] };
  if (texto === "pass") return { tipo: "animar", nome: "" };
  throw new Error(`comando não entendido: ${texto}`);
}

function bloco(linhas: Linha[], indice: number, nivel: number): { stmts: Stmt[]; indice: number } {
  const stmts: Stmt[] = [];
  let i = indice;
  while (i < linhas.length) {
    if (linhas[i].indent < nivel) break;
    if (linhas[i].indent > nivel) throw new Error("recuo inválido");
    const texto = linhas[i].text;
    if (texto.startsWith("elif ") || texto === "else:") break;
    if (texto.startsWith("if ") || texto.startsWith("if(")) {
      const cond = partirOu(texto.replace(/^if\s*/, "").replace(/:\s*$/, ""));
      const corpo = bloco(linhas, i + 1, nivel + 4);
      i = corpo.indice;
      const senao: Stmt[] = [];
      while (i < linhas.length && linhas[i].indent === nivel && (linhas[i].text.startsWith("elif ") || linhas[i].text === "else:")) {
        if (linhas[i].text === "else:") {
          const outro = bloco(linhas, i + 1, nivel + 4);
          senao.push(...outro.stmts);
          i = outro.indice;
          break;
        }
        const senaoSe = partirOu(linhas[i].text.replace(/^elif\s*/, "").replace(/:\s*$/, ""));
        const ramo = bloco(linhas, i + 1, nivel + 4);
        senao.push({ tipo: "se", cond: senaoSe, corpo: ramo.stmts, senao: [] });
        i = ramo.indice;
      }
      stmts.push({ tipo: "se", cond, corpo: corpo.stmts, senao });
      continue;
    }
    stmts.push(chamada(texto));
    i += 1;
  }
  return { stmts, indice: i };
}

function verdade(expr: Expr, api: Record<string, unknown>): boolean {
  if (expr.tipo === "bool") return expr.v;
  if (expr.tipo === "nao") return !verdade(expr.de, api);
  if (expr.tipo === "e") return verdade(expr.a, api) && verdade(expr.b, api);
  if (expr.tipo === "ou") return verdade(expr.a, api) || verdade(expr.b, api);
  if (expr.tipo === "chao") return Boolean(api.chao);
  if (expr.tipo === "botao") return typeof api.botao === "function" ? Boolean(api.botao(expr.id)) : false;
  if (expr.tipo === "tecla") {
    const tecla = api.tecla;
    return typeof tecla === "function" ? Boolean(tecla(expr.code)) : false;
  }
  const jogador = api.jogador as Record<string, number> | undefined;
  const valor = Number(jogador?.[expr.campo] ?? 0);
  if (expr.op === "==") return valor === expr.n;
  if (expr.op === "!=") return valor !== expr.n;
  if (expr.op === ">") return valor > expr.n;
  if (expr.op === "<") return valor < expr.n;
  if (expr.op === ">=") return valor >= expr.n;
  return valor <= expr.n;
}

function rodar(stmts: Stmt[], api: Record<string, unknown>, impulso: Impulso) {
  for (const stmt of stmts) {
    if (stmt.tipo === "impulso") {
      impulso.x += Math.max(-1, Math.min(1, stmt.x));
      impulso.y += Math.max(-1, Math.min(1, stmt.y));
    } else if (stmt.tipo === "pular") impulso.pulo = true;
    else if (stmt.tipo === "animar" && stmt.nome) impulso.anim = stmt.nome;
    else if (stmt.tipo === "salvar" && typeof api.salvar === "function") api.salvar();
    else if (stmt.tipo === "carregar" && typeof api.carregar === "function") api.carregar();
    else if (stmt.tipo === "se") rodar(verdade(stmt.cond, api) ? stmt.corpo : stmt.senao, api, impulso);
  }
}

export function passoPython(fonte: string, api: Record<string, unknown>, impulso: Impulso): string | null {
  impulso.x = 0;
  impulso.y = 0;
  impulso.pulo = false;
  impulso.anim = "";
  const linhas = corpoTick(fonte);
  if (!linhas) return null;
  try {
    const base = linhas.reduce((min, linha) => Math.min(min, linha.indent), 99);
    const normal = linhas.map((linha) => ({ indent: linha.indent - base, text: linha.text }));
    rodar(bloco(normal, 0, 0).stmts, api, impulso);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "erro no python";
  }
}
