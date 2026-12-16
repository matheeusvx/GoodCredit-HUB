-- Atualiza instalações que criaram fluxograma_notes antes dos campos de aparência.
-- Em instalações novas, a migração inicial já inclui essas colunas.
alter table public.fluxograma_notes
  add column if not exists width integer not null default 208
    constraint fluxograma_notes_width check (width between 160 and 480),
  add column if not exists height integer
    constraint fluxograma_notes_height check (height is null or height between 96 and 640),
  add column if not exists color text not null default 'verde'
    constraint fluxograma_notes_color check (color in ('verde', 'amarelo', 'azul', 'rosa', 'lilas', 'cinza')),
  add column if not exists transparent boolean not null default false;

notify pgrst, 'reload schema';
