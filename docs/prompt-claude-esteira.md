# Claude Code — implemente a Esteira de Atendimento no GoodCredit Hub

Trabalhe no repositório GoodCredit Hub aberto nesta sessão. Implemente agora o front-end completo e funcional do módulo “Esteira de Atendimento”, em português do Brasil. Entregue código integrado ao Hub, dados fictícios interativos, adaptador para as rotas existentes e testes. Avance até validar os fluxos no navegador. A equipe precisa poder homologar a experiência enquanto aguarda a Rauzee. Não condicione o desenvolvimento à liberação da API.

## 1. O que precisa ficar fácil

Ao abrir a tela pela manhã, cada atendente precisa identificar quem deveria ter chamado, quem deve chamar hoje e quais processos estão há mais tempo sem atualização. Ele deve conseguir registrar uma ligação sem resposta e marcar outro retorno para daqui a dois dias sem sair da fila. A supervisão precisa localizar processos esquecidos e acompanhar a distribuição por etapa.

A Rauzee fornece o processo e a etapa. O Hub gerencia os agendamentos, o histórico de tentativas e os contatos realizados via Supabase. A unidade de trabalho é o processo de financiamento. O mesmo cliente pode ter dois processos com datas diferentes. Use work_item_id como chave. Nunca consolide por nome ou telefone.

## 2. Antes de editar

- Leia as instruções do repositório, git status, docs/rauzee-esteira.md e package.json. Preserve todas as alterações existentes, inclusive arquivos novos ainda sem commit.
- Confira src/App.tsx, src/components/Sidebar.tsx, src/lib/hubNavigation.ts, src/components/home, src/components/ui, src/contexts/AuthContext.tsx, src/styles.css e tailwind.config.js. Examine a aplicação em execução para reproduzir os padrões existentes.
- Leia api/rauzee/esteira.ts, api/rauzee/retornos.ts, api/_lib/rauzee.ts, api/_lib/http.ts e as migrations 202612140001, 202612140002 e 202612140003 em supabase/migrations. Para as funções substituídas, prevalece a definição mais recente. Confira as regras em scripts/test-rauzee-db.mjs.
- O escopo é o front-end. Preserve o backend, as migrations, a autenticação, as configurações e os demais módulos. Não publique, não execute SQL em produção, não envie mensagens e não altere dados reais. Não leia ou exponha credenciais privadas. Não habilite a sincronização nem chame rotas de sync, OAuth, MCP ou a Rauzee diretamente.

## 3. Integração e padrão visual

Use React, TypeScript estrito, Vite, Tailwind, lucide-react e Vitest conforme o repositório. Adicione “Esteira de Atendimento” logo após Início, respeitando grupos e navegação por teclado. Inclua a nova HubView, a rota protegida /esteira, o título e a renderização no App. Garanta acesso direto, recarregamento, voltar/avançar e item ativo. Se a Home lista módulos, inclua o acesso seguindo o padrão dela. Não confunda Finalização com o módulo preexistente /registro. Evite criar outro roteador ou uma segunda estrutura de navegação.

Reutilize PageHeader, StatTile, SegmentedControl e demais elementos quando adequados. Mantenha Inter, Plus Jakarta Sans, goodgreen, goodblue, superfícies, bordas e espaçamentos do Hub. Priorize legibilidade e espaço para trabalhar. Destaque a próxima ação e a data de retorno. Use vermelho para atraso, âmbar para hoje e tons discretos para futuros e sem data, sempre com rótulos. Evite decoração, gráficos sem função, cartões gigantes e rolagem horizontal da página.

## 4. Tela principal

Construa a tela na seguinte ordem, com a primeira linha de clientes visível sem rolar em um notebook comum.

