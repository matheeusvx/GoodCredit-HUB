/**
 * Fonte única do módulo Fluxograma: mapa, busca, painel e lista móvel leem daqui.
 * Conteúdo aprovado para consulta e treinamento (plano v1.0, decisões D1 a D13).
 * Nenhum dado de cliente, arquivo de estudo ou integração é usado por este módulo.
 */
import type {
  AgentBadge,
  AgentInfo,
  AgentId,
  AgentTask,
  ChecklistGroup,
  FlowEdge,
  FlowNode,
  FlowPhase,
  FlowText,
  PropertyType
} from "./fluxogramaTypes";

/** Instrução exclusiva da CAIXA, com alternativa genérica opcional para outros bancos. */
function caixa(text: string, outros?: string): FlowText {
  return outros ? { text, caixa: true, outros } : { text, caixa: true };
}

export const FLOW_PHASES: FlowPhase[] = [
  {
    id: "entrada-credito",
    order: 1,
    title: "Entrada e crédito",
    summary: "Recepção do cliente PF, montagem da pasta, simulação e análise de crédito."
  },
  {
    id: "assessoria-engenharia",
    order: 2,
    title: "Assessoria e engenharia",
    summary: "CCV, assessoria paga, conferência do vendedor e do imóvel, vistoria e laudo."
  },
  {
    id: "fgts-juridico",
    order: 3,
    title: "FGTS e jurídico",
    summary: "Resgate do FGTS e proposta em paralelo, formulários, conformidade e parecer."
  },
  {
    id: "contrato-cartorio",
    order: 4,
    title: "Contrato e cartório",
    summary: "Contrato, assinaturas, ITBI, protocolo e registro concluído."
  }
];

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  usado: "Usado",
  novo: "Novo",
  construcao: "Em construção",
  empreendimento: "Empreendimento"
};

/* ---------- Checklists por perfil (somente pessoa física) ---------- */

export const BUYER_CHECKLIST: ChecklistGroup = {
  id: "comprador",
  title: "Comprador PF",
  items: [
    { id: "registrato", text: "Registrato", required: true, hint: "Todos os clientes apresentam, mesmo sem restrição." },
    { id: "identificacao", text: "Documento de identificação e estado civil" },
    { id: "conjuge", text: "Documento do cônjuge, quando houver" },
    { id: "endereco", text: "Comprovante de endereço e contatos" },
    { id: "renda", text: "Comprovantes de renda" },
    { id: "extratos", text: "Três últimos extratos bancários" },
    { id: "ir", text: "IR com recibo e retificações, conforme o perfil" }
  ]
};

export const CLT_CHECKLIST: ChecklistGroup = {
  id: "renda-clt",
  title: "Renda CLT",
  items: [
    {
      id: "extrato-fgts",
      text: "Extrato do FGTS",
      required: true,
      hint: "Obrigatório mesmo sem saque e em qualquer modalidade. Serve à conferência de renda."
    },
    { id: "ctps", text: "CTPS Digital" },
    { id: "holerites", text: "Três últimos holerites" },
    { id: "empregador", text: "Empregador e competência dos depósitos conferidos" },
    {
      id: "extrato-inconsistente",
      text: "Extrato indisponível ou inconsistente: solicitar regularização e levar dúvidas ao crédito"
    }
  ]
};

export const AUTONOMO_CHECKLIST: ChecklistGroup = {
  id: "renda-autonomo",
  title: "Renda de autônomo PF",
  items: [
    { id: "renda-pf", text: "Renda da pessoa física conferida" },
    { id: "atividade", text: "Documentos pertinentes à atividade exercida" },
    { id: "mei", text: "Enquadramento como MEI, quando houver" }
  ]
};

export const PRODUCT_CHECKLIST: ChecklistGroup = {
  id: "produto",
  title: "Enquadramento MCMV ou SBPE",
  items: [
    { id: "enquadramento", text: "Dados de enquadramento do produto" },
    { id: "dependentes", text: "Dependentes e composição de renda" },
    { id: "documentacao-produto", text: "Documentação exigida pelo produto" },
    { id: "clt-prevalece", text: "Para CLT, o extrato do FGTS continua obrigatório" }
  ]
};

export const SELLER_CHECKLIST: ChecklistGroup = {
  id: "vendedor",
  title: "Vendedor PF",
  items: [
    { id: "identificacao", text: "Identificação e estado civil" },
    { id: "regime", text: "Regime de bens, pacto e registro, quando aplicáveis" },
    { id: "conjuge", text: "Dados do cônjuge" },
    { id: "contato", text: "Contato e endereço" },
    { id: "conta", text: "Conta para crédito do valor" }
  ]
};

export const SELLER_RESTRICTION_CHECKLIST: ChecklistGroup = {
  id: "vendedor-restricao",
  title: "Vendedor com restrição",
  items: [
    { id: "registrato-vendedor", text: "Registrato do vendedor", required: true },
    { id: "cenprot", text: "Consulta ao CENPROT, se houver protesto" },
    { id: "cadin", text: "Origem de apontamento no CADIN identificada" },
    { id: "regularizacao", text: "Evidência de regularização conferida" }
  ]
};

export const USED_PROPERTY_CHECKLIST: ChecklistGroup = {
  id: "imovel-usado",
  title: "Imóvel usado",
  items: [
    { id: "matricula", text: "Matrícula atualizada com inteiro teor" },
    { id: "iptu", text: "IPTU vigente ou certidão compatível" }
  ]
};

/** Lista única de imóvel novo, reutilizada sem alteração por em construção e empreendimento. */
export const NEW_PROPERTY_CHECKLIST: ChecklistGroup = {
  id: "imovel-novo",
  title: "Imóvel novo, em construção ou empreendimento",
  items: [
    { id: "matricula", text: "Matrícula" },
    { id: "iptu", text: "IPTU" },
    { id: "habite-se", text: "Habite-se ou certificado de conclusão de obra" },
    { id: "art-rrt", text: "ART/RRT de projeto e de execução" },
    { id: "responsavel-tecnico", text: "Identificação do responsável técnico" },
    { id: "complementar", text: "Documentação complementar conforme o produto" }
  ]
};

