import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deployPublico } from "./publico.ts";

export type Linguagem = "javascript" | "python" | "cpp";

export const PATH_MINIMO = "/usr/bin:/bin";
export const LIMITE_SAIDA = 4000;
export const LIMITE_CODIGO = 12_000;
export const MEMORIA_JS = "64";
// V8 reserva um CodeRange grande. --data ou --as pequeno mata o processo
// com "Failed to reserve virtual memory for CodeRange". O heap fica em
// --max-old-space-size. 2 GiB de --as só cabe a reserva virtual.
const AS_JS = "2147483648";
const AS_NATIVO = "134217728";
const AS_COMPILADOR = "536870912";

const PRLIMIT = ["/usr/bin/prlimit", "/bin/prlimit"].find((caminho) => existsSync(caminho));

const RUNNER_JS = `import { readFileSync } from "node:fs";
import vm from "node:vm";
const codigo = readFileSync(process.argv[2], "utf8");
const linhas = [];
try {
  vm.runInNewContext(codigo, {
    console: {
      log: (...partes) => linhas.push(partes.map((parte) => String(parte)).join(" ")),
    },
  }, { timeout: 1000 });
  process.stdout.write(linhas.join("\\n"));
} catch (error) {
  process.stderr.write(error instanceof Error ? error.message : "erro no javascript");
  process.exit(1);
}
`;

export function linguagemDe(valor: unknown): Linguagem | null {
  if (valor === "javascript" || valor === "js") return "javascript";
  if (valor === "python" || valor === "py") return "python";
  if (valor === "cpp" || valor === "c++") return "cpp";
  return null;
}

export function execucaoLigada(env: NodeJS.ProcessEnv = process.env): boolean {
  if (deployPublico(env)) return false;
  const valor = env.NEURALGAMES_EXEC_ENABLED?.trim().toLowerCase();
  return valor === "1" || valor === "true";
}

/** Ambiente do processo filho: só um PATH mínimo. Nenhum segredo do pai entra. */
export function ambienteDoFilho(): NodeJS.ProcessEnv {
  return { PATH: PATH_MINIMO };
}

function cortar(texto: string): string {
  // A saída do processo pode trazer NUL; ele sai antes do corte, o resto do texto fica.
  // eslint-disable-next-line no-control-regex
  const limpo = texto.replace(/\u0000/g, "").slice(0, LIMITE_SAIDA);
  return limpo.trim() || "(sem saída)";
}

function comLimite(cmd: string, args: string[], as: string | null): { cmd: string; args: string[] } {
  if (!PRLIMIT || !as) return { cmd, args };
  return { cmd: PRLIMIT, args: [`--as=${as}`, "--", cmd, ...args] };
}

function processo(
  cmd: string,
  args: string[],
  entrada: string,
  ms: number,
  cwd: string,
  as: string | null,
): Promise<{ ok: boolean; text: string }> {
  const comando = comLimite(cmd, args, as);
  return new Promise((resolve) => {
    const child = spawn(comando.cmd, comando.args, {
      cwd,
      env: ambienteDoFilho(),
      stdio: [entrada ? "pipe" : "ignore", "pipe", "pipe"],
    });
    let saida = "";
    let erro = "";
    let morto = false;
    const estourar = () => {
      if (morto) return;
      morto = true;
      child.kill("SIGKILL");
    };
    const timer = setTimeout(estourar, ms);
    const stdout = child.stdout;
    const stderr = child.stderr;
    if (!stdout || !stderr) {
      clearTimeout(timer);
      resolve({ ok: false, text: "pipes do filho ausentes" });
      return;
    }
    const somar = (atual: string, buf: Buffer) => {
      const proximo = atual + buf.toString("utf8");
      if (proximo.length > LIMITE_SAIDA) {
        estourar();
        return proximo.slice(0, LIMITE_SAIDA);
      }
      return proximo;
    };
    stdout.on("data", (buf: Buffer) => {
      saida = somar(saida, buf);
    });
    stderr.on("data", (buf: Buffer) => {
      erro = somar(erro, buf);
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      resolve({ ok: false, text: error.message });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      const texto = cortar(`${saida}${erro ? `\n${erro}` : ""}`);
      if (morto) resolve({ ok: false, text: texto || "tempo ou saída esgotados" });
      else resolve({ ok: code === 0, text: code === 0 ? texto : texto || `saiu ${code}` });
    });
    if (entrada) child.stdin?.end(entrada);
  });
}

export function chavesDoFilho(): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["-e", "process.stdout.write(Object.keys(process.env).sort().join('\\n'))"], {
      env: ambienteDoFilho(),
      stdio: ["ignore", "pipe", "pipe"],
    });
    let saida = "";
    child.stdout.on("data", (buf: Buffer) => {
      saida += buf.toString("utf8");
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) reject(new Error(`filho saiu ${code}`));
      else resolve(saida.split("\n").filter(Boolean));
    });
  });
}

export async function executar(linguagem: Linguagem, fonte: string): Promise<{ ok: boolean; text: string }> {
  if (!execucaoLigada()) return { ok: false, text: "execução de código desligada" };
  const codigo = fonte.slice(0, LIMITE_CODIGO);
  if (!codigo.trim()) return { ok: false, text: "código vazio" };
  const pasta = await mkdtemp(join(tmpdir(), "neuralgames-"));
  try {
    if (linguagem === "javascript") {
      const runner = join(pasta, "runner.mjs");
      const arquivo = join(pasta, "jogo.mjs");
      await writeFile(runner, RUNNER_JS, "utf8");
      await writeFile(arquivo, codigo, "utf8");
      const saida = await processo(
        process.execPath,
        [`--max-old-space-size=${MEMORIA_JS}`, runner, arquivo],
        "",
        2000,
        pasta,
        AS_JS,
      );
      if (saida.ok && saida.text === "(sem saída)") return { ok: true, text: "javascript ok" };
      return saida;
    }
    if (linguagem === "python") {
      return processo("python3", ["-I", "-"], codigo, 3000, pasta, AS_NATIVO);
    }
    const arquivo = join(pasta, "jogo.cpp");
    const bin = join(pasta, "jogo");
    await writeFile(arquivo, codigo, "utf8");
    const compilou = await processo("g++", ["-std=c++17", "-O1", "-o", bin, arquivo], "", 8000, pasta, AS_COMPILADOR);
    if (!compilou.ok) return compilou;
    return processo(bin, [], "", 2000, pasta, AS_NATIVO);
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
}
