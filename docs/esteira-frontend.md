# Esteira de Atendimento: front-end

Módulo em `/esteira`, logo após Início no menu. Consome `GET /api/rauzee/esteira` e `POST /api/rauzee/retornos` com `Authorization: Bearer` da sessão Supabase, em chamadas relativas à mesma origem. Não acessa tabelas, não chama o Rauzee e não dispara sincronização. O botão “Atualizar lista” apenas relê o Hub.

## Como abrir

**Modo real (padrão).** As funções `/api` só existem na Vercel (ou `vercel dev`); o `vite` isolado não as executa e a tela mostra “A esteira não respondeu”.

```powershell
npm.cmd run dev
```

Abra `http://localhost:5173/esteira` já autenticado no Hub.

**Demonstração com dados fictícios** (somente desenvolvimento, sem alterar o `.env.local`):

```powershell
npm.cmd run dev:esteira-demo
```

O script usa o modo Vite `esteira-demo` (arquivo `.env.esteira-demo`, que só define `VITE_RAUZEE_DEMO=true`). Equivalente manual:

```powershell
$env:VITE_RAUZEE_DEMO="true"; npm.cmd run dev
```

Entre no Hub e abra `/esteira`. A faixa “Demonstração · dados fictícios” permite trocar entre os oito perfis, escolher cenários (falha de sincronização, primeira carga pendente, falha de comunicação, sessão expirada, conta sem acesso) e restaurar a amostra. Na ficha de cada processo há simulações de mudança de etapa e de edição concorrente. Tudo fica em memória na aba; nada é gravado no Supabase nem em `localStorage`.

Sem conta para autenticar no ambiente de teste, use o cenário isolado de desenvolvimento, que renderiza só a Sidebar e a Esteira com o simulador: `http://localhost:5173/dev/esteira-sandbox.html` (com o servidor em modo demonstração). Ele não faz parte da compilação de produção.

A compilação de produção remove a demonstração mesmo com `VITE_RAUZEE_DEMO=true`, porque `import.meta.env.DEV` é falso: a importação dinâmica e as fixtures não entram no pacote (verificado no `dist`).

## Arquivos

- `src/types/esteira.ts`: contrato tipado.
- `src/lib/esteira/client.ts`: adaptador HTTP (renova a sessão uma vez após 401) e interface comum.
- `src/lib/esteira/contract.ts`: parâmetros da lista, montagem e validação dos eventos (mesma regra de `validEvent`), rótulos de responsáveis.
- `src/lib/esteira/dates.ts`: datas civis de America/Sao_Paulo, atalhos e rótulos relativos.
- `src/lib/esteira/history.ts`, `feedback.ts`: textos do histórico e confirmações.
- `src/lib/esteira/demo/`: simulador em memória que reproduz `rauzee_queue`, `rauzee_event` e os gatilhos de transferência; 282 processos sintéticos determinísticos.
- `src/components/esteira/`: página, filas, etapas, filtros, tabela/cartões, ficha lateral, formulário e estados.
- Integração: `Sidebar.tsx`, `hubNavigation.ts`, `App.tsx` (rota e menu móvel), `QuickAccess.tsx`.

## Comportamentos principais

- Filtros combinados (fila, etapa, responsável, etiqueta exata, nome, dias sem atualização, ordenação) vão sempre ao servidor; mudar um filtro volta à primeira página e respostas antigas são descartadas. Paginação por `nextCursor`, preservando o cursor anterior.
- Ações usam o mesmo formulário na linha e na ficha. Tentativa e contato exigem escolha explícita entre novo retorno, manter a data atual (quando não vencida) ou concluir o lembrete. Reagendar mantém próxima ação e interlocutor.
- `event_id` é gerado uma vez por envio e reaproveitado ao repetir um resultado incerto (rede ou 5xx). 409 recarrega a ficha e preserva o rascunho; 404 fecha a ficha e atualiza a fila; 401 encerra a sessão e volta ao login com retorno para `/esteira`.

## Dados reais

- Atualização automática a cada cinco minutos, só com a aba visível. Mantém filtros, página, colunas abertas do Kanban e formulários em preenchimento. Se a leitura falhar, os últimos dados continuam na tela.
- Sem telefone, o processo aparece normalmente e “Copiar” fica desabilitado. Registrar contato continua liberado, porque ele pode ocorrer por outro canal.
- Para conferir a tela local com a carteira real: `npm.cmd run dev:esteira-real` e abra `http://localhost:5175/esteira`. O proxy repassa somente GET da esteira à produção e recusa qualquer gravação.

## Transferência de responsável

Desligada por `MANUAL_TRANSFER_ENABLED` em `WorkItemDrawer.tsx` até liberação. Com a opção ligada:

- “Transferir responsável” aparece na ficha quando `canEdit` é verdadeiro, inclusive para quem não é supervisor. Na lista, as ações seguem `can_edit`.
- Nomes, filtro de responsável, histórico e destinatários usam `directory`, devolvido na lista e no detalhe.
- `POST /api/rauzee/retornos` com `kind: "transfer"` devolve só `{replayed}`, por isso usa `client.transfer`, separado de `client.submit`. `owner_user_id: null` restaura a distribuição da etapa e só é oferecido com `manual_owner_id` preenchido.
- Após o sucesso, modal e ficha fecham e a fila é relida com os mesmos filtros. 409 e 422 recarregam a ficha e pedem nova confirmação; 404 fecha e atualiza; rede e 5xx repetem o mesmo `event_id`.

## Lacunas do backend

1. Integrantes sem `display_name` em `rauzee_members` não vêm em `directory`: aparecem com rótulo genérico e não podem receber transferências.
2. A resposta do detalhe não traz `today` nem os campos calculados (`queue`, `idle_days`); a ficha usa o `today` da última lista.
3. A busca `q` usa `lower()` sem remover acentos: “Jose” não encontra “José”.
4. O 422 é genérico; a interface não consegue dizer se o problema foi a data, a transição ou o responsável.
5. O total do cabeçalho vem de `counts.all` da última leitura sem filtros; não há contagem global separada.

## Arrastar cartões no Kanban

O Kanban permite arrastar um cliente para outra etapa quando o cliente da API oferece `moveStep`.
A demonstração oferece; o backend real ainda não tem rota para mudar a etapa (ela vem do Rauzee),
então em produção os cartões não são arrastáveis e o quadro explica que a etapa muda sozinha.
Para liberar, é preciso uma rota no backend (por exemplo, atualizar a etapa no Rauzee) e implementar
`moveStep` em `createHttpEsteiraClient`.
