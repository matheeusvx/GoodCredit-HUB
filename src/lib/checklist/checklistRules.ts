import { ChecklistCategory, ChecklistProfile } from "../../types/checklist";

export const CHECKLIST_RULES: Record<
  ChecklistProfile,
  {
    label: string;
    title: string;
    categories: ChecklistCategory[];
  }
> = {
  COMPRADOR_CLT: {
    label: "Comprador CLT",
    title: "Checklist documental, comprador CLT",
    categories: [
      {
        id: "clt-pessoal-residencial",
        title: "Documentos pessoais",
        icon: "user",
        items: [
          { id: "rg-cnh", label: "RG/CNH" },
          { id: "comprovante-endereco", label: "Comprovante de endereço" },
          { id: "certidao-casamento", label: "Certidão de nascimento ou casamento, frente e verso" },
          { id: "ctps-digital", label: "CTPS Digital" },
          { id: "pis", label: "PIS" }
        ]
      },
      {
        id: "clt-renda-fiscal",
        title: "Renda e imposto",
        icon: "wallet",
        items: [
          { id: "holerites-3", label: "3 últimos holerites" },
          { id: "extratos-3", label: "Extratos bancários dos últimos 3 meses" },
          { id: "ir-recibo", label: "Declaração/Recibo de Imposto de Renda" }
        ]
      },
      {
        id: "clt-regra-holerite",
        title: "Regra do holerite",
        icon: "alert",
        items: [],
        alerts: [
          { id: "holerite-mensal", label: "Enviar apenas holerites mensais.", tone: "warning" },
          { id: "holerite-adiantamento", label: "Não enviar holerite de adiantamento.", tone: "danger" }
        ]
      }
    ]
  },
  COMPRADOR_AUTONOMO: {
    label: "Comprador autônomo",
    title: "Checklist documental, comprador autônomo",
    categories: [
      {
        id: "autonomo-identificacao",
        title: "Identificação e residência",
        icon: "user",
        items: [
          { id: "rg-cnh", label: "RG/CNH" },
          { id: "comprovante-endereco", label: "Comprovante de endereço" },
          { id: "certidao-estado-civil", label: "Certidão de estado civil" },
          { id: "tempo-moradia", label: "Tempo de moradia atual" },
          { id: "cidade-trabalho", label: "Cidade onde trabalha" }
        ]
      },
      {
        id: "autonomo-financeiro",
        title: "Renda e imposto",
        icon: "wallet",
        items: [
          { id: "extratos-3", label: "Extratos bancários dos últimos 3 meses" },
          { id: "ir-se-houver", label: "Declaração/Recibo de Imposto de Renda, caso tenha declarado" }
        ]
      }
    ]
  },
  VENDEDOR_PJ: {
    label: "Vendedor pessoa jurídica",
    title: "Checklist documental, vendedor pessoa jurídica",
    categories: [
      {
        id: "pj-imovel",
        title: "Documentos do imóvel",
        icon: "home",
        items: [
          { id: "matricula-30", label: "Matrícula atualizada, máximo 30 dias" },
          { id: "iptu", label: "IPTU" },
          { id: "vistoria", label: "Contato para agendamento de vistoria técnica" }
        ],
        alerts: [
          {
            id: "custo-matricula",
            label: "Custo da matrícula atualizada: R$ 80,00 via PIX pela central ONR, caso necessário.",
            tone: "info"
          }
        ]
      },
      {
        id: "pj-empresa",
        title: "Documentos da empresa",
        icon: "building",
        items: [
          { id: "contrato-social", label: "Contrato social com última alteração consolidada" },
          { id: "relacao-socios", label: "Relação de sócios" },
          { id: "cartao-cnpj", label: "Cartão CNPJ ativo" }
        ]
      },
      {
        id: "pj-representantes",
        title: "Representantes ou procuradores",
        icon: "users",
        items: [
          { id: "rg-cnh", label: "RG/CNH" },
          { id: "comprovante-endereco", label: "Comprovante de endereço" },
          { id: "certidao-estado-civil", label: "Certidão de estado civil" },
          { id: "pacto", label: "Pacto antenupcial, se houver" }
        ]
      },
      {
        id: "pj-bancarios",
        title: "Dados bancários",
        icon: "bank",
        items: [
          { id: "banco", label: "Banco" },
          { id: "agencia", label: "Agência" },
          { id: "conta", label: "Conta corrente em nome da empresa" }
        ],
        alerts: [{ id: "conta-empresa", label: "A conta para crédito deve estar em nome da empresa.", tone: "warning" }]
      }
    ]
  }
};

export const FGTS_CATEGORY: ChecklistCategory = {
  id: "fgts",
  title: "FGTS",
  icon: "piggy",
  items: [
    { id: "pis-fgts", label: "Número do PIS, se aplicável" },
    { id: "extrato-fgts", label: "Extrato atualizado do FGTS" }
  ],
  alerts: [
    { id: "fgts-demais-docs", label: "O envio do extrato de FGTS é obrigatório junto aos demais documentos.", tone: "danger" },
    { id: "fgts-caixa", label: "O extrato de FGTS é obrigatório conforme exigência atual da CAIXA.", tone: "warning" }
  ]
};

export const PROCURADOR_CATEGORY: ChecklistCategory = {
  id: "procurador",
  title: "Procurador",
  icon: "file",
  items: [],
  alerts: [
    {
      id: "procuracao-legal",
      label: "Obrigatória apresentação da procuração legal além dos documentos pessoais.",
      tone: "danger"
    }
  ]
};

export const GOLDEN_RULES: ChecklistCategory = {
  id: "regras-ouro",
  title: "Envio",
  icon: "shield",
  items: [
    { id: "pdf-obrigatorio", label: "Formato obrigatório: PDF" },
    { id: "arquivos-pdf", label: "Todos os arquivos devem ser enviados obrigatoriamente em formato PDF para aceite." },
    { id: "prazo-envio", label: "Prazo de envio: enviar toda a documentação em até 2 dias para evitar atrasos na conferência." }
  ],
  alerts: [{ id: "pdf-alerta", label: "Arquivos obrigatoriamente em PDF.", tone: "warning" }]
};
