import { caminhoCatalogoPadrao, indexarAssets } from "../src/mcp/asset-packs.ts";

function lerArgs(argv: string[]): { root: string; out: string; completo: boolean; erro: string } {
  let root = process.env.NEURALGAMES_ASSETS_ROOT?.trim() ?? "";
  let out = "";
  let completo = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--completo") {
      completo = true;
      continue;
    }
    if (arg === "--root" || arg === "--out") {
      const valor = argv[i + 1];
      if (!valor || valor.startsWith("--"))
        return { root, out, completo, erro: `${arg} precisa de um caminho` };
      if (arg === "--root") root = valor;
      else out = valor;
      i += 1;
      continue;
    }
    return { root, out, completo, erro: `argumento desconhecido: ${arg}` };
  }
  return { root, out, completo, erro: "" };
}

const args = lerArgs(process.argv.slice(2));
if (args.erro) {
  console.error(args.erro);
  console.error("uso: npm run assets:index -- --root <dir> [--out <arquivo>] [--completo]");
  process.exitCode = 1;
} else if (!args.root) {
  console.error("Falta a raiz. Passe --root ou defina NEURALGAMES_ASSETS_ROOT.");
  process.exitCode = 1;
} else {
  const saida = args.out || caminhoCatalogoPadrao();
  indexarAssets({ raiz: args.root, saida, completo: args.completo, silencio: false })
    .then((relatorio) => {
      console.log(
        `Catálogo: ${relatorio.saida}\n${relatorio.packs} packs, ${relatorio.arquivos} arquivos, ${relatorio.bytes} bytes. Lidos agora: ${relatorio.lidos}. Reusados: ${relatorio.reusados}.`,
      );
    })
    .catch((erro: unknown) => {
      console.error(erro instanceof Error ? erro.message : "falha ao indexar");
      process.exitCode = 1;
    });
}
