# Claude | Complemento do Fluxograma GoodCredit · v1.1

Continue a implementação em andamento no repositório GoodCredit-HUB. Leia o código atual em src/components/fluxograma e preserve o trabalho existente. Este pedido complementa o [prompt inicial](prompt-claude-fluxograma.md), o [plano](fluxograma-validacao.md), a [curadoria](fluxograma-curadoria.md) e a [direção visual](fluxograma-contexto-visual.md). Execute as quatro entregas abaixo, teste e informe o resultado. Não reinicie o módulo.

**Precedência.** Permanecem em memória o cenário, as respostas e as marcações de treinamento. A nova exceção é a persistência das anotações pessoais do usuário. Para isso, pode criar uma migração dedicada no Supabase e integrar o cliente autenticado do Hub. Não aplicar mudanças em produção, fazer deploy ou alterar dados operacionais. Preservar a navegação, a busca, as duas saídas finais, a paleta e as regras aprovadas. As fontes privadas de estudo continuam fora da aplicação.

## 1. Goodinho e Bob nas etapas corretas

Em fluxogramaData.ts e fluxogramaTypes.ts, modele orientações por etapa com agente, tarefa e texto de apoio. Exiba o nome e um pequeno ícone de informação **ⓘ** no cartão pertinente. Detalhe a tarefa no início de FlowDetails.tsx e na versão móvel. Em cada ponto de uso, a orientação deve dizer qual agente usar e para quê. Não crie uma nova decisão obrigatória no percurso.

| Bloco ou ligação | Texto curto no mapa | Orientação no painel |
|---|---|---|
| A · Receber cliente e B · Conferir cadastro | Goodinho ⓘ · Conferir cadastro | Use o Goodinho para conferir os dados cadastrais do comprador e identificar divergências antes da análise. |
| A · Receber cliente e C · Orientar regularização | Goodinho ⓘ · Consultar restrições | Use o Goodinho para apoiar a consulta de restrições e a interpretação dos apontamentos. Confira o resultado na fonte correspondente. |
| J · Conferir vendedor PF e imóvel | Goodinho ⓘ · Conferir cadastro e matrícula | Confira o cadastro do vendedor e use o Goodinho para analisar a matrícula. Revise titularidade, endereço, averbações e pendências. |
| JR · Vendedor com restrição | Goodinho ⓘ · Consultar restrições | Conferir apontamentos do vendedor com o Goodinho. Manter a solicitação de Registrato e a consulta de protestos quando pertinente. |
| M · Laudo recebido, antes de N e O | Goodinho ⓘ · Resumir laudo | Use o Goodinho para resumir o laudo de engenharia. Confira imóvel, valor, conclusão e ressalvas no original. Repetir após nova vistoria. |
| O → Q · Valor insuficiente e Q · Defesa | Bob ⓘ · Preparar defesa do laudo | Solicite referências à imobiliária. Use o Bob para elaborar a defesa de valor, revise os argumentos e encaminhe pelo canal da operação. Depois, acompanhe a decisão. |
| AG · Contrato e kit | Goodinho ⓘ · Preencher minuta | Use o Goodinho para preencher a minuta. Revise partes, imóvel, valores e condições antes da assinatura. |
| AG · Contrato e kit, com lembrete em AH | Goodinho ⓘ · Preencher kit de assinatura | Use o Goodinho para preencher o kit. Antes do ingresso, confira documentos, signatários e assinaturas. |

