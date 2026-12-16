# Fluxograma · Minhas anotações

Notas pessoais do usuário no mapa do Fluxograma. São a única parte do módulo gravada fora da memória. O cenário, as respostas do percurso e as marcações de treinamento continuam só na memória da tela.

- Tabela: `public.fluxograma_notes`
- Migrações, nesta ordem:
  1. `supabase/migrations/202612150001_create_fluxograma_notes.sql` (tabela, RLS, versão)
  2. `supabase/migrations/202612160001_add_fluxograma_note_appearance.sql` (largura, altura, cor, transparência)
  3. `supabase/migrations/202612160002_add_fluxograma_note_style.sql` (estilo da escrita, campo `style`)
- Cliente: `src/services/fluxogramaNotesService.ts`, usando o cliente autenticado do Hub (`src/lib/supabase.ts`, chave pública `anon` + sessão do usuário). Nenhuma chave de serviço vai para o navegador.
- Estado: `src/components/fluxograma/fluxogramaNotes.ts` (`NotesStore`), separado de `fluxogramaState`.

> **Atualização de instalações anteriores.** Se a tabela já existe e a API informa que faltam colunas de aparência, execute [a migração complementar](../supabase/migrations/202612160001_add_fluxograma_note_appearance.sql). A criação inicial com `create table if not exists` não acrescenta colunas em uma tabela existente. Em um banco novo, execute as migrações em ordem.

## O que a migração cria

| Item | Regra |
|---|---|
| `user_id` | Padrão `auth.uid()`, ligado a `auth.users`, com exclusão em cascata. Um gatilho de inserção exige `user_id = auth.uid()`; um de atualização impede a troca de dono. |
| `body` | Texto simples, até 2000 caracteres, sem caracteres de controle (quebra de linha e tab são permitidas). |
| `node_id` | ID estável da etapa (`^[A-Z]{1,4}$`) ou nulo para nota livre. |
| `pos_x`, `pos_y` | Nota livre: coordenadas do mapa. Nota de etapa: deslocamento relativo ao cartão. Limite ±20000. |
| `width`, `height` | Largura de 160 a 480 (padrão 208). Altura de 96 a 640, ou nula para crescer com o texto. |
| `color`, `transparent` | Papel entre verde, amarelo, azul, rosa, lilás e cinza (`lilas` no banco), e fundo transparente (só borda e texto). Notas novas nascem amarelas, com 220 de largura. |
| `style` | `jsonb`, padrão `{}`. Só as chaves `paper` e `ink` (`#rrggbb` ou nulo), `font` (`manuscrita` ou `inter`), `size` (14 a 40), `bold`, `italic` (booleanos) e `align` (`left`, `center`, `right`). Um `check` com `fluxograma_note_style_is_valid` recusa qualquer outra chave ou valor; nunca há CSS, URL ou HTML. O cliente grava só o que difere do padrão. |
| `version` | Começa em 1 e o servidor soma 1 a cada atualização. O cliente só grava com `.eq("version", esperado)`; se outra aba gravou antes, mostra o conflito em vez de sobrescrever. |
| Limite | 500 notas por conta. |
| RLS | Ligado. Quatro políticas para `authenticated`: SELECT, UPDATE e DELETE com `using (user_id = auth.uid())`; INSERT e UPDATE com `with check (user_id = auth.uid())`. |
| Privilégios | `revoke all` de `public` e `anon`. `authenticated` recebe apenas select, insert, update e delete. |

## Como aplicar (somente em projeto de teste)

Use um projeto Supabase de **teste ou homologação**. Não aplique em produção sem a revisão e a liberação de quem cuida do banco.

**Opção A · SQL Editor do painel**

1. Abra o projeto de teste no painel do Supabase → SQL Editor.
2. Cole o conteúdo de `202612150001_create_fluxograma_notes.sql` e execute. A migração é idempotente: usa `if not exists`, `create or replace` e `drop … if exists`.

**Opção B · Supabase CLI**

```powershell
npx supabase link --project-ref <ref-do-projeto-de-teste>
```

```powershell
npx supabase db push
```

Confira o `project-ref` antes do `db push`: ele envia **todas** as migrações pendentes da pasta para o projeto vinculado.

Depois aponte o Hub local para esse projeto (`VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` em `.env.local`) e abra o Fluxograma com uma conta de teste.

## Como verificar

### 1. Estrutura (SQL Editor)

```sql
select relrowsecurity from pg_class where oid = 'public.fluxograma_notes'::regclass;          -- true
select policyname, cmd, roles, qual, with_check from pg_policies where tablename = 'fluxograma_notes';
select grantee, privilege_type from information_schema.role_table_grants
 where table_name = 'fluxograma_notes' order by grantee;                                       -- sem anon
```