export const PROPERTY_CHECKLISTS: Record<PropertyType, ChecklistGroup> = {
  usado: USED_PROPERTY_CHECKLIST,
  novo: NEW_PROPERTY_CHECKLIST,
  construcao: NEW_PROPERTY_CHECKLIST,
  empreendimento: NEW_PROPERTY_CHECKLIST
};

/* ---------- Marcações que liberam o avanço no percurso guiado ---------- */

export const GATE_ASSESSORIA_PAGA = "assessoria-paga";
export const GATE_BOLETO_ENGENHARIA = "boleto-engenharia-compensado";

const ASSESSORIA_GATE: ChecklistGroup = {
  id: "gate-assessoria",
  title: "Liberação da engenharia",
  items: [
    {
      id: GATE_ASSESSORIA_PAGA,
      text: "Pagamento da assessoria confirmado",
      required: true,
      hint: "Sem esta confirmação o percurso guiado não avança para a engenharia."
    }
  ]
};

const BOLETO_GATE: ChecklistGroup = {
  id: "gate-boleto",
  title: "Taxa de engenharia",
  items: [
    {
      id: GATE_BOLETO_ENGENHARIA,
      text: "Boleto de engenharia compensado",
      required: true,
      hint: "Pagamento próprio, separado da assessoria."
    }
  ]
};

/* ---------- Blocos (47) ---------- */

