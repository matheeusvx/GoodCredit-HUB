/**
 * Preferências de visualização da Esteira. Guardam só escolhas de interface (modo e colunas),
 * nunca dados de clientes, por isso podem ficar no localStorage do navegador.
 */

export type EsteiraView = "lista" | "tabela" | "planilha" | "kanban";

export const ESTEIRA_VIEWS: Array<{ value: EsteiraView; label: string; hint: string }> = [
  { value: "lista", label: "Lista", hint: "Um cartão por cliente, com o essencial" },
  { value: "tabela", label: "Tabela", hint: "Uma linha por cliente, em colunas" },
  { value: "planilha", label: "Planilha", hint: "Todas as informações, com colunas à sua escolha" },
  { value: "kanban", label: "Kanban", hint: "Clientes agrupados por etapa" }
];

export type SheetColumn =
  | "source_id"
  | "step"
  | "owner"
  | "phone"
  | "due"
  | "next_contact_on"
  | "next_action"
  | "contact_target"
  | "last_contact_at"
  | "last_attempt_at"
  | "idle"
  | "source_updated_at"
  | "tags"
  | "pendencies"
  | "source_created_at";

export const SHEET_COLUMNS: Array<{ value: SheetColumn; label: string }> = [
  { value: "source_id", label: "Nº do processo" },
  { value: "step", label: "Etapa" },
  { value: "owner", label: "Responsável" },
  { value: "phone", label: "Telefone" },
  { value: "due", label: "Situação do retorno" },
  { value: "next_contact_on", label: "Data do retorno" },
  { value: "next_action", label: "Próxima ação" },
  { value: "contact_target", label: "Falar com" },
  { value: "last_contact_at", label: "Último contato" },
  { value: "last_attempt_at", label: "Última tentativa" },
  { value: "idle", label: "Dias parado" },
  { value: "source_updated_at", label: "Última movimentação" },
  { value: "tags", label: "Etiquetas" },
  { value: "pendencies", label: "Pendências" },
  { value: "source_created_at", label: "Criado em" }
];

export const DEFAULT_SHEET_COLUMNS: SheetColumn[] = [
  "source_id",
  "step",
  "owner",
  "phone",
  "due",
  "next_contact_on",
  "next_action",
  "last_contact_at",
  "idle"
];

const VIEW_KEY = "goodcredit.esteira.view";
const COLUMNS_KEY = "goodcredit.esteira.sheetColumns";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function storage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function isEsteiraView(value: unknown): value is EsteiraView {
  return ESTEIRA_VIEWS.some((view) => view.value === value);
}

export function loadView(store: StorageLike | null = storage()): EsteiraView {
  const saved = store?.getItem(VIEW_KEY);
  return isEsteiraView(saved) ? saved : "lista";
}

export function saveView(view: EsteiraView, store: StorageLike | null = storage()): void {
  try {
    store?.setItem(VIEW_KEY, view);
  } catch {
    // Preferência opcional: sem armazenamento, só não fica salva.
  }
}

/** Mantém a ordem canônica, ignora valores desconhecidos e nunca devolve lista vazia. */
export function normalizeColumns(value: unknown): SheetColumn[] {
  if (!Array.isArray(value)) return [...DEFAULT_SHEET_COLUMNS];
  const chosen = new Set(value.filter((entry): entry is SheetColumn => SHEET_COLUMNS.some((column) => column.value === entry)));
  const ordered = SHEET_COLUMNS.map((column) => column.value).filter((column) => chosen.has(column));
  return ordered.length ? ordered : [...DEFAULT_SHEET_COLUMNS];
}

export function loadColumns(store: StorageLike | null = storage()): SheetColumn[] {
  try {
    const raw = store?.getItem(COLUMNS_KEY);
    return normalizeColumns(raw ? JSON.parse(raw) : null);
  } catch {
    return [...DEFAULT_SHEET_COLUMNS];
  }
}

export function saveColumns(columns: SheetColumn[], store: StorageLike | null = storage()): void {
  try {
    store?.setItem(COLUMNS_KEY, JSON.stringify(normalizeColumns(columns)));
  } catch {
    // Idem: preferência opcional.
  }
}
