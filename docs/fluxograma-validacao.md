# Fluxograma GoodCredit | Processo de crédito imobiliário

**Versão 1.0 · 15/12/2026 · Aprovada para implementação.** [Prompt para o Claude](prompt-claude-fluxograma.md). Esta versão substitui os rascunhos.

O mapa começa no primeiro atendimento e termina com o **registro concluído no cartório**. O distrato é uma saída distinta. A navegação é geral, com detalhes da CAIXA em destaque por representar cerca de 99% da carteira informada. A identificação do banco determina quais instruções de sistema aparecem.

[Checklists e notas operacionais](fluxograma-curadoria.md) · [Contexto visual para o Claude](fluxograma-contexto-visual.md) · [Mapa de referência](fluxograma-referencias/mapa.png) · [Conexões de referência](fluxograma-referencias/conexoes.png)

**Busca aprovada.** Manter uma lupa fixa no canto superior direito da área do módulo. Pesquisar palavras, siglas, etapas, documentos e post-its. Ao escolher um resultado, localizar o trecho no mapa sem alterar o caminho em andamento. Ver [comportamento da busca](fluxograma-contexto-visual.md#busca-no-fluxograma).

## Mapa operacional da CAIXA

Cada legenda de seta corresponde a um post-it entre blocos. As saídas simultâneas abrem atividades paralelas. As escolhas de cenário abrem apenas o caminho selecionado. Os pontos de encontro aguardam as condições indicadas. A análise do Hub acompanha a montagem do dossiê, sem virar uma aprovação bancária adicional.

```mermaid
flowchart TD
  A[01 · Receber cliente PF] -->|Solicitar Registrato de todos| B[02 · Conferir cadastro, renda e simulação]
  B -->|Restrição ou documento pendente| C[Orientar regularização]
  C -->|Documentação atualizada| B
  B -->|Pasta completa| D[03 · Analisar crédito]
  D -->|Aprovado| E[04 · Comunicar e atualizar sistemas]
  D -->|Reprovado| F{05 · Quer reverter?}
  F -->|Sim · revisar alternativas| CR[Crédito · avaliar possibilidades]
  CR -->|Reanálise indicada| B
  CR -->|Alternativa viável| RET[Retomar a etapa de origem]
  RET -->|Exemplo · documentação| J
  RET -->|Exemplo · jurídico| AD
  F -->|Não · encerrar| DIS[Distrato · fim do processo]
  E -->|Receber assinado| G[06 · CCV]
  G -->|Formalizar assessoria| H[07 · Contrato de assessoria]
  H -->|Conferir pagamento| I[07.1 · Assessoria paga]
  I -->|Liberar acesso e iniciar engenharia| J[08 · Conferir vendedor PF e imóvel]
  J -->|Vendedor com restrição| JR[Solicitar Registrato do vendedor]
  JR -->|Reavaliar documentação| J
  J -->|Dados conferidos| K[09 · Emitir boleto de engenharia]
  K -->|Confirmar compensação| L[10 · Vincular taxa e abrir OS]
  L -->|Agendar vistoria| M[11 · Acompanhar laudo]
  M -->|Laudo recebido| N{Problema técnico?}
  N -->|Sim · contatar vendedor| V[Corrigir problemas no imóvel]
  V -->|Ajustes concluídos| W[Solicitar retorno do engenheiro no SIOPI]
  W -->|Nova vistoria| M
  N -->|Não · conferir valor| O{12 · Valor suficiente?}
  O -->|Sim · prosseguir| P[Laudo resolvido]
  O -->|Não · abrir defesa| Q{13 · Defesa aceita?}
  Q -->|Sim · seguir normalmente| P
  Q -->|Não · calcular pró-soluto| R[14 · Preparar negociação]
  R -->|Reunir as partes| S{15 · Houve acordo?}
  S -->|Sim · atualizar valores| P
  S -->|Não · encerrar| DIS
  P -->|Verificar uso do saldo| T{16 · Usará FGTS?}
  T -->|Sim · iniciar resgate| U[Autorizar, conferir extrato e valor]
  U -->|Solicitar no CIWEB| X[17 · Acompanhar ressarcimento]
  X -->|Resgate concluído| Y[Conferir condições da reserva]
  T -->|Sem saque · dispensar resgate| Y
  P -->|Em paralelo · preparar dados| SI[SIOPI · montar proposta]
  SI -->|Proposta pronta| Y
  Y -->|Condições atendidas| Z[Reserva orçamentária no SIOPI]
  Z -->|Emitir e colher assinaturas| AA[18 · Formulários]
  AA -->|Receber assinados| AB{19 · Validação ITI positiva?}
  AB -->|Não · corrigir assinatura| AA
  AB -->|Sim · organizar anexos| AC[20 · Preparar dossiê SICTD]
  SI -->|Em paralelo · conferir documentos| HUB[Hub · Checklist de Conformidade e Jurídico]
  AC -->|Dossiê preparado| AD[21–22 · Conferir pendências]
  HUB -->|Consolidar apontamentos| AD
  AD -->|Pendência · corrigir na origem| COR[Atualizar item e rever documentos afetados]
  COR -->|Conferir novamente| AD
  AD -->|Pronto · transmitir| AE[23 · Envio pelo SICTD]
  AE -->|Acompanhar análise| AF{24 · Parecer conforme?}
  AF -->|Não · tratar apontamento| COR
  AF -->|Sim · preparar assinatura| AG[25 · Contrato e kit]
  AG -->|Colher assinaturas| AH[26 · Conferir dossiê de ingresso]
  AH -->|Emitir e pagar guia| AI[27 · ITBI]
  AI -->|Protocolar documentação| AJ{28 · Cartório aceitou?}
  AJ -->|Não · cumprir exigência| AK[Corrigir documentação]
  AK -->|Reapresentar ao cartório| AJ
  AJ -->|Sim · pagar custas| AL[29 · Acompanhar registro]
  AL -->|Registro confirmado| AM[30 · Registro concluído · fim]
  J -->|Sem solução específica| IMP[Impedimento geral]
  AD -->|Sem solução específica| IMP
  IMP -->|Devolver ao crédito| CR
```

**Regra transversal.** Em qualquer ponto sem possibilidade de avanço e sem tratamento específico, oferecer “Voltar ao crédito”. Guardar o ponto de origem para que “Retomar o ponto afetado” leve à etapa correta. Enquanto o crédito avalia, o caso permanece em análise. As duas saídas expressas de distrato têm prioridade. Uma pendência com correção prevista segue primeiro sua própria rota.

## As 13 decisões incorporadas

| Ref. | Regra de negócio |
|---|---|
| D1 | Encerrar o caminho de sucesso no registro concluído. Não condicionar o fim a pagamento, chaves ou transferência de IPTU. |
| D2 | Fluxo geral com prioridade CAIXA. Em outros bancos, manter os objetivos gerais e omitir comandos exclusivos da CAIXA. |
| D3 | Registrato para todos os clientes, inclusive sem restrição. |
| D4 | CCV assinado → formalização da assessoria → pagamento da assessoria → engenharia. O boleto de engenharia tem pagamento próprio. |
| D5 | Comprador e vendedor exclusivamente pessoas físicas. CLT exige extrato do FGTS mesmo sem saque. Vendedor com restrição apresenta Registrato. Consultar protestos no CENPROT. Imóvel novo, em construção e em empreendimento usam a mesma lista de imóvel novo. |
| D6 | Laudo de engenharia em **5 dias úteis**. |
| D7 | Iniciar o uso do FGTS após o laudo resolvido. Ressarcimento em **3 dias úteis**. O extrato na triagem CLT tem finalidade documental. |
| D8 | Impedimentos gerais voltam ao crédito. Reprovado sem interesse em reverter e defesa negada sem acordo levam a distrato e fim. Defesa aceita ou negociação com acordo retomam o fluxo normal. |
| D9 | SIOPI → formulários → ITI → SICTD. O Checklist de Conformidade/Jurídico do Hub ocorre em paralelo. |
| D10 | Problema técnico → contatar vendedor → ajustar imóvel → solicitar nova vistoria pelo SIOPI → conferir novo laudo. |
| D11 | Trabalhar no SIOPI em paralelo ao resgate. Fazer a reserva com laudo resolvido, proposta pronta e resgate concluído quando houver uso de saldo. |
| D12 | Orientação após registro apenas no painel final. Digitalizar o contrato registrado. A CAIXA confere se está conforme e o crédito na conta do vendedor ocorre em cerca de 2 dias. Não criar etapa adicional de garantia. |
| D13 | Incluir imóvel em empreendimento desde a primeira versão, inclusive na simulação, no filtro de imóvel e no checklist. |

## Leitura do mapa

- Os números preservam referências do roteiro anterior. A posição das atividades segue as respostas mais recentes. As etapas 21 e 22 representam a conferência dos resultados do trabalho paralelo.
- O mapa indica prazos para consulta. A gestão não especificou o marco inicial dos cinco dias úteis do laudo nem classificou os dois dias de pagamento como úteis. Não gerar vencimentos automáticos a partir dessas informações.
- Para casos sem saque, considerar a condição de resgate dispensada. Para construção e empreendimento, reutilizar integralmente a lista de imóvel novo sem criar um financiamento de obra separado. A composição exata da lista fica indicada na curadoria.
- Para a CAIXA, o desenho mostra o SIOPI em paralelo ao FGTS a partir do laudo resolvido. A preparação anterior de dados e o uso do SIOPI na engenharia são possíveis e não equivalem à reserva.
- Em todo processo em andamento, orientar a definição de próxima ação e data. O mapa é de consulta e treinamento. A Esteira continua responsável pelo acompanhamento real.
