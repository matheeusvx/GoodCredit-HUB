# Esteira diária da GoodCredit

Backend local e orientações para o front-end • 14/12/2026 • [Documentação oficial](https://api.rauzee.com/docs/api) • [Catálogo das 107 operações](rauzee-endpoints.md)

## Decisão proposta

A GoodCredit trabalha exclusivamente com processos. Uma linha por financiamento, mesmo quando há mais de um por cliente. A fila diária aceita apenas ACTIVE. COMPLETED, CANCELED e PAUSED ficam fora das contagens e de novos retornos, preservando o histórico. Finalização é uma etapa e pode conter processos ativos.

Em 14/12/2026 a listagem REST atualizada trouxe 300 IDs distintos, 282 ativos, 11 concluídos, 7 cancelados e nenhum pausado. As quantidades variam. Associar por ID do processo e atribuir por ID da etapa.

A Rauzee fornece o cadastro e a etapa. O Hub controla o próximo contato, o responsável e o histórico de tentativas. Assim, uma edição de cadastro ou um reagendamento preserva a data da última conversa. Na primeira versão, as leituras externas usam GET. Agendar um retorno cria um lembrete interno, sem enviar mensagem ao cliente.

## Histórico anterior à atualização REST • Teste direto do MCP em 14/12/2026

O Hub recebeu HTTP 200 em GET /api/integration/banker/loans com RAUZEE_API_TOKEN. A primeira página trouxe 30 de 300 processos, sem id e lifecycle. A chamada initialize por POST em [MCP banker](https://api.rauzee.com/mcp/banker) com a mesma credencial recebeu HTTP 401. O conector autorizado no chat tem sessão própria.

Os [metadados do recurso](https://api.rauzee.com/.well-known/oauth-protected-resource/mcp/banker) anunciam mcp:use. O [servidor OAuth](https://api.rauzee.com/.well-known/oauth-authorization-server) anuncia registro em /oauth/register, autorização em /oauth/authorize e token em /oauth/token, com authorization_code, PKCE S256 e refresh_token. O registro do Hub foi autorizado pelo usuário, mas o servidor retornou HTTP 400 invalid_redirect_uri para 127.0.0.1, localhost e o callback HTTPS de produção. Nenhum client_id foi emitido. Não copiar a sessão do chat.

No conector disponível, list_loans aceita até 50 registros e não expõe cursor ou página. Consultas ACTIVE por etapa atingiram o teto em Prospecção e Crédito. A união dos IDs das quatro consultas de status de simulação (APROVADO, CONDICIONADO, REPROVADO, WAITING) retornou apenas 3 e 21 IDs distintos respectivamente. Os totais ativos de referência eram 107 e 53. O filtro por status da simulação não cobre a carteira. Não inferir encerramento por ausência na consulta.

A Rauzee confirmou que o MCP não oferece paginação para a carteira. Usar a API REST no Hub.

### Validação pelo conector já autorizado

A consulta ACTIVE por etapa trouxe 222 IDs. Buscas complementares por trechos de texto nas etapas Prospecção e Crédito trouxeram mais 60 IDs únicos. Contagem após deduplicação pelo número do processo em 14/12/2026

Etapa | Ativos | Concluídos | Cancelados | Total REST
---|---:|---:|---:|---:
Prospecção | 107 | 0 | 3 | 110
Crédito | 53 | 0 | 3 | 56
Engenharia | 34 | 0 | 0 | 34
FGTS | 5 | 0 | 0 | 5
Jurídico | 37 | 0 | 0 | 37
Finalização | 46 | 11 | 1 | 58
Total | 282 | 11 | 7 | 300

Nenhum pausado. A união das quatro situações tinha 300 IDs distintos. A conexão do chat foi a única usada para obter esses IDs. A REST permitiu conferir as contagens por etapa. A auditoria não comprova correspondência individual com a REST nem garante cobertura futura. A rotina de conferência em api/_lib/rauzeeMcp.ts usa as mesmas buscas e assinala limites com truncated. Não grava clientes nem identifica baixas por ausência.

### Ativação OAuth do Hub após liberação do domínio

1. Solicitar à Rauzee que autorize exatamente `https://good-credit-hub.vercel.app/api/rauzee/oauth/callback` para o cliente público GoodCredit Hub, escopo mcp:use, PKCE S256 e renovação. Solicitar também paginação de list_loans ou id e lifecycle na REST.
2. Se o suporte fornecer client_id, usar o valor diretamente. Caso contrário, após liberação, executar uma vez `node scripts/rauzee-oauth.mjs register`. O script grava apenas o ID público em .env.rauzee.local, ignorado pelo Git.
3. Aplicar [migração 004](../supabase/migrations/202612140004_rauzee_oauth.sql) depois das anteriores. Configurar RAUZEE_OAUTH_CLIENT_ID e RAUZEE_OAUTH_KEY (32 bytes aleatórios em hexadecimal, chave exclusiva) no servidor junto às demais variáveis. Publicar as funções no domínio de produção. A troca da chave requer nova autorização.
4. No front-end do Hub, um supervisor autenticado inicia POST /api/rauzee/oauth/start com Bearer da sessão Supabase, no mesmo domínio. Navegar para o campo url da resposta na mesma janela. A rota de retorno valida o cookie, estado e supervisor e guarda os tokens cifrados no Supabase. A autorização requer consentimento na Rauzee. O escopo do provedor é amplo, o cliente implementado chama apenas a ferramenta de listagem.
5. No servidor, POST /api/rauzee/oauth/audit com Bearer RAUZEE_SYNC_SECRET confere contagens sem importar. Reservar tempo para várias chamadas sequenciais. Se countsMatch for falso, se houver mudança de formato ou tempo excedido, investigar sem atualizar a carteira. Mesmo com countsMatch verdadeiro, buscas com limite não substituem paginação. Não habilitar a carga de produção.

## Leitura da Rauzee

Perfil proposto `banker`, a confirmar com a credencial da GoodCredit. Base `https://api.rauzee.com/api/integration/banker`. Enviar `Authorization: Bearer <token>` e `Accept: application/json` somente pelo servidor. Os perfis agent e broker têm contratos próprios. Seus filtros de listagem não estão declarados nas listagens banker abaixo.

Rota GET | Uso | Limite do contrato publicado
---|---|---
`/loans` | Carteira em `data[]` | Sem filtros ou paginação declarados. Confirmar cobertura, situação e identificador.
`/loans/{loan}` | Detalhe em `data`, inclui `clients` e `tags` | Exige ID inteiro. Consultar sob demanda ou para completar campos ausentes.


`/loans/{loan}/comments` | Contexto sob demanda | A descrição dos processos menciona respostas em thread, mas o esquema de comments indica strings. Validar estrutura e datas.
`/loans/{loan}/pendencies` | Pendências do registro, sem paginação | O esquema de pendencies indica strings. Confirmar status, datas e IDs antes de filtrar por vencimento.

**Processos via REST.** Usar id e lifecycle da listagem. ACTIVE com is_paused verdadeiro vira PAUSED. Para o titular, usar mobilephone ou phone. A API aceita filter[lifecycle] e filter[updated_at] (dd/mm/aaaa,dd/mm/aaaa). A carga inclui todas as páginas e situações porque a fila verifica ausências na última carga. Uma leitura incremental exigiria outra regra de reconciliação.

**Alternativa de escrita futura.** POST nas rotas de pendências aceita `description` obrigatório e campos opcionais como `due_date` (data), `days`, `assigned_to`, `internal`, `notify_broker` e `status` (OPEN, RESOLVED ou UNRESOLVED). Há PATCH em `/{pendency}/status` após a coleção. Validar visibilidade, notificações e prevenção de duplicidade antes de espelhar lembretes. O conector Rauzee da GoodCredit oferece agenda, mas a especificação REST consultada não publica rota equivalente. Não presumir que os filtros do conector funcionem no REST.

## Campos para a lista

Campo no Hub | Origem em loans
---|---
source_id, lifecycle | id e lifecycle obrigatórios para importar, ainda ausentes
client_name | clients[].name com pivot.primary, senão lista dos nomes
phone, person_id | indisponíveis na amostra
step_id, step_name | office_step_id, formatted_step
tags, pendency_count | tags[].label, pendencies_count
source_created_at, source_updated_at | created_at, updated_at

O GET da fila devolve steps na ordem operacional com name, id e count após os filtros e antes da paginação. Uma etapa sem registros pode ter id nulo.

## Campos internos e histórico

- `work_item_id` identifica a linha no Hub. `owner_user_id` referencia um usuário autorizado do Hub. Criar fila “Sem responsável” para a supervisão. Não atribuir automaticamente ao broker_id.
- `next_contact_on` é uma data local opcional. Manter um único retorno pendente por linha, com `contact_target` e `next_action` opcionais. `version` controla edições simultâneas.
- Guardar eventos com `event_id`, `work_item_id`, `actor_user_id`, `occurred_at`, `kind`, `channel`, `contact_target`, `note`, `previous_date` e `next_date`. Tipos propostos incluem agendamento, reagendamento, tentativa sem resposta, contato realizado e cancelamento de retorno.
- `last_attempt_at` considera tentativas e contatos realizados. `last_contact_at` considera apenas contato realizado. Sem histórico, mostrar “Sem registro no Hub”. Um comentário da Rauzee não prova conversa. Não importar conteúdo do Bless nesta etapa.
- `synced_at` registra a última leitura bem-sucedida. Exibir aviso de dados desatualizados se a sincronização falhar. Nunca substituir source_updated_at por synced_at.

## Comportamento esperado no front-end

Usar datas civis de America/Sao_Paulo. Os atalhos **+2 dias** e **+7 dias** contam dias corridos a partir de hoje, inclusive ao reagendar. Oferecer também data personalizada. Mostrar a data resultante antes de salvar.

Fila | Regra | Ordem
---|---|---
Atrasados | next_contact_on anterior a hoje | Vencimento mais antigo primeiro
Hoje | next_contact_on igual a hoje | Contato mais antigo primeiro, sem registro em destaque
Próximos | next_contact_on posterior a hoje | Data crescente, com filtro para os próximos sete dias
Sem retorno marcado | next_contact_on nulo | Atualização mais antiga primeiro
Sem atualização | Diferença entre hoje e a data local de source_updated_at maior ou igual ao limite selecionado | Atualização mais antiga primeiro. Datas nulas ficam em “Sem data”

As quatro primeiras filas são exclusivas. “Sem atualização” é um filtro independente, inclusive para quem já tem retorno futuro. Oferecer limites de 2, 7, 15 e 30 dias e filtros por responsável, etapa, etiqueta e nome. Exibir separadamente dias sem contato registrado. Não somar contagens sobrepostas.

Ao registrar uma tentativa ou conversa, oferecer nova data ou conclusão explícita do lembrete. Gravar evento e alteração de data na mesma transação. Concluir o lembrete não encerra o processo. Reagendar preserva o histórico.

### Contrato implementado no Hub

- Autenticar com Bearer da sessão Supabase. Acesso limitado a membros de rauzee_members. O supervisor vê a carteira GoodCredit inteira. Cada atendente vê os processos das etapas sob sua responsabilidade. Ana tem leitura global (view_all) sem gestão. O GET informa canViewAll e canManage na lista. Controlar as ações pelo campo can_edit de cada linha ou canEdit do detalhe.
- `GET /api/rauzee/esteira?queue=today&owner=me&minIdleDays=7` combina filtros por interseção. Retorna `items`, `counts`, `nextCursor`, `today`, `canManage` e `sync` por tipo com `lastSuccessfulSyncAt` e `failed`. Contagens antes da fila e paginação. Usar today como base dos atalhos. Cada item inclui queue, idle_days, days_since_contact e missing_from_latest. Sinalizar registros ausentes da última carga e nunca presumir encerramento.
- Parâmetros opcionais: queue (all, overdue, today, upcoming, week ou unscheduled), owner (all, me, unassigned ou UUID), type (somente loan), minIdleDays (inteiro até 9999 ou unknown), sort=idle, step (ID), tag, q (nome), cursor (deslocamento em blocos de 50). week é um subconjunto de upcoming. Usar o nextCursor retornado até receber null.
- `GET /api/rauzee/esteira?work_item_id=<uuid>` retorna item e events em ordem decrescente, 50 por vez. Somar 50 ao cursor para o histórico anterior. Os campos específicos da ação estão em payload.
- `POST /api/rauzee/retornos` recebe o identificador interno, versão esperada, chave de idempotência e evento. Derivar autor da sessão. Em conflito de versão, retornar 409 e recarregar a linha.

Exemplo fictício de reagendamento para dois dias após 13/12/2026

```json
{
  "work_item_id": "10000000-0000-4000-8000-000000000001",
  "version": 3,
  "event_id": "20000000-0000-4000-8000-000000000004",
  "kind": "reschedule",
  "next_date": "2026-12-15",
  "next_action": "Confirmar recebimento dos documentos"
}
```

Enviar JSON. Gerar event_id com crypto.randomUUID() uma vez por ação e reutilizá-lo em novas tentativas do mesmo envio. Resposta 200 com item e replayed. Reconsultar a lista para atualizar as contagens. Data passada ou transição inválida retorna 422.

kind | Campos além dos IDs, version e note opcional
---|---
schedule, reschedule | next_date obrigatório, no formato AAAA-MM-DD, a partir de hoje. Enviar next_action e contact_target se quiser mantê-los.
attempt, contact | next_date obrigatório, com data ou null para encerrar o lembrete. channel opcional. Com nova data, pode incluir next_action e contact_target.
cancel | Nenhum. Remove o lembrete atual.
transfer | owner_user_id obrigatório. Informar o UUID de um membro ou null para restaurar a distribuição da etapa.

### Trocar responsável no Hub

Aplique a migração 006 e preencha display_name em rauzee_members para os destinatários. GET /api/rauzee/esteira devolve directory (UUID para nome) na lista e no detalhe. Mostrar a ação com can_edit na lista ou canEdit no detalhe. Supervisores podem transferir qualquer processo ativo. Cada atendente pode transferir os seus, inclusive os compartilhados. A permissão view_all sozinha permite apenas consultar.

POST /api/rauzee/retornos com kind transfer devolve somente {replayed: boolean} em HTTP 200. Recarregar a fila e fechar o detalhe porque o remetente pode perder acesso. Em conflito 409, recarregar antes de pedir nova confirmação. Em 404, fechar e atualizar a fila. A transferência substitui todos os responsáveis por um integrante. O histórico registra actor_user_id, payload.previous_owners, payload.owner_user_ids, payload.note e a data preservada. A ação não escreve na Rauzee.

manual_owner_id preenchido indica atribuição individual. A sincronização na mesma etapa preserva a escolha, inclusive após pausa. Mudar de etapa, concluir ou cancelar remove a exceção. Restaurar com null exige uma atribuição manual vigente e uma etapa configurada. No Jurídico isso recupera a dupla.

### Transferência por etapa

Aplicar a [terceira migração](../supabase/migrations/202612140003_rauzee_step_owners.sql) depois das duas anteriores. O administrador configura owner_user_id em rauzee_step_owners por step_id no SQL Editor. Cada etapa aceita até dois responsáveis com o mesmo acesso. Um membro pode atuar em várias etapas. Configurar o segundo em second_user_id. Manter scripts que contenham dados pessoais fora do repositório.

ID | Etapa | Atendimento
---|---|---
11158 | Prospecção | Tailainy
11159 | Crédito | Emanuel
11161 | Engenharia | Larissa
11162 | FGTS | Larissa
11163 | Jurídico | Larissa e Augusto, fila compartilhada
11164 | Finalização (Registro) | Juliana

A sincronização usa office_step_id. Ao mudar de etapa, inclusive no retorno a uma etapa anterior, a responsabilidade muda na mesma transação e a versão aumenta. A troca de atendente na configuração também redistribui os processos ativos da etapa. Etapas desconhecidas ou sem configuração ficam em owner=unassigned para a supervisão. O processo conserva o histórico, o próximo retorno, o interlocutor e a data. Em uma etapa compartilhada há uma única linha, um único agendamento e controle de versão comum. Usar owner_user_ids para mostrar todos os responsáveis. owner_user_id é nulo tanto em etapas compartilhadas quanto nas sem responsável. Apenas uma lista vazia de responsáveis indica falta de atribuição.

No front-end, omitir a ação de atribuição individual. Exibir eventos handoff com autoria “Sistema”, from_step, to_step e next_date. Ao receber 404 após uma transferência, fechar a ficha e atualizar a fila. Em 409, recarregar a versão atual antes de editar.

## Ativação no servidor

1. Após a migração inicial, aplicar a [segunda migração](../supabase/migrations/202612140002_rauzee_active_loans.sql) no Supabase do Hub. O escopo é uma única carteira GoodCredit. Cadastrar explicitamente os usuários autorizados em public.rauzee_members (user_id de auth.users e supervisor booleano). Criar ao menos um supervisor. Configurar a distribuição antes da primeira carga.
2. Configurar SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RAUZEE_API_TOKEN e um segredo independente RAUZEE_SYNC_SECRET na Vercel. Manter RAUZEE_LOANS_ENABLED=false inicialmente. Publicar as funções. O Vite isolado não executa as funções.
3. No servidor, enviar POST /api/rauzee/sync?type=loan&dryRun=1, usando Authorization Bearer com RAUZEE_SYNC_SECRET. A simulação lê a API sem gravar e devolve apenas contagens. O cliente exige IDs inteiros positivos em id e valida o detalhe quando precisa buscar clients. Se faltar ID, a carga falha inteira. Confirmar cobertura com a Rauzee antes de habilitar processos.
4. Remover dryRun para importar. Definir RAUZEE_LOANS_ENABLED=true somente após validação. Executar apenas para processos. O [agendamento do Supabase](../supabase/migrations/202612140005_rauzee_cron.sql) usa o intervalo de cinco minutos e nasce pausado. Ver [operação da sincronização](rauzee-cron.md). Há limite de 500 páginas e 45 segundos para a leitura. Se houver muitos detalhes individuais, migrar para processamento por lotes antes da ativação. Em erro, a carga anterior continua disponível.
5. Rodar `npm.cmd test -- api/_lib/rauzee.test.ts` e `node scripts/test-rauzee-db.mjs` (requer @electric-sql/pglite 0.3.14 disponível via NODE_PATH ou instalado localmente). O teste de banco usa memória e não conecta ao Supabase.

## Integração e validação

Seguir o [padrão do Bless](bless-crm-integration.md) com funções Vercel e Supabase. Manter RAUZEE_API_TOKEN no servidor, validar JWT e acesso por conta e responsável em toda leitura e gravação. Aplicar as mesmas regras às contagens. Não persistir respostas brutas, documentos, renda ou dados bancários.

1. Comparar uma amostra autorizada de lista e detalhe com a tela da Rauzee. Validar ID, situação, responsável, telefone, paginação, limites de requisição e fuso das datas. Confirmar se comentários ou pendências alteram updated_at.
2. Sincronizar por chave estável preservando os campos locais. Sem filtro incremental documentado, começar com reconciliação completa e medir o volume antes de definir frequência. Não excluir registros ausentes de uma leitura parcial. Interromper em 401, revisar acesso em 404 e repetir falhas transitórias com espera progressiva limitada.
3. Testar com hoje fixado em 13/12/2026. Um retorno de 12/12 aparece atrasado. Os atalhos produzem 15/12 e 20/12. Um cadastro atualizado em 06/12 entra no filtro de sete dias mesmo com retorno em 20/12. Uma tentativa sem resposta preserva a última conversa. Repetir o mesmo evento não duplica o histórico.
4. Testar duas pessoas editando a mesma linha, dois processos do mesmo cliente, ausência de data, falha na segunda página e restrição de acesso entre usuários. Só liberar a fila de processos após confirmar a chave externa e a situação.
