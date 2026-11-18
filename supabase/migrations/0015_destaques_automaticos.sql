-- Vitrine da Moni — migração 0015: destaques automáticos da semana
-- Como aplicar: Supabase > SQL Editor > New query > cole este arquivo inteiro > Run.
-- Execute uma única vez, depois da 0014. Não apaga nem altera produtos existentes.
--
-- Uma vez por semana (dia e hora escolhidos no painel) o banco escolhe 6 destaques: o produto de maior desconto de
-- cada nicho (categoria), em ordem de desconto. Tudo roda dentro do banco, sem chamar a Shopee.
-- Destaque marcado à mão continua "fixo": a rodada não troca nem remove, mas ele ocupa uma das 6 vagas
-- (e o nicho dele não entra de novo).

alter table public.produtos
  add column destaque_auto boolean not null default false,
  add column destaque_em timestamptz,
  add constraint produtos_destaque_auto_coerente check (not destaque_auto or destaque);

comment on column public.produtos.destaque_auto is 'true quando o destaque foi escolhido pela rodada semanal; false = marcado à mão (fixo).';
comment on column public.produtos.destaque_em is 'Quando o produto entrou em destaque.';

-- Destaques já marcados à mão hoje continuam fixos (destaque_auto = false). Só carimba a data.
update public.produtos set destaque_em = now() where destaque;

-- Toda mudança de "destaque" feita fora da rodada (formulário, botão do painel) vira destaque fixo (manual).
create function public.produtos_destaque_origem() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.destaque is distinct from old.destaque
     and coalesce(current_setting('app.destaques_rodada', true), '') <> 'on' then
    new.destaque_auto := false;
  end if;
  if not new.destaque then
    new.destaque_auto := false;
    new.destaque_em := null;
  elsif old.destaque is not true then
    new.destaque_em := now();
  end if;
  return new;
end;
$$;
create trigger produtos_destaque_origem
before update on public.produtos
for each row execute function public.produtos_destaque_origem();

create table public.destaques_config (
  id smallint primary key default 1 check (id = 1),
  ativo boolean not null default false,
  dia_semana smallint not null default 1 check (dia_semana between 0 and 6),   -- 0 = domingo ... 6 = sábado
  hora_execucao smallint not null default 8 check (hora_execucao between 0 and 23),
  ultima_rodada date,                    -- dia (Brasília) da última rodada agendada
  ultima_execucao timestamptz,           -- última rodada, agendada ou manual
  ultimo_resultado text,
  atualizado_em timestamptz not null default now()
);
insert into public.destaques_config (id) values (1);

alter table public.destaques_config enable row level security;
revoke all on public.destaques_config from public, anon, authenticated;
grant select, update on public.destaques_config to authenticated;
create policy "admin ve destaques" on public.destaques_config
  for select to authenticated using ((select public.eh_admin()));
create policy "admin altera destaques" on public.destaques_config
  for update to authenticated using ((select public.eh_admin())) with check ((select public.eh_admin()));

-- Interna: quem entraria em destaque agora. Devolve os fixos (manuais) e os escolhidos, já com a vaga de cada um.
create function public.destaques_calcular()
returns table (produto_id uuid, nome text, categoria text, preco_atual numeric, desconto integer, fixo boolean)
language sql stable security definer set search_path = ''
as $$
  with fixos as (
    select p.id, p.nome, p.categoria_id, p.preco_atual, p.desconto_percentual
      from public.produtos p
     where p.destaque and not p.destaque_auto and p.status_publicacao = 'publicado' and not p.ficticio
  ),
  elegiveis as (
    select p.id, p.nome, p.categoria_id, p.preco_atual, p.desconto_percentual, p.preco_atualizado_em
      from public.produtos p
      join public.categorias c on c.id = p.categoria_id and c.ativa
     where p.status_publicacao = 'publicado' and not p.ficticio and p.disponibilidade = 'disponivel'
       and p.desconto_percentual is not null and p.desconto_percentual > 0
       and not (p.destaque and not p.destaque_auto)   -- fixos (manuais) não entram na disputa
  ),
  vagas as (select greatest(0, 6 - (select count(*) from fixos))::integer as n),
  melhor_por_nicho as (
    select e.*, row_number() over (partition by e.categoria_id order by e.desconto_percentual desc, e.preco_atualizado_em desc, e.id) as pos
      from elegiveis e
     where e.categoria_id not in (select f.categoria_id from fixos f where f.categoria_id is not null)
  ),
  nichos as (
    select m.* from melhor_por_nicho m where m.pos = 1
     order by m.desconto_percentual desc, m.id
     limit (select n from vagas)
  ),
  complemento as (
    -- Menos nichos com desconto do que vagas: completa com os próximos maiores descontos.
    select m.* from melhor_por_nicho m
     where m.pos > 1 and m.id not in (select n.id from nichos n)
     order by m.desconto_percentual desc, m.id
     limit greatest(0, (select n from vagas) - (select count(*) from nichos))
  ),
  escolhidos as (
    select * from nichos union all select * from complemento
  )
  select f.id, f.nome, (select c.nome from public.categorias c where c.id = f.categoria_id), f.preco_atual, f.desconto_percentual, true
    from fixos f
  union all
  select e.id, e.nome, (select c.nome from public.categorias c where c.id = e.categoria_id), e.preco_atual, e.desconto_percentual, false
    from escolhidos e
   order by 6 desc, 5 desc nulls last;
