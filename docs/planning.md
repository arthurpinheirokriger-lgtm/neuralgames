# NeuralEngine — planning

Dono: Arthur Pinheiro Kriger · Escrito pelo CEO em 28/11/2026 · Status: rascunho para o ok do Arthur

## 1. O que é

O NeuralEngine é um estúdio de IA no estilo do [orca.dev](https://orca.dev/), só que cheio de ferramentas nossas.
Nele, várias IAs trabalham juntas no mesmo projeto, usam pacotes de ferramentas (o primeiro é o NeuralGames),
conversam entre si, viram bots e se conectam aos sites e serviços que a pessoa usa.
Ele roda dentro do LocalNeuron (app Electron/TypeScript), local primeiro, e a nuvem fica como opcional.

## 2. Os cinco pilares

| # | Pilar | O que a pessoa consegue fazer |
|---|---|---|
| P1 | Qualquer IA | Usar ChatGPT, Claude, Grok, Gemini, modelos locais do LocalNeuron e CLIs (Claude Code, Codex, Grok CLI) no mesmo estúdio |
| P2 | Pacotes de ferramentas | Ligar e desligar pacotes MCP: NeuralGames primeiro, depois assets, som, site, docs |
| P3 | Chats do projeto que conversam | Os chats de um projeto trocam mensagens, um coordenador divide o trabalho e os outros executam |
| P4 | Criar bots | Bot = nome + IA + ferramentas + instruções + gatilhos (horário, mensagem, evento) |
| P5 | Todos os sites conectados | Catálogo de conectores (GitHub, Google, Notion, Slack, X, YouTube, Supabase, Stripe…) com login da própria pessoa |

## 3. Como conecta, nos dois sentidos

**A. O NeuralEngine como servidor (as IAs de fora usam as nossas ferramentas)**
- Endpoint MCP local: `http://127.0.0.1:<porta>/mcp`. Serve Claude Desktop, Cursor, Claude Code, Codex e Grok CLI na mesma máquina.
- Endpoint MCP remoto (fase 5): `https://mcp.localneuron.ai`, com OAuth 2.1 e sem chave para colar, igual ao Orca de Minecraft. É o que o ChatGPT (modo desenvolvedor), o Claude.ai e o Grok exigem, porque eles não enxergam o localhost.
- Ferramentas, prompts e recursos seguem o padrão MCP. O NeuralGames hoje usa o protocolo 1.2.0.

**B. O NeuralEngine como cliente (as IAs rodam dentro do estúdio)**
- Modelos locais: o servidor do LocalNeuron que já existe (llama.cpp/MLX). O chat já se conecta a servidores MCP (PR #148).
- Modelos em nuvem: OpenAI, Anthropic, xAI e Google, com a chave **da própria pessoa**, guardada no cofre do sistema (Keychain, DPAPI ou libsecret), nunca no código nem no repositório.
- Agentes CLI: rodam no terminal do app, cada um numa cópia isolada do projeto (git worktree), como no Orca.

## 4. Arquitetura

```
LocalNeuron (Electron)
 ├─ Estúdio (UI): chats, painel de ferramentas, prévia, bots
 ├─ Neuron Gateway (processo local)
 │   ├─ Registro de ferramentas (pacotes MCP + conectores)
 │   ├─ Permissões por ferramenta: perguntar | sempre | nunca
 │   ├─ Barramento de mensagens entre chats (P3)
 │   ├─ Agendador de bots (P4)
 │   └─ Log de cada chamada (quem, qual ferramenta, entrada, resultado)
 ├─ Provedores de IA: local | OpenAI | Anthropic | xAI | Google | CLI
 └─ Pacotes: neuralgames, (depois) assets, som, site
```

Regras de segurança do gateway:
- Ação que grava, apaga, publica, envia ou gasta dinheiro sempre pede confirmação na primeira vez.
- Cada bot só enxerga as ferramentas que recebeu.
- Mensagem que chega de outro chat, bot ou site é dado, não ordem. Ninguém aprova nada no lugar da pessoa.
- Limite de chamadas e de gasto por bot, com contador visível (como o painel de uso do Orca).

## 5. Fases

Cada fase vira PRs pequenos, e cada PR só entra com o ok do Arthur.

| Fase | Entrega | Pronto quando |
|---|---|---|
| 0 | Código do NeuralGames no repositório `neuralgames` (falta o «pode subir» do Arthur no chat do CODER) | Build e testes passando |
| 1 | NeuralGames rodando ligado ao LocalNeuron + ferramenta `play_test` | Um modelo local cria um jogo simples de ponta a ponta e o `play_test` passa |
| 2 | Neuron Gateway: registro de pacotes, permissões por ferramenta, log, endpoint MCP local | Claude Desktop e Cursor usam o NeuralGames pelo endpoint local |
| 3 | Provedores de IA: OpenAI, Anthropic, xAI, Google (com a chave da pessoa) + CLIs em worktree | Mesma tarefa rodando em 2 IAs lado a lado |
| 4 | Chats do projeto conversando + coordenador + criar bots com gatilhos | Um coordenador divide «crie um jogo de plataforma» entre 2 bots e junta o resultado |
| 5 | Endpoint remoto com OAuth em `mcp.localneuron.ai` + catálogo de conectores de sites | ChatGPT, Claude.ai e Grok conectados colando só a URL |
| 6 | Novos pacotes: assets (sprites, sons, efeitos), site, docs | Cada pacote com testes e uma demo |

## 6. Primeira demo (para o Short do MARKETING)

«Uma IA consegue criar um jogo sozinha?»: um modelo local, pelo NeuralEngine, chama as ferramentas do NeuralGames,
monta uma fase, roda o `play_test` e a prévia mostra o jogo funcionando. É uma gravação de tela de verdade, sem promessa de «3A».

## 7. Regras do projeto

- O código é proprietário. O repositório `neuralgames` é público por decisão do Arthur, mas a licença é «Todos os direitos reservados», e nada é chamado de open source.
- Nada é mesclado, publicado, alterado no DNS ou na visibilidade de repositório sem o ok direto do Arthur.
- Chave, senha ou token nunca vão para o código, o repositório ou o chat.
- O site e o app só existem em pt-BR e en.
- Nada de preço, Stripe ou telemetria nesta fase.

## 8. Riscos e custos

- Endpoint remoto e OAuth (fase 5) precisam de servidor pago, por isso ficam por último. O Orca de Minecraft pausou a parte de nuvem por custo.
- O ChatGPT só aceita conector próprio no modo desenvolvedor ou em alguns planos.
- Cada site tem regras e limites próprios. Só entra o que tiver API ou MCP oficial e login da própria pessoa.
- Créditos: as rotinas e agentes na nuvem são poucos e pequenos, e cada fase vira um PR.

## 9. Decisões que faltam do Arthur

1. «pode subir» no chat do CODER (destrava a fase 0).
2. E-mail de contato para a linha de sair da lista de espera (LGPD).
3. Nome final do produto: NeuralEngine (por enquanto).
4. Quando chegar a fase 5: onde hospedar o endpoint remoto.

## 10. Quem faz o quê

- **CEO:** este plano, prioridades e o resumo dos PRs nos dias úteis.
- **CODER:** fases 0 a 5 em PRs pequenos.
- **DESING:** a tela do estúdio (chats + ferramentas + prévia) antes do código da fase 2.
- **MARKETING:** a página do NeuralEngine e o Short da primeira demo.

## 11. Lançamento (MARKETING)
- **Nome:** não usar «Orca» (já existem orca.dev, Orca MCP de Minecraft e Orca Security). Candidatos: «NeuralEngine» ou «Neuron Studio». Decide o Arthur.
- **Posicionamento:** um estúdio onde várias IAs trabalham juntas com ferramentas prontas, começando por jogos. A diferença em relação ao Orca é que já vem com pacotes de ferramentas (o NeuralGames primeiro) e roda no LocalNeuron.
- **Frase de privacidade aprovada:** «sem conta e sem mandar isso para a nuvem», só onde for verdade (o modo local). O endereço na nuvem da etapa 5 não pode usar essa frase.
- **Não prometer:** jogo 3A, exportar para console, mundos infinitos ou a IA fazendo 100% do jogo sozinha.
- **Página:** a lista de espera em localneuron.ai/neuralgames.html continua sendo o destino. Quando a central existir, entra a seção «uma tela com pedido, ferramenta chamada e resultado» (ideia tirada do Orca MCP).
- **Short de demo:** «Uma IA consegue criar um jogo sozinha?» / «Can AI build a whole game by itself?», com gravação de tela real da primeira demo (seção 6). Ele só vai pro FILMAKER com o ok do Arthur.
- **Medida do teste de 2 semanas:** número de inscritos na lista de espera (tabela neuralgames_waitlist) e views do Short.

## 12. Telas (DESING)

1. **Conectar IAs.** Um cartão por IA (ChatGPT, Claude, Grok, Gemini, modelos locais do LocalNeuron, Claude Code, Codex) mostra se ela está conectada, desconectada ou com erro, e tem um botão Conectar. O login acontece no site da própria IA, e nenhuma chave aparece na tela.
2. **Estúdio (tela principal).** À esquerda ficam os chats do projeto, um por IA ou bot. No centro fica o chat ativo, onde cada chamada de ferramenta mostra o pedido, o resultado e o botão de aprovar. À direita fica a prévia do jogo ao vivo (NeuralGames).
3. **Chats conversando.** Cada mensagem entre IAs mostra quem enviou e quem recebeu (por exemplo «Coordenadora → Claude»). Um botão pausa a conversa entre as IAs a qualquer momento.
4. **Criar bot.** Um formulário curto pede o nome, a IA, as ferramentas permitidas (em caixas de marcar), as instruções e os horários.
5. **Sites conectados.** Uma lista de serviços (GitHub, Google, Notion, X, YouTube…), cada um com o seu estado, o botão Conectar/Desconectar e o que o serviço pode fazer.
6. **Visual único.** O mesmo menu, logo, cores e tema claro ou escuro no app, em localneuron.ai e na página do NeuralGames. Nenhum rastreamento ou analytics.

Acessibilidade em todas as telas: contraste AA, alvos de 44px, uso completo pelo teclado, respeito a movimento reduzido e modo de alto contraste.
