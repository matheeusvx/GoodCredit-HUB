-- Fluxograma · Minhas anotações
-- Lembretes pessoais no mapa do Fluxograma. Cada nota pertence a um único usuário autenticado e
-- só ele lê, altera ou exclui. Sem acesso anônimo, sem leitura coletiva e sem chave de serviço no
-- navegador. Não altera tabelas de outros módulos.

create extension if not exists pgcrypto;

create table if not exists public.fluxograma_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null default '',
  -- Etapa vinculada (ID estável do fluxograma, como "AG" ou "JR"). Nulo para nota livre.
  node_id text,
  -- Nota livre: coordenadas do mapa. Nota de etapa: deslocamento relativo ao cartão.
  pos_x double precision not null default 0,
  pos_y double precision not null default 0,
  collapsed boolean not null default false,
  -- Aparência escolhida pelo usuário: tamanho (altura nula = automática), cor e fundo transparente.
  width integer not null default 208,
  height integer,
  color text not null default 'verde',
  transparent boolean not null default false,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint fluxograma_notes_body_length check (char_length(body) <= 2000),
  constraint fluxograma_notes_body_plain check (body !~ '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]'),
  constraint fluxograma_notes_node_id check (node_id is null or node_id ~ '^[A-Z]{1,4}$'),
  constraint fluxograma_notes_pos_x check (pos_x between -20000 and 20000),
  constraint fluxograma_notes_pos_y check (pos_y between -20000 and 20000),
  constraint fluxograma_notes_width check (width between 160 and 480),
  constraint fluxograma_notes_height check (height is null or height between 96 and 640),
  constraint fluxograma_notes_color check (color in ('verde', 'amarelo', 'azul', 'rosa', 'lilas', 'cinza')),
  constraint fluxograma_notes_version check (version >= 1)
);

create index if not exists fluxograma_notes_user_updated_idx
  on public.fluxograma_notes (user_id, updated_at desc);

-- Atualização: avança a versão, renova updated_at e impede troca de dono ou de data de criação.
create or replace function public.fluxograma_notes_before_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'FLUXOGRAMA_NOTE_OWNER_IMMUTABLE' using errcode = '42501';
  end if;
  new.created_at = old.created_at;
  new.version = old.version + 1;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists fluxograma_notes_set_version on public.fluxograma_notes;
create trigger fluxograma_notes_set_version
before update on public.fluxograma_notes
for each row execute function public.fluxograma_notes_before_update();

-- Inserção: o dono é sempre a sessão atual; versão e datas começam do servidor. Limite por conta.
create or replace function public.fluxograma_notes_before_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is null or new.user_id is distinct from auth.uid() then
    raise exception 'FLUXOGRAMA_NOTE_OWNER_REQUIRED' using errcode = '42501';
  end if;
  if (select count(*) from public.fluxograma_notes where user_id = new.user_id) >= 500 then
    raise exception 'FLUXOGRAMA_NOTE_LIMIT' using errcode = '54000';
  end if;
  new.version = 1;
  new.created_at = now();
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists fluxograma_notes_set_owner on public.fluxograma_notes;
create trigger fluxograma_notes_set_owner
before insert on public.fluxograma_notes
for each row execute function public.fluxograma_notes_before_insert();

alter table public.fluxograma_notes enable row level security;

drop policy if exists "Owners read fluxograma notes" on public.fluxograma_notes;
create policy "Owners read fluxograma notes"
on public.fluxograma_notes
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Owners create fluxograma notes" on public.fluxograma_notes;
create policy "Owners create fluxograma notes"
on public.fluxograma_notes
for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "Owners update fluxograma notes" on public.fluxograma_notes;
create policy "Owners update fluxograma notes"
on public.fluxograma_notes
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "Owners delete fluxograma notes" on public.fluxograma_notes;
create policy "Owners delete fluxograma notes"
on public.fluxograma_notes
for delete
to authenticated
using (user_id = auth.uid());

revoke all on table public.fluxograma_notes from public;
revoke all on table public.fluxograma_notes from anon;
grant select, insert, update, delete on table public.fluxograma_notes to authenticated;
