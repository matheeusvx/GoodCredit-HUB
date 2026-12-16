# Fluxograma | Contexto visual para o Claude

Usar o [plano operacional v1.0](fluxograma-validacao.md) e o [conteúdo dos painéis](fluxograma-curadoria.md). Implementação aprovada. Seguir o [prompt completo](prompt-claude-fluxograma.md).

## Comportamento do percurso

- Abrir em visão geral, com prioridade para a CAIXA. Manter a escolha de outro banco. Nesse caso, mostrar os objetivos genéricos sem instruções exclusivas dos sistemas CAIXA. Disponibilizar empreendimento desde o início.
- Diferenciar escolhas de tarefas simultâneas. No laudo resolvido, mostrar a preparação no SIOPI ao lado do caminho do FGTS. Convergir na reserva apenas com as condições D11 atendidas. Para quem não usa saldo, sinalizar “Resgate dispensado”.
- Mostrar o Checklist de Conformidade/Jurídico do Hub como atividade paralela acessível durante a preparação da proposta e dos formulários. Abrir o painel sem perder a posição atual. A ordem dos sistemas é SIOPI → formulários → ITI → SICTD.
- Nas exceções gerais, guardar a origem do retorno ao crédito e desenhar a volta ao ponto escolhido. Distrato e registro concluído são finais distintos, sem setas de saída. A orientação sobre digitalização e pagamento aparece apenas dentro do último cartão de registro da CAIXA.
- Os post-its escritos nas setas do diagrama lógico devem ser notas visíveis entre os cartões na interface. Resumir os textos quando necessário, mantendo a condição de passagem.

## Busca no Fluxograma

- Fixar uma lupa no canto superior direito da barra do módulo, fora da área que se move com o mapa. Mantê-la acessível com o painel aberto e no celular. Usar ícone Search do Lucide, botão com nome “Pesquisar no fluxograma” e dica ao passar o cursor. Colocar os controles de zoom em outro grupo.
- Ao acionar a lupa, focar o campo “Buscar etapa, documento ou termo”. Mostrar resultados enquanto a pessoa digita. Aceitar partes de palavras, siglas, acentos opcionais, caixa e hífens variados. Permitir vários termos em qualquer ordem dentro do mesmo resultado. A consulta “laudo prazo” encontra a ficha com o prazo de engenharia.
- Pesquisar localmente os títulos, números, fases, orientações, sistemas, condições, post-its, alertas, perfis e itens dos checklists. Incluir sinônimos curados como “cartório” e “registro”, além de “empreendimento” e “em construção” na lista de imóvel novo. Respeitar o banco selecionado. Pesquisar também nos ramos recolhidos do banco atual.
- Ordenar títulos e siglas exatos antes de correspondências parciais e texto de apoio. Agrupar ocorrências repetidas da mesma etapa. Mostrar quantidade, etapa, fase e trecho com o termo destacado. Se for uma nota, identificar a ligação. Exibir “Nenhum resultado para este termo” e ação de limpar quando necessário.
- Setas do teclado percorrem resultados, Enter abre, Esc fecha e devolve o foco à lupa. Permitir toque, clique e limpeza do campo. Anunciar quantidade de resultados a leitores de tela. Não substituir a busca nativa do navegador.
- Ao escolher, expandir a área necessária, centralizar o cartão ou post-it na área livre, realçar temporariamente e abrir o painel no trecho encontrado. No celular, rolar até o item correspondente. Uma busca consulta qualquer ramo sem marcar decisões, alterar o perfil ou avançar etapas. Oferecer “Voltar ao percurso” para restaurar enquadramento e seleção anteriores.
- Consultas de teste incluem “registrato”, “cenprot”, “pro soluto”, “vistoria”, “laudo”, “fgts”, “iti”, “siopi”, “sictd”, “habite se”, “empreendimento” e “cartorio”. Não indexar arquivos de pesquisa, referências visuais, nomes internos ou dados de clientes.

## Referências visuais

![Organização do mapa, área de trabalho e painel lateral](fluxograma-referencias/mapa.png)