export const FLOW_NODES: FlowNode[] = [
  // Fase 1 · Entrada e crédito
  {
    id: "A",
    code: "01",
    phase: "entrada-credito",
    kind: "etapa",
    title: "Receber cliente PF",
    objective: "Iniciar o atendimento do comprador pessoa física indicado pela imobiliária e identificar o banco.",
    actions: [
      "Receber o cliente da imobiliária e identificar o banco da operação.",
      caixa("Consultar CPF e CCA conforme o procedimento interno.", "Consultar o CPF conforme o procedimento interno."),
      "Solicitar o Registrato de todos os clientes, mesmo sem restrição aparente.",
      "Havendo protesto, consultar o CENPROT.",
      caixa("Havendo restrição interna na CAIXA, conferir o valor para regularização e acompanhar a resposta.")
    ],
    alerts: ["Atendimento exclusivo de pessoa física. Autônomo é um perfil de renda da pessoa física."],
    keywords: ["recepção", "primeiro contato", "início", "Registrato", "protesto"]
  },
  {
    id: "B",
    code: "02",
    phase: "entrada-credito",
    kind: "etapa",
    title: "Conferir cadastro, renda e simulação",
    objective: "Montar a pasta do cliente com cadastro, renda e simulação conferidos antes da análise.",
    actions: [
      "Conferir nome, CPF, nascimento, renda bruta, valor do imóvel, financiamento pretendido e entrada máxima.",
      "Conferir propriedade anterior, cidade, tipo de imóvel, FGTS, MEI, tempo de registro e residência.",
      "Tipo de imóvel: usado, novo, em construção ou empreendimento.",
      "Enviar a simulação ao cliente como estimativa, sem promessa de aprovação.",
      "Acompanhar diariamente a documentação pendente."
    ],
    conditions: [
      "Restrição ou documento pendente: orientar a regularização antes de seguir.",
      "Pasta completa: encaminhar para a análise de crédito."
    ],
    alerts: ["Perfil CLT: o extrato do FGTS é obrigatório mesmo sem saque."],
    checklists: ["comprador", "renda", "produto"],
    shortcuts: ["simulation", "income-analysis", "checklist"],
    keywords: ["simulação", "cadastro", "renda", "documentação", "pasta", "MCMV", "SBPE", "CLT", "autônomo"]
  },
  {
    id: "C",
    phase: "entrada-credito",
    kind: "etapa",
    title: "Orientar regularização",
    objective: "Orientar o cliente a regularizar a restrição ou a enviar o documento que falta.",
    actions: [
      "Explicar ao cliente o que falta e como regularizar.",
      "Para protesto, indicar a consulta ao CENPROT.",
      "Definir a próxima ação e a data de retorno."
    ],
    keywords: ["pendência", "restrição", "documento pendente"]
  },
  {
    id: "D",
    code: "03",
    phase: "entrada-credito",
    kind: "etapa",
    title: "Analisar crédito",
    objective: "Avaliar a capacidade do cliente e enviar a pasta para análise.",
    actions: [
      "Conferir fonte pagadora, competência e documentos de renda.",
      "Conferir alterações de IR e a consistência do cadastro.",
      caixa("Conferir o protocolo e a avaliação no SICAQ.", "Enviar a análise ao banco conforme o procedimento combinado.")
    ],
    conditions: ["Aprovado: comunicar e atualizar os sistemas.", "Reprovado: entender o motivo e verificar o interesse em reverter."],
    system: caixa("SICAQ"),
    keywords: ["análise de crédito", "aprovação", "reprovação"]
  },
  {
    id: "E",
    code: "04",
    phase: "entrada-credito",
    kind: "etapa",
    title: "Comunicar e atualizar sistemas",
    objective: "Informar a aprovação às partes e preparar o início da assessoria.",
    actions: [
      "Comunicar a aprovação ao cliente e à imobiliária.",
      "Atualizar Rauzee, planilha de acompanhamento e Apresenta.me.",
      "Aguardar o CCV assinado pelas partes."
    ],
    system: "Rauzee · Apresenta.me",
    keywords: ["aprovado", "aprovação", "CCV"]
  },
  {
    id: "F",
    code: "05",
    phase: "entrada-credito",
    kind: "decisao",
    title: "Quer reverter?",
    objective: "Entender o motivo da reprovação e verificar se o cliente quer tentar reverter.",
    actions: [
      "Entender o motivo e comunicar o resultado ao cliente e à imobiliária.",
      "Com interesse em reverter, devolver ao crédito para avaliar alternativas, como regularização ou segundo proponente.",
      "Sem interesse, seguir para distrato e encerrar."
    ],
    conditions: ["Sim: crédito avalia alternativas.", "Não: distrato e fim do processo."],
    alerts: [
      "O Registrato já foi solicitado na recepção. Não pedir pela primeira vez nesta etapa.",
      "Sem interesse em reverter, encerrar por distrato. Não encaminhar para nova análise."
    ],
    keywords: ["reprovado", "recusa", "reversão", "segundo proponente"]
  },
  {
    id: "CR",
    phase: "entrada-credito",
    kind: "etapa",
    title: "Crédito · avaliar possibilidades",
    objective: "Avaliar alternativas para destravar o processo, guardando a etapa de origem.",
    actions: [
      "Analisar o impedimento ou o motivo da reprovação.",
      "Indicar reanálise quando a pasta precisa ser refeita.",
      "Indicar alternativa viável para retomar a etapa de origem."
    ],
    alerts: ["Enquanto o crédito avalia, o processo permanece em análise."],
    keywords: ["voltar ao crédito", "retorno ao crédito", "reanálise", "alternativa"]
  },
  {
    id: "RET",
    phase: "entrada-credito",
    kind: "etapa",
    title: "Retomar a etapa de origem",
    objective: "Voltar exatamente ao ponto em que o impedimento surgiu.",
    actions: [
      "Retomar a etapa registrada como origem do retorno ao crédito.",
      "Conferir novamente os itens afetados pela alternativa adotada."
    ],
    conditions: [
      "Os exemplos no mapa levam à conferência do vendedor e do imóvel (08) e à conferência de pendências (21–22).",
      "No percurso guiado, a retomada segue a etapa de origem registrada."
    ],
    keywords: ["retomar", "origem", "retorno dinâmico"]
  },
  {
    id: "IMP",
    phase: "entrada-credito",
    kind: "etapa",
    title: "Impedimento geral",
    objective: "Encaminhar ao crédito um impedimento que não tem correção própria no fluxo.",
    actions: ["Registrar o impedimento e a etapa em que ele surgiu.", "Devolver ao crédito para avaliar possibilidades."],
    alerts: [
      "Pendências com correção prevista seguem primeiro a própria rota.",
      "As saídas de distrato têm prioridade e não voltam ao crédito."
    ],
    keywords: ["impedimento", "voltar ao crédito", "sem solução"]
  },
  {
    id: "DIS",
    phase: "assessoria-engenharia",
    kind: "fim",
    outcome: "distrato",
    title: "Distrato · fim do processo",
    objective: "Encerrar o processo por distrato.",
    actions: ["Comunicar o encerramento às partes.", "Registrar o motivo do distrato."],
    conditions: ["Reprovado sem interesse em reverter.", "Defesa de valor negada sem acordo entre as partes."],
    keywords: ["distrato", "encerramento", "cancelamento", "fim"]
  },

  // Fase 2 · Assessoria e engenharia
  {
    id: "G",
    code: "06",
    phase: "assessoria-engenharia",
    kind: "etapa",
    title: "CCV",
    objective: "Receber o contrato de compra e venda assinado e dar boas-vindas às partes.",
    actions: ["Receber o CCV assinado.", "Dar boas-vindas ao comprador e ao vendedor."],
    keywords: ["contrato de compra e venda", "boas-vindas"]
  },
  {
    id: "H",
    code: "07",
    phase: "assessoria-engenharia",
    kind: "etapa",
    title: "Contrato de assessoria",
    objective: "Formalizar a assessoria antes de iniciar a engenharia.",
    actions: [
      "Emitir o contrato de assessoria.",
      "Encaminhar para assinatura via GOV.BR.",
      "Aguardar o pagamento da assessoria."
    ],
    keywords: ["assessoria", "gov.br", "assinatura"]
  },
  {
    id: "I",
    code: "07.1",
    phase: "assessoria-engenharia",
    kind: "etapa",
    title: "Assessoria paga",
    objective: "Confirmar o pagamento da assessoria e liberar o início da engenharia.",
    actions: [
      "Conferir o pagamento da assessoria.",
      "Liberar o acesso à Rauzee ao comprador e ao vendedor.",
      "Iniciar a engenharia."
    ],
    alerts: ["O pagamento da assessoria é diferente da compensação do boleto de engenharia (09)."],
    checklists: [{ gate: ASSESSORIA_GATE }],
    system: "Rauzee",
    keywords: ["pagamento da assessoria", "liberar acesso"]
  },
  {
    id: "J",
    code: "08",
    phase: "assessoria-engenharia",
    kind: "etapa",
    title: "Conferir vendedor PF e imóvel",
    objective: "Conferir o vendedor pessoa física e a documentação do imóvel antes da engenharia.",
    actions: [
      "Conferir titularidade, endereço, averbações e restrições na matrícula.",
      "Conferir os documentos do vendedor pessoa física.",
      caixa("Cadastrar o vendedor no Caixa Aqui.")
    ],
    conditions: [
      "Vendedor com restrição: solicitar o Registrato do vendedor.",
      "Impedimento sem solução específica: devolver ao crédito.",
      "Dados conferidos: emitir o boleto de engenharia."
    ],
    checklists: ["vendedor", "vendedor-restricao", "imovel"],
    shortcuts: ["checklist"],
    keywords: ["matrícula", "vendedor", "imóvel", "averbação", "habite-se", "empreendimento", "em construção", "usado", "novo"]
  },
  {
    id: "JR",
    phase: "assessoria-engenharia",
    kind: "etapa",
    title: "Solicitar Registrato do vendedor",
    objective: "Esclarecer a restrição do vendedor antes de seguir.",
    actions: [
      "Solicitar o Registrato do vendedor.",
      "Havendo protesto, consultar o CENPROT.",
      "Identificar a origem de apontamento no CADIN e conferir a evidência de regularização."
    ],
    checklists: ["vendedor-restricao"],
    keywords: ["restrição do vendedor", "CADIN", "protesto"]
  },
  {
    id: "K",
    code: "09",
    phase: "assessoria-engenharia",
    kind: "etapa",
    title: "Emitir boleto de engenharia",
    objective: "Emitir a taxa de engenharia e acompanhar a compensação.",
    actions: ["Conferir o cadastro do imóvel.", "Emitir o boleto de engenharia.", "Acompanhar a compensação da taxa."],
    alerts: ["A compensação do boleto de engenharia é um pagamento próprio, separado da assessoria."],
    checklists: [{ gate: BOLETO_GATE }],
    keywords: ["taxa de engenharia", "boleto", "compensação"]
  },
  {
    id: "L",
    code: "10",
    phase: "assessoria-engenharia",
    kind: "etapa",
    title: caixa("Vincular taxa e abrir OS", "Solicitar a avaliação do imóvel"),
    objective: caixa("Vincular a taxa compensada e abrir a ordem de serviço da vistoria.", "Solicitar ao banco a avaliação do imóvel."),
    actions: [
      caixa("No SIOPI, verificar atividade, contato de vistoria, anexos e taxa autorizada.", "Solicitar a avaliação do imóvel ao banco."),
      caixa("Vincular a taxa existente, concluir a OS e acompanhar a demanda.", "Acompanhar a demanda de avaliação.")
    ],
    alerts: ["Não iniciar o resgate do FGTS nesta fase."],
    system: caixa("SIOPI"),
    keywords: ["ordem de serviço", "avaliação"]
  },
  {
    id: "M",
    code: "11",
    phase: "assessoria-engenharia",
    kind: "etapa",
    title: "Acompanhar laudo",
    objective: "Agendar a vistoria e conferir o laudo de engenharia.",
    actions: [
      "Agendar a vistoria com a imobiliária.",
      "Conferir identificação, modalidade, endereço e conclusão do laudo."
    ],
    alerts: [caixa("O prazo serve para consulta. Não calcular vencimento: o marco inicial não foi definido.")],
    deadline: caixa("Laudo · 5 dias úteis"),
    keywords: ["vistoria", "engenheiro", "avaliação", "laudo de engenharia"]
  },
  {
    id: "N",
    phase: "assessoria-engenharia",
    kind: "decisao",
    title: "Problema técnico?",
    objective: "Verificar se o laudo aponta problema técnico no imóvel.",
    conditions: ["Sim: contatar o vendedor para corrigir.", "Não: conferir se o valor de avaliação é suficiente."],
    alerts: ["Problema técnico não se confunde com defesa de valor."],
    keywords: ["problema técnico", "vistoria", "laudo"]
  },
  {
    id: "V",
    phase: "assessoria-engenharia",
    kind: "etapa",
    title: "Corrigir problemas no imóvel",
    objective: "Resolver com o vendedor o problema técnico apontado no laudo.",
    actions: ["Falar primeiro com o vendedor.", "Aguardar a conclusão dos ajustes no imóvel."],
    keywords: ["ajuste", "reparo", "problema técnico"]
  },
  {
    id: "W",
    phase: "assessoria-engenharia",
    kind: "etapa",
    title: caixa("Solicitar retorno do engenheiro no SIOPI", "Solicitar nova vistoria ao banco"),
    objective: "Pedir nova vistoria depois dos ajustes no imóvel.",
    actions: [
      caixa("Solicitar no SIOPI que o engenheiro retorne ao imóvel.", "Solicitar ao banco o retorno do avaliador ao imóvel."),
      "Conferir novamente o novo laudo."
    ],
    system: caixa("SIOPI"),
    keywords: ["nova vistoria", "retorno do engenheiro"]
  },
  {
    id: "O",
    code: "12",
    phase: "assessoria-engenharia",
    kind: "decisao",
    title: "Valor suficiente?",
    objective: "Comparar o valor de avaliação com o valor necessário para a operação.",
    conditions: ["Sim: laudo resolvido.", "Não: solicitar referências à imobiliária e abrir a defesa de valor."],
    keywords: ["valor de avaliação", "defesa"]
  },
  {
    id: "Q",
    code: "13",
    phase: "assessoria-engenharia",
    kind: "decisao",
    title: "Defesa aceita?",
    objective: "Acompanhar a defesa de valor aberta com as referências da imobiliária.",
    actions: ["Solicitar referências de mercado à imobiliária.", "Abrir a defesa de valor e acompanhar a resposta."],
    conditions: ["Sim: seguir normalmente.", "Não: avisar a imobiliária e calcular o pró-soluto."],
    alerts: ["Defesa de valor não é nova vistoria por problema técnico."],
    keywords: ["defesa de valor", "referências"]
  },
  {
    id: "R",
    code: "14",
    phase: "assessoria-engenharia",
    kind: "etapa",
    title: "Preparar negociação",
    objective: "Preparar a negociação da diferença de valor entre as partes.",
    actions: ["Avisar a imobiliária.", "Calcular o pró-soluto.", "Reunir comprador, vendedor e imobiliária."],
    shortcuts: ["pro-soluto"],
    keywords: ["pró-soluto", "diferença de valor", "negociação"]
  },
  {
    id: "S",
    code: "15",
    phase: "assessoria-engenharia",
    kind: "decisao",
    title: "Houve acordo?",
    objective: "Registrar o resultado da negociação entre as partes.",
    conditions: ["Sim: atualizar os valores e seguir.", "Não: distrato e fim do processo."],
    alerts: ["Sem acordo, o processo termina por distrato. Não voltar ao crédito."],
    keywords: ["acordo", "negociação", "pró-soluto"]
  },
  {
    id: "P",
    phase: "assessoria-engenharia",
    kind: "paralelo",
    title: "Laudo resolvido",
    objective: "Liberar as atividades que seguem juntas: uso do FGTS e preparação da proposta.",
    actions: [
      "Registrar o laudo resolvido.",
      "Verificar se haverá uso do saldo do FGTS.",
      caixa("Preparar a proposta no SIOPI em paralelo.", "Preparar a proposta do banco em paralelo.")
    ],
    alerts: [
      caixa(
        "As duas frentes seguem juntas. A reserva só acontece quando ambas estiverem concluídas.",
        "As duas frentes seguem juntas. A contratação só segue quando ambas estiverem concluídas."
      )
    ],
    keywords: ["laudo aprovado", "paralelo"]
  },

  // Fase 3 · FGTS e jurídico
  {
    id: "T",
    code: "16",
    phase: "fgts-juridico",
    kind: "decisao",
    title: "Usará FGTS?",
    objective: "Depois do laudo resolvido, verificar se haverá saque do FGTS.",
    actions: [
      "Com uso do saldo, solicitar a autorização para moradia no aplicativo do FGTS.",
      "Conferir elegibilidade, extrato analítico, participantes e saldo disponível.",
      "Confirmar o valor com o cliente.",
      "Sem saque, registrar o resgate como dispensado."
    ],
    conditions: ["Sim: iniciar o resgate.", "Sem saque: resgate dispensado."],
    alerts: ["Perfil CLT: o extrato do FGTS continua obrigatório na documentação de renda, mesmo sem saque."],
    shortcuts: ["fgts"],
    keywords: ["saque", "saldo", "resgate", "FGTS"]
  },
  {
    id: "U",
    phase: "fgts-juridico",
    kind: "etapa",
    title: "Autorizar, conferir extrato e valor",
    objective: "Preparar o resgate do FGTS com o valor combinado.",
    actions: [
      "Confirmar a autorização para moradia.",
      "Conferir extrato analítico, participantes e saldo.",
      "Confirmar o valor com o cliente."
    ],
    shortcuts: ["fgts"],
    keywords: ["autorização", "extrato analítico", "FGTS"]
  },
  {
    id: "X",
    code: "17",
    phase: "fgts-juridico",
    kind: "etapa",
    title: "Acompanhar ressarcimento",
    objective: "Acompanhar o resgate do FGTS até a conclusão.",
    actions: [
      caixa("No CIWEB, verificar se a soma das contas corresponde ao valor combinado.", "Acompanhar com o banco a conclusão do resgate do FGTS."),
      caixa("Conferir a inclusão efetiva do ressarcimento, a confirmação e a situação da DAMP.")
    ],
    alerts: ["Pedido enviado ainda não é resgate concluído."],
    deadline: caixa("Ressarcimento · 3 dias úteis"),
    system: caixa("CIWEB"),
    keywords: ["resgate", "FGTS", "ressarcimento"]
  },
  {
    id: "Y",
    phase: "fgts-juridico",
    kind: "encontro",
    title: caixa("Conferir condições da reserva", "Conferir condições para seguir"),
    objective: "Seguir somente quando as frentes paralelas estiverem concluídas.",
    actions: [
      "Confirmar o laudo resolvido.",
      caixa("Confirmar a proposta pronta no SIOPI.", "Confirmar a proposta pronta."),
      "Confirmar o resgate do FGTS concluído, ou dispensado quando não há saque."
    ],
    conditions: ["Laudo resolvido.", "Proposta pronta.", "Resgate concluído ou dispensado."],
    keywords: ["encontro", "condições", "reserva"]
  },
  {
    id: "SI",
    phase: "fgts-juridico",
    kind: "paralelo",
    title: caixa("SIOPI · montar proposta", "Montar a proposta"),
    objective: "Preparar a proposta enquanto o resgate do FGTS tramita.",
    actions: [
      caixa("Preparar a proposta no SIOPI enquanto o resgate tramita.", "Preparar a proposta do banco enquanto o resgate tramita."),
      "Conferir dados das partes, laudo, endereço e valores."
    ],
    alerts: [caixa("Preparar dados no SIOPI antes não equivale à reserva.")],
    system: caixa("SIOPI"),
    keywords: ["proposta", "paralelo"]
  },
  {
    id: "Z",
    phase: "fgts-juridico",
    kind: "etapa",
    title: caixa("Reserva orçamentária no SIOPI", "Liberar a proposta para contratação"),
    objective: caixa("Fazer a reserva com todas as condições atendidas.", "Confirmar com o banco a liberação da proposta."),
    actions: [
      caixa("Fazer a reserva orçamentária no SIOPI.", "Confirmar com o banco a liberação da proposta."),
      caixa("Anotar a validade da reserva.")
    ],
    alerts: [caixa("Reservar somente com laudo resolvido, proposta pronta e resgate concluído ou dispensado.")],
    system: caixa("SIOPI"),
    keywords: ["reserva"]
  },
  {
    id: "AA",
    code: "18",
    phase: "fgts-juridico",
    kind: "etapa",
    title: "Formulários",
    objective: "Emitir os formulários e colher as assinaturas.",
    actions: ["Emitir os formulários.", "Enviar às partes com as instruções de assinatura.", "Receber os formulários assinados."],
    keywords: ["formulários", "assinaturas"]
  },
  {
    id: "AB",
    code: "19",
    phase: "fgts-juridico",
    kind: "decisao",
    title: caixa("Validação ITI positiva?", "Assinaturas válidas?"),
    objective: "Confirmar que as assinaturas eletrônicas são válidas.",
    actions: [caixa("Validar as assinaturas no ITI.", "Validar as assinaturas eletrônicas conforme a orientação do banco.")],
    conditions: ["Não: pedir correção da assinatura e validar novamente.", "Sim: organizar os anexos."],
    system: caixa("ITI"),
    keywords: ["assinatura inválida", "validação de assinatura"]
  },
  {
    id: "AC",
    code: "20",
    phase: "fgts-juridico",
    kind: "etapa",
    title: caixa("Preparar dossiê SICTD", "Preparar dossiê de conformidade"),
    objective: "Organizar os anexos para a conformidade.",
    actions: [
      caixa("Preparar o dossiê no SICTD.", "Preparar o dossiê para a conformidade do banco."),
      "Separar os arquivos exigidos para envio dos coletados no atendimento.",
      "Conferir classificação, legibilidade, páginas, signatários e dados."
    ],
    system: caixa("SICTD"),
    keywords: ["dossiê", "anexos", "conformidade"]
  },
  {
    id: "HUB",
    phase: "fgts-juridico",
    kind: "paralelo",
    title: "Hub · Checklist de Conformidade e Jurídico",
    objective: "Acompanhar a conferência documental durante a preparação da proposta e dos formulários.",
    actions: [
      "Acompanhar o Checklist de Conformidade durante a preparação.",
      "Conferir versões, nomes, valores e endereços entre matrícula, IPTU, laudo e proposta.",
      caixa("Incluir SIOPI e DAMP na comparação quando aplicável.")
    ],
    alerts: ["O checklist interno não emite parecer bancário."],
    shortcuts: ["compliance-checklist"],
    keywords: ["jurídico", "conformidade", "checklist de conformidade"]
  },
  {
    id: "AD",
    code: "21–22",
    phase: "fgts-juridico",
    kind: "encontro",
    title: "Conferir pendências",
    objective: "Conferir o resultado do trabalho paralelo antes de transmitir.",
    actions: [
      "Consolidar o dossiê e os apontamentos do checklist.",
      "Corrigir na origem e repetir as validações afetadas.",
      "Revalidar a proposta, se necessário."
    ],
    conditions: [
      "Pendência: corrigir na origem.",
      "Impedimento sem solução específica: devolver ao crédito.",
      "Pronto: transmitir."
    ],
    shortcuts: ["compliance-checklist"],
    keywords: ["pendências", "jurídico", "conformidade"]
  },
  {
    id: "COR",
    phase: "fgts-juridico",
    kind: "etapa",
    title: "Atualizar item e rever documentos afetados",
    objective: "Corrigir o apontamento e rever o que ele afeta antes do reenvio.",
    actions: ["Atualizar o item apontado.", "Rever os documentos afetados pela correção.", "Conferir novamente antes do reenvio."],
    keywords: ["correção", "inconformidade", "apontamento"]
  },
  {
    id: "AE",
    code: "23",
    phase: "fgts-juridico",
    kind: "etapa",
    title: caixa("Envio pelo SICTD", "Enviar à conformidade do banco"),
    objective: "Transmitir o dossiê e acompanhar a análise.",
    actions: [caixa("Transmitir o dossiê pelo SICTD.", "Enviar o dossiê à conformidade do banco."), "Acompanhar a análise."],
    system: caixa("SICTD"),
    keywords: ["transmissão", "envio", "reenvio"]
  },
  {
    id: "AF",
    code: "24",
    phase: "fgts-juridico",
    kind: "decisao",
    title: "Parecer conforme?",
    objective: "Tratar o parecer da conformidade.",
    conditions: ["Conforme: preparar contrato e kit.", "Inconforme: tratar o apontamento, revisar e reenviar."],
    keywords: ["parecer", "inconformidade", "conformidade"]
  },

  // Fase 4 · Contrato e cartório
  {
    id: "AG",
    code: "25",
    phase: "contrato-cartorio",
    kind: "etapa",
    title: "Contrato e kit",
    objective: "Preparar o contrato e o kit de assinatura.",
    actions: ["Solicitar a emissão do contrato à agência.", "Conferir a minuta.", "Agendar a assinatura e montar o kit."],
    keywords: ["contrato", "minuta", "kit"]
  },
  {
    id: "AH",
    code: "26",
    phase: "contrato-cartorio",
    kind: "etapa",
    title: "Conferir dossiê de ingresso",
    objective: "Colher as assinaturas e conferir o dossiê de ingresso.",
    actions: ["Colher as assinaturas do contrato.", "Conferir o dossiê de ingresso."],
    keywords: ["assinatura do contrato", "ingresso"]
  },
  {
    id: "AI",
    code: "27",
    phase: "contrato-cartorio",
    kind: "etapa",
    title: "ITBI",
    objective: "Emitir e pagar a guia do ITBI antes do protocolo.",
    actions: ["Emitir a guia do ITBI.", "Acompanhar o pagamento."],
    shortcuts: ["registration"],
    keywords: ["imposto de transmissão", "guia", "cartório", "registro"]
  },
  {
    id: "AJ",
    code: "28",
    phase: "contrato-cartorio",
    kind: "decisao",
    title: "Cartório aceitou?",
    objective: "Protocolar a documentação e acompanhar a resposta do cartório.",
    actions: ["Protocolar a documentação no cartório."],
    conditions: [
      "Não: cumprir a exigência e reapresentar diretamente ao cartório.",
      "Sim: pagar as custas."
    ],
    alerts: ["A exigência cartorária não repete o ITBI."],
    shortcuts: ["registration"],
    keywords: ["cartório", "registro", "protocolo", "exigência cartorária"]
  },
  {
    id: "AK",
    phase: "contrato-cartorio",
    kind: "etapa",
    title: "Corrigir documentação",
    objective: "Cumprir a exigência do cartório e reapresentar.",
    actions: ["Cumprir a exigência do cartório.", "Reapresentar a documentação diretamente ao cartório."],
    alerts: ["Não repetir o ITBI."],
    keywords: ["exigência cartorária", "cartório", "registro"]
  },
  {
    id: "AL",
    code: "29",
    phase: "contrato-cartorio",
    kind: "etapa",
    title: "Acompanhar registro",
    objective: "Acompanhar as custas e o registro no cartório.",
    actions: ["Pagar as custas.", "Acompanhar o registro."],
    shortcuts: ["registration"],
    keywords: ["cartório", "registro", "custas"]
  },
  {
    id: "AM",
    code: "30",
    phase: "contrato-cartorio",
    kind: "fim",
    outcome: "sucesso",
    title: "Registro concluído · fim",
    objective: "Encerrar o processo ao confirmar o registro concluído no cartório.",
    actions: ["Confirmar o registro concluído e encerrar o processo."],
    finalNote: caixa(
      "Digitalize o contrato registrado. A CAIXA confere a conformidade e o vendedor recebe o valor na conta em cerca de 2 dias."
    ),
    keywords: ["cartório", "registro", "fim", "concluído"]
  }
];

