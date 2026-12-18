import type { UsageGuideId } from "../../../types/usageGuide";
import { amortizationDemo } from "./amortization";
import { checklistDemo } from "./checklist";
import { complianceDemo } from "./compliance";
import { esteiraDemo } from "./esteira";
import { faqDemo } from "./faq";
import { fgtsDemo } from "./fgts";
import { fluxogramaDemo } from "./fluxograma";
import { homeDemo } from "./home";
import { incomeDemo } from "./income";
import { proSolutoDemo } from "./proSoluto";
import { registrationDemo } from "./registration";
import { simulationDemo } from "./simulation";
import type { DemoDef } from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const guideDemos: Partial<Record<UsageGuideId, DemoDef<any>>> = {
  home: homeDemo,
  esteira: esteiraDemo,
  fluxograma: fluxogramaDemo,
  amortization: amortizationDemo,
  "financing-simulation": simulationDemo,
  "pro-soluto": proSolutoDemo,
  registration: registrationDemo,
  "income-analysis": incomeDemo,
  "document-checklist": checklistDemo,
  "compliance-checklist": complianceDemo,
  fgts: fgtsDemo,
  faq: faqDemo
};
