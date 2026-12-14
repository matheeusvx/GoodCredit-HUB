/**
 * Perfis fictícios da demonstração. Os UUIDs são sintéticos e não correspondem a contas reais.
 * Nenhum e-mail é gravado. A distribuição segue a configuração de referência por etapa.
 */

export interface DemoProfile {
  id: string;
  name: string;
  role: string;
  supervisor: boolean;
  viewAll: boolean;
}

const uuid = (suffix: string) => `d0000000-0000-4000-8000-${suffix.padStart(12, "0")}`;

export const DEMO_PROFILES: DemoProfile[] = [
  { id: uuid("a1"), name: "Matheus", role: "Supervisão", supervisor: true, viewAll: false },
  { id: uuid("a2"), name: "Maria Elisa", role: "Supervisão", supervisor: true, viewAll: false },
  { id: uuid("a3"), name: "Ana", role: "Leitura global", supervisor: false, viewAll: true },
  { id: uuid("b1"), name: "Tailainy", role: "Prospecção", supervisor: false, viewAll: false },
  { id: uuid("b2"), name: "Emanuel", role: "Crédito", supervisor: false, viewAll: false },
  { id: uuid("b3"), name: "Larissa", role: "Engenharia, FGTS e Jurídico", supervisor: false, viewAll: false },
  { id: uuid("b4"), name: "Augusto", role: "Jurídico", supervisor: false, viewAll: false },
  { id: uuid("b5"), name: "Juliana", role: "Finalização (Registro)", supervisor: false, viewAll: false }
];

export const DEMO_OUTSIDER_ID = uuid("ff");

const byName = (name: string) => DEMO_PROFILES.find((profile) => profile.name === name)!.id;

export interface DemoStep {
  id: string;
  name: string;
  owners: string[];
  reference: number;
}

/** IDs das etapas confirmados na listagem banker; referência de ativos em 14/12/2026. */
export const DEMO_STEPS: DemoStep[] = [
  { id: "11158", name: "Prospecção", owners: [byName("Tailainy")], reference: 107 },
  { id: "11159", name: "Crédito", owners: [byName("Emanuel")], reference: 53 },
  { id: "11161", name: "Engenharia", owners: [byName("Larissa")], reference: 34 },
  { id: "11162", name: "FGTS", owners: [byName("Larissa")], reference: 5 },
  { id: "11163", name: "Jurídico", owners: [byName("Larissa"), byName("Augusto")], reference: 37 },
  { id: "11164", name: "Finalização", owners: [byName("Juliana")], reference: 46 }
];

export function demoProfileByName(name: string): DemoProfile {
  const profile = DEMO_PROFILES.find((candidate) => candidate.name === name);
  if (!profile) throw new Error(`Perfil de demonstração inexistente: ${name}`);
  return profile;
}

export const DEMO_DIRECTORY: Record<string, string> = Object.fromEntries(
  DEMO_PROFILES.map((profile) => [profile.id, profile.name])
);
