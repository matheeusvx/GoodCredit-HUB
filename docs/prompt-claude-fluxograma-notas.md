# Claude | Redesenhar as anotações pessoais do Fluxograma

Implemente esta revisão no GoodCredit HUB atual. O foco é a experiência de criar, mover, escrever e personalizar anotações pessoais. Leia o código em andamento e preserve alterações locais, em especial as correções de zoom, arraste e seleção em FluxogramaMap.tsx e styles.css. Trabalhe sobre a implementação existente. Não faça deploy nem aplique SQL em produção.

## 1. Veja o problema e a intenção visual

![Painel de aparência cortado na versão atual](fluxograma-referencias/nota-problema.png)

![Referência de papel e escrita à mão](fluxograma-referencias/nota-manuscrita.png)

Abra as duas imagens antes de trabalhar. A primeira mostra o defeito. A segunda orienta a forma do papel e a tipografia. Use a facilidade de manipulação do Miro como referência. Crie uma identidade própria para as notas do Hub. Não inclua os prints na interface.

**Resultado esperado** — uma pessoa consegue reconhecer seu lembrete mesmo sem passar o mouse, arrastar pelo próprio papel, editar o texto e fechar a aparência sem procurar um controle escondido. Nenhuma dessas ações muda o percurso ou move o mapa por engano.

## 2. Diagnóstico confirmado e reprodução

Em 16/12/2026, testei o MapNotesLayer real no Chrome com uma nota simulada e armazenamento em memória, sem acesso a dados pessoais. Reproduza primeiro na sua versão. As linhas indicam a revisão inspecionada de src/components/fluxograma/FlowNotes.tsx.

| Problema | Evidência | Causa no código |
|---|---|---|
| Arraste depende dos seis pontos | Arrastar o corpo 60 px na horizontal e 30 px na vertical produziu zero atualizações de posição. O mesmo gesto pela alça produziu uma. | MapNote, linhas 412–431 e 517–535. A raiz apenas interrompe a propagação. Só o botão GripVertical inicia o deslocamento. O corpo é um textarea ativo mesmo em leitura. |
| O texto some ao personalizar | Nota azul transparente de 208 × 204 px, zoom 100%, texto “Conferir o laudo”. Ao abrir a paleta, a área de aparência mediu 183 × 254 px e o textarea ficou com 4 px de altura. | Linhas 494–564. NoteAppearance entra no mesmo contêiner flex do texto, limitado por altura fixa e overflow-hidden. A paleta, o status, o conflito e a confirmação disputam o mesmo espaço. |
| O usuário fica preso na aparência | Clicar fora deixou o painel aberto. Pressionar Esc em seguida também o deixou aberto. Clicar novamente na paleta ainda pode fechá-lo. | Linhas 90–183, 375, 405, 541–560 e 637–668. Esc é tratado apenas dentro do grupo de aparência. O textarea intercepta as teclas. Não há fechamento externo, X ou Concluído. Cada nota mantém seu próprio estado de abertura. |
| Identificação visual fraca | A referência mostra “Minha n…” e a barra ocupa o destaque do lembrete. | Linhas 520–550. Muitos botões permanentes dividem a largura com um título truncado. |

Há riscos adicionais a testar. O cancelamento do ponteiro chama a rotina de confirmação de arraste e de tamanho. O ajuste automático de altura depende de texto e modo fixo, sem considerar largura, fonte ou carregamento da fonte. O fechamento de painel por Esc também existe em FluxogramaPage.tsx. Verifique esses casos sem presumir que todos já falharam.

## 3. Visual e personalização

