/**
 * Catálogo único de consultas rápidas: destinos públicos, abertos só por ação explícita em nova aba.
 * Nenhuma URL leva credenciais, identificadores ou dados de cliente. O titular usa a própria conta.
 */
import type { BankId } from "./fluxogramaTypes";

export type LinkTopic = "credito" | "cadastro" | "fgts" | "assinatura";

export const LINK_TOPICS: Array<{ id: LinkTopic; title: string }> = [
  { id: "credito", title: "Crédito, restrições e protestos" },
  { id: "cadastro", title: "Cadastro" },
  { id: "fgts", title: "FGTS" },
  { id: "assinatura", title: "Assinaturas" }
];

export interface UsefulLink {
  id: string;
  /** Rótulo completo, com a instituição. */
  label: string;
  /** Rótulo curto do atalho no cartão. */
  short: string;
  institution: string;
  url: string;
  description: string;
  keywords: string[];
  /** Etapas em que o atalho aparece no painel. */
  nodes: string[];
  banks: BankId[];
  topic: LinkTopic;
  /** Página de orientação, não de consulta. */
  guide?: boolean;
  /** Ressalva exibida junto ao atalho. */
  note?: { text: string; sourceLabel: string; sourceUrl: string };
}

const ALL_BANKS: BankId[] = ["caixa", "outros"];