/* ---------- Ligações (64) ---------- */

export const FLOW_EDGES: FlowEdge[] = [
  { id: "A-B", from: "A", to: "B", label: "Solicitar Registrato de todos", kind: "sequencia" },
  { id: "B-C", from: "B", to: "C", label: "Restrição ou pendência", kind: "escolha" },
  { id: "C-B", from: "C", to: "B", label: "Documentação atualizada", kind: "correcao" },
  { id: "B-D", from: "B", to: "D", label: "Pasta completa", kind: "escolha" },
  { id: "D-E", from: "D", to: "E", label: "Aprovado", kind: "escolha" },
  { id: "D-F", from: "D", to: "F", label: "Reprovado", kind: "escolha" },
  { id: "F-CR", from: "F", to: "CR", label: "Sim · revisar alternativas", kind: "escolha" },
  { id: "CR-B", from: "CR", to: "B", label: "Reanálise indicada", kind: "correcao" },
  { id: "CR-RET", from: "CR", to: "RET", label: "Alternativa viável", kind: "escolha" },
  { id: "RET-J", from: "RET", to: "J", label: "Exemplo · documentação", kind: "correcao", example: true },
  { id: "RET-AD", from: "RET", to: "AD", label: "Exemplo · jurídico", kind: "correcao", example: true },
  { id: "F-DIS", from: "F", to: "DIS", label: "Não · encerrar", kind: "encerramento" },
  { id: "E-G", from: "E", to: "G", label: "Receber assinado", kind: "sequencia" },
  { id: "G-H", from: "G", to: "H", label: "Formalizar assessoria", kind: "sequencia" },
  { id: "H-I", from: "H", to: "I", label: "Conferir pagamento", kind: "sequencia" },
  {
    id: "I-J",
    from: "I",
    to: "J",
    label: "Liberar acesso · iniciar engenharia",
    kind: "sequencia",
    requires: GATE_ASSESSORIA_PAGA
  },
  { id: "J-JR", from: "J", to: "JR", label: "Vendedor com restrição", kind: "escolha" },
  { id: "JR-J", from: "JR", to: "J", label: "Reavaliar documentação", kind: "correcao" },
  { id: "J-K", from: "J", to: "K", label: "Dados conferidos", kind: "escolha" },
  {
    id: "K-L",
    from: "K",
    to: "L",
    label: "Confirmar compensação",
    kind: "sequencia",
    requires: GATE_BOLETO_ENGENHARIA
  },
  { id: "L-M", from: "L", to: "M", label: "Agendar vistoria", kind: "sequencia" },
  { id: "M-N", from: "M", to: "N", label: "Laudo recebido", kind: "sequencia" },
  { id: "N-V", from: "N", to: "V", label: "Sim · contatar vendedor", kind: "escolha" },
  { id: "V-W", from: "V", to: "W", label: "Ajustes concluídos", kind: "sequencia" },
  { id: "W-M", from: "W", to: "M", label: "Nova vistoria", kind: "correcao" },
  { id: "N-O", from: "N", to: "O", label: "Não · conferir valor", kind: "escolha" },
  { id: "O-P", from: "O", to: "P", label: "Sim · prosseguir", kind: "escolha" },
  { id: "O-Q", from: "O", to: "Q", label: "Não · abrir defesa", kind: "escolha" },
  { id: "Q-P", from: "Q", to: "P", label: "Defesa aceita · prosseguir", kind: "escolha" },
  { id: "Q-R", from: "Q", to: "R", label: "Não · calcular pró-soluto", kind: "escolha" },
  { id: "R-S", from: "R", to: "S", label: "Reunir as partes", kind: "sequencia" },
  { id: "S-P", from: "S", to: "P", label: "Sim · atualizar valores", kind: "escolha" },
  { id: "S-DIS", from: "S", to: "DIS", label: "Não · encerrar", kind: "encerramento" },
  { id: "P-T", from: "P", to: "T", label: "Verificar uso do saldo", kind: "paralelo" },
  { id: "T-U", from: "T", to: "U", label: "Sim · iniciar resgate", kind: "escolha" },
  {
    id: "U-X",
    from: "U",
    to: "X",
    label: caixa("Solicitar no CIWEB", "Solicitar o resgate"),
    kind: "sequencia"
  },
  { id: "X-Y", from: "X", to: "Y", label: "Resgate concluído", kind: "encontro" },
  { id: "T-Y", from: "T", to: "Y", label: "Sem saque · dispensar resgate", kind: "encontro" },
  { id: "P-SI", from: "P", to: "SI", label: "Em paralelo · preparar dados", kind: "paralelo" },
  { id: "SI-Y", from: "SI", to: "Y", label: "Proposta pronta", kind: "encontro" },
  { id: "Y-Z", from: "Y", to: "Z", label: "Condições atendidas", kind: "sequencia" },
  { id: "Z-AA", from: "Z", to: "AA", label: "Emitir · colher assinaturas", kind: "sequencia" },
  { id: "AA-AB", from: "AA", to: "AB", label: "Receber assinados", kind: "sequencia" },
  { id: "AB-AA", from: "AB", to: "AA", label: "Não · corrigir assinatura", kind: "correcao" },
  { id: "AB-AC", from: "AB", to: "AC", label: "Sim · organizar anexos", kind: "escolha" },
  { id: "SI-HUB", from: "SI", to: "HUB", label: "Em paralelo · conferir documentos", kind: "paralelo" },
  { id: "AC-AD", from: "AC", to: "AD", label: "Dossiê preparado", kind: "encontro" },
  { id: "HUB-AD", from: "HUB", to: "AD", label: "Consolidar apontamentos", kind: "encontro" },
  { id: "AD-COR", from: "AD", to: "COR", label: "Pendência · corrigir na origem", kind: "escolha" },
  { id: "COR-AD", from: "COR", to: "AD", label: "Conferir novamente", kind: "correcao" },
  { id: "AD-AE", from: "AD", to: "AE", label: "Pronto · transmitir", kind: "escolha" },
  { id: "AE-AF", from: "AE", to: "AF", label: "Acompanhar análise", kind: "sequencia" },
  { id: "AF-COR", from: "AF", to: "COR", label: "Inconforme · tratar apontamento", kind: "escolha" },
  { id: "AF-AG", from: "AF", to: "AG", label: "Conforme · preparar contrato", kind: "escolha" },
  { id: "AG-AH", from: "AG", to: "AH", label: "Colher assinaturas", kind: "sequencia" },
  { id: "AH-AI", from: "AH", to: "AI", label: "Emitir · pagar guia", kind: "sequencia" },
  { id: "AI-AJ", from: "AI", to: "AJ", label: "Protocolar documentação", kind: "sequencia" },
  { id: "AJ-AK", from: "AJ", to: "AK", label: "Não · cumprir exigência", kind: "escolha" },
  { id: "AK-AJ", from: "AK", to: "AJ", label: "Reapresentar ao cartório", kind: "correcao" },
  { id: "AJ-AL", from: "AJ", to: "AL", label: "Sim · pagar custas", kind: "escolha" },
  { id: "AL-AM", from: "AL", to: "AM", label: "Registro confirmado", kind: "encerramento" },
  { id: "J-IMP", from: "J", to: "IMP", label: "Sem solução específica", kind: "escolha" },
  { id: "AD-IMP", from: "AD", to: "IMP", label: "Sem solução específica", kind: "escolha" },
  { id: "IMP-CR", from: "IMP", to: "CR", label: "Devolver ao crédito", kind: "correcao" }
];

