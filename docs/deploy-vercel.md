# Site público na Vercel

O NeuralGames sobe inteiro num endereço `*.vercel.app`: página do NeuralEngine, estúdio, prévia 2D/3D, biblioteca e o passo a passo para conectar ChatGPT, Claude ou Grok ao motor no computador da pessoa.

No computador, com `npm run dev`, nada disso muda. As travas abaixo só entram quando a Vercel define `VERCEL=1`.

## O que o endereço público faz

- A página inicial usa o texto da lista de espera, em português e inglês. O botão de baixar mostra «em breve». Não há instalador.
- O estúdio, a prévia e a biblioteca de exemplos rodam no navegador. Jogos gravados nesse endereço ficam no navegador da pessoa.
- `/api/mcp` e as ferramentas MCP exigem `Authorization: Bearer` com `NEURALGAMES_MCP_TOKEN`. A sessão não substitui o token. O token não vai para o cliente nem para o repositório.
- A execução de código no servidor fica desligada, mesmo que `NEURALGAMES_EXEC_ENABLED` esteja `true`.
- `/api/credencial` continua só no loopback. No endereço público ela responde 403 e não devolve token.
- A instalação de assets do SSD fica desligada. Sem catálogo, a tela de pedidos mostra estado vazio, sem erro, e nada é copiado.
- `/api/agentes` responde 403. Nesta etapa não há servidor pago de IA.

## Configuração do projeto

No painel da Vercel, em Project Settings:

| Campo | Valor |
| --- | --- |
| Root Directory | `.` |
| Framework Preset | Other |
| Node.js Version | 22.x |
| Install Command | `npm install --no-audit --no-fund` |
| Build Command | `npm run build` |
| Output Directory | vazio |

Não preencha Output Directory. O build usa o preset Nitro `vercel` e grava a Build Output API em `.vercel/output`. O `vercel.json` da raiz já fixa install, build e `framework: null`.

Variáveis de ambiente, só em Production (e Preview, se for usar):

| Variável | Valor |
| --- | --- |
| `NEURALGAMES_MCP_TOKEN` | um segredo criado no painel. Obrigatório para `/api/mcp`. |

Não defina `NEURALGAMES_EXEC_ENABLED`, `XAI_API_KEY`, `DATABASE_URL` nem qualquer `COLMEIA_*`. A Vercel define sozinha `VERCEL`, `VERCEL_URL`, `VERCEL_BRANCH_URL` e `VERCEL_PROJECT_PRODUCTION_URL`. Esses hosts passam na porta do MCP. Outro domínio precisa de `NEURALGAMES_HOST_ALLOWLIST`.

## Subir

Pelo painel: importe o repositório, confira a tabela acima e faça o deploy. Pelo CLI, na raiz do repositório:

```bash
vercel link
vercel env add NEURALGAMES_MCP_TOKEN production
vercel --prod
```

O endereço fica `https://<projeto>.vercel.app`.

## Tirar do ar

1. Painel da Vercel → o projeto → Settings → Delete Project. O `*.vercel.app` deixa de responder.
2. Ou Deployments → o deploy de produção → Delete. Se sobrar outro deploy de produção, o endereço continua no ar.
3. Para só fechar o motor remoto e manter a página, apague `NEURALGAMES_MCP_TOKEN`. `/api/mcp` passa a responder 401. A prévia no navegador continua.
