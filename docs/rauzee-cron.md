# Operação da sincronização da Rauzee

Antes da atualização da API em 14/12/2026 o backend REST foi publicado na Vercel por CLI sobre a base de produção 8b0f8a8. O código local do front-end em andamento ficou fora do envio. A versão publicada foi dpl_BHBj6N6t7kz73x6vrpf3apgDkpFY. A rota de teste do Supabase retornou HTTP 200, 300 registros, zero IDs, situações desconhecidas e zero telefones. A simulação deixou zero processos gravados e nenhum ticket pendente.

## Publicações pelo GitHub

O deploy de produção acompanha a branch main. Ao revisar futuras publicações, verificar os arquivos do backend REST.

- api/_lib/config.ts, api/_lib/rauzee.ts e api/_lib/rauzeeClient.ts
- api/rauzee/esteira.ts, api/rauzee/retornos.ts e api/rauzee/sync.ts
- vercel.json e os testes api/_lib/rauzee.test.ts e api/_lib/rauzeeCron.test.ts
- As seis migrações de 202612140001 a 202612140006 já estão aplicadas e registradas em produção. A 004 criou a tabela opcional de OAuth. A integração usa REST.
- Para novas alterações, publicar uma nova migration pelo fluxo do GitHub. Se uma versão já foi aplicada pelo SQL Editor, conferir o esquema e reconciliar o histórico antes do push. Reexecutar os scripts iniciais pode causar o erro 42P07 ou alterar a distribuição da carteira.

Validar que o GET sem sessão em /api/rauzee/esteira responde 401 em JSON. Se voltar HTML, conferir a presença das funções no build. A demonstração local e o Vite isolado não acionam esse backend de produção.

## Agendamento

A [migração 005](../supabase/migrations/202612140005_rauzee_cron.sql) usa pg_cron e pg_net no Supabase. O job goodcredit-rauzee-5min foi criado com expressão `*/5 * * * *` e active=false. A importação requer RAUZEE_LOANS_ENABLED=true na Vercel. Essas duas proteções são independentes.

Cada disparo gera um ticket aleatório por 90 segundos, guarda apenas seu hash na tabela restrita e envia o ticket por HTTPS para POST /api/rauzee/sync. A função consome o hash uma só vez. O cron não precisa receber nenhuma chave fixa da Vercel. O segredo RAUZEE_SYNC_SECRET continua disponível para chamadas manuais pelo servidor. Não copiar tokens em consultas SQL, relatórios ou logs.

## Conferência sem gravação de processos

No SQL Editor como postgres, execute apenas a primeira consulta. Ela devolve um número de requisição. Aguarde a conclusão e use esse número na segunda consulta, em outra execução. O envio ocorre no commit da primeira consulta.

```sql
select public.rauzee_dispatch(true) as request_id;
```

```sql
select status_code, timed_out, content, error_msg
from net._http_response where id = 1; -- substituir pelo número retornado
```

O status HTTP 200 indica leitura. Conferir idsDistintos igual a total, total positivo, semIdValido zero, situacoes.desconhecida zero e contagens compatíveis com a carteira atual. Rodar também `node --env-file=.env.local --experimental-strip-types scripts/validar-rauzee.mjs` para testar um detalhe. Confirmar o formato de telefone do titular e a estabilidade da chave. Não usar a contagem de hoje como regra permanente.

## Liberação após validar o contrato

1. Confirmar que a Rauzee permite a frequência. Dez páginas por ciclo correspondem a aproximadamente 2.880 requisições por dia, sem retries ou detalhes. A leitura tem limite de 45 segundos e a função de 60 segundos.
2. Configurar RAUZEE_LOANS_ENABLED=true na Vercel e publicar uma versão com o backend REST. Manter o cron pausado durante o primeiro teste.
3. Executar `select public.rauzee_dispatch(false);` uma vez. Conferir a resposta pelo número da requisição, o horário em public.rauzee_sync e a distribuição de ativos. Se houver falha, manter a pausa.
4. Somente após homologação, ligar o job. Para pausar, usar a mesma instrução com active:=false.

```sql
select cron.alter_job(jobid, active:=true)
from cron.job where jobname='goodcredit-rauzee-5min';
```

## Verificação

```sql
select jobname, schedule, active from cron.job where jobname='goodcredit-rauzee-5min';
select source_type, started_at, succeeded_at, failed from public.rauzee_sync;
select step_name, count(*) from public.rauzee_items
where source_type='loan' and lifecycle='ACTIVE' group by step_name;
```

O sucesso no cron indica despacho. Verifique também a resposta HTTP e succeeded_at. Em falha de leitura, a carga anterior é preservada. A interface relê a carteira do Hub quando atualizada. O agendamento não recarrega automaticamente abas abertas.