/** Encontros: cada grupo precisa de uma chegada. Chegadas fora dos grupos (retornos) liberam direto. */
export const JOIN_RULES: Record<string, { groups: Array<{ edges: string[]; label: string }>; base?: string }> = {
  Y: {
    base: "Laudo resolvido",
    groups: [
      { edges: ["X-Y", "T-Y"], label: "Resgate concluído ou dispensado" },
      { edges: ["SI-Y"], label: "Proposta pronta" }
    ]
  },
  AD: {
    groups: [
      { edges: ["AC-AD"], label: "Dossiê preparado" },
      { edges: ["HUB-AD"], label: "Apontamentos do checklist consolidados" }
    ]
  }
};

export const START_NODE = "A";
export const CREDIT_NODE = "CR";
export const RESUME_NODE = "RET";
export const IMPEDIMENT_NODE = "IMP";
export const FINAL_NODES = ["AM", "DIS"] as const;

/* ---------- Agentes de apoio ----------
   Goodinho e Bob são agentes de IA disponíveis dentro do ChatGPT. O Hub só orienta qual agente usar
   e para quê: não abre GPTs específicos, não preenche prompts e não envia documentos ou dados. */

export const AGENTS: Record<AgentId, AgentInfo> = {
  goodinho: {
    id: "goodinho",
    name: "Goodinho",
    about: "O Goodinho é um agente de IA disponível dentro do ChatGPT. Abra o ChatGPT e procure o Goodinho."
  },
  bob: {
    id: "bob",
    name: "Bob",
    about: "O Bob é um agente de IA disponível dentro do ChatGPT. Abra o ChatGPT e procure o Bob."
  }
};