$$;
revoke all on function public.destaques_calcular() from public, anon, authenticated;

-- Interna: aplica a rodada. Remove os destaques automáticos que saíram e marca os novos.
create function public.destaques_aplicar()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_novos uuid[];
  v_removidos integer;
  v_entraram integer;
begin
  select coalesce(array_agg(c.produto_id), '{}') into v_novos from public.destaques_calcular() c where not c.fixo;
  perform set_config('app.destaques_rodada', 'on', true);
  with r as (
    update public.produtos set destaque = false
     where destaque_auto and not (id = any (v_novos))
    returning 1
  ) select count(*) into v_removidos from r;
  with e as (
    update public.produtos set destaque = true, destaque_auto = true
     where id = any (v_novos) and not destaque_auto
    returning 1
  ) select count(*) into v_entraram from e;
  perform set_config('app.destaques_rodada', 'off', true);
  return jsonb_build_object('destaques', cardinality(v_novos), 'entraram', v_entraram, 'sairam', v_removidos);
end;
$$;
revoke all on function public.destaques_aplicar() from public, anon, authenticated;

-- Painel: prévia da próxima rodada (não altera nada).
create function public.destaques_previa()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.eh_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  return coalesce((select jsonb_agg(to_jsonb(c)) from public.destaques_calcular() c), '[]'::jsonb);
end;
$$;
revoke all on function public.destaques_previa() from public, anon, authenticated;
grant execute on function public.destaques_previa() to authenticated;

-- Painel: "Rodar agora". Aplica a rodada na hora (não conta como a rodada agendada da semana).
create function public.destaques_rodar_admin()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v jsonb;
begin
  if not public.eh_admin() then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  v := public.destaques_aplicar();
  update public.destaques_config
     set ultima_execucao = now(),
         ultimo_resultado = (v ->> 'destaques') || ' em destaque, ' || (v ->> 'entraram') || ' novos, ' || (v ->> 'sairam') || ' saíram (manual)',
         atualizado_em = now()
   where id = 1;
  return v;
end;
$$;
revoke all on function public.destaques_rodar_admin() from public, anon, authenticated;
grant execute on function public.destaques_rodar_admin() to authenticated;

-- Agendamento (de hora em hora, com a chave da automação): roda UMA vez por semana, no dia e hora escolhidos.
-- Se o Cloudflare perder um disparo, o seguinte do mesmo dia recupera.
create function public.destaques_rodar_agendado(p_chave text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_agora timestamp := now() at time zone 'America/Sao_Paulo';
  v_vez boolean;
  v jsonb;
begin
  if not public.automacao_chave_ok(p_chave) then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  update public.destaques_config
     set ultima_rodada = v_agora::date
   where id = 1
     and ativo
     and extract(dow from v_agora)::smallint = dia_semana
     and extract(hour from v_agora)::smallint >= hora_execucao
     and ultima_rodada is distinct from v_agora::date
  returning true into v_vez;
  if not coalesce(v_vez, false) then
    return jsonb_build_object('status', 'fora_do_horario');
  end if;
  v := public.destaques_aplicar();
  update public.destaques_config
     set ultima_execucao = now(),
         ultimo_resultado = (v ->> 'destaques') || ' em destaque, ' || (v ->> 'entraram') || ' novos, ' || (v ->> 'sairam') || ' saíram',
         atualizado_em = now()
   where id = 1;
  return v || jsonb_build_object('status', 'ok');
end;
$$;
revoke all on function public.destaques_rodar_agendado(text) from public, anon, authenticated;
grant execute on function public.destaques_rodar_agendado(text) to anon, authenticated;