1. Cabeçalho com título, total da carteira visível, última sincronização bem-sucedida, aviso de falha quando aplicável e botão “Atualizar lista”. O botão refaz a leitura do Hub. Não dispara sincronização externa.
2. Seletor de filas com contagens clicáveis. Inicie em “Todos”, com vencidos primeiro conforme a ordem do servidor. Inclua “Atrasados”, “Hoje”, “Próximos” e “Sem retorno marcado”. Dentro de Próximos, ofereça “Próximos 7 dias”, de amanhã até hoje + 7. É um subconjunto de Próximos. Não some contagens sobrepostas.
3. Faixa compacta das seis etapas em ordem operacional, com as contagens de steps. Permita filtrar e desfazer com um clique. Etapa representa posição no processo. Finalização ainda pode estar ativa. Não inclua Leads, concluídos, cancelados ou pausados. Não permita arrastar processos ou editar etapa no Hub.
4. Busca por nome com pequeno debounce, filtro de responsável, etiqueta por texto exato, dias sem atualização (2+, 7+, 15+, 30+ ou “Sem data”), ordenação “Mais tempo sem atualização” e ação “Limpar filtros”. Mostre filtros ativos. Aplique filtros combinados ao conjunto inteiro pelo servidor, nunca só aos 50 registros em tela. Ao mudar filtros, volte à primeira página e ignore respostas antigas.
5. Tabela compacta no desktop. Priorize cliente e número do processo, etapa, responsável ou responsáveis, última atualização da Rauzee, último contato efetivo, próximo retorno, próxima ação e ações rápidas. Pode combinar informações em duas linhas por célula. Mostre data exata e tempo relativo úteis, por exemplo “Há 12 dias” e “Atrasado há 3 dias”. Mantenha visível o motivo do retorno. Use etiquetas e pendências sem poluir a linha. Não afirme que todas as pendências estão abertas.
6. No celular, use uma lista de cartões compactos, filtros em painel e ficha em tela cheia. Preserve os atalhos de contato e data. Em tablet, oculte informações secundárias apenas se continuarem acessíveis na ficha. Use cabeçalhos semânticos, foco visível, navegação por teclado, Escape e restauração do foco ao fechar o painel. Não dependa só de cor ou hover.

## 5. Distribuição e permissões

A supervisão de Matheus e Maria Elisa pode visualizar e editar todos os processos. Ana tem leitura global, sem edição. Atendentes veem os processos das suas etapas. A tabela abaixo orienta a demonstração e os testes. O código de produção deve respeitar o retorno do servidor.

| ID da etapa | Etapa | Responsáveis | Ativos na referência |
|---|---|---|---:|
| 11158 | Prospecção | Tailainy | 107 |
| 11159 | Crédito | Emanuel | 53 |
| 11161 | Engenharia | Larissa | 34 |
| 11162 | FGTS | Larissa | 5 |
| 11163 | Jurídico | Larissa e Augusto | 37 |
| 11164 | Finalização (Registro) | Juliana | 46 |

- O Jurídico é uma fila compartilhada. Larissa e Augusto podem editar os mesmos 37 processos. Cada processo tem uma linha, um histórico, uma versão e um único retorno. A carteira global tem 282 ativos. Larissa vê 76, Augusto vê 37. Não some carteiras pessoais para montar o total global.
- A responsabilidade muda automaticamente quando a Rauzee muda a etapa. Preserve data, interlocutor, próxima ação e histórico. Se o processo sair da carteira atual, remova-o após atualizar. Não ofereça atribuição manual. Mostre “Sem responsável” à supervisão quando owner_user_ids estiver vazio. Um owner_user_id singular nulo também ocorre quando há dois responsáveis.
- Use canViewAll para o escopo de visualização, canManage para supervisão, item.can_edit na lista e canEdit na ficha para liberar ações. Enquanto a permissão estiver indefinida, bloqueie a edição. Não deduza acesso por nome, e-mail ou ID fixo. As permissões de leitura global não implicam edição.
- O contrato atual fornece UUIDs, sem diretório completo de membros. Nos dados fictícios, resolva nomes por um diretório fictício. Em produção, use somente dados de um diretório autorizado existente, se disponível. Caso falte, mostre “Você”, “2 responsáveis”, “Responsável da etapa” ou “Sem responsável” conforme os dados. Ofereça apenas filtros identificáveis, como “Minha carteira” e “Sem responsável”. Não exiba UUIDs como nomes, não invente endpoints, não consulte auth.users nem grave e-mails reais nos dados de teste. Documente o que faltar.

## 6. Ficha lateral e ações

Ao abrir uma linha, mostre os detalhes disponíveis, próxima ação e histórico em ordem decrescente. Inclua nome, número do processo, telefone se disponível, etapa, responsáveis, etiquetas, quantidade de pendências, criação, atualização externa, última tentativa e último contato. Quando o telefone estiver ausente, indique “Telefone indisponível”. Sem envio automático de mensagens, links inventados ou botões inativos sem explicação.

Ofereça ações rápidas na linha e na ficha usando o mesmo formulário e regras.

