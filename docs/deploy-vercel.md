# Site público na Vercel

O NeuralGames sobe inteiro num endereço `*.vercel.app`: página do NeuralEngine, estúdio, prévia 2D/3D, biblioteca e o passo a passo para conectar ChatGPT, Claude ou Grok ao motor no computador da pessoa.

No computador, com `npm run dev`, nada disso muda. As travas abaixo entram quando existe `VERCEL`, `VERCEL_ENV` ou `VERCEL_URL`. `NEURALGAMES_LOCAL` não desliga esse modo.

## O que o endereço público faz

- A página inicial usa o texto da lista de espera, em português e inglês. O botão de baixar mostra «em breve». Não há instalador.
- O estúdio, a prévia e a biblioteca de exemplos rodam no navegador. Jogos gravados nesse endereço ficam no navegador da pessoa.
- `/api/mcp`, `/api/run`, `/api/projetos` e `/api/credencial` respondem 404. A mesa do site guarda o jogo no navegador. No computador, `/api/mcp` continua exigindo `NEURALGAMES_MCP_TOKEN` e `/api/credencial` continua só no loopback.
- A execução de código no servidor fica desligada, mesmo que `NEURALGAMES_EXEC_ENABLED` esteja `true`.
- A instalação de assets do SSD fica desligada. Sem catálogo, a tela de pedidos mostra estado vazio, sem erro, e nada é copiado.
- `/api/agentes` responde 403. Nesta etapa não há servidor pago de IA.
- A lista de espera grava no Supabase quando `SUPABASE_URL` e `SUPABASE_ANON_KEY` existem. Sem elas, o formulário diz que a lista não está aberta. Ver `docs/lista-espera.md`.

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
| `SUPABASE_URL` | `https://<projeto>.supabase.co`. Sem ela, a lista fica fechada. |
| `SUPABASE_ANON_KEY` | chave anon do mesmo projeto. Sem ela, a lista fica fechada. |

`NEURALGAMES_MCP_TOKEN` fica no computador, para o motor local. No endereço público `/api/mcp` responde 404 mesmo com o token.

Não defina `NEURALGAMES_EXEC_ENABLED`, `XAI_API_KEY`, `DATABASE_URL` nem qualquer `COLMEIA_*`. Não use `VITE_` na URL nem na chave do Supabase. A Vercel define sozinha `VERCEL`, `VERCEL_ENV` e `VERCEL_URL`.

## Subir

Pelo painel: importe o repositório, confira a tabela acima e faça o deploy. Pelo CLI, na raiz do repositório:

```bash
vercel link
vercel env add SUPABASE_URL production
vercel env add SUPABASE_ANON_KEY production
vercel --prod
```

O endereço fica `https://<projeto>.vercel.app`.

## Tirar do ar

1. Painel da Vercel → o projeto → Settings → Delete Project. O `*.vercel.app` deixa de responder.
2. Ou Deployments → o deploy de produção → Delete. Se sobrar outro deploy de produção, o endereço continua no ar.
3. Para tirar a lista de espera do ar e manter a página, apague `SUPABASE_URL` ou `SUPABASE_ANON_KEY`. O formulário passa a dizer que a lista não está aberta. `/api/mcp` no endereço público já responde 404.