- Crie uma nota com aparência de papel adesivo, quase quadrada, pequena faixa superior de cola em tom próximo ao fundo, cantos pouco arredondados, sombra inferior suave e margem generosa. Evite imitar o cartão operacional ou a dobra dos post-its que conectam etapas. Não use setas, portas nem uma pilha falsa de notas. O texto é o elemento principal.
- Aplique na nota uma assinatura visual constante, como um pequeno lápis e “Pessoal”. A indicação deve continuar legível na largura mínima e no modo transparente. Use uma pista discreta para notas vinculadas, com o nome completo da etapa na dica acessível. Mostre ferramentas só na seleção ou no foco. Exiba “Salvando…” discretamente, reduza o destaque de “Salvo” e mantenha falhas visíveis.
- Use escrita manuscrita semelhante à segunda imagem. O recorte não permite identificar a família exata. Comece com **Caveat** em 500 e 700, com suporte a português, hospedada localmente e licença incluída. Compare o resultado com o print. Ofereça também Inter para leitura. Restrinja a fonte manuscrita ao conteúdo da nota. Mantenha rótulos, menus e mapa na tipografia do Hub.
- Sugestão para novas notas: papel amarelo suave, texto escuro, cerca de 220 × 210 px, tamanho 23 px, entrelinha confortável e texto curto centralizado. Ao crescer, acomodar o texto sem ocultar as primeiras linhas. Preserve notas existentes, inclusive transparência, posição e dimensões. Não mudar a identidade dos cartões oficiais do fluxo.
- Disponibilize cor do papel com as seis opções atuais e cor personalizada, fundo transparente, cor da escrita, fonte, tamanho, negrito, itálico, alinhamento horizontal, largura, altura automática ou manual e “Restaurar aparência”. Estilos por nota inteira, sem HTML armazenado. Ofereça contraste legível e avise quando a combinação dificultar a leitura. Restaurar aparência não apaga conteúdo, vínculo ou posição.

## 4. Interação direta

1. **Criar** — abrir a nova nota em edição com foco e cursor prontos. Mostrar uma dica curta e dispensável “Arraste para mover · clique duas vezes para escrever”. No celular, exibir ação “Editar” após selecionar.
2. **Selecionar** — um clique ou toque seleciona e traz temporariamente à frente. Mostrar contorno, alças de tamanho e barra flutuante. Deixar visível o acesso a editar e personalizar. A alça de seis pontos deixa de ser necessária.
3. **Mover** — fora da edição, permitir arraste por toda a superfície, inclusive sobre o texto. Usar cursor de mão aberta e fechada. Diferenciar clique e arraste com limiar de 4 a 6 px em coordenadas de tela. Capturar o ponteiro, atualizar a prévia e persistir a posição uma vez ao soltar. Usar movedBy e resizedBy ou equivalentes. Aplicar o fator de zoom uma única vez. Preservar o deslocamento relativo de notas vinculadas.
4. **Editar** — duplo clique, Enter ou lápis abre edição. Manter o textarea selecionável, com quebra de linha, colagem de texto simples, acentos, seleção e rolagem nativa. Arrastar no texto em edição seleciona texto. A faixa de cola continua disponível para mover. Esc sai da edição sem descartar o rascunho. Clicar fora confirma e fecha. Não alternar edição ao terminar um arraste.
5. **Redimensionar** — alças nos cantos durante a seleção, com limites do modelo. Redimensionar não inicia movimento. Recalcular altura automática ao trocar largura, tamanho, fonte ou estilo e quando a fonte terminar de carregar. Manter leitura e rolagem de notas longas. Preservar setas de teclado para mover e alternativa acessível de redimensionamento.
6. **Cancelar gesto** — tratar pointercancel, lostpointercapture, perda de foco e desmontagem. Restaurar a posição anterior se o gesto foi cancelado. Não salvar coordenadas de cancelamento. Evitar dupla gravação quando a captura é liberada após pointerup. O próximo gesto deve funcionar imediatamente.

## 5. Aparência que sempre fecha

- Renderize a barra e a paleta fora da caixa que contém o texto e fora da camada transformada do mapa. Use um portal React para uma camada fixa da tela ou solução equivalente. Posicione com base no retângulo visível da nota. Não use apenas z-index maior ou aumento da altura da nota.
- Priorize acima da nota, depois abaixo ou ao lado. Ajuste nas bordas, com margem, sem sobrepor texto, lupa ou botões principais. Reposicione ao mover, mudar zoom, abrir painel lateral ou redimensionar a janela. Em espaço insuficiente, use painel lateral ou folha inferior com rolagem própria e ações de fechamento sempre visíveis. Tamanho dos controles independe do zoom do mapa.
- Centralize a nota ativa e a ferramenta aberta. Só uma paleta pode ficar aberta. Abrir a de outra nota fecha a anterior. Aplique o mesmo comportamento em MapNote, InlineNote e na lista móvel.
- Ofereça **X com nome “Fechar aparência”**, **Concluído**, segundo clique na paleta, clique ou toque fora e **Esc**. A aparência tem prévia imediata. Fechar mantém o estilo escolhido e o texto. Não exigir salvar manualmente. “Restaurar aparência” é uma ação separada.
- Trate o clique externo em fase de captura, considerando a nota, a barra e os controles renderizados em portal. Clicar no editor fecha a paleta e permite editar. Interagir com cor, transparência, seletor nativo, controles de tamanho ou barra não deve acionar o mapa nem dispensar o editor acidentalmente.
- Prioridade de Esc pela camada mais alta. Primeiro fechar seletor ou confirmação, depois aparência, depois edição, depois seleção. Uma tecla fecha uma camada. Não fechar o painel de etapa junto. Ao fechar pelo teclado, devolver foco ao controle que abriu a paleta. Ao clicar fora, respeitar o novo foco. Remover listeners na desmontagem. Não reabrir ou roubar foco ao salvar.
- Tratar recolhimento, exclusão, ocultação, troca da nota ativa e saída da tela sem deixar barras órfãs. Não esconder confirmação de exclusão, conflito ou botão de nova tentativa dentro da área recortada.