**Da primeira referência**, aproveitar a organização do espaço. Manter a navegação do Hub, abrir o mapa na área central, posicionar busca e zoom ao alcance e exibir os detalhes da seleção à direita. Dispensar criação, publicação, avatares e ferramentas de edição.

![Pontos de conexão e caminhos arredondados entre cartões](fluxograma-referencias/conexoes.png)

**Da segunda**, aproveitar os cartões compactos, as portas circulares e as curvas suaves. As imagens orientam a composição. A regra do projeto acrescenta um post-it obrigatório entre cada par de blocos. As cores das referências não fazem parte do módulo.

## Como conectar duas etapas

**Bloco de origem → post-it acionável → bloco de destino.** A linha sai de uma porta, chega à borda da nota e continua do outro lado com seta para a próxima porta. O post-it integra o caminho e tem espaço reservado no mapa. Uma conexão direta com uma nota solta ao lado não atende ao pedido.

- Uma condição por post-it, em até duas linhas. Primeira linha com a condição ou o resultado, segunda com a ação. Um pequeno canto dobrado distingue a nota do cartão. O detalhe completo fica no painel.
- Na bifurcação, alinhar uma nota em cada rota. Retornos passam por fora dos cartões, com seta e texto indicando a etapa de retorno. Nada deve encobrir portas, textos ou outras notas.
- Exemplo de saída de “Parecer da conformidade” com duas notas. **Conforme · preparar contrato** leva à etapa 25. **Inconforme · revisar apontamento** leva à correção. A nota **Corrigido · reenviar** retorna à etapa 23.
- Clicar ou pressionar Enter na nota destaca o trajeto, anima o segmento até o destino e atualiza o painel. Permitir voltar e mudar a escolha. Com movimento reduzido, mudar o destaque imediatamente.
- Ao afastar o zoom, resumir o texto das notas mantendo a condição visível. No celular, oferecer sequência vertical com o post-it entre cartões e detalhes expansíveis. Garantir foco visível e leitura da condição e do destino por teclado e leitor de tela.

## Paleta e hierarquia

Usar os tokens já definidos em [tailwind.config.js](../tailwind.config.js). Uma única família de cor para interação em todas as fases.

| Elemento | Aplicação proposta |
|---|---|
| Fundo | canvas #f3f5f4 com pontos discretos em ink de baixa opacidade |
| Cartões | Branco, bordas neutras e sombra panel do Hub |
| Textos | ink #0c1a26 e ink.soft #3b4a57. Manter o azul-marinho institucional nos títulos que o Hub já estiliza assim |
| Post-it | goodgreen-50 #eef7f1, dobra goodgreen-200 #b2dcc3 e texto goodgreen-900 #0d3a26 |
| Seleção e seta ativa | goodgreen-700 #186440, porta preenchida e traço mais espesso |
| Rotas alternativas | Traço neutro legível, porta vazada e rótulo explícito |
| Atenção | Ícone, palavra “Atenção” e borda reforçada na mesma paleta |

Manter Inter e Plus Jakarta Sans conforme a hierarquia existente. Não atribuir cores por fase, por banco ou por resposta. Diferenciar “Sim” e “Não” com texto e forma. Não usar post-its amarelos.

## Critérios de revisão

1. Toda ligação visível, inclusive retorno, passa por uma nota. Em zoom normal não há sobreposição. A rota pode ser entendida em escala de cinza.
2. Nenhum conteúdo de pesquisa é servido pelo app. Não importar a pasta fluxograma, os anexos de referência, capturas de sistemas, PDFs ou textos brutos. Usar apenas conteúdo próprio aprovado. Não criar visualizador, links, anexos, miniaturas ou downloads.
3. A navegação simula caminhos de aprendizagem. Nenhum clique envia uma proposta, altera uma ficha, registra um pagamento ou exige dados de clientes.
4. Para novos materiais, revisar primeiro a curadoria e a decisão da gestão. Manter nomes de arquivos, páginas, referências internas e decisões em aberto fora da interface.
