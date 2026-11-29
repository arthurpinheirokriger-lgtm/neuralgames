import { caminhoPedidosPadrao, decidirPedido, listarPedidos } from "../src/mcp/asset-packs.ts";

const arquivo = caminhoPedidosPadrao();
const [comando, id] = process.argv.slice(2);

function uso() {
  console.error("uso: npm run assets:pedidos -- listar | aprovar <id> | negar <id>");
}

if (!comando || comando === "listar" || comando === "ajuda" || comando === "--help") {
  if (comando && comando !== "listar") {
    uso();
    process.exitCode = comando === "ajuda" || comando === "--help" ? 0 : 1;
  } else {
    const pedidos = await listarPedidos(arquivo);
    if (!pedidos.length) console.log("Nenhum pedido.");
    else {
      for (const pedido of pedidos) {
        console.log(
          `${pedido.id} ${pedido.status} ${pedido.pack} ${pedido.licenca} ${pedido.tamanho}B`,
        );
      }
    }
  }
} else if ((comando === "aprovar" || comando === "negar") && id) {
  const resultado = await decidirPedido(arquivo, id, comando);
  console.log(resultado.mensagem);
  if (!resultado.ok) process.exitCode = 1;
} else {
  uso();
  process.exitCode = 1;
}
