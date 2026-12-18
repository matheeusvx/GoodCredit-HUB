export type UsageGuideId =
  | "home"
  | "esteira"
  | "fluxograma"
  | "amortization"
  | "financing-simulation"
  | "pro-soluto"
  | "registration"
  | "income-analysis"
  | "document-checklist"
  | "compliance-checklist"
  | "fgts"
  | "faq";

export type UsageGuideDestination =
  | "home"
  | "esteira"
  | "fluxograma"
  | "amortization"
  | "simulation"
  | "pro-soluto"
  | "registration"
  | "income-analysis"
  | "checklist"
  | "compliance-checklist"
  | "fgts"
  | "faq";

export interface UsageGuideStep {
  id: string;
  title: string;
  description: string;
}

export interface UsageGuideField {
  name: string;
  description: string;
  required?: boolean;
  example?: string;
}

export interface UsageGuideResultItem {
  title: string;
  description: string;
}

export interface UsageGuideAction {
  title: string;
  description: string;
}

export interface UsageGuide {
  id: UsageGuideId;
  anchor: string;
  title: string;
  shortDescription: string;
  destination: UsageGuideDestination;
  keywords: string[];
  purpose: string;
  whenToUse: string[];
  requiredInformation: UsageGuideField[];
  steps: UsageGuideStep[];
  results: UsageGuideResultItem[];
  actions: UsageGuideAction[];
  cautions: string[];
  commonMistakes: string[];
  instructionHighlights?: string[];
}
