import type { RegistrationFinancialCase, RegistrationFinancialCaseInput, RegistrationFinancialOperationMode } from "../../../types/registrationFinancial";
import { DEFAULT_REGISTRATION_ADVISORY_FEE_CENTS } from "./constants";
import { todayInSaoPaulo } from "./dates";

export function blankCaseInput(clientName: string, operationMode: RegistrationFinancialOperationMode): RegistrationFinancialCaseInput {
  return {
    clientName, processReference: "", registryOffice: "", city: "", signingDate: null, referralSource: "", bankBranch: "",
    iqStatus: null, paymentStatus: null, collectionStatus: null, itbiAmountCents: 0, itbiPaymentStatus: "PENDING",
    protocolReference: "", registryCostsCents: 0, registryCostsPaymentStatus: "PENDING", operationalStatus: "",
    bankDeliveryDate: null, sellerPaymentStatus: "PENDING", sellerPaymentDate: null, operationMode,
    agreedTotalCents: 0, payerName: "", advisoryFeeExpectedCents: DEFAULT_REGISTRATION_ADVISORY_FEE_CENTS,
    estimatedItbiCents: 0, estimatedRegistryCents: 0, estimatedOtherCostsCents: 0, notes: "", openedAt: todayInSaoPaulo()
  };
}

export function toCaseInput(item: RegistrationFinancialCase): RegistrationFinancialCaseInput {
  return {
    clientName: item.clientName, processReference: item.processReference, registryOffice: item.registryOffice, city: item.city,
    signingDate: item.signingDate, referralSource: item.referralSource, bankBranch: item.bankBranch, iqStatus: item.iqStatus,
    paymentStatus: item.paymentStatus, collectionStatus: item.collectionStatus, itbiAmountCents: item.itbiAmountCents,
    itbiPaymentStatus: item.itbiPaymentStatus, protocolReference: item.protocolReference, registryCostsCents: item.registryCostsCents,
    registryCostsPaymentStatus: item.registryCostsPaymentStatus, operationalStatus: item.operationalStatus,
    bankDeliveryDate: item.bankDeliveryDate, sellerPaymentStatus: item.sellerPaymentStatus, sellerPaymentDate: item.sellerPaymentDate,
    operationMode: item.operationMode, agreedTotalCents: item.agreedTotalCents ?? 0, payerName: item.payerName ?? "",
    advisoryFeeExpectedCents: item.advisoryFeeExpectedCents, estimatedItbiCents: item.estimatedItbiCents,
    estimatedRegistryCents: item.estimatedRegistryCents, estimatedOtherCostsCents: item.estimatedOtherCostsCents,
    notes: item.notes, openedAt: item.openedAt
  };
}
