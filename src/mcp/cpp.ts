import type { Impulso } from "./script";

type Expr =
  | { tipo: "tecla"; code: string }
  | { tipo: "botao"; id: string }
  | { tipo: "nao"; de: Expr };

type Stmt =
  | { tipo: "impulso"; x: number; y: number }
  | { tipo: "pular" }
  | { tipo: "animar"; nome: string }
  | { tipo: "salvar" }
  | { tipo: "carregar" }
  | { tipo: "se"; cond: Expr; corpo: Stmt[]; senao: Stmt[] };

function semComentario(fonte: string): string {
  return fonte.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

function corpoTick(fonte: string): string | null {
  const limpo = semComentario(fonte);
  const inicio = limpo.search(/(?:void\s+)?tick\s*\([^)]*\)\s*\{/);
  if (inicio < 0) return null;
  const abre = limpo.indexOf("{", inicio);
  let nivel = 0;
  for (let i = abre; i < limpo.length; i++) {
    if (limpo[i] === "{") nivel += 1;
    else if (limpo[i] === "}") {
      nivel -= 1;
      if (nivel === 0) return limpo.slice(abre + 1, i);
    }
  }
  throw new Error("tick sem fechar a chave");
}

function fecharParenteses(fonte: string, abre: number): number {
  let nivel = 0;
  let aspas = "";
  for (let i = abre; i < fonte.length; i++) {
    const char = fonte[i];
    if (aspas) {
      if (char === aspas) aspas = "";
      continue;
    }
    if (char === '"') {
      aspas = char;
      continue;
    }
    if (char === "(") nivel += 1;
    else if (char === ")") {
      nivel -= 1;
      if (nivel === 0) return i;
    }
  }
  return -1;
}

function condicao(texto: string): Expr {
  const cru = texto.trim();
  if (cru.startsWith("!")) return { tipo: "nao", de: condicao(cru.slice(1)) };
  const tecla = cru.match(/^(?:api\.)?tecla\(\s*"([A-Za-z0-9]+)"\s*\)$/);
  if (tecla) return { tipo: "tecla", code: tecla[1] };
  const botao = cru.match(/^(?:api\.)?botao\(\s*"([a-z0-9-]{1,24})"\s*\)$/);
  if (botao) return { tipo: "botao", id: botao[1] };
  throw new Error(`condição não entendida: ${cru}`);
}

function comando(texto: string): Stmt {
  const cru = texto.trim().replace(/;$/, "");
  const impulso = cru.match(/^(?:api\.)?impulso\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)$/);
  if (impulso) return { tipo: "impulso", x: Number(impulso[1]), y: Number(impulso[2]) };
  if (/^(?:api\.)?pular\(\)$/.test(cru)) return { tipo: "pular" };
  if (/^(?:api\.)?salvar\(\)$/.test(cru)) return { tipo: "salvar" };
  if (/^(?:api\.)?carregar\(\)$/.test(cru)) return { tipo: "carregar" };
  const animar = cru.match(/^(?:api\.)?animar\(\s*"([a-z0-9-]{1,16})"\s*\)$/);
  if (animar) return { tipo: "animar", nome: animar[1] };
  throw new Error(`comando não entendido: ${cru}`);
}

function bloco(fonte: string, inicio: number): { stmts: Stmt[]; fim: number } {
  const stmts: Stmt[] = [];
  let i = inicio;
  while (i < fonte.length) {
    while (i < fonte.length && /\s/.test(fonte[i])) i += 1;
    if (i >= fonte.length || fonte[i] === "}") return { stmts, fim: i };
    if (fonte.startsWith("if", i) && /\s|\(/.test(fonte[i + 2] ?? "")) {
      const abre = fonte.indexOf("(", i);
      const fecha = fecharParenteses(fonte, abre);
      if (abre < 0 || fecha < 0) throw new Error("if sem parênteses");
      const cond = condicao(fonte.slice(abre + 1, fecha));
      let cursor = fecha + 1;
      while (/\s/.test(fonte[cursor] ?? "")) cursor += 1;
      let corpo: Stmt[] = [];
      if (fonte[cursor] === "{") {
        const dentro = bloco(fonte, cursor + 1);
        if (fonte[dentro.fim] !== "}") throw new Error("if sem fechar");
        corpo = dentro.stmts;
        cursor = dentro.fim + 1;
      } else {
        const fim = fonte.indexOf(";", cursor);
        if (fim < 0) throw new Error("if sem comando");
        corpo = [comando(fonte.slice(cursor, fim + 1))];
        cursor = fim + 1;
      }
      while (/\s/.test(fonte[cursor] ?? "")) cursor += 1;
      let senao: Stmt[] = [];
      if (fonte.startsWith("else", cursor)) {
        cursor += 4;
        while (/\s/.test(fonte[cursor] ?? "")) cursor += 1;
        if (fonte[cursor] === "{") {
          const dentro = bloco(fonte, cursor + 1);
          senao = dentro.stmts;
          cursor = dentro.fim + 1;
        } else if (fonte.startsWith("if", cursor)) {
          const aninhado = bloco(fonte, cursor);
          senao = aninhado.stmts;
          cursor = aninhado.fim;
        }
      }
      stmts.push({ tipo: "se", cond, corpo, senao });
      i = cursor;
      continue;
    }
    const fim = fonte.indexOf(";", i);
    if (fim < 0) throw new Error("comando sem ponto e vírgula");
    stmts.push(comando(fonte.slice(i, fim + 1)));
    i = fim + 1;
  }
  return { stmts, fim: i };
}

function verdade(expr: Expr, api: Record<string, unknown>): boolean {
  if (expr.tipo === "nao") return !verdade(expr.de, api);
  if (expr.tipo === "tecla") return typeof api.tecla === "function" ? Boolean(api.tecla(expr.code)) : false;
  return typeof api.botao === "function" ? Boolean(api.botao(expr.id)) : false;
}

function rodar(stmts: Stmt[], api: Record<string, unknown>, impulso: Impulso) {
  for (const stmt of stmts) {
    if (stmt.tipo === "impulso") {
      impulso.x += Math.max(-1, Math.min(1, stmt.x));
      impulso.y += Math.max(-1, Math.min(1, stmt.y));
    } else if (stmt.tipo === "pular") impulso.pulo = true;
    else if (stmt.tipo === "animar") impulso.anim = stmt.nome;
    else if (stmt.tipo === "salvar" && typeof api.salvar === "function") api.salvar();
    else if (stmt.tipo === "carregar" && typeof api.carregar === "function") api.carregar();
    else if (stmt.tipo === "se") rodar(verdade(stmt.cond, api) ? stmt.corpo : stmt.senao, api, impulso);
  }
}

export function passoCpp(fonte: string, api: Record<string, unknown>, impulso: Impulso): string | null {
  impulso.x = 0;
  impulso.y = 0;
  impulso.pulo = false;
  impulso.anim = "";
  try {
    const corpo = corpoTick(fonte);
    if (corpo === null) return null;
    rodar(bloco(corpo, 0).stmts, api, impulso);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "erro no c++";
  }
}
