import type { UsageGuide } from "../types/usageGuide";

export const USAGE_GUIDE_VERSION = "1.2";
export const USAGE_GUIDE_LAST_REVIEWED_AT: string | null = null;

export const USAGE_GUIDES: UsageGuide[] = [
  {
    id: "home",
    anchor: "inicio",
    title: "Início",
    shortDescription: "Indicadores do seu atendimento, acesso rápido às ferramentas e o fluxo do financiamento.",
    destination: "home",
    keywords: ["início", "dashboard", "painel", "CRM", "indicadores", "carteira", "atalhos", "acesso rápido", "fluxo", "etapas"],
    purpose: "O Início mostra os indicadores do seu atendimento no CRM, dá acesso rápido às ferramentas mais usadas e resume as etapas de um financiamento imobiliário.",
    whenToUse: [
      "No começo do dia, para ver a carteira e o que está aguardando resposta.",
      "Para abrir uma ferramenta pelo acesso rápido.",
      "Para consultar as etapas gerais do financiamento."
    ],
    requiredInformation: [
      { name: "Período dos indicadores", description: "Hoje, últimos 7 dias, últimos 30 dias, este mês ou um intervalo escolhido.", example: "Últimos 7 dias" }
    ],
    steps: [
      { id: "home-1", title: "Confira seus indicadores", description: "Veja carteira atual, recebidos, transferidos e tempo médio de resposta no período escolhido." },
      { id: "home-2", title: "Troque o período", description: "Escolha outro período para atualizar os indicadores e os gráficos." },
      { id: "home-3", title: "Abra uma ferramenta", description: "Use o acesso rápido ou o menu lateral." }
    ],
    results: [
      { title: "Carteira atual", description: "Processos atribuídos a você, com os que aguardam resposta, as mensagens não lidas e os sem interação há mais de 24 horas." },
      { title: "Recebidos e transferidos", description: "Atendimentos que entraram ou saíram da sua carteira no período." },
      { title: "Tempo médio de resposta", description: "Quanto você leva, em média, para responder no período." },
      { title: "Fluxo do financiamento", description: "Etapas de referência da operação: simulação, documentação, engenharia, análise jurídica, contrato, assinatura, registro e pagamento." }
    ],
    actions: [
      { title: "Escolher período", description: "Atualiza os indicadores, os gráficos e as leituras automáticas." },
      { title: "Exportar", description: "Baixa os indicadores em relatório PDF ou planilha Excel." },
      { title: "Acesso rápido", description: "Abre direto a ferramenta escolhida." },
      { title: "Ver etapas", description: "Mostra ou oculta o fluxo geral do financiamento." }
    ],
    cautions: [
      "Os indicadores dependem da integração com o CRM. Sem ela, o painel avisa e mostra o último estado sincronizado.",
      "Os resultados do Hub servem de apoio e não representam aprovação bancária."
    ],
    commonMistakes: [
      "Interpretar o fluxo geral como prazo garantido para cada etapa.",
      "Comparar períodos de tamanhos diferentes como se fossem equivalentes."
    ]
  },
  {
    id: "esteira",
    anchor: "esteira-atendimento",
    title: "Esteira de Atendimento",
    shortDescription: "Organize retornos e contatos dos clientes em atendimento, por fila e por etapa.",
    destination: "esteira",
    keywords: ["esteira", "atendimento", "retorno", "contato", "fila", "atrasados", "hoje", "carteira", "Rauzee", "kanban", "planilha", "transferir", "responsável", "etapa"],
    purpose: "A Esteira de Atendimento lista os clientes em atendimento que vêm do Rauzee e mostra quem precisa de contato agora. Nela você registra cada contato, marca o próximo retorno e transfere o responsável no Hub.",
    whenToUse: [
      "Para saber com quem falar hoje e quais retornos estão atrasados.",
      "Para registrar um contato, uma tentativa sem resposta ou um novo retorno.",
      "Para encontrar clientes parados há muitos dias em uma etapa.",
      "Para transferir um cliente para outra pessoa durante uma ausência."
    ],
    requiredInformation: [
      { name: "Acesso à esteira", description: "Sua conta precisa estar habilitada na equipe. Sem isso, a tela avisa e pede para falar com a supervisão.", required: true },
      { name: "Próxima ação", description: "O que fica combinado depois do contato.", example: "Confirmar envio dos documentos" },
      { name: "Data do retorno", description: "Quando você vai falar com o cliente de novo. Não aceita data passada.", example: "Amanhã" }
    ],
    steps: [
      { id: "esteira-1", title: "Escolha a fila", description: "Comece por Atrasados e Hoje. Próximos e Sem retorno marcado mostram o restante da carteira." },
      { id: "esteira-2", title: "Abra a ficha", description: "Clique no cliente para ver etapa, pendências, último contato e histórico." },
      { id: "esteira-3", title: "Registre o contato", description: "Use Registrar contato, anote o que foi conversado e escolha a data do retorno." },
      { id: "esteira-4", title: "Confira o retorno", description: "O cliente sai da fila de hoje e volta na data marcada." }
    ],
    results: [
      { title: "Filas", description: "Atrasados, Hoje, Próximos e Sem retorno marcado, pela data do próximo retorno." },
      { title: "Retorno", description: "Mostra Hoje, Amanhã, a data marcada ou há quantos dias o retorno está atrasado." },
      { title: "Etapas", description: "Prospecção, Crédito, Engenharia, FGTS, Jurídico e Finalização (Registro), na ordem do Rauzee." },
      { title: "Histórico", description: "Tentativas, contatos, agendamentos e transferências registrados no Hub para o cliente." }
    ],
    actions: [
      { title: "Lista, Tabela, Planilha e Kanban", description: "Quatro formas de ver a mesma carteira. A escolha fica salva no navegador." },
      { title: "Registrar contato", description: "Anota a conversa, a próxima ação e a data do retorno." },
      { title: "Não atendeu", description: "Anota a tentativa e pede quando tentar de novo." },
      { title: "Reagendar ou Cancelar retorno", description: "Muda ou remove a data marcada." },
      { title: "Transferir responsável", description: "Passa o cliente para outra pessoa no Hub até a próxima mudança de etapa." },
      { title: "Filtros", description: "Etapa, etiqueta, responsável, período dos retornos e tempo parado." }
    ],
    cautions: [
      "Os clientes e as etapas vêm do Rauzee. Um cliente que não veio na última atualização aparece marcado para conferir lá antes de agir.",
      "A transferência vale só no Hub e não muda o responsável no Rauzee.",
      "Um processo em modo somente leitura pode ser consultado, mas não aceita registros."
    ],
    commonMistakes: [
      "Registrar o contato sem marcar a data do retorno: o cliente vai para Sem retorno marcado.",
      "Achar que a carteira vazia significa que não há atendimentos: confira se a sincronização com o Rauzee já aconteceu.",
      "Transferir pelo Hub esperando que a mudança apareça no Rauzee."
    ]
  },
  {
    id: "fluxograma",
    anchor: "fluxograma",
    title: "Fluxograma",
    shortDescription: "Consulte o caminho do processo de financiamento, etapa por etapa, com o que fazer em cada uma.",
    destination: "fluxograma",
    keywords: ["fluxograma", "mapa", "etapas", "processo", "percurso", "CAIXA", "MCMV", "SBPE", "CLT", "autônomo", "anotações", "post-it", "notas", "prazo", "busca"],
    purpose: "O Fluxograma mostra o processo de financiamento como um mapa. Cada etapa explica o objetivo, como fazer, os cuidados, o prazo, o sistema e o checklist. O percurso guiado leva de uma etapa à seguinte conforme o perfil do caso.",
    whenToUse: [
      "Para treinar alguém no processo ou tirar uma dúvida sobre a próxima etapa.",
      "Para ver o caminho de um caso com perfil diferente (renda, produto, imóvel, vendedor).",
      "Para achar rapidamente uma etapa, sigla, documento ou prazo.",
      "Para deixar anotações pessoais presas a uma etapa."
    ],
    requiredInformation: [
      { name: "Banco", description: "CAIXA ou outros bancos. O caminho muda conforme o banco.", example: "CAIXA" },
      { name: "Perfil do caso", description: "Renda (CLT ou autônomo PF), produto (MCMV ou SBPE), tipo de imóvel e se o vendedor tem restrição.", example: "CLT, MCMV, vendedor sem restrição" }
    ],
    steps: [
      { id: "fluxograma-1", title: "Pesquise uma etapa", description: "Busque por etapa, sigla, documento, prazo ou anotação." },
      { id: "fluxograma-2", title: "Abra os detalhes", description: "Clique na etapa para ver objetivo, como fazer, atenção, prazo, sistema e checklist." },
      { id: "fluxograma-3", title: "Siga o percurso guiado", description: "Responda às perguntas da etapa para seguir pelo caminho certo." },
      { id: "fluxograma-4", title: "Anote na etapa", description: "Use Anotar nesta etapa para deixar um lembrete preso a ela." }
    ],
    results: [
      { title: "Mapa e Visão geral", description: "O mapa mostra todas as ligações. A visão geral resume as fases e os dois finais do processo." },
      { title: "Detalhes da etapa", description: "Objetivo, como fazer, atenção, prazo e sistema, checklist da etapa e ferramentas do Hub ligadas a ela." },
      { title: "Trajeto", description: "As etapas já percorridas no percurso guiado e a resposta registrada em cada pergunta." },
      { title: "Minhas anotações", description: "Lista das suas notas, com busca. Uma nota pode ficar presa a uma etapa ou solta no mapa." }
    ],
    actions: [
      { title: "Buscar", description: "Destaca no mapa as etapas e notas que batem com o termo." },
      { title: "Ajustar à tela, Aproximar e Afastar", description: "Controlam o zoom. No teclado: + e − aproximam e afastam, 0 ajusta à tela." },
      { title: "Voltar um passo, Reiniciar percurso", description: "Desfazem respostas do percurso guiado." },
      { title: "Anotação", description: "Cria uma nota livre no mapa. Clique duas vezes para escrever; arraste para mover." },
      { title: "Links úteis", description: "Sites públicos de consulta, abertos em nova aba, sem envio de dados." }
    ],
    cautions: [
      "Mudar uma resposta do percurso descarta apenas as passagens que dependem dela.",
      "O trajeto mostrado é um dos exemplos aprovados. O retorno real ao crédito segue a etapa registrada como origem.",
      "O agente de apoio abre fora do Hub e não substitui a fonte oficial nem a decisão do banco."
    ],
    commonMistakes: [
      "Seguir o caminho da CAIXA para um processo de outro banco.",
      "Esquecer de ajustar o perfil do caso antes do percurso guiado.",
      "Usar o prazo da etapa como garantia de conclusão."
    ]
  },
  {
    id: "amortization",
    anchor: "planilha-amortizacao",
    title: "Planilha de Amortização",
    shortDescription: "Projete o saldo devedor e o impacto de aportes manuais e de FGTS.",
    destination: "amortization",
    keywords: ["amortização", "SAC", "PRICE", "aportes", "FGTS", "saldo devedor", "juros", "parcelas", "PDF"],
    purpose: "A Planilha de Amortização projeta a evolução de um financiamento e compara o contrato original com um cenário que tem amortizações adicionais.",
    whenToUse: [
      "Para analisar redução de prazo e economia de juros.",
      "Para comparar projeções em SAC e PRICE.",
      "Para simular aportes manuais ou aportes de FGTS.",
      "Para gerar uma projeção em PDF para conferência ou apresentação."
    ],
    requiredInformation: [
      { name: "Nome do cliente", description: "Identifica a projeção e o relatório.", example: "Cliente GoodCredit" },
      { name: "Valor financiado", description: "Valor efetivamente financiado, em reais.", required: true, example: "R$ 250.000,00" },
      { name: "Prazo em meses", description: "Quantidade total de parcelas do contrato, limitada a 420 meses.", required: true, example: "360" },
      { name: "Taxa anual efetiva", description: "Taxa anual do contrato. A taxa mensal é calculada automaticamente.", required: true, example: "9,81%" },
      { name: "Sistema", description: "SAC ou PRICE, conforme o contrato.", required: true, example: "SAC" }
    ],
    steps: [
      { id: "amortization-1", title: "Informe o contrato", description: "Preencha valor financiado, prazo em meses e taxa anual efetiva." },
      { id: "amortization-2", title: "Escolha o sistema", description: "Selecione SAC ou PRICE no cabeçalho." },
      { id: "amortization-3", title: "Configure aportes", description: "Use Aportes Manuais ou Configurar FGTS. O FGTS segue intervalo fixo de 24 meses." },
      { id: "amortization-4", title: "Revise o impacto", description: "Compare os indicadores, o gráfico do saldo devedor e a tabela de parcelas." },
      { id: "amortization-5", title: "Gere o relatório", description: "Use Gerar PDF depois de conferir os parâmetros e os aportes." }
    ],
    results: [
      { title: "Taxa mensal", description: "Conversão automática da taxa anual efetiva." },
      { title: "Impacto das amortizações", description: "Total amortizado, aportes usados, economia de juros, prazo corrigido, parcelas eliminadas e redução do custo total." },
      { title: "Gráfico do saldo devedor", description: "Compara a evolução original com o saldo corrigido pelos aportes." },
      { title: "Tabela de parcelas", description: "Contrato, aportes e valores corrigidos mês a mês. Os meses depois da quitação continuam visíveis." },
      { title: "Quitação antecipada", description: "A parcela em que o saldo corrigido chega a zero e quantas parcelas foram eliminadas." }
    ],
    actions: [
      { title: "Aportes Manuais", description: "Configura recorrência e eventos avulsos. O rótulo muda para Manuais Ativos quando há valores." },
      { title: "Configurar FGTS", description: "Configura os eventos de FGTS a cada 24 meses. O rótulo muda para FGTS Ativo." },
      { title: "Limpar Aportes Manuais, Limpar FGTS ou Limpar Tudo", description: "Remove só o grupo escolhido ou todos os aportes." },
      { title: "Gerar PDF", description: "Relatório com parâmetros, impacto, gráfico e parcelas principais." },
      { title: "Limpar simulação", description: "Volta aos valores padrão e remove os aportes salvos." }
    ],
    cautions: [
      "Aportes acima do saldo necessário ou depois da quitação não são usados.",
      "O último aporte pode ser aplicado em parte para não deixar saldo negativo.",
      "A projeção pode variar do contrato real por seguros, encargos, indexadores e atualização do saldo."
    ],
    commonMistakes: [
      "Informar o valor do imóvel no lugar do valor financiado.",
      "Digitar a taxa mensal no campo da taxa anual efetiva.",
      "Somar de novo os aportes ao total corrigido: eles já estão nas parcelas simuladas.",
      "Ignorar o aviso de aportes não usados depois da quitação."
    ]
  },
  {
    id: "financing-simulation",
    anchor: "simulacao-financiamento",
    title: "Simulação de Financiamento",
    shortDescription: "Estime taxa, parcelas, LTV e comprometimento de renda da operação.",
    destination: "simulation",
    keywords: ["simulação", "financiamento", "banco", "taxa", "parcela", "LTV", "renda", "entrada", "FGTS", "MCMV", "SBPE"],
    purpose: "A Simulação de Financiamento gera uma estimativa inicial da operação com os dados informados e as regras comerciais configuradas no Hub.",
    whenToUse: [
      "Para estimar taxa e parcelas antes da análise bancária.",
      "Para verificar LTV e comprometimento aproximado da renda.",
      "Para comparar o sistema escolhido com o sistema que o banco permite.",
      "Para enviar os parâmetros à Planilha de Amortização."
    ],
    requiredInformation: [
      { name: "Dados do cliente", description: "Nome ou processo, data de nascimento do proponente mais velho e estado civil.", required: true, example: "Cliente Exemplo, 10/05/1985, casado(a)" },
      { name: "Dados da operação", description: "Tipo de financiamento, tipo de operação, UF, valor do imóvel, valor do financiamento e renda bruta familiar.", required: true, example: "Residencial, imóvel usado, SP" },
      { name: "Banco e sistema", description: "Banco pretendido, SAC ou PRICE e prazo em anos, até 35 anos.", required: true, example: "CAIXA, SAC, 30 anos" },
      { name: "Entrada e FGTS", description: "Informe se haverá FGTS e recurso próprio. Os valores só contam quando a resposta for Sim.", example: "FGTS de R$ 30.000,00" }
    ],
    steps: [
      { id: "simulation-1", title: "Preencha o cliente", description: "Informe nome, data de nascimento e estado civil." },
      { id: "simulation-2", title: "Descreva a operação", description: "Informe imóvel, financiamento, renda, entrada e FGTS." },
      { id: "simulation-3", title: "Escolha banco e sistema", description: "Defina banco, SAC ou PRICE e prazo em anos." },
      { id: "simulation-4", title: "Calcule e confira", description: "Clique em Calcular Simulação e revise alertas, taxa, parcelas, LTV e comprometimento." },
      { id: "simulation-5", title: "Continue na amortização", description: "Enviar para Amortização preenche a planilha com nome, financiamento, prazo, taxa e sistema aplicado." }
    ],
    results: [
      { title: "Banco, produto e taxa", description: "A condição de referência escolhida pelo motor de taxas e as observações aplicáveis." },
      { title: "Sistema escolhido e aplicado", description: "Mostra quando o sistema foi ajustado ao que o banco permite." },
      { title: "Primeira e última parcela", description: "No SAC, a parcela cai ao longo do contrato. No PRICE, fica aproximadamente constante." },
      { title: "LTV", description: "Valor financiado sobre o valor do imóvel. Gera alerta acima da referência." },
      { title: "Comprometimento de renda", description: "Primeira parcela sobre a renda bruta familiar." },
      { title: "Resumo da simulação", description: "Principais dados, ajustes e avisos em texto formatado." }
    ],
    actions: [
      { title: "Calcular Simulação", description: "Valida os campos e gera o resultado." },
      { title: "Limpar", description: "Restaura o formulário e remove o resultado." },
      { title: "Enviar para Amortização", description: "Transfere os parâmetros para a Planilha de Amortização, com confirmação quando ela já tem dados." }
    ],
    cautions: [
      "A simulação não representa aprovação de crédito e usa taxas de referência configuradas.",
      "As condições finais dependem do banco, do perfil, dos documentos e da avaliação do imóvel.",
      "Valores positivos menores que R$ 1.000,00 são lidos em milhares, e o resultado avisa essa correção."
    ],
    commonMistakes: [
      "Interpretar o resultado como aprovação bancária.",
      "Informar renda líquida no campo de renda bruta familiar.",
      "Não perceber o ajuste automático do sistema de amortização permitido pelo banco.",
      "Enviar para a amortização sem conferir valor financiado, prazo e taxa aplicada."
    ]
  },
  {
    id: "pro-soluto",
    anchor: "pro-soluto",
    title: "Cálculo de Pró-Soluto",
    shortDescription: "Apure quanto falta para o vendedor receber todo o valor acordado.",
    destination: "pro-soluto",
    keywords: ["pró-soluto", "pro soluto", "CCV", "vendedor", "avaliação", "limite financiável", "crédito aprovado", "FGTS", "entrada", "relatório"],
    purpose: "O pró-soluto é o valor que ainda precisa ser pago com recursos próprios para o vendedor receber todo o valor acordado na compra e venda. A avaliação do imóvel serve só para calcular o limite de financiamento.",
    whenToUse: [
      "Para conferir se financiamento, FGTS e entrada já paga cobrem o valor do vendedor.",
      "Para estimar o valor descoberto quando o crédito ainda não foi aprovado.",
      "Para identificar recursos excedentes.",
      "Para importar os valores já preenchidos na Simulação de Financiamento."
    ],
    requiredInformation: [
      { name: "Nome do cliente ou processo", description: "Identificação opcional usada no resumo e no relatório.", example: "Processo Silva" },
      { name: "Valor que o vendedor precisa receber (CCV)", description: "Valor total acordado com o vendedor.", required: true, example: "R$ 270.000,00" },
      { name: "Valor de avaliação do imóvel", description: "Base usada só para calcular o limite de financiamento.", required: true, example: "R$ 250.000,00" },
      { name: "Percentual máximo financiável", description: "Quanto da avaliação pode ser financiado na operação.", required: true, example: "80,00%" },
      { name: "Crédito aprovado", description: "Valor aprovado pelo banco. Se ainda não houver aprovação, marque a opção correspondente.", example: "R$ 200.000,00" },
      { name: "FGTS utilizado", description: "Valor de FGTS aplicado na compra.", example: "R$ 28.000,00" },
      { name: "Entrada já paga", description: "Sinal ou parcelas já entregues ao vendedor.", example: "R$ 10.000,00" }
    ],
    steps: [
      { id: "pro-soluto-1", title: "Informe o valor do vendedor", description: "Preencha o CCV e a avaliação do imóvel." },
      { id: "pro-soluto-2", title: "Defina o limite", description: "Informe o percentual máximo financiável e o crédito aprovado." },
      { id: "pro-soluto-3", title: "Inclua os recursos aplicados", description: "Preencha o FGTS utilizado e a entrada já paga ao vendedor." },
      { id: "pro-soluto-4", title: "Revise a composição", description: "Confira limite, financiamento considerado, total de recursos e pró-soluto." },
      { id: "pro-soluto-5", title: "Registre a análise", description: "Copie o resumo ou gere o relatório." }
    ],
    results: [
      { title: "Limite pela avaliação", description: "Percentual máximo financiável aplicado sobre a avaliação." },
      { title: "Financiamento considerado", description: "O menor entre o crédito aprovado e o limite. Sem aprovação, o limite aparece como estimativa." },
      { title: "Total de recursos disponíveis", description: "Financiamento considerado, FGTS utilizado e entrada já paga." },
      { title: "Pró-soluto apurado", description: "O que falta entre o CCV e o total de recursos, com o percentual descoberto." },
      { title: "Recursos excedentes", description: "O que passa do necessário aparece à parte, e o pró-soluto fica em zero." }
    ],
    actions: [
      { title: "Importar Simulação", description: "Traz CCV, crédito, FGTS e entrada da Simulação de Financiamento. Avaliação e percentual não vêm." },
      { title: "Copiar Resumo", description: "Copia o resultado completo quando os dados são válidos." },
      { title: "Gerar Relatório", description: "PDF com a composição e os alertas." },
      { title: "Limpar Cálculo", description: "Apaga os dados deste cálculo, com confirmação." }
    ],
    cautions: [
      "Financiamento estimado é referência e não valor aprovado pelo banco.",
      "A avaliação limita o financiamento, mas não muda o valor que o vendedor precisa receber.",
      "O crédito considerado nunca passa do limite calculado pela avaliação."
    ],
    commonMistakes: [
      "Usar o menor valor entre CCV e avaliação como valor do vendedor.",
      "Tratar o limite financiável como financiamento aprovado.",
      "Informar como entrada um valor que ainda não foi pago ao vendedor.",
      "Importar a simulação sem perceber que ela substitui os valores atuais."
    ]
  },
  {
    id: "registration",
    anchor: "registro",
    title: "Registro",
    shortDescription: "Simule o ITBI por município e controle o balancete cartorial de cada processo.",
    destination: "registration",
    keywords: [
      "registro",
      "ITBI",
      "imposto",
      "cartório",
      "custas",
      "balancete",
      "assessoria",
      "recebimento",
      "São Bernardo",
      "SBC",
      "Diadema",
      "São Paulo",
      "valor venal de referência",
      "VVR",
      "Santo André",
      "Guarulhos",
      "Mauá",
      "alíquota",
      "dedução",
      "em desenvolvimento"
    ],
    purpose: "O Registro tem duas ferramentas. A Simulação de ITBI estima o imposto pela regra simplificada de cada município disponível. O Balancete Cartorial controla, por processo, o que o cliente pagou, as custas de ITBI e cartório, a assessoria a receber e o lucro previsto.",
    whenToUse: [
      "Para estimar o ITBI de uma operação em São Bernardo do Campo, Diadema ou São Paulo.",
      "Para conferir a alíquota, a base e a dedução usadas no cálculo.",
      "Para registrar recebimentos do cliente e pagamentos de ITBI e custas de um processo.",
      "Para ver o saldo de cada processo e o relatório do período."
    ],
    requiredInformation: [
      { name: "Cidade", description: "Município do imóvel. Cidades em desenvolvimento podem ser escolhidas, mas não calculam.", required: true, example: "São Bernardo do Campo" },
      { name: "Valor de compra e venda", description: "Valor declarado na operação.", required: true, example: "R$ 230.000,00" },
      { name: "Dados de São Paulo", description: "Modalidade, valor venal de referência, valor financiado e as perguntas de possível isenção para primeiro imóvel.", example: "Financiamento pelo SFH" },
      { name: "Processo do balancete", description: "Cliente, modalidade e forma de cobrança, criados em Novo processo.", example: "Pagamento total" }
    ],
    steps: [
      { id: "registration-1", title: "Escolha a cidade", description: "Em Simulação de ITBI, selecione o município do imóvel e confira se ele está disponível." },
      { id: "registration-2", title: "Informe o valor e calcule", description: "Preencha o valor de compra e venda e clique em Calcular." },
      { id: "registration-3", title: "Confira o resultado", description: "Revise faixa, alíquota, valor pela alíquota, dedução e ITBI estimado." },
      { id: "registration-4", title: "Abra o balancete", description: "Em Balancete Cartorial, veja cada processo com o que falta receber e o lucro previsto." },
      { id: "registration-5", title: "Registre o recebimento", description: "Em Registrar recebimento, separe o que é assessoria e o que é para custas." }
    ],
    results: [
      { title: "Cidades disponíveis", description: "São Bernardo do Campo, Diadema e São Paulo calculam. Santo André, Guarulhos e Mauá estão em desenvolvimento." },
      { title: "São Bernardo do Campo", description: "Para valores acima de R$ 200.000,00: 2,5% sobre o valor, menos a dedução fixa de R$ 2.250,00. Para R$ 230.000,00, o ITBI estimado é R$ 3.500,00. Até R$ 200.000,00 a ferramenta não estima e pede conferência manual." },
      { title: "Diadema", description: "A alíquota sai da faixa e vale sobre todo o valor: até R$ 50.000,00, 0,5%; até R$ 100.000,00, 1%; até R$ 150.000,00, 1,5%; acima disso, 2,5%. As reduções equivalentes são só explicativas e não se aplicam de novo." },
      { title: "São Paulo", description: "Regra de 2026: a base é o maior valor entre a transação e o valor venal de referência. Em operações financiadas dentro dos limites de 2026, a alíquota de 0,5% vale sobre a parte financiada e 3% sobre o restante. As perguntas indicam se pode haver isenção para primeiro imóvel." },
      { title: "Resumo do processo", description: "A receber, custas descontadas da assessoria, lucro previsto, saldo e custas a pagar, valor pago a mais pela GoodCredit e valor a devolver ao cliente." },
      { title: "Relatório", description: "Saldo, entradas, saídas, assessoria recebida, ITBI e custas pagos e processos com divergência no período." }
    ],
    actions: [
      { title: "Calcular", description: "Aplica a regra da cidade escolhida." },
      { title: "Limpar simulação", description: "Remove valor e resultado e mantém a cidade." },
      { title: "Novo processo", description: "Cria um processo no balancete." },
      { title: "Registrar recebimento", description: "Lança um pagamento do cliente, separando assessoria e custas." },
      { title: "Registrar entrada ou saída", description: "Lança movimentações do caixa do processo, como o pagamento do ITBI ou das custas." },
      { title: "Finalizar processo", description: "Fecha o processo. Depois disso, só aceita alterações se for reaberto." },
      { title: "Baixar CSV ou PDF", description: "Exporta o relatório do período." }
    ],
    cautions: [
      "A simulação de ITBI é simplificada e não substitui a guia oficial do município.",
      "As regras municipais podem mudar, e a base reconhecida pelo município pode ser diferente.",
      "Cidades em desenvolvimento não calculam.",
      "No balancete, excluir um cliente não pode ser desfeito."
    ],
    commonMistakes: [
      "Informar o valor do financiamento no lugar do valor de compra e venda.",
      "Esperar resultado de São Bernardo do Campo para valor até R$ 200.000,00.",
      "Aplicar de novo a redução explicativa de Diadema.",
      "Registrar o recebimento inteiro como assessoria quando parte dele é para pagar ITBI e cartório."
    ],
    instructionHighlights: [
      "Cidades que calculam: São Bernardo do Campo, Diadema e São Paulo.",
      "Cidades em desenvolvimento: Santo André, Guarulhos e Mauá; elas não calculam.",
      "O Balancete Cartorial separa assessoria e custas em cada recebimento."
    ]
  },
  {
    id: "income-analysis",
    anchor: "analise-perfil",
    title: "Análise de Perfil",
    shortDescription: "Leia extratos, carteira de trabalho, imposto de renda e FGTS para montar o perfil do cliente.",
    destination: "income-analysis",
    keywords: ["análise de perfil", "renda", "documentos", "extrato", "carteira de trabalho", "CTPS", "imposto de renda", "IRPF", "FGTS", "PDF", "CSV", "Excel", "OCR", "conciliação", "pagador", "vínculo"],
    purpose: "A Análise de Perfil lê quatro tipos de documento no navegador: extratos bancários, carteira de trabalho, declaração de imposto de renda e extrato do FGTS. Cada um gera indicadores e um relatório em PDF.",
    whenToUse: [
      "Para conferir a renda de um ou vários extratos bancários.",
      "Para ver vínculos, cargos e salários na carteira de trabalho.",
      "Para conferir rendimentos, patrimônio e ajuste anual na declaração de IRPF.",
      "Para ver depósitos, saques e saldo no extrato do FGTS."
    ],
    requiredInformation: [
      { name: "Documento", description: "Extratos em PDF, CSV, XLSX ou XLS de até 30 MB cada. Carteira de trabalho, IRPF e FGTS em PDF.", required: true, example: "extrato-abril.pdf" },
      { name: "Nome do cliente", description: "Usado no relatório. Opcional.", example: "Cliente Exemplo" },
      { name: "Pessoas relacionadas", description: "Nomes e relações confirmadas, para classificar transferências nos extratos.", example: "Maria, cônjuge" }
    ],
    steps: [
      { id: "income-1", title: "Escolha o documento", description: "Extratos bancários, carteira de trabalho, imposto de renda ou FGTS." },
      { id: "income-2", title: "Envie os arquivos", description: "Arraste ou selecione. A leitura acontece no navegador, com OCR só quando o PDF precisa." },
      { id: "income-3", title: "Revise as movimentações", description: "Nos extratos, confira pendências, duplicidades e classificações sugeridas." },
      { id: "income-4", title: "Confira os indicadores", description: "Renda confirmada, pendências, estabilidade, concentração por pagador e conciliação." },
      { id: "income-5", title: "Baixe o relatório", description: "Baixe o PDF ou envie a renda confirmada para a Simulação de Financiamento." }
    ],
    results: [
      { title: "Extratos: renda confirmada", description: "Média mensal das entradas confirmadas como renda, separada da renda potencial e dos valores pendentes." },
      { title: "Extratos: estabilidade e concentração", description: "Consistência dos valores entre os meses e participação dos principais pagadores." },
      { title: "Extratos: conciliação", description: "Compara os totais lidos com os totais do extrato, quando o formato traz essa referência." },
      { title: "Carteira de trabalho", description: "Vínculos atuais e encerrados, cargos, histórico salarial, férias, eventos relevantes e alertas de leitura." },
      { title: "Imposto de renda", description: "Rendimentos tributáveis anuais, média mensal do titular, patrimônio e ajuste anual." },
      { title: "FGTS", description: "Total de depósitos, depósitos em atraso, saldo do último lançamento e valor para fins rescisórios, por conta." }
    ],
    actions: [
      { title: "Revisar movimentações", description: "Ajusta classificações, motivos e pendências dos extratos." },
      { title: "Baixar relatório em PDF", description: "Baixa o relatório do documento analisado." },
      { title: "Enviar renda para Simulação", description: "Preenche a renda bruta familiar na Simulação de Financiamento quando há renda confirmada." },
      { title: "Nova análise", description: "Limpa arquivos e resultados para começar outro documento." }
    ],
    cautions: [
      "Nem toda entrada bancária é renda: transferências próprias, reembolsos, estornos e duplicidades podem ficar de fora.",
      "Entradas pendentes não contam como renda confirmada antes da revisão.",
      "Confira a qualidade da leitura antes de usar um resultado de documento escaneado.",
      "Os arquivos são lidos no navegador e não ficam guardados pela plataforma."
    ],
    commonMistakes: [
      "Confirmar todas as entradas como renda sem revisar a origem.",
      "Considerar transferência entre contas próprias como receita.",
      "Ignorar meses incompletos, pendências ou divergências de conciliação.",
      "Usar a média do imposto de renda sem conferir se a declaração é do ano certo."
    ]
  },
  {
    id: "document-checklist",
    anchor: "checklist-documental",
    title: "Checklist Documental",
    shortDescription: "Gere a lista de documentos por perfil e marque o que já foi recebido.",
    destination: "checklist",
    keywords: ["checklist", "documentos", "comprador", "vendedor", "CLT", "autônomo", "pessoa jurídica", "FGTS", "procurador", "matrícula", "PDF", "WhatsApp"],
    purpose: "O Checklist Documental monta a lista de documentos, os alertas e as regras de envio conforme o participante e o perfil.",
    whenToUse: [
      "Para orientar um comprador empregado CLT ou profissional autônomo.",
      "Para conferir os documentos de um vendedor pessoa jurídica.",
      "Para incluir os requisitos de FGTS, procurador ou matrícula atualizada.",
      "Para enviar a lista por mensagem ou em PDF."
    ],
    requiredInformation: [
      { name: "Cliente ou processo", description: "Identificação opcional, mostrada no checklist e nas saídas.", example: "Processo 2026-01" },
      { name: "Participante", description: "Comprador ou vendedor.", required: true, example: "Comprador" },
      { name: "Tipo de pessoa", description: "Pessoa física ou jurídica, compatível com o perfil.", required: true, example: "Pessoa física" },
      { name: "Perfil", description: "Empregado CLT ou profissional autônomo para comprador; pessoa jurídica para vendedor.", required: true, example: "Empregado CLT" },
      { name: "Operação", description: "Banco, tipo de operação, uso de FGTS, procurador e matrícula atualizada.", example: "CAIXA, usa FGTS, imóvel usado" }
    ],
    steps: [
      { id: "checklist-1", title: "Defina o participante", description: "Escolha participante, tipo de pessoa e perfil." },
      { id: "checklist-2", title: "Ajuste a operação", description: "Informe banco, FGTS, tipo de operação, procurador e matrícula." },
      { id: "checklist-3", title: "Gere o checklist", description: "Clique em Gerar checklist para ver documentos, alertas e regras de envio." },
      { id: "checklist-4", title: "Marque o que recebeu", description: "Cada documento marcado conta no total da categoria. As marcações ficam salvas no navegador." },
      { id: "checklist-5", title: "Compartilhe", description: "Copie a mensagem pronta ou gere o PDF." }
    ],
    results: [
      { title: "Categorias de documentos", description: "Os itens do perfil, agrupados, com quantos já foram recebidos." },
      { title: "Atenção", description: "Regras de holerite, FGTS, matrícula, conta da empresa ou procuração, conforme o caso." },
      { title: "Envio", description: "Formato PDF e prazo recomendado para enviar a documentação." }
    ],
    actions: [
      { title: "Gerar checklist", description: "Valida o perfil e monta o resultado." },
      { title: "Copiar mensagem", description: "Copia uma mensagem para WhatsApp com documentos e alertas." },
      { title: "Gerar PDF", description: "Baixa o checklist do perfil em PDF." },
      { title: "Limpar", description: "Remove seleções, resultado e marcações salvas." }
    ],
    cautions: [
      "O checklist muda conforme o perfil e a operação informados.",
      "A lista não substitui a conferência do analista, e o banco pode pedir outros documentos."
    ],
    commonMistakes: [
      "Escolher perfil de comprador para um vendedor, ou pessoa jurídica para comprador.",
      "Deixar FGTS, procurador ou matrícula como Não quando a condição existe.",
      "Tratar os documentos marcados como validação do banco."
    ]
  },
  {
    id: "compliance-checklist",
    anchor: "checklist-conformidade",
    title: "Checklist de Conformidade",
    shortDescription: "Registre as conferências internas de cada processo antes de seguir para o banco.",
    destination: "compliance-checklist",
    keywords: ["conformidade", "compliance", "conferência", "SIOPI", "DAMP", "PF3", "IQ", "matrícula", "laudo", "pendência", "observação", "PDF", "duplicar", "arquivar"],
    purpose: "O Checklist de Conformidade registra as 21 verificações internas de um processo, como matrícula, laudo, SIOPI, DAMP e renda. Cada checklist fica no histórico central da GoodCredit, com responsável, progresso e observações.",
    whenToUse: [
      "Antes de enviar um processo ao banco, para conferir cada ponto da lista.",
      "Para registrar uma pendência com a explicação do que falta.",
      "Para acompanhar os checklists em andamento, com pendências ou concluídos.",
      "Para começar a conferência de um processo parecido a partir de uma cópia."
    ],
    requiredInformation: [
      { name: "Nome do cliente", description: "Nome completo de quem está sendo conferido.", required: true, example: "Maria Silva" },
      { name: "Número ou referência do processo", description: "Opcional, ajuda a achar o checklist depois.", example: "2026-0142" },
      { name: "Responsável e data da conferência", description: "Quem conferiu e quando.", example: "18/12/2026" }
    ],
    steps: [
      { id: "compliance-1", title: "Crie o checklist", description: "Em Novo checklist, informe o cliente, o processo, o responsável e a data." },
      { id: "compliance-2", title: "Marque cada verificação", description: "Use o quadrado para alternar entre Pendente e Conforme, ou escolha o status." },
      { id: "compliance-3", title: "Explique as pendências", description: "Em Com pendência, adicione uma observação dizendo o que falta." },
      { id: "compliance-4", title: "Acompanhe o progresso", description: "O resumo conta conformes, pendências e itens que não se aplicam." }
    ],
    results: [
      { title: "Status de cada verificação", description: "Pendente, Conforme, Com pendência ou Não se aplica." },
      { title: "Progresso", description: "Quantas verificações já foram resolvidas em relação ao total." },
      { title: "Lista de checklists", description: "Ativos, em andamento, com pendências, concluídos e arquivados, com responsável, progresso e última atualização." }
    ],
    actions: [
      { title: "Novo checklist", description: "Começa a conferência de um processo." },
      { title: "Marcar todos como conformes", description: "Marca todas as verificações como Conforme, inclusive as com pendência, depois de confirmar." },
      { title: "PDF", description: "Baixa o checklist com status e observações." },
      { title: "Duplicar", description: "Cria uma cópia só com a identificação ou também com status e observações." },
      { title: "Arquivar e Restaurar", description: "Tira o checklist da lista de ativos sem apagar, e traz de volta." },
      { title: "Limpar checklist", description: "Limpa só as verificações ou começa um checklist novo." }
    ],
    cautions: [
      "Os dados são salvos no histórico central da GoodCredit.",
      "Uma verificação Com pendência sem observação fica destacada até ser explicada.",
      "Marcar todos como conformes não substitui a conferência de cada item."
    ],
    commonMistakes: [
      "Marcar Conforme sem ter conferido o documento.",
      "Deixar uma pendência sem observação.",
      "Duplicar com status e observações para um processo diferente e esquecer de revisar."
    ]
  },
  {
    id: "fgts",
    anchor: "uso-fgts",
    title: "Uso de FGTS",
    shortDescription: "Verifique condições, compare renda e planeje o uso do FGTS.",
    destination: "fgts",
    keywords: ["FGTS", "elegibilidade", "holerite", "Caixa Aqui", "competência", "amortização", "24 meses", "prestações", "80%", "WhatsApp", "relatório"],
    purpose: "O Uso de FGTS reúne uma verificação inicial, a comparação de renda, o planejamento de amortizações, a simulação de parte das prestações e o checklist de documentos.",
    whenToUse: [
      "Para orientar sobre as condições de uso do FGTS.",
      "Para comparar o holerite com a renda estimada pelo depósito mensal do FGTS.",
      "Para planejar amortizações a cada 24 meses.",
      "Para estimar quanto do FGTS cobre parte das prestações."
    ],
    requiredInformation: [
      { name: "Verificação inicial", description: "Modalidade e respostas sobre tempo de FGTS, financiamento ativo, imóveis, localização, quitação e enquadramento." },
      { name: "Comparação de renda", description: "Competência, valor bruto do holerite, depósito mensal, tipo de vínculo e percentual de recolhimento.", example: "04/2026, R$ 4.800,00 e R$ 400,00" },
      { name: "Planejamento de amortização", description: "Datas, saldo atual, depósito mensal, primeiro aporte e como definir os valores." },
      { name: "Parte das prestações", description: "Valor e quantidade de prestações, cobertura desejada e saldo disponível." }
    ],
    steps: [
      { id: "fgts-1", title: "Compare as rendas", description: "Informe holerite e depósito de FGTS da mesma competência e o tipo de vínculo." },
      { id: "fgts-2", title: "Leia a recomendação", description: "O Hub compara os dois valores e indica a opção a escolher no Caixa Aqui." },
      { id: "fgts-3", title: "Planeje as amortizações", description: "Defina saldo, depósito e primeiro aporte. Os eventos se repetem a cada 24 meses." },
      { id: "fgts-4", title: "Envie para a planilha", description: "Enviar para Planilha de Amortização leva os eventos ativos para lá." }
    ],
    results: [
      { title: "Verificação inicial", description: "Orientação, necessidade de confirmação ou possível impedimento, sem declarar elegibilidade definitiva." },
      { title: "Comparação de renda", description: "Holerite, depósito, percentual, renda estimada, maior valor, competência e status." },
      { title: "Opção no Caixa Aqui", description: "Escolha a opção do maior valor entre a renda estimada pelo FGTS e o valor bruto do holerite." },
      { title: "Cronograma de amortização", description: "Eventos a cada 24 meses, saldo disponível, valor a usar e saldo restante." },
      { title: "Parte das prestações", description: "Cobertura pedida, uso do FGTS, complemento mensal do cliente e suficiência do saldo, até 80%." }
    ],
    actions: [
      { title: "Copiar Resumo", description: "Copia a orientação, com a comparação de renda e os alertas." },
      { title: "Gerar Relatório de FGTS", description: "Relatório com as informações e os resultados do módulo." },
      { title: "Enviar para Planilha de Amortização", description: "Envia só os eventos ativos de amortização. A parte das prestações não vai como redução do saldo." },
      { title: "Limpar Análise", description: "Remove a análise e o checklist de documentos salvos no navegador." }
    ],
    cautions: [
      "Holerite e depósito precisam ser da mesma competência. Se não forem, não há recomendação.",
      "Depósitos atípicos, de férias, 13º, ajuste retroativo ou recolhimento acumulado exigem revisão.",
      "O uso efetivo do FGTS depende das regras vigentes e da validação do agente financeiro."
    ],
    commonMistakes: [
      "Comparar holerite e FGTS de competências diferentes.",
      "Usar um depósito atípico como recolhimento mensal regular.",
      "Mudar mentalmente o intervalo: o planejamento usa 24 meses fixos.",
      "Confundir pagamento de parte das prestações com amortização do saldo."
    ]
  },
  {
    id: "faq",
    anchor: "faq-atendimento",
    title: "FAQ de Atendimento",
    shortDescription: "Consulte as 50 perguntas e respostas internas por busca, categoria ou número.",
    destination: "faq",
    keywords: ["FAQ", "atendimento", "perguntas", "respostas", "pesquisa", "categorias", "copiar resposta", "copiar link"],
    purpose: "O FAQ de Atendimento reúne as 50 perguntas e respostas do material interno revisado da GoodCredit.",
    whenToUse: [
      "Durante o atendimento, para achar uma orientação por assunto ou palavra.",
      "Para consultar perguntas de crédito, FGTS, renda, engenharia, construção ou documentação.",
      "Para copiar uma resposta ou o link de uma pergunta."
    ],
    requiredInformation: [
      { name: "Termo de pesquisa", description: "Palavra, assunto ou número da pergunta. A busca ignora acentos e maiúsculas.", example: "renda informal" },
      { name: "Categoria", description: "Filtro opcional.", example: "FGTS e imóveis" }
    ],
    steps: [
      { id: "faq-1", title: "Pesquise ou filtre", description: "Digite no campo de pesquisa ou escolha uma categoria." },
      { id: "faq-2", title: "Abra a pergunta", description: "Clique na pergunta para ver a resposta. Várias podem ficar abertas." },
      { id: "faq-3", title: "Copie a resposta", description: "Use Copiar resposta ou Copiar link dentro da pergunta aberta." }
    ],
    results: [
      { title: "Quantidade de resultados", description: "Quantas perguntas batem com a pesquisa e a categoria." },
      { title: "Resposta", description: "O conteúdo revisado, com listas e links do material." },
      { title: "Link da pergunta", description: "Abre direto a pergunta, com o número dela visível." }
    ],
    actions: [
      { title: "Abrir todas ou Fechar todas", description: "Expande ou recolhe as perguntas do resultado." },
      { title: "Copiar resposta", description: "Copia a pergunta e a resposta." },
      { title: "Copiar link", description: "Copia o endereço da pergunta." },
      { title: "Limpar pesquisa", description: "Volta a mostrar todas as perguntas." }
    ],
    cautions: [
      "As respostas orientam e dependem do perfil, da modalidade, dos documentos, das regras vigentes e da validação do banco.",
      "O FAQ é consulta e não substitui a análise do processo."
    ],
    commonMistakes: [
      "Tratar uma resposta geral como garantia para um caso específico.",
      "Pesquisar uma frase longa em vez dos termos principais.",
      "Enviar uma resposta sem considerar os alertas e o contexto da operação."
    ]
  }
];
