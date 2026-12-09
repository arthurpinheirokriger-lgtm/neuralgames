# neuralGAmes

Motor para uma IA gravar jogos 2D e 3D. A IA chama uma ferramenta. A pessoa vê a prévia. O que fica gravado é o documento do jogo, não um executável solto.

A mesa em `/` fala JSON-RPC com `/api/mcp`. Sem a mesa, um jogo salvo abre em `/jogar/$id`. A biblioteca fica em `/biblioteca`.

O código é proprietário (licença fechada, UNLICENSED). Todos os direitos reservados. O texto completo está no arquivo LICENSE.

## Como rodar

É preciso Node.js 22 (ou 20.19+) e npm.

```bash
npm install
npm run dev
```

O servidor de desenvolvimento escuta só em `http://127.0.0.1:8080`.

```bash
npm test
npm run build
```

`npm run build` gera o app e, se `DATABASE_URL` não estiver definida, pula a migração do Postgres. Sem essa variável o app usa o banco embutido (PGLite).

Copie `.env.example` para `.env` e defina `NEURALGAMES_MCP_TOKEN`. Sem esse token, `/api/mcp`, `/api/run`, `/api/projetos` e `/api/agentes` respondem 401. A mesa, aberta no mesmo endereço, busca o token em `/api/credencial` (só same-origin no loopback, sem CORS) e manda `Authorization: Bearer`.

A execução de código fica desligada. Para ligar, `NEURALGAMES_EXEC_ENABLED=true`. Com a flag ligada, quem tem o token alcança o disco e a rede da máquina: o filho não herda o ambiente do pai, mas não é uma jaula. O processo recebe só `PATH=/usr/bin:/bin`, com tempo, teto de saída e diretório temporário. O javascript roda em `node:vm` nesse filho, com `--max-old-space-size`.

Por padrão não há CORS. Host e Origin precisam ser localhost, 127.0.0.1 ou ::1, salvo allowlist no `.env.example`. Um `Content-Type` que não seja `application/json` recebe 415.

A chave da xAI (`XAI_API_KEY`) só entra na ferramenta que manda um pedido aos agentes, e só depois do token. Sem ela, essa ferramenta responde que o Grok não está disponível neste ambiente.

Modelos, sprites, música e sons listados em `MISSING_ASSETS.md` não vieram neste repositório. A prévia ainda desenha formas e cores. O arquivo correspondente precisa existir em `public/` para o modelo, o sprite ou o som aparecer.

O plano do NeuralEngine está em `docs/planning.md`.

O site público (`*.vercel.app`) está em `docs/deploy-vercel.md`.

Os packs de arte e som ficam no SSD, fora deste repositório. O indexador e a aprovação estão em `docs/asset-packs.md`. No Mac:

```bash
npm run assets:index -- --root /Volumes/NeuralGroup/Assets
```

A IA pede a cópia. A instalação só corre depois que você aprova em `/assets-pedidos` ou com `npm run assets:pedidos -- aprovar <id>`.

## Como conectar via MCP

O endpoint deste app é `http://127.0.0.1:8080/api/mcp`. O transporte é POST com JSON-RPC. Um GET no mesmo caminho devolve o nome do servidor e um resumo.

O LocalNeuron já tem cliente MCP por HTTP. Aponte esse cliente para a URL acima, na mesma máquina.

`initialize`:

```bash
curl -s http://127.0.0.1:8080/api/mcp \
  -H 'content-type: application/json' \
  -H "authorization: Bearer $NEURALGAMES_MCP_TOKEN" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"localneuron","version":"0"}}}'
```

`tools/list`:

```bash
curl -s http://127.0.0.1:8080/api/mcp \
  -H 'content-type: application/json' \
  -H "authorization: Bearer $NEURALGAMES_MCP_TOKEN" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}'
```

Em `tools/call`, o documento do jogo vai em `params.jogo`. A resposta devolve o texto da ferramenta e o documento atualizado.