- No cartão AG, agrupe as duas tarefas sob um só nome com ⓘ e mantenha as duas ações individuais no painel. Em A, agrupe cadastro e restrições. Evite duplicar selos na mesma superfície.
- A defesa com Bob começa na saída de valor insuficiente, antes de perguntar se ela foi aceita. Preserve a lógica O → Q. Em problema técnico, manter vendedor → ajustes → retorno pelo SIOPI. Não usar Bob nessa rota.
- O ⓘ deve abrir por foco, passagem do cursor ou toque. Permitir dispensar com Esc ou toque externo. Usar um botão pequeno visualmente, com área de toque confortável, nome acessível “Sobre o Goodinho” ou “Sobre o Bob”. O clique não avança o percurso.
- Texto exato para Goodinho — “O Goodinho é um agente de IA disponível dentro do ChatGPT. Abra o ChatGPT e procure o Goodinho.”
- Texto exato para Bob — “O Bob é um agente de IA disponível dentro do ChatGPT. Abra o ChatGPT e procure o Bob.”
- Dentro da dica, pode oferecer [Abrir ChatGPT](https://chatgpt.com/) com rótulo explícito de acesso geral. Não inventar URLs de GPTs, simular consulta automática, preencher prompts ou transmitir documentos, anotações e dados de clientes. Não apresentar os agentes como fonte oficial de restrição ou aprovação.
- Indexar nomes e tarefas na lupa. “Goodinho”, “minuta”, “kit”, “resumo do laudo”, “Bob” e “defesa” devem localizar os pontos correspondentes.

## 2. Links de consulta em um clique

Na área visível dos cartões A, B, C e JR, priorize atalhos curtos **Registrato ↗** e **SCR ↗** para que o colaborador os abra diretamente. Nos demais cartões mostre os links essenciais à tarefa. No painel, use a seção “Consultas rápidas”. Na barra superior, junto à lupa, disponibilize também “Links úteis” com a lista por assunto. Em telas pequenas, manter os atalhos principais acessíveis sem abrir menus sucessivos.

Centralize o catálogo em um arquivo de dados com identificador, rótulo, URL, descrição, palavras-chave, IDs dos blocos e escopo por banco. Respeite o filtro de banco. Use os seguintes destinos públicos.

| Etapas | Atalho | Finalidade |
|---|---|---|
| A, B, C, JR | [Registrato · Banco Central](https://www.bcb.gov.br/meubc/registrato) | Orientar o titular a obter os relatórios. Termos de busca “BACEN”, “BCB”, “restrições” e “Registrato”. |
| A, B, C, D, JR | [SCR · Empréstimos e financiamentos](https://www.bcb.gov.br/acessoinformacao/relatorioemprestimofinanciamento) | Localizar o relatório de crédito. Indicar que o acesso pessoal ocorre no Meu BC. |
| A, C, JR | [Acessar Meu BC](https://www.bcb.gov.br/meubc) | Portal de acesso do titular. |
| A, B, J | [CPF · Receita Federal](https://www.gov.br/pt-br/servicos/consultar-cadastro-de-pessoas-fisicas) | Situação cadastral do CPF. |
| C, J, JR | [Protestos · CENPROT Nacional](https://www.cenprotnacional.org.br/) | Portal nacional de consulta de protestos. Pode redirecionar para Pesquisa Protesto. |
| C, JR | [CADIN · Orientações da PGFN](https://www.gov.br/pgfn/pt-br/servicos/perguntas-frequentes/cadin) | Orientações sobre consulta e regularização. Identificar como guia. |
| B, U | [Extrato do FGTS · CAIXA](https://www.caixa.gov.br/beneficios-trabalhador/fgts/extrato-FGTS/Paginas/default.aspx) | Como consultar o extrato. Distinguir a comprovação CLT do uso de saldo. |
| H, AA | [Assinatura eletrônica · GOV.BR](https://www.gov.br/pt-br/servicos/assinatura-eletronica) | Acesso à assinatura quando o documento admitir esse canal. |
| AB | [VALIDAR · ITI](https://validar.iti.gov.br/) | Conferir assinaturas eletrônicas. |

Inclua junto ao SCR a nota “Um registro no SCR, por si só, não indica impedimento de crédito.” [Referência do Banco Central](https://www.bcb.gov.br/estabilidadefinanceira/scr). Distinguir CPF cadastral, histórico de crédito e protesto. Não rotular o Registrato como lista de negativados. O titular usa sua própria conta. Não pedir senha ou código de acesso.

Abrir em nova aba por ação explícita com rel="noopener noreferrer" e indicação acessível. Não embutir sites, credenciais ou identificadores na URL. Oferecer “Copiar link” com confirmação discreta, sem disparar o percurso e sem enviar mensagens. A lupa deve encontrar “BACEN”, “Banco Central”, “SCR”, “CENPROT”, “CPF”, “CADIN” e “ITI”. Exibir o nome da instituição no resultado.

## 3. Animação de componentes com a skill stageshow

Use a skill **stageshow** no ambiente do Claude. Localize e leia o SKILL.md correspondente antes de implementar as animações. Se estiver indisponível, registre a limitação e prossiga com as demais entregas. Use as transições nativas do Hub como alternativa provisória para os efeitos abaixo, sem atribuí-las à skill. Não instale pacotes de nome parecido por suposição.

- Entrada no mapa com aparição breve e escalonada apenas dos blocos visíveis. Não repetir ao digitar, arrastar, salvar uma nota ou reabrir o painel.
- Ao escolher um caminho, realçar a origem, percorrer a linha até o post-it e depois a seta até o destino. Destacar o cartão de chegada e preservar o contexto da bifurcação.
- Ao pesquisar, enquadrar suavemente o resultado e realçar o termo. Transições discretas de painel, dica ⓘ, menu de links e criação ou recolhimento de uma nota.
- Preferir transformações e opacidade. Como referência, 120–200 ms para controles, 200–320 ms para painéis e até 450 ms para o trajeto. Interromper animações anteriores ao navegar novamente. Evitar pulsação contínua, movimento involuntário e reposicionamento ao salvar.
- Respeitar prefers-reduced-motion. Manter o estado final e o foco, sem deslocamento animado. Testar também com toque e teclado.

## 4. Minhas anotações · persistentes e privadas

Inspirar-se na interação de um quadro como o Miro. O usuário pode deixar lembretes no próprio mapa e reencontrá-los ao voltar, inclusive em outro dispositivo com a mesma conta. Os post-its de conexão continuam oficiais e não editáveis.

### Criação e organização

- Incluir “+ Anotação” na barra do mapa e “Anotar nesta etapa” no painel. Permitir nota livre na área visível ou vinculada a uma etapa. Indicar “Só você vê” e “Evite registrar dados pessoais de clientes”. Aceitar texto simples multilinha, sem HTML, anexos ou arquivos.
- Nova nota abre com foco no texto. Permitir editar, mover pela alça, recolher, expandir, excluir com confirmação e ocultar/exibir todas as notas. Marcar com ícone de lápis e “Minha nota”, na mesma paleta do Hub. Preservar a legibilidade das setas e o acesso aos controles.
- Adicionar “Minhas anotações” com contagem, busca privada, trecho, etapa quando houver e última alteração. Selecionar leva à nota e permite voltar ao percurso. Não misturar texto privado com o índice geral, exportações ou conteúdo de treinamento.
- Notas livres usam coordenadas do mapa, convertidas pela transformação de zoom e deslocamento. Notas de etapas guardam o ID estável e o deslocamento relativo ao cartão. Manter posição em zoom, arraste, recarga e mudança de layout. Se um bloco ficar oculto, preservar a nota na lista e oferecer localizar ou desvincular.
- Em celular, suportar edição e localização pela lista e painel. Fornecer alternativa ao arraste por teclado. Impedir que interação com a nota mova o mapa ou escolha uma rota. Reiniciar o percurso, trocar o perfil ou o banco e fechar a tela não apagam notas.

### Persistência e isolamento

- Reutilizar a sessão autenticada e o cliente de src/lib/supabase.ts. Usar tabela própria, por exemplo public.fluxograma_notes, criada por nova migração em supabase/migrations. Seguir o padrão de isolamento por proprietário já existente para os checklists. Não alterar as tabelas dos demais módulos.
- Modelo sugerido com id UUID, user_id vinculado ao usuário autenticado, texto, node_id opcional, posição ou deslocamento x/y, estado recolhido, created_at, updated_at e versão para controle de concorrência. Indexar proprietário e atualização. Validar o conteúdo e as coordenadas.
- Habilitar RLS com acesso somente autenticado. SELECT, UPDATE e DELETE exigem auth.uid() = user_id. INSERT e UPDATE também validam a propriedade com WITH CHECK. Impedir troca de dono. Sem permissão coletiva, acesso anônimo ou chave de serviço no navegador. Não confiar somente em filtros de interface.
- Salvar automaticamente após breve pausa na digitação e ao terminar o arraste. Exibir “Salvando…”, “Salvo” apenas após confirmação e “Não foi possível salvar · tentar novamente”. Preservar o rascunho na sessão diante de falha. Tratar respostas fora de ordem, exclusão com gravação pendente e edição simultânea sem sobrescrita silenciosa.
- Isolar o estado das notas de fluxogramaState.ts e das ações de reinício da jornada. Em logout ou mudança de usuário, limpar notas, rascunhos, buscas e seleções privadas, cancelar gravações agendadas e descartar respostas antigas. Não armazenar o texto em logs, URLs ou telemetria.
- Se a migração estiver pendente, explicar a indisponibilidade da gravação sem bloquear o restante do mapa. Não alegar sincronização sem confirmação. Documentar como aplicar e verificar a migração no ambiente correto.

## 5. Verificação e entrega

1. Em desktop e celular, conferir cada ponto de uso dos agentes, as duas tarefas de AG, o ⓘ por teclado e toque e a separação entre defesa de valor e correção técnica.
2. Verificar destinos públicos, abertura em nova aba, cópia do link, buscas e ausência de envio de dados. Conferir acessibilidade dos atalhos sem sobreposição de cartões, notas e conectores.
3. Testar o percurso, busca e notas com animação normal e reduzida. A lupa continua fixa, a seleção não se perde e a navegação não espera a animação terminar.
4. Criar nota livre e nota vinculada, mover em zoom diferente de 100%, recolher, recarregar, editar, reiniciar percurso, trocar banco e excluir. Conferir posição e conteúdo ao entrar novamente.
5. Em ambiente de teste, verificar com duas contas distintas que a segunda não lê, altera ou exclui notas da primeira, inclusive conhecendo o ID. Verificar sessão anônima, logout durante gravação, falha de rede e duas abas. Não declarar RLS validada apenas com testes simulados.
6. Executar npm test e npm run build. Relatar arquivos alterados, testes executados, evidências de uso da stageshow ou limitação, migração criada e qualquer verificação dependente do ambiente. Não declarar aplicação em produção.
