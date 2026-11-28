import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { rodarJavaScript } from "./script";

export type Linguagem = "javascript" | "python" | "cpp";

const MAX = 12_000;

export function linguagemDe(valor: unknown): Linguagem | null {
  if (valor === "javascript" || valor === "js") return "javascript";
  if (valor === "python" || valor === "py") return "python";
  if (valor === "cpp" || valor === "c++") return "cpp";
  return null;
}

function cortar(texto: string): string {
  const limpo = texto.replace(/\u0000/g, "").slice(0, 4000);
  return limpo.trim() || "(sem saída)";
}

function processo(cmd: string, args: string[], entrada: string, ms: number): Promise<{ ok: boolean; text: string }> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: ["pipe", "pipe", "pipe"] });
    let saida = "";
    let erro = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
    }, ms);
    child.stdout.on("data", (buf: Buffer) => {
      if (saida.length < 5000) saida += buf.toString("utf8");
    });
    child.stderr.on("data", (buf: Buffer) => {
      if (erro.length < 5000) erro += buf.toString("utf8");
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ ok: false, text: error.message });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      const texto = cortar(`${saida}${erro ? `\n${erro}` : ""}`);
      resolve({ ok: code === 0, text: code === 0 ? texto : texto || `saiu ${code}` });
    });
    child.stdin.end(entrada);
  });
}

export async function executar(linguagem: Linguagem, fonte: string): Promise<{ ok: boolean; text: string }> {
  const codigo = fonte.slice(0, MAX);
  if (!codigo.trim()) return { ok: false, text: "código vazio" };
  if (linguagem === "javascript") return rodarJavaScript(codigo);
  if (linguagem === "python") return processo("python3", ["-I", "-"], codigo, 3000);
  const pasta = await mkdtemp(join(tmpdir(), "lume-cpp-"));
  const arquivo = join(pasta, "jogo.cpp");
  const bin = join(pasta, "jogo");
  try {
    await writeFile(arquivo, codigo, "utf8");
    const compilou = await processo("g++", ["-std=c++17", "-O2", "-o", bin, arquivo], "", 8000);
    if (!compilou.ok) return compilou;
    return await processo(bin, [], "", 2000);
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
}
