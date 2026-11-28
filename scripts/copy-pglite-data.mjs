import { copyFileSync, existsSync } from "node:fs";

const destino = ".vercel/output/functions/__server.func/_libs";
if (!existsSync(destino)) process.exit(0);
for (const nome of ["pglite.data", "pglite.wasm", "initdb.wasm"]) {
  const origem = `node_modules/@electric-sql/pglite/dist/${nome}`;
  if (existsSync(origem)) copyFileSync(origem, `${destino}/${nome}`);
}
