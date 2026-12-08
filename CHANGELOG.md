# Changelog

As mudanças notáveis do NeuralGames estão neste arquivo, no estilo [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

O fluxo de release só continua quando três valores são iguais: a tag `vX.Y.Z`, o campo `version` de `package.json` e a seção datada `## [X.Y.Z]` deste arquivo.

## [Não publicado]

Nada nesta seção: a 0.1.0 reúne os PRs #1 a #16 e #19, que estão na `main` `69c38f3`, mais o #20 e o #21, que preparam o lançamento.

## [0.1.0] - 2026-12-08

Primeira versão numerada. Resume o que entrou na `main` até o commit `69c38f3` (PRs #1 a #16 e #19), mais o #20 (nome, versão e licença) e o #21 (este CHANGELOG e a conferência de versão). Ainda não há tag. A data é 8 de dezembro de 2026 (horário de Brasília); se a tag cair noutro dia, ajuste-a antes de publicar.

### Adicionado

- Importa o motor neuralGAmes (etapa 0) e fecha o endpoint que deixava qualquer um na rede executar código: `POST /api/mcp` exige `Authorization: Bearer` com `NEURALGAMES_MCP_TOKEN` ou uma sessão do Better Auth; Host e Origin precisam ser loopback, salvo as allowlists; CORS só com lista explícita; a execução de código nasce desligada (#1).
- Packs de assets locais, com aprovação da pessoa: o indexador gera o catálogo no computador, as ferramentas MCP listam, buscam e pedem a instalação, e a cópia só é feita depois do ok na mesa ou no comando local (#2).
- Publica o NeuralGames na Vercel com o motor fechado no endereço público: o site sobe, e `/api/mcp` e as rotas do motor respondem 404 nesse deploy (#4).
- Instalador de packs remotos com autorização no estúdio. O manifesto descreve o download, o tamanho e o SHA-256; licença vermelha (não clara) não instala; o pack de exemplo commitado não instala (#5).
- Aba Sons no estúdio: listar, ouvir e escolher o som de cada evento do atalho, só a partir de packs instalados com licença verde ou amarela. Nada toca sozinho (#6).
- Painel «Ajuste fino» na prévia do estúdio, com controles de personagem, inimigos e fase; a prévia aplica a mudança na hora (#7).
- Aba Origem no estúdio: de onde veio cada arquivo novo, com o nome do pack e a licença no mesmo lugar do crédito (#8).
- Aba Publicar: conferência local, no navegador, de chave de IA no código e de chamada paga. Nada é enviado; a publicação fica bloqueada até a chave sair; a conferência não estima valor em dinheiro (#9).
- Prévia do `play_test`: a IA prova o jogo numa simulação (sem desenhar e sem alterar o documento) e devolve o resultado, a trilha e o ponto de falha. O conserto proposto só entra no jogo depois do ok da pessoa (#11).
- Textos e mensagens de erro em pt-BR e inglês, com um idioma só gravado em `neuralgames.packs.lingua`. As abas, a prévia, a biblioteca, `/jogar` e as frases de falha passam aos dois idiomas. Sem função nova (#14).
- Aviso antes de «Rodar agentes», na Mesa: antes do clique, a pessoa vê que o botão envia o pedido e um resumo do jogo (até 1.200 caracteres) para a IA conectada, na nuvem, e que a chave fica neste computador. Sem IA conectada, o botão não aparece e entra a frase «Nenhuma IA está conectada. Conecte uma em Conectar, ou use o Ajuste fino.»; no site público o aviso não aparece. `GET /api/agentes` diz só se há IA configurada, sem expor a chave (#19).

### Alterado

- Identidade do pacote: nome `neuralgames`, versão 0.1.0, `private` e licença proprietária de código fechado (`UNLICENSED` no `package.json` e no lockfile, com o `LICENSE` em pt-BR) (#20).
- Este CHANGELOG e o script `scripts/check-release-version.mjs`, que só deixa o lançamento seguir quando a tag, o `package.json` e a seção do CHANGELOG batem (#21).
- Prévia nítida: o `Stage3D` passa a desenhar em resolução cheia, com luz ajustada ao palco e troca 2D/3D (#3).
- Manutenção das dependências, do lint e dos testes de ambiente: `better-auth` 1.7.29, `zod` ^4.6.6 e `cross-spawn` 7.1.2 via `overrides`, além de correções de lint e dos testes que dependiam de arquivos do ambiente Grok ausentes neste repositório (#13).

### Corrigido

- Contraste da biblioteca, sobreposição da prévia com o Ajuste fino na coluna estreita, e o guardar que duplicava o jogo (#10).
- `regra.criar` recusa condição ou efeito que o motor não entende; o fim da prova e as mensagens do MCP deixam de se comportar de forma inconsistente com o código (#12).
- Títulos de `/assets-pedidos` e `/protocolo` no formato `Nome — Neuron Hub`, nos dois idiomas. O som instalado passa a ser servido por `/api/sons` e o botão Ouvir avisa quando o arquivo não está no disco. A rota não sai da pasta de sons (recusa travessia, caminho absoluto, byte nulo e extensão que não é áudio). No lote, `entidade.criar` com id já existente atualiza essa peça e o lote segue; fora do lote, id repetido continua recusado. O resultado do `play_test` deixa de reduzir o palco 2D (#15).
- Pendências de revisão: os testes do PWA rodam sempre e só pulam quando a pasta do ambiente não existe; inglês da Mesa revisto; `<html lang>` segue o idioma guardado; no lote, atualizar uma peça existente funciona no teto de 1200 entidades; testes garantem que a proposta de conserto do `play_test` recusa `entidade.criar` com id existente e `lote` (#16).
