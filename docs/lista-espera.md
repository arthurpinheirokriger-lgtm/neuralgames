# Lista de espera

O formulário faz `POST` em `/api/lista`. O servidor grava no Supabase com a chave anon. O e-mail não entra na URL nem em log.

Sem `SUPABASE_URL` e `SUPABASE_ANON_KEY`, a página diz que a lista ainda não está aberta. Não há sucesso falso.

## Tabelas

O SQL está em `supabase/neuralgames_waitlist.sql`. Ele cria:

- `neuralgames_waitlist` — quem entra
- `neuralgames_waitlist_saida` — quem pede para sair

As duas têm RLS ligado. O papel `anon` só pode inserir. Não há policy de leitura, alteração ou exclusão para `anon` nem para `authenticated`.

O e-mail precisa ter entre 6 e 320 caracteres, em minúsculas, com o formato de endereço. Um gatilho recusa a inserção quando a tabela já recebeu 30 linhas nos últimos 10 minutos. Isso vale também para quem chama o REST direto com a chave anon.

Quem já está na tabela recebe a mesma resposta de quem entra agora. O formulário não diz se o e-mail existia.

Para concluir uma saída, apague a linha em `neuralgames_waitlist` no painel do Supabase. O pedido fica em `neuralgames_waitlist_saida`.

## Ambiente

Só no painel da Vercel, nunca no repositório:

| Variável | Valor |
| --- | --- |
| `SUPABASE_URL` | `https://<projeto>.supabase.co` |
| `SUPABASE_ANON_KEY` | a chave anon publicável |

Não use o prefixo `VITE_`. Essas variáveis ficam no servidor.
