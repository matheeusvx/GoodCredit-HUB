# Fluxograma · Minhas anotações

Notas pessoais do usuário no mapa do Fluxograma. São a única parte do módulo gravada fora da memória. O cenário, as respostas do percurso e as marcações de treinamento continuam só na memória da tela.

- Tabela: `public.fluxograma_notes`
- Migração: `supabase/migrations/202612150001_create_fluxograma_notes.sql`
- Cliente: `src/services/fluxogramaNotesService.ts`, usando o cliente autenticado do Hub (`src/lib/supabase.ts`, chave pública `anon` + sessão do usuário). Nenhuma chave de serviço vai para o navegador.
- Estado: `src/components/fluxograma/fluxogramaNotes.ts` (`NotesStore`), separado de `fluxogramaState`.

> **Situação:** a migração **não foi aplicada** em nenhum projeto Supabase. Enquanto a tabela não existir, a tela explica que as anotações estão indisponíveis, e o mapa, a busca e o percurso funcionam normalmente.

## O que a migração cria

| Item | Regra |
|---|---|
| `user_id` | Padrão `auth.uid()`, ligado a `auth.users`, com exclusão em cascata. Um gatilho de inserção exige `user_id = auth.uid()`; um de atualização impede a troca de dono. |
| `body` | Texto simples, até 2000 caracteres, sem caracteres de controle (quebra de linha e tab são permitidas). |
| `node_id` | ID estável da etapa (`^[A-Z]{1,4}$`) ou nulo para nota livre. |
| `pos_x`, `pos_y` | Nota livre: coordenadas do mapa. Nota de etapa: deslocamento relativo ao cartão. Limite ±20000. |
| `width`, `height` | Largura de 160 a 480 (padrão 208). Altura de 96 a 640, ou nula para crescer com o texto. |
| `color`, `transparent` | Cor entre verde, amarelo, azul, rosa, lilás e cinza (`lilas` no banco), e fundo transparente (só borda e texto). |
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

### 3. Comportamento na tela

- Escrever mostra "Salvando…" e só depois "Salvo".
- Sem rede, aparece "Não foi possível salvar · tentar novamente" e o rascunho fica na sessão da aba (`sessionStorage`), recuperado ao recarregar.
- Arrastar com zoom diferente de 100% grava a posição ao soltar. Recarregar, reiniciar o percurso, trocar o banco ou mudar de perfil não apaga notas.
- Editar a mesma nota em duas abas mostra o conflito com "Manter a minha" ou "Usar a versão salva".
- Ao sair da conta, notas, rascunhos, buscas e seleções são limpos da tela e da sessão.

## Como reverter (projeto de teste)

```sql
drop table if exists public.fluxograma_notes;
drop function if exists public.fluxograma_notes_before_update();
drop function if exists public.fluxograma_notes_before_insert();
```
