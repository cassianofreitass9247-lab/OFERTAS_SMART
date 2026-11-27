-- Tema Black Friday, no mesmo molde do Modo Natal (0016): liga/desliga e período no painel.
-- O site passa a perguntar "qual tema está no ar?" por uma função que devolve só um texto.
-- Se os dois períodos se cruzarem, vale o Natal.

alter table public.tema_config
  add column bf_ativo boolean not null default false,
  add column bf_inicio date not null default date '2026-11-24',   -- primeiro dia com o tema (Brasília)
  add column bf_fim date not null default date '2026-12-01',      -- dia em que o tema sai (já sem tema nesse dia)
  add constraint tema_config_periodo_bf check (bf_fim > bf_inicio);

create function public.tema_ativo()
returns text
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select case
        when c.natal_ativo and h >= c.natal_inicio and h < c.natal_fim then 'natal'
        when c.bf_ativo and h >= c.bf_inicio and h < c.bf_fim then 'black-friday'
        else 'nenhum'
      end
       from public.tema_config c,
            lateral (select (now() at time zone 'America/Sao_Paulo')::date as h) d
      where c.id = 1),
    'nenhum');
$$;
revoke all on function public.tema_ativo() from public, anon, authenticated;
grant execute on function public.tema_ativo() to anon, authenticated;
