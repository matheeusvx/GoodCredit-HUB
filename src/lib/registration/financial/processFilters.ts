import type { RegistrationFinancialCase, RegistrationFinancialCaseWithMetrics, RegistrationDerivedCollectionStatus } from "../../../types/registrationFinancial";
import { deriveCollectionStatus } from "./collectionStatus";
import { todayInSaoPaulo } from "./dates";

export const PROCESS_SORTS = {
  NEWEST: "Mais recentes",
  OLDEST: "Mais antigos",
  UPDATED: "Última atualização",
  NAME_ASC: "Cliente de A a Z",
  NAME_DESC: "Cliente de Z a A",
  OUTSTANDING: "Maior valor a receber"
} as const;

export interface ProcessFilters {
  search: string;
  showArchived: boolean;
  mode: "ALL" | RegistrationFinancialCase["operationMode"];
  payment: "ALL" | NonNullable<RegistrationFinancialCase["paymentStatus"]>;
  collection: "ALL" | RegistrationDerivedCollectionStatus;
  start: string;
  end: string;
  sort: keyof typeof PROCESS_SORTS;
}

export const DEFAULT_PROCESS_FILTERS: ProcessFilters = {
  search: "", showArchived: false, mode: "ALL", payment: "ALL", collection: "ALL",
  start: "", end: "", sort: "NEWEST"
};

export function registrationDay(item: RegistrationFinancialCase) {
  return item.createdAt ? todayInSaoPaulo(new Date(item.createdAt)) : item.openedAt;
}

export function filterProcesses(records: RegistrationFinancialCaseWithMetrics[], filters: ProcessFilters, labels: Map<string, string>) {
  const term = filters.search.trim().toLocaleLowerCase("pt-BR");
  return records.filter(({ financialCase: item, metrics }) => {
    if (item.archivedAt && !filters.showArchived) return false;
    if (filters.mode !== "ALL" && item.operationMode !== filters.mode) return false;
    if (filters.payment !== "ALL" && item.paymentStatus !== filters.payment) return false;
    if (filters.collection !== "ALL" && deriveCollectionStatus(item, metrics) !== filters.collection) return false;
    if (filters.start || filters.end) {
      const day = registrationDay(item);
      if ((filters.start && day < filters.start) || (filters.end && day > filters.end)) return false;
    }
    return !term || [item.controlNumber, labels.get(item.id), item.clientName, item.processReference, item.registryOffice, item.operationalStatus]
      .join(" ").toLocaleLowerCase("pt-BR").includes(term);
  }).sort((left, right) => {
    const a = left.financialCase;
    const b = right.financialCase;
    switch (filters.sort) {
      case "UPDATED": return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
      case "NAME_ASC": return a.clientName.localeCompare(b.clientName, "pt-BR");
      case "NAME_DESC": return b.clientName.localeCompare(a.clientName, "pt-BR");
      case "OUTSTANDING": return right.metrics.outstandingTotalCents - left.metrics.outstandingTotalCents;
      case "OLDEST": return Date.parse(a.createdAt || a.openedAt) - Date.parse(b.createdAt || b.openedAt);
      case "NEWEST": return Date.parse(b.createdAt || b.openedAt) - Date.parse(a.createdAt || a.openedAt);
    }
  });
}
