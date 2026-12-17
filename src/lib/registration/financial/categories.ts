import type { RegistrationFinancialTransaction } from "../../../types/registrationFinancial";

function normalized(value: string): string {
  return value.trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{M}/gu, "");
}

/** Which planned cost an entry pays: the automatic ones by reference, the manual ones by category text. */
export function costKind(transaction: Pick<RegistrationFinancialTransaction, "referenceNumber" | "category">): "ITBI" | "REGISTRY_FEES" | null {
  if (transaction.referenceNumber === "AUTO:ITBI") return "ITBI";
  if (transaction.referenceNumber === "AUTO:REGISTRY_FEES") return "REGISTRY_FEES";
  const category = normalized(transaction.category);
  if (category.includes("itbi")) return "ITBI";
  if (category.includes("cartor") || category.includes("custas") || category.includes("registry")) return "REGISTRY_FEES";
  return null;
}

/** Entries that still count. A cancelled entry stays in the history only. */
export function activeTransactions<T extends Pick<RegistrationFinancialTransaction, "voidedAt">>(transactions: T[]): T[] {
  return transactions.filter((item) => !item.voidedAt);
}

export function isAutomaticPayment(transaction: Pick<RegistrationFinancialTransaction, "referenceNumber">): boolean {
  return transaction.referenceNumber === "AUTO:ITBI" || transaction.referenceNumber === "AUTO:REGISTRY_FEES";
}
