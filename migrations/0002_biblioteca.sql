create table if not exists biblioteca (
  id text primary key,
  nome text not null,
  pacote jsonb not null,
  atualizado timestamptz not null default now()
);