- “Agendar retorno” se não houver data. “Reagendar” e “Cancelar retorno” se já houver. Confirmar cancelamento informando que o processo continua ativo.
- Atalhos Hoje, Amanhã, +2 dias, +7 dias e calendário personalizado. Mostrar a data final antes do envio. Reagendar preserva texto de próxima ação e interlocutor, a menos que o usuário os altere.
- “Registrar contato” para uma conversa realizada e “Tentativa sem resposta” para uma tentativa. Permitir canal, observação e escolha explícita entre nova data e concluir o lembrete. Não apagar o agendamento anterior por omissão. Um contato realizado atualiza última tentativa e último contato. Uma tentativa sem resposta atualiza só a tentativa. Reagendamento não conta como contato.
- Exibir histórico de criação, reagendamento, cancelamento, tentativa, contato e transferência automática. Em handoff, usar “Sistema”, etapa anterior, nova etapa e retorno preservado. Mostrar data anterior e nova quando aplicável. Não transformar uma atualização técnica em conversa.
- Use datas civis de America/Sao_Paulo. Calcule atalhos a partir de today fornecido pelo backend em dias corridos. Não use a data do retorno anterior como base. Evite interpretar AAAA-MM-DD como um instante UTC e exibir o dia anterior no Brasil. Formate em pt-BR. Não aceite datas passadas. Diferencie “Sem data”, “Sem contato registrado” e “Sem retorno marcado”.

## 7. Contrato real do Hub

Crie uma camada tipada com operações de listar, detalhar e registrar. Use a sessão de useAuth e Authorization Bearer com o access_token do Supabase. Não faça acesso direto às tabelas. Em produção, faça chamadas relativas à mesma origem.

### GET /api/rauzee/esteira

- Parâmetros aceitos: queue=all|overdue|today|upcoming|week|unscheduled, owner=all|me|unassigned|UUID, type=loan, step=ID, tag, q, minIdleDays=inteiro|unknown, sort=idle, cursor=deslocamento. Omita opcionais vazios e sort na ordem padrão. Use URLSearchParams. Não inclua nomes de clientes no endereço público da página ou em telemetria.
- A resposta contém items, counts, steps, today, nextCursor, canManage, canViewAll e sync.loan com lastSuccessfulSyncAt e failed quando existe carga. As contagens refletem os filtros antes da fila e paginação. steps pode vir com id nulo para etapas sem linhas. Preserve o filtro ativo e permita limpá-lo.
- A lista retorna até 50 linhas. Use nextCursor até null. Preserve o cursor anterior para voltar. Não reordene localmente uma página como se fosse a carteira inteira.
- Campos principais incluem work_item_id, source_id, client_name, phone, step_id, step_name, tags, pendency_count, owner_user_ids, next_contact_on, next_action, contact_target, source_created_at, source_updated_at, last_contact_at, last_attempt_at, idle_days, days_since_contact, version, queue, can_edit e missing_from_latest. Confira a migração. Valores nulos não significam zero. Sinalize registros ausentes da última carga sem supor encerramento.

### GET /api/rauzee/esteira?work_item_id=<uuid>

Retorna item, canEdit e events. Use cursor em incrementos de 50 para carregar histórico anterior. Leia os dados de cada ação em payload, junto de occurred_at, previous_date e actor_user_id. Um autor nulo pode indicar transferência automática.

### POST /api/rauzee/retornos

Envie JSON com event_id gerado por crypto.randomUUID(), work_item_id, version, kind e os campos permitidos pela ação. Nunca envie actor_user_id, owner_user_id, can_edit ou dados extras da linha.

| kind | Regra |
|---|---|
| schedule | next_date obrigatório se ainda não houver retorno |
| reschedule | next_date obrigatório com retorno existente |
| cancel | Apenas IDs, version, kind e note opcional |
| contact | next_date obrigatório, com data ou null explícito |
| attempt | next_date obrigatório, com data ou null explícito |

note aceita até 2.000 caracteres. channel, contact_target e next_action aceitam até 250. Envie contact_target e next_action apenas quando houver nova data. Omita opcionais ausentes. Confira validEvent no backend.

Bloqueie duplo clique. Reutilize o mesmo event_id e o mesmo payload ao repetir um envio de resultado incerto. Após 200, trate item e replayed, recarregue lista, ficha e contagens sem perder filtros. Se o item mudar de fila, explique para onde foi. Mostre confirmação curta. Não apresente sucesso antes da resposta.

