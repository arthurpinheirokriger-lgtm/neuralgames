-- Lista de espera do Neuron Hub. Insert-only: anon não lê, não altera e não apaga.
-- Rode no SQL editor do Supabase. A URL e a chave anon ficam só no painel da Vercel.

create table if not exists public.neuralgames_waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  lang text not null check (lang in ('pt-BR', 'en')),
  source text not null,
  created_at timestamptz not null default now(),
  constraint neuralgames_waitlist_email_key unique (email)
);

create table if not exists public.neuralgames_waitlist_saida (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  lang text not null check (lang in ('pt-BR', 'en')),
  source text not null,
  created_at timestamptz not null default now(),
  constraint neuralgames_waitlist_saida_email_key unique (email)
);

alter table public.neuralgames_waitlist enable row level security;
alter table public.neuralgames_waitlist_saida enable row level security;

revoke all on table public.neuralgames_waitlist from public, anon, authenticated;
revoke all on table public.neuralgames_waitlist_saida from public, anon, authenticated;

grant insert on table public.neuralgames_waitlist to anon;
grant insert on table public.neuralgames_waitlist_saida to anon;

drop policy if exists neuralgames_waitlist_insert on public.neuralgames_waitlist;
create policy neuralgames_waitlist_insert
  on public.neuralgames_waitlist
  for insert
  to anon
  with check (true);

drop policy if exists neuralgames_waitlist_saida_insert on public.neuralgames_waitlist_saida;
create policy neuralgames_waitlist_saida_insert
  on public.neuralgames_waitlist_saida
  for insert
  to anon
  with check (true);