export const USEFUL_LINKS: UsefulLink[] = [
  {
    id: "registrato",
    label: "Registrato · Banco Central",
    short: "Registrato",
    institution: "Banco Central",
    url: "https://www.bcb.gov.br/meubc/registrato",
    description:
      "Relatórios do próprio titular sobre o relacionamento com o sistema financeiro. Oriente o titular a obtê-los na conta dele.",
    keywords: ["Registrato", "BACEN", "BCB", "Banco Central", "restrições", "relatórios do titular"],
    nodes: ["A", "B", "C", "JR"],
    banks: ALL_BANKS,
    topic: "credito"
  },
  {
    id: "scr",
    label: "SCR · Empréstimos e financiamentos",
    short: "SCR",
    institution: "Banco Central",
    url: "https://www.bcb.gov.br/acessoinformacao/relatorioemprestimofinanciamento",
    description:
      "Onde localizar o relatório de empréstimos e financiamentos, o histórico de crédito do titular. O acesso pessoal ocorre no Meu BC.",
    keywords: ["SCR", "BACEN", "BCB", "Banco Central", "histórico de crédito", "empréstimos", "financiamentos"],
    nodes: ["A", "B", "C", "D", "JR"],
    banks: ALL_BANKS,
    topic: "credito",
    note: {
      text: "Um registro no SCR, por si só, não indica impedimento de crédito.",
      sourceLabel: "Referência do Banco Central",
      sourceUrl: "https://www.bcb.gov.br/estabilidadefinanceira/scr"
    }
  },
  {
    id: "meubc",
    label: "Acessar Meu BC",
    short: "Meu BC",
    institution: "Banco Central",
    url: "https://www.bcb.gov.br/meubc",
    description: "Portal de acesso do titular aos serviços do Banco Central, com a própria conta.",
    keywords: ["Meu BC", "BACEN", "BCB", "Banco Central", "acesso do titular"],
    nodes: ["A", "C", "JR"],
    banks: ALL_BANKS,
    topic: "credito"
  },
  {
    id: "cpf",
    label: "CPF · Receita Federal",
    short: "CPF",
    institution: "Receita Federal",
    url: "https://www.gov.br/pt-br/servicos/consultar-cadastro-de-pessoas-fisicas",
    description: "Situação cadastral do CPF. Não mostra histórico de crédito nem protestos.",
    keywords: ["CPF", "Receita Federal", "situação cadastral", "cadastro de pessoas físicas"],
    nodes: ["A", "B", "J"],
    banks: ALL_BANKS,
    topic: "cadastro"
  },
  {
    id: "cenprot",
    label: "Protestos · CENPROT Nacional",
    short: "Protestos",
    institution: "CENPROT Nacional",
    url: "https://www.cenprotnacional.org.br/",
    description: "Portal nacional de consulta de protestos em cartório. Pode redirecionar para a Pesquisa Protesto.",
    keywords: ["CENPROT", "protesto", "protestos", "cartório de protesto", "Pesquisa Protesto"],
    nodes: ["C", "J", "JR"],
    banks: ALL_BANKS,
    topic: "credito"
  },
  {
    id: "cadin",
    label: "CADIN · Orientações da PGFN",
    short: "CADIN",
    institution: "PGFN",
    url: "https://www.gov.br/pgfn/pt-br/servicos/perguntas-frequentes/cadin",
    description: "Guia da PGFN sobre consulta e regularização no CADIN.",
    keywords: ["CADIN", "PGFN", "regularização", "débitos federais"],
    nodes: ["C", "JR"],
    banks: ALL_BANKS,
    topic: "credito",
    guide: true
  },
  {
    id: "fgts",
    label: "Extrato do FGTS · CAIXA",
    short: "Extrato FGTS",
    institution: "CAIXA",
    url: "https://www.caixa.gov.br/beneficios-trabalhador/fgts/extrato-FGTS/Paginas/default.aspx",
    description:
      "Como consultar o extrato. Para renda CLT, o extrato comprova o vínculo mesmo sem saque. O uso do saldo é outra etapa.",
    keywords: ["FGTS", "extrato do FGTS", "comprovação CLT", "saldo do FGTS"],
    nodes: ["B", "U"],
    banks: ALL_BANKS,
    topic: "fgts"
  },
  {
    id: "govbr-assinatura",
    label: "Assinatura eletrônica · GOV.BR",
    short: "GOV.BR",
    institution: "GOV.BR",
    url: "https://www.gov.br/pt-br/servicos/assinatura-eletronica",
    description: "Acesso à assinatura eletrônica, quando o documento admitir esse canal.",
    keywords: ["GOV.BR", "assinatura eletrônica", "assinar documento"],
    nodes: ["H", "AA"],
    banks: ALL_BANKS,
    topic: "assinatura"
  },
  {
    id: "iti-validar",
    label: "VALIDAR · ITI",
    short: "VALIDAR",
    institution: "ITI",
    url: "https://validar.iti.gov.br/",
    description: "Conferir assinaturas eletrônicas.",
    keywords: ["ITI", "VALIDAR", "validação de assinatura", "assinatura digital"],
    nodes: ["AB"],
    banks: ["caixa"],
    topic: "assinatura"
  }
];

/** Atalhos visíveis no cartão: os de consulta primeiro, no máximo dois. */
export const CARD_LINKS: Record<string, string[]> = {
  A: ["registrato", "scr"],
  B: ["registrato", "scr"],
  C: ["registrato", "scr"],
  JR: ["registrato", "scr"],
  D: ["scr"],
  J: ["cpf", "cenprot"],
  U: ["fgts"],
  H: ["govbr-assinatura"],
  AA: ["govbr-assinatura"],
  AB: ["iti-validar"]
};

const LINK_BY_ID = new Map(USEFUL_LINKS.map((link) => [link.id, link]));

export function linksForBank(bank: BankId): UsefulLink[] {
  return USEFUL_LINKS.filter((link) => link.banks.includes(bank));
}

export function linksForNode(nodeId: string, bank: BankId): UsefulLink[] {
  return linksForBank(bank).filter((link) => link.nodes.includes(nodeId));
}

export function cardLinksForNode(nodeId: string, bank: BankId): UsefulLink[] {
  return (CARD_LINKS[nodeId] ?? [])
    .map((id) => LINK_BY_ID.get(id))
    .filter((link): link is UsefulLink => Boolean(link && link.banks.includes(bank)));
}