Trate 400/422 com mensagem no formulário, 401 pelo fluxo de sessão do Hub, 403 como acesso restrito, 404 fechando a ficha e atualizando a fila, 409 recarregando a versão atual e pedindo revisão antes de reenviar. Preserve o rascunho quando seguro. Para 503 ou falha de rede, ofereça nova tentativa. Não registre dados pessoais no console.

## 8. Demonstração funcional independente da Rauzee

Implemente o mesmo contrato em dois adaptadores, HTTP e demonstração. Use import.meta.env.DEV combinado com VITE_RAUZEE_DEMO=true para ativar o simulador somente em desenvolvimento. Carregue as fixtures por importação dinâmica restrita ao desenvolvimento. Documente como iniciar no PowerShell sem modificar o .env.local do usuário. O modo real é o padrão. Nunca faça fallback silencioso para dados fictícios quando a API falhar.

- Em demonstração mantenha um aviso visível “Demonstração · dados fictícios”. Sem gravação no Supabase ou chamadas à Rauzee. Preserve a autenticação do Hub. Caso não seja possível autenticar no ambiente de teste, use um cenário isolado de componentes em desenvolvimento sem criar acesso público ao Hub.
- Gere deterministicamente 282 processos ativos sintéticos com a distribuição acima. Use UUIDs sintéticos válidos, nomes fictícios, datas relativas ao dia local, amostras com e sem telefone, etiquetas, campos nulos, múltiplos processos do mesmo cliente, históricos e retornos vencidos, de hoje e futuros. Inclua pelo menos um processo com retorno futuro e mais de sete dias sem atualização. Não use dados reais de clientes.
- Permita simular os oito perfis apenas no modo demonstração. Permita testar uma transferência entre etapas em um cenário de demonstração isolado. As alterações devem funcionar em memória durante a sessão, inclusive ao trocar de perfil. Inclua um comando para restaurar a amostra. Não mantenha dados reais em localStorage.
- Reproduza filtros, datas, contagens, paginação, isolamento de acesso, eventos, conflitos e idempotência. Na produção, não fixe 282 nem as quantidades de referência. Não use o nome do bancário da simulação como responsável.
- Diferencie carregamento, primeira sincronização pendente, lista sem resultados, fila em dia, acesso negado, sessão expirada, erro de rede e sincronização com falha. Se não houver carga bem-sucedida, informe “Aguardando a primeira sincronização com a Rauzee”. Não apresente carteira zerada como meta cumprida.

## 9. Critérios de aceite

Implemente testes automatizados e valide visualmente no navegador em desktop e celular. Cubra no mínimo os cenários abaixo.

1. Supervisor vê 282 ativos. Ana vê os mesmos processos, sem ações de edição. Emanuel vê 53. Larissa vê 76. Augusto vê 37. Os processos do Jurídico aparecem uma única vez na visão global.
2. Com hoje fixado em 14/12/2026, +2 gera 16/12 e +7 gera 21/12. Teste também uma virada de mês. Um retorno de 13/12 aparece atrasado.
3. Uma tentativa sem resposta mantém a última conversa. O reagendamento não muda a data de atualização da Rauzee. Um processo com retorno futuro continua aparecendo no filtro de inatividade.
4. Ao transferir Crédito para Engenharia, Emanuel perde acesso e Larissa recebe o processo com o retorno e o histórico. Uma alteração no Jurídico feita por Augusto é vista por Larissa. Uma edição com versão antiga não sobrescreve a mais recente.
5. Busca e filtros encontram registros além da primeira página. Repetir um evento não duplica o histórico. O seletor de demonstração e os dados fictícios não ficam acessíveis na compilação de produção.
6. Teste acesso direto a /esteira, voltar, atualizar, teclado, textos longos, ficha sem telefone, estado vazio e falha de comunicação. Verifique as rotas existentes do Hub.

Execute os testes novos, os testes de navegação, npm.cmd test e npm.cmd run build. Compare as falhas com a linha de base do repositório. Não altere módulos sem relação para mascarar falhas. Se algum teste ou verificação visual ficar bloqueado, indique a causa específica.

## 10. Entrega

Implemente no repositório e entregue um resumo breve dos arquivos alterados, instruções exatas para abrir /esteira em demonstração e em modo real, resultados dos testes, capturas de desktop e celular quando disponíveis e eventuais lacunas do backend. Informe o que foi validado com dados simulados. Não declare sincronização real ou publicação em produção sem evidência.
