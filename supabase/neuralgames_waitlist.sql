-- Lista de espera do Neuron Hub. Insert-only: anon não lê, não altera e não apaga.
-- Rode no SQL editor do Supabase. A URL e a chave anon ficam só no painel da Vercel.
-- O CHECK e o gatilho valem também para quem insere direto pelo REST.

create or replace function public.neuralgames_email_ok(email text)
returns boolean
language sql
immutable
as $$
  select email is not null
    and char_length(email) between 6 and 320
    and email = lower(btrim(email))
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$';
$$;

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

alter table public.neuralgames_waitlist drop constraint if exists neuralgames_waitlist_email_fmt;
alter table public.neuralgames_waitlist
  add constraint neuralgames_waitlist_email_fmt check (public.neuralgames_email_ok(email));

alter table public.neuralgames_waitlist_saida drop constraint if exists neuralgames_waitlist_saida_email_fmt;
alter table public.neuralgames_waitlist_saida
  add constraint neuralgames_waitlist_saida_email_fmt check (public.neuralgames_email_ok(email));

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

-- Teto de quem insere direto pela chave anon, pulando o limite do servidor.
create or replace function public.neuralgames_limite_insercao()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recentes integer;
begin
  execute format(
    'select count(*) from %I.%I where created_at > now() - interval ''10 minutes''',
    tg_table_schema,
    tg_table_name
  ) into recentes;
  if recentes >= 30 then
    raise exception 'limite de insercoes' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.neuralgames_limite_insercao() from public;
grant execute on function public.neuralgames_limite_insercao() to anon;

drop trigger if exists neuralgames_waitlist_limite on public.neuralgames_waitlist;
create trigger neuralgames_waitlist_limite
  before insert on public.neuralgames_waitlist
  for each row execute function public.neuralgames_limite_insercao();

drop trigger if exists neuralgames_waitlist_saida_limite on public.neuralgames_waitlist_saida;
create trigger neuralgames_waitlist_saida_limite
  before insert on public.neuralgames_waitlist_saida
  for each row execute function public.neuralgames_limite_insercao();