### 2. RLS com duas contas reais (obrigatório)

Testes com dados simulados **não** valem como validação de RLS. Use duas contas de teste, A e B, no projeto de teste.

1. Entre no Hub como **A**, crie uma nota ("nota da A") e anote o `id` dela (Table Editor, ou `select id from fluxograma_notes` como administrador).
2. Entre como **B** no Hub e confirme que "Minhas anotações" mostra 0 e o mapa não tem a nota da A.
3. No console do navegador, ainda como **B**, usando o cliente do Hub:

```js
const { supabase } = await import("/src/lib/supabase.ts");
const id = "<id-da-nota-da-A>";
await supabase.from("fluxograma_notes").select("*").eq("id", id);                       // data: []
await supabase.from("fluxograma_notes").update({ body: "invadido" }).eq("id", id).select(); // data: []
await supabase.from("fluxograma_notes").delete().eq("id", id).select();                  // data: []
await supabase.from("fluxograma_notes").insert({ user_id: "<uuid-da-A>", body: "x" });  // erro 42501
```

4. Ainda como **B**, tente trocar o dono de uma nota da própria B:

```js
const { data } = await supabase.from("fluxograma_notes").insert({ body: "da B" }).select().single();
await supabase.from("fluxograma_notes").update({ user_id: "<uuid-da-A>" }).eq("id", data.id); // erro
```

5. Sem sessão (depois de **Sair da conta**), `select` deve voltar vazio ou com erro de permissão, nunca com linhas.
6. Volte como **A** e confirme que a nota continua com o texto original.

Registre no PR o projeto, a data e o resultado de cada passo.

### 3. Sem a migração `202612160002`

Enquanto a coluna `style` não existir, o serviço repete a consulta sem ela uma vez e segue com as colunas anteriores. Na aparência, fonte, cor da escrita, cor personalizada, tamanho da letra, negrito, itálico e alinhamento ficam desativados, com um aviso. Papel, transparência e tamanho da nota continuam funcionando. Nada de estilo é mostrado como salvo sem estar no banco.

Para confirmar a coluna depois de aplicar:

```sql
select column_name, data_type, column_default from information_schema.columns
 where table_name = 'fluxograma_notes' and column_name = 'style';                         -- jsonb, '{}'::jsonb
select public.fluxograma_note_style_is_valid('{"font":"inter","size":18}'::jsonb);       -- true
select public.fluxograma_note_style_is_valid('{"css":"x"}'::jsonb);                      -- false
```

### 4. Comportamento na tela

- Um clique seleciona a nota (contorno, cantos e barra flutuante). Arrastar pelo papel ou pelo texto move a nota e grava uma vez ao soltar. Clique duplo, Enter ou o lápis entram na escrita; no modo de escrita, arrastar no texto seleciona texto e a faixa de cola continua movendo.
- A aparência abre fora da nota (ao lado, encaixada na lateral do mapa ou em folha inferior no celular) e fecha por X, Concluído, segundo clique na paleta, clique fora ou Esc. Cada Esc fecha uma camada: confirmação, aparência, escrita e seleção, sem fechar o painel da etapa.
- Escrever mostra "Salvando…" e depois uma marca discreta de salvo.
- Sem rede, aparece "Não foi possível salvar · tentar novamente" e o rascunho fica na sessão da aba (`sessionStorage`), recuperado ao recarregar.
- Arrastar com zoom diferente de 100% grava a posição ao soltar. Recarregar, reiniciar o percurso, trocar o banco ou mudar de perfil não apaga notas.
- Editar a mesma nota em duas abas mostra o conflito com "Manter a minha" ou "Usar a versão salva".
- Ao sair da conta, notas, rascunhos, buscas e seleções são limpos da tela e da sessão.

## Como reverter (projeto de teste)

Só o estilo (mantém notas e aparência anterior):

```sql
alter table public.fluxograma_notes drop constraint if exists fluxograma_notes_style_valid;
alter table public.fluxograma_notes drop column if exists style;
drop function if exists public.fluxograma_note_style_is_valid(jsonb);
notify pgrst, 'reload schema';
```

Tudo:

```sql
drop table if exists public.fluxograma_notes;
drop function if exists public.fluxograma_notes_before_update();
drop function if exists public.fluxograma_notes_before_insert();
```

## Fonte manuscrita

A escrita das notas usa Caveat (pesos 500 e 700), servida pelo próprio Hub através de `@fontsource/caveat`, sob a SIL Open Font License 1.1 (licença em `node_modules/@fontsource/caveat/LICENSE`). Nenhuma fonte vem de serviço externo. Rótulos, menus e botões seguem as fontes do Hub.
