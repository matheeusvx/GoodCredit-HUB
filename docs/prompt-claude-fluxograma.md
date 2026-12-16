# Prompt para o Claude | Implementar o módulo Fluxograma no GoodCredit HUB

**Atualização v1.1.** Leia também o [complemento de implementação](prompt-claude-fluxograma-complemento.md). Ele acrescenta Goodinho, Bob, atalhos, animações e anotações privadas. A persistência das notas é a única exceção às restrições de armazenamento e alterações no Supabase deste prompt.

Você está trabalhando no repositório GoodCredit-HUB. Implemente o módulo **Fluxograma** no front-end existente, em português do Brasil. O escopo e o fluxo de negócio foram aprovados. Execute a implementação, os testes e a revisão visual. Preserve as alterações locais de outras pessoas. Não faça deploy, push ou mudanças em produção.

## 1. Contexto obrigatório

Antes de alterar o código, leia estes arquivos na pasta docs e abra as duas imagens de referência.

1. [Plano aprovado e grafo operacional](fluxograma-validacao.md) — fonte das decisões D1 a D13, das bifurcações, do paralelismo e dos retornos.
2. [Texto dos painéis e checklists](fluxograma-curadoria.md) — fonte de conteúdo por etapa. Adapte a linguagem ao colaborador. Exclua comentários de bastidores e referências de pesquisa.
3. [Direção visual e busca](fluxograma-contexto-visual.md) — comportamento, tokens, hierarquia, acessibilidade e exemplos de pesquisa.
4. [Organização do mapa e painel](fluxograma-referencias/mapa.png) e [portas e curvas de conexão](fluxograma-referencias/conexoes.png) — referências de composição. Use a identidade do Hub.

Se o pacote foi extraído separadamente, os links acima são relativos à pasta deste prompt. O código a alterar é o do Hub. Use as decisões aprovadas em vez de versões antigas ou suposições de outros produtos. Os PDFs e imagens de estudo da pasta fluxograma são privados e ficam inteiramente fora da aplicação. Não os importe, publique, indexe, copie para public ou dist, nem exponha nomes, links, prévias, capturas, textos integrais, downloads ou dados pessoais. As duas referências visuais também são exclusivas de design. Não adicione esses materiais ao Git como parte da implementação.

## 2. Experiência esperada

Um colaborador deve poder acompanhar o crédito do primeiro contato ao registro ou localizar uma dúvida em segundos. Entregue um mapa navegável, com cartões compactos, decisões, post-its conectados por setas, retornos, zoom, deslocamento, animações discretas e painel contextual. O conteúdo é de consulta e treinamento. Mantenha as escolhas em memória. Não cadastre clientes, execute consultas bancárias, simule respostas de APIs, transmita documentos ou altere a Esteira, Rauzee, Supabase ou dados reais.

Ao abrir, apresente “Fluxograma”, o seletor de banco com CAIXA em destaque, a lupa no canto superior direito e os controles de visão geral, ajuste à tela e início do percurso. A primeira etapa precisa ser legível sem exigir que o usuário amplie um mapa inteiro em miniatura. Na visão geral, agrupe por fase e permita expandir uma fase. No percurso guiado, evidencie o ponto atual e as próximas opções. Permita voltar, mudar uma resposta e reiniciar. Diferencie a etapa consultada da etapa ativa.

Use quatro fases com a mesma identidade visual. Organize entrada e crédito, assessoria e engenharia, FGTS e jurídico, contrato e cartório. Os ramos paralelos podem atravessar fases. Os títulos de fase e o espaço entre os grupos devem facilitar a orientação.

## 3. Integração técnica

