-- Modo Natal: enfeites do site (luzes, neve leve, chip e seção "Natal 2026", estrela e laço).
-- A administradora liga/desliga e escolhe o período; fora dele o site fica com o visual normal.
-- A tabela é só do admin; o site pergunta apenas "está ativo agora?" por uma função que devolve sim/não.

create table public.tema_config (
  id smallint primary key default 1 check (id = 1),
  natal_ativo boolean not null default false,
  natal_inicio date not null default date '2026-12-01',   -- primeiro dia com enfeites (Brasília)
  natal_fim date not null default date '2026-12-26',      -- dia em que os enfeites saem (já sem enfeites nesse dia)
  atualizado_em timestamptz not null default now(),
  constraint tema_config_periodo check (natal_fim > natal_inicio)
);
insert into public.tema_config (id) values (1);

alter table public.tema_config enable row level security;
revoke all on public.tema_config from public, anon, authenticated;
grant select, update on public.tema_config to authenticated;
create policy "admin ve tema" on public.tema_config
  for select to authenticated using ((select public.eh_admin()));
create policy "admin altera tema" on public.tema_config
  for update to authenticated using ((select public.eh_admin())) with check ((select public.eh_admin()));

-- Pública: só devolve sim/não. Ligado E hoje (Brasília) dentro de [início, fim).
create function public.modo_natal_ativo()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select c.natal_ativo
        and (now() at time zone 'America/Sao_Paulo')::date >= c.natal_inicio
        and (now() at time zone 'America/Sao_Paulo')::date <  c.natal_fim
       from public.tema_config c where c.id = 1),
    false);
$$;
revoke all on function public.modo_natal_ativo() from public, anon, authenticated;
grant execute on function public.modo_natal_ativo() to anon, authenticated;