## 6. Dados e compatibilidade

Revise FlowNotes.tsx, useFluxogramaNotes.ts, fluxogramaNotes.ts, FluxogramaMap.tsx, FluxogramaPage.tsx, src/styles.css, src/services/fluxogramaNotesService.ts, docs/fluxograma-anotacoes.md e as migrações de 15 e 16 de dezembro. Preserve a API do mapa sempre que possível.

O modelo atual armazena tamanho, uma de seis cores e transparência. A tipografia e cores livres exigem persistência adicional. Se necessário, crie uma **nova migração aditiva** posterior às existentes. Uma opção é um campo de estilo com chaves permitidas, validação, limites e valores padrão para notas antigas. Preserve os tokens legados de cor. Nunca aceite CSS arbitrário, URLs ou HTML como estilo. Não edite o histórico de migrações nem use somente CREATE TABLE IF NOT EXISTS para atualizar uma tabela existente.

Atualize tipos, sanitização, comparação de rascunhos, leitura, gravação e resolução de conflitos. Mantenha RLS por proprietário, versão, texto de até 2.000 caracteres e salvamento automático. Evite gravar a cada movimento do ponteiro ou do seletor de cor. Teste o caso de banco sem os campos novos. Manter a leitura e edição básica das notas existentes e sinalizar funções indisponíveis sem fingir salvamento. Documentar ordem de implantação, testes e SQL pendente. Nunca aplicar no banco real sem autorização.

## 7. Critérios obrigatórios antes da entrega

Execute testes no navegador com o componente real, dados fictícios e backend isolado, além dos testes unitários. Registre as dimensões e o resultado dos gestos. Uma verificação de código isolada não demonstra que o recorte foi corrigido.

| Cenário | Resultado esperado |
|---|---|
| Nota 208 × 204, azul transparente, zoom 100%, abrir aparência | Texto integralmente visível, altura do editor inalterada, todas as opções alcançáveis e X disponível. |
| Nota mínima 160 × 96 nos quatro cantos e painel lateral aberto | Barra e paleta alcançáveis, inclusive no celular. Nenhum controle inacessível sob o recorte ou janela. |
| Fechar por X, Concluído, paleta novamente, clique fora, toque fora e Esc | Testar cada saída separadamente, inclusive após selecionar cor e alternar transparência. Abrir novamente depois. Sem travamento e sem perder texto. |
| Arraste pelo texto em leitura e pelo papel em 50%, 100%, 121% e 160% | Mover 60 px na tela desloca a nota aproximadamente 60 px na tela. O mapa fica parado e só há uma gravação de posição. |
| Editar e selecionar uma frase, usar Ctrl+A, digitar “Atenção à matrícula” | Somente a seleção de texto muda. Sem mover a nota ou selecionar os cartões do fluxo. |
| Soltar fora, cancelar, perder foco, trocar de nota, alternar mapa e lista | Sem arraste preso, sem menu órfão, sem alteração de posição após cancelamento. |
| Nota longa, fonte carregada com atraso, mudança de largura, fundo transparente | Conteúdo e ferramentas legíveis. Personalização sobrevive à recarga e ao acesso em outro dispositivo. |
| Salvar sem rede, concorrência em duas abas, alternar contas e abrir notas antigas | Erros e conflitos visíveis. Sem sobrescrita silenciosa, perda de texto ou vazamento entre usuários. |
| Navegar no mapa, usar lupa, links e post-its oficiais | Zoom nítido, mapa arrastável, decisões preservadas e nenhum clique atravessa a nota. |

Execute npm test e npm run build. Entregue capturas do antes e depois em leitura, edição, paleta aberta e celular, breve gravação do arraste se possível, arquivos alterados, migração necessária e resultados reais. Distinga testes com dados simulados das verificações de persistência e privacidade no Supabase.