- Confira a estrutura atual do projeto antes de editar. A base usa React, TypeScript, Vite, Tailwind, lucide-react e Vitest. Siga os componentes, padrões de estado, autenticação e proteção de rotas existentes.
- Em src/components/Sidebar.tsx, inclua a chave fluxograma em HubView e o item “Fluxograma” na navegação. Sugestão de posição junto à Esteira de Atendimento. Em src/lib/hubNavigation.ts, registre /fluxograma em HUB_VIEW_PATHS e confirme a resolução de rota.
- Em src/App.tsx, integre a tela para activeView, a navegação de telas pequenas e os controles de histórico. Teste URL direta, recarga, voltar e avançar. Revise outros mapeamentos tipados por HubView. Evite alterar a página inicial e os demais módulos sem necessidade.
- Organize a implementação em src/components/fluxograma/ com dados tipados separados da renderização. Sugestão de divisão em página, mapa, cartão, ligação com nota, painel, busca, lista móvel e utilitários de navegação. Reaproveite o tema de tailwind.config.js. Se precisar de uma biblioteca de grafos, justifique a escolha, o impacto e atualize o lockfile correspondente.
- Use navegação interna para os atalhos existentes quando úteis. Destinos disponíveis incluem simulation, income-analysis, checklist, pro-soluto, fgts, compliance-checklist e registration. Um atalho abre a ferramenta apenas por ação explícita, sem enviar dados. Não mude as regras dos checklists globais para atender um filtro específico deste módulo.
- Use uma fonte de dados única para mapa, busca, painel e lista móvel. Cada etapa precisa de identificador estável, fase, título, objetivo, ações, condições, documentos, alertas, prazo e sistema quando aplicáveis. Cada ligação precisa de origem, destino, texto visível do post-it e tipo de passagem. Diferencie escolha, sequência, atividade paralela, encontro, correção e encerramento. Preserve os dois finais.
- O Mermaid documenta a lógica. Implemente componentes interativos próprios do Hub. Não exiba o código Mermaid, um PDF ou uma imagem estática como interface. A versão de referência tem 47 blocos e 64 conexões. Preserve o comportamento mesmo que agrupe ou desdobre elementos visuais. Os exemplos de retorno ao crédito representam um retorno dinâmico à origem correta.

## 4. Regras que a implementação deve respeitar

1. O fluxo é geral, com prioridade para a CAIXA. Em “Outros bancos”, use objetivos comuns como análise de crédito, avaliação, conferência de documentos e contratação. Oculte sistemas, prazos e procedimentos exclusivos da CAIXA. Não invente fluxos bancários específicos.
2. Compradores e vendedores são exclusivamente pessoas físicas. Autônomo é perfil de renda de PF. Não oferecer PJ em nenhuma ficha, filtro, exemplo ou sugestão de busca. Todos os clientes apresentam Registrato. Para CLT, o extrato do FGTS é obrigatório inclusive sem saque. Vendedor com restrição apresenta Registrato. Para protesto, indicar CENPROT.
3. Disponibilize os quatro tipos de imóvel desde a primeira versão. **Novo, em construção e empreendimento reutilizam exatamente o mesmo checklist de imóvel novo**, com as mesmas condições e itens. Usado tem lista própria. Defina a lista uma vez e referencie-a nas três opções.
4. Aprovado o crédito, comunicar às partes e aguardar CCV assinado. A ordem é CCV, assessoria, pagamento da assessoria e engenharia. Distinguir o pagamento da assessoria da compensação do boleto de engenharia.
5. Laudo em 5 dias úteis. Problema técnico exige contato com vendedor, ajuste no imóvel e solicitação de retorno do engenheiro pelo SIOPI. Reexaminar o novo laudo. Para valor insuficiente, abrir defesa. Defesa aceita ou negociação com acordo segue o curso normal. Defesa negada sem acordo leva a distrato e fim.
6. Se o cliente reprovado recusar reversão, encerrar por distrato. Se aceitar, encaminhar ao crédito para avaliar alternativas. Outros impedimentos sem solução própria voltam ao crédito. Guardar a origem para retomar o ponto correto. Não desviar uma saída expressa de distrato para nova análise.
7. Iniciar o resgate do FGTS após o laudo resolvido. Ressarcimento em 3 dias úteis. A coleta inicial do extrato CLT serve à conferência de renda. Preparar o SIOPI paralelamente ao resgate. A reserva requer laudo resolvido, proposta pronta e resgate concluído ou dispensado quando não há saque. Testar os dois sentidos de conclusão das atividades paralelas.
8. Seguir SIOPI → formulários → ITI → SICTD. O Checklist de Conformidade/Jurídico no Hub acompanha a preparação em paralelo. Assinatura inválida volta aos formulários. Inconformidade exige correção, revisão e reenvio. Parecer favorável leva a contrato e cartório.
9. Exigência cartorária volta ao protocolo após correção, sem repetir ITBI. O sucesso termina ao finalizar o registro no cartório. No painel final da CAIXA, orientar digitalização do contrato, confirmação de conformidade pela CAIXA e crédito na conta do vendedor em cerca de 2 dias. Não acrescentar nova fase de garantia, pagamento, chaves ou IPTU. Nunca gerar datas de vencimento com marcos presumidos.

## 5. Linguagem visual e movimento