/** Acesso geral ao ChatGPT. Sem endereço de GPT específico. */
export const CHATGPT_URL = "https://chatgpt.com/";

export const AGENT_TASKS: AgentTask[] = [
  {
    id: "goodinho-cadastro-comprador",
    agent: "goodinho",
    task: "Conferir cadastro",
    guidance:
      "Use o Goodinho para conferir os dados cadastrais do comprador e identificar divergências antes da análise.",
    nodes: ["A", "B"],
    keywords: ["cadastro do comprador", "divergências"]
  },
  {
    id: "goodinho-restricoes-comprador",
    agent: "goodinho",
    task: "Consultar restrições",
    guidance:
      "Use o Goodinho para apoiar a consulta de restrições e a interpretação dos apontamentos. Confira o resultado na fonte correspondente.",
    nodes: ["A", "C"],
    keywords: ["apontamentos", "restrição"]
  },
  {
    id: "goodinho-vendedor-matricula",
    agent: "goodinho",
    task: "Conferir cadastro e matrícula",
    guidance:
      "Confira o cadastro do vendedor e use o Goodinho para analisar a matrícula. Revise titularidade, endereço, averbações e pendências.",
    nodes: ["J"],
    keywords: ["matrícula", "vendedor", "averbações", "titularidade"]
  },
  {
    id: "goodinho-restricoes-vendedor",
    agent: "goodinho",
    task: "Consultar restrições",
    guidance:
      "Conferir apontamentos do vendedor com o Goodinho. Manter a solicitação de Registrato e a consulta de protestos quando pertinente.",
    nodes: ["JR"],
    keywords: ["restrição do vendedor", "apontamentos"]
  },
  {
    id: "goodinho-resumo-laudo",
    agent: "goodinho",
    task: "Resumir laudo",
    guidance:
      "Use o Goodinho para resumir o laudo de engenharia. Confira imóvel, valor, conclusão e ressalvas no original. Repetir após nova vistoria.",
    nodes: ["M"],
    keywords: ["resumo do laudo", "laudo de engenharia", "nova vistoria"]
  },
  {
    id: "bob-defesa-laudo",
    agent: "bob",
    task: "Preparar defesa do laudo",
    guidance:
      "Solicite referências à imobiliária. Use o Bob para elaborar a defesa de valor, revise os argumentos e encaminhe pelo canal da operação. Depois, acompanhe a decisão.",
    nodes: ["Q"],
    edges: ["O-Q"],
    keywords: ["defesa de valor", "valor insuficiente", "referências da imobiliária"]
  },
  {
    id: "goodinho-minuta",
    agent: "goodinho",
    task: "Preencher minuta",
    guidance: "Use o Goodinho para preencher a minuta. Revise partes, imóvel, valores e condições antes da assinatura.",
    nodes: ["AG"],
    keywords: ["minuta do contrato"]
  },
  {
    id: "goodinho-kit-assinatura",
    agent: "goodinho",
    task: "Preencher kit de assinatura",
    guidance: "Use o Goodinho para preencher o kit. Antes do ingresso, confira documentos, signatários e assinaturas.",
    nodes: ["AG"],
    reminderNodes: ["AH"],
    keywords: ["kit", "signatários"]
  }
];

/** Selo visível no cartão. Em A e AG as duas tarefas aparecem sob um só nome. */
export const AGENT_BADGES: Record<string, AgentBadge> = {
  A: { agent: "goodinho", label: "Cadastro e restrições" },
  B: { agent: "goodinho", label: "Conferir cadastro" },
  C: { agent: "goodinho", label: "Consultar restrições" },
  J: { agent: "goodinho", label: "Conferir cadastro e matrícula" },
  JR: { agent: "goodinho", label: "Consultar restrições" },
  M: { agent: "goodinho", label: "Resumir laudo" },
  Q: { agent: "bob", label: "Preparar defesa do laudo" },
  AG: { agent: "goodinho", label: "Minuta e kit de assinatura" }
};

export function agentTasksForNode(nodeId: string): { tasks: AgentTask[]; reminders: AgentTask[] } {
  return {
    tasks: AGENT_TASKS.filter((task) => task.nodes?.includes(nodeId)),
    reminders: AGENT_TASKS.filter((task) => task.reminderNodes?.includes(nodeId))
  };
}

export function agentTasksForEdge(edgeId: string): AgentTask[] {
  return AGENT_TASKS.filter((task) => task.edges?.includes(edgeId));
}
