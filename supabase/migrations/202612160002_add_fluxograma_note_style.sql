-- Fluxograma · Minhas anotações · estilo da escrita e cor livre do papel
-- Migração aditiva, posterior a 202612160001. Não altera dados nem políticas existentes.
--
-- style guarda só chaves conhecidas, com tipos e limites fixos. Nunca CSS, URL ou HTML:
--   paper  · cor livre do papel, "#rrggbb" ou nulo (usa a cor da coluna color)
--   ink    · cor da escrita, "#rrggbb" ou nulo (padrão da interface)
--   font   · "manuscrita" | "inter"
--   size   · inteiro de 14 a 40
--   bold, italic · booleanos
--   align  · "left" | "center" | "right"
-- Objeto vazio = aparência padrão. Notas antigas recebem '{}' e continuam como estavam.

create or replace function public.fluxograma_note_style_is_valid(style jsonb)
returns boolean
language sql
immutable
set search_path = public
as $$
  select
    jsonb_typeof(style) = 'object'
    and (style - array['paper', 'ink', 'font', 'size', 'bold', 'italic', 'align']) = '{}'::jsonb
    and (not style ? 'paper' or jsonb_typeof(style -> 'paper') = 'null'
         or (jsonb_typeof(style -> 'paper') = 'string' and (style ->> 'paper') ~ '^#[0-9a-f]{6}$'))
    and (not style ? 'ink' or jsonb_typeof(style -> 'ink') = 'null'
         or (jsonb_typeof(style -> 'ink') = 'string' and (style ->> 'ink') ~ '^#[0-9a-f]{6}$'))
    and (not style ? 'font' or (style ->> 'font') in ('manuscrita', 'inter'))
    and (not style ? 'size' or (jsonb_typeof(style -> 'size') = 'number'
         and (style ->> 'size') ~ '^[0-9]{2}$' and (style ->> 'size')::int between 14 and 40))
    and (not style ? 'bold' or jsonb_typeof(style -> 'bold') = 'boolean')
    and (not style ? 'italic' or jsonb_typeof(style -> 'italic') = 'boolean')
    and (not style ? 'align' or (style ->> 'align') in ('left', 'center', 'right'));
$$;

alter table public.fluxograma_notes
  add column if not exists style jsonb not null default '{}'::jsonb;

alter table public.fluxograma_notes
  drop constraint if exists fluxograma_notes_style_valid;

alter table public.fluxograma_notes
  add constraint fluxograma_notes_style_valid check (public.fluxograma_note_style_is_valid(style));

notify pgrst, 'reload schema';