- Usar canvas do Hub com pontilhado discreto, cartões brancos, texto ink, Inter e Plus Jakarta Sans, sombra panel e bordas suaves. Aplicar goodgreen em diferentes intensidades. Manter a estrutura institucional existente. Nenhum arco-íris de fases ou cores de aprovação e reprovação.
- Cada ligação segue **origem → post-it → destino**. A linha sai de uma porta circular, faz curvas suaves, encontra a nota e segue até o próximo cartão com ponta de seta. Cada rota, inclusive de correção, tem uma nota própria, legível e acionável. Um pequeno canto dobrado distingue a nota. Usar condição e ação em até duas linhas. Exemplo “Defesa aceita · prosseguir”.
- Reservar espaço real para as notas no cálculo do layout. Retornos contornam os blocos. Distinguir trajeto selecionado com espessura, porta preenchida e realce. Animar a passagem até o destino, respeitando prefers-reduced-motion. Sem pulsação contínua.
- Abrir à direita um painel com objetivo, instruções, checklist contextual, alertas, prazo, sistema e próximas ações. Exibir apenas campos pertinentes. Ao abrir o painel, reposicionar o mapa para manter o ponto selecionado visível. No celular, oferecer lista vertical equivalente com post-its intercalados e detalhes expansíveis.
- Permitir arrastar a área livre e usar zoom, ajustar à tela e recentralizar. Oferecer alternativa por teclado a todo gesto, foco visível e nomes acessíveis. Em decisões, exibir as opções por texto. Em paralelo, identificar claramente quais tarefas podem ocorrer juntas e o que falta para seguir.

## 6. Lupa e pesquisa obrigatórias

Fixar a lupa no canto superior direito do módulo, sempre disponível mesmo com zoom, em celular ou com painel aberto. Seguir todos os critérios do contexto visual. Ao clicar, abrir o campo com foco. Pesquisar enquanto digita em etapas, siglas, termos, condições, post-its, prazos, documentos, checklists e textos dos painéis, inclusive ramos recolhidos. Usar apenas conteúdo local do banco selecionado. Normalizar caixa, acentos, hífens e espaços. Aceitar termos parciais e múltiplas palavras em qualquer ordem.

Mostrar contagem e resultados com fase, etapa e trecho destacado. Priorizar títulos e siglas exatos. Suportar setas, Enter, Esc, toque e limpeza. Ao escolher, revelar e centralizar o resultado, destacar o trecho no painel ou a nota correspondente e oferecer “Voltar ao percurso”. A consulta não altera decisões, perfil, marcações ou andamento. Garantir estado vazio útil e retorno de foco à lupa.

## 7. Validação e entrega

Escreva testes Vitest para navegação, regras do grafo, perfis, busca e regressões. Verifique referências a nós existentes, texto em todas as ligações, alcançabilidade e ausência de saídas em ambos os finais. Cubra pelo menos os cenários abaixo.

- PF CLT sem saque vê a exigência do extrato e chega à reserva sem CIWEB. Com saque, o SIOPI pronto sozinho não libera reserva e o resgate sozinho também não.
- Novo, em construção e empreendimento apresentam os mesmos itens. Usado difere. Nenhuma opção de vendedor ou comprador PJ.
- Pagamento pendente da assessoria impede avançar à engenharia no modo guiado. A consulta livre continua disponível.
- Vistoria com problema técnico, defesa aceita, defesa negada com e sem acordo, reprovação com e sem reversão, retorno ao crédito, assinatura inválida, inconformidade e exigência cartorária percorrem os destinos aprovados.
- Trocar uma resposta descarta apenas as decisões dependentes daquele ramo. Uma pesquisa não apaga o percurso. “cartorio”, “pro soluto”, “CENPROT”, “laudo prazo”, “habite se”, “empreendimento” e um termo inexistente produzem resultados coerentes.
- Selecionar outros bancos remove instruções exclusivas da CAIXA inclusive dos resultados. Verificar que nenhum arquivo de pesquisa foi incorporado ao módulo.
- Executar npm test e npm run build. Validar visualmente em desktop e celular com painel aberto, zoom, buscas e retornos. Corrigir sobreposições, cortes e perda de foco. Conferir a navegação existente e revisar o diff final.

Entregue um resumo dos arquivos modificados, resultado dos testes e build, como acessar /fluxograma e limitações observadas. Diferencie verificações executadas de pendências. Não apresente uma tela estática ou apenas um plano como entrega.
