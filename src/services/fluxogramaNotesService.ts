/**
 * Persistência de "Minhas anotações" do Fluxograma em public.fluxograma_notes.
 * Usa o cliente autenticado do Hub (chave pública + sessão). O isolamento é garantido pelo RLS no
 * banco; o filtro por user_id aqui é só uma segunda barreira. Nenhum texto de nota vai para logs,
 * URLs ou telemetria.
 */
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import {
  DEFAULT_NOTE_STYLE,
  NoteAlreadyExistsError,
  clampNoteHeight,
  clampNoteWidth,
  compactTextStyle,
  isNoteColor,
  sanitizeTextStyle,
  NotesUnavailableError,
  sanitizeDraft,
  type NoteDraft,
  type NoteRecord,
  type NotesBackend
} from "../components/fluxograma/fluxogramaNotes";

const TABLE = "fluxograma_notes";
const LEGACY_COLUMNS = "id, body, node_id, pos_x, pos_y, collapsed, width, height, color, transparent, version, created_at, updated_at";
const COLUMNS = `${LEGACY_COLUMNS}, style`;

export interface FluxogramaNoteRow {
  id: string;
  body: string;
  node_id: string | null;
  pos_x: number;
  pos_y: number;
  collapsed: boolean;
  width: number | null;
  height: number | null;
  color: string | null;
  transparent: boolean | null;
  /** Ausente enquanto a migração 202612160002 não foi aplicada. */
  style?: unknown;
  version: number;
  created_at: string;
  updated_at: string;
}

export function mapNoteRow(row: FluxogramaNoteRow): NoteRecord {
  return {
    id: row.id,
    text: row.body ?? "",
    nodeId: row.node_id,
    x: Number(row.pos_x) || 0,
    y: Number(row.pos_y) || 0,
    collapsed: Boolean(row.collapsed),
    width: clampNoteWidth(row.width ?? undefined),
    height: clampNoteHeight(row.height ?? undefined),
    color: isNoteColor(row.color) ? row.color : DEFAULT_NOTE_STYLE.color,
    transparent: Boolean(row.transparent),
    style: sanitizeTextStyle(row.style),
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function toColumns(draft: NoteDraft, withStyle: boolean) {
  const clean = sanitizeDraft(draft);
  const base = {
    body: clean.text,
    node_id: clean.nodeId,
    pos_x: clean.x,
    pos_y: clean.y,
    collapsed: clean.collapsed,
    width: clean.width,
    height: clean.height,
    color: clean.color,
    transparent: clean.transparent
  };
  return withStyle ? { ...base, style: compactTextStyle(clean.style) } : base;
}

/** A coluna `style` ainda não existe: segue com as colunas anteriores e desliga a escrita. */
export function isMissingStyleColumn(error: Pick<PostgrestError, "code" | "message">): boolean {
  const message = error.message ?? "";
  return (error.code === "42703" || error.code === "PGRST204") && /\bstyle\b/.test(message);
}

/** Tabela ausente (migração não aplicada) vira indisponibilidade, sem bloquear o mapa. */
export function isMissingTable(error: Pick<PostgrestError, "code" | "message">): boolean {
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  return /fluxograma_notes/.test(error.message ?? "") && /(does not exist|schema cache|not find)/i.test(error.message ?? "");
}

function fail(error: PostgrestError): never {
  if (isMissingTable(error)) throw new NotesUnavailableError();
  if (error.code === "23505") throw new NoteAlreadyExistsError();
  // Mensagem genérica: o erro do banco não deve carregar o texto da nota para a interface.
  throw new Error("Não foi possível salvar");
}

export function createSupabaseNotesBackend(client: SupabaseClient, userId: string): NotesBackend {
  let withStyle = true;
  const columns = () => (withStyle ? COLUMNS : LEGACY_COLUMNS);

  /** Executa com a coluna de estilo; se o banco ainda não a tiver, repete sem ela uma única vez. */
  async function run<T>(query: () => PromiseLike<{ data: T; error: PostgrestError | null }>): Promise<T> {
    let { data, error } = await query();
    if (error && withStyle && isMissingStyleColumn(error)) {
      withStyle = false;
      ({ data, error } = await query());
    }
    if (error) fail(error);
    return data;
  }

  return {
    supportsStyle: () => withStyle,
    async list() {
      const data = await run(() =>
        client.from(TABLE).select(columns()).eq("user_id", userId).order("updated_at", { ascending: false }).limit(500)
      );
      return (data as unknown as FluxogramaNoteRow[]).map(mapNoteRow);
    },
    async create(id, draft) {
      const data = await run(() =>
        client
          .from(TABLE)
          .insert({ id, user_id: userId, ...toColumns(draft, withStyle) })
          .select(columns())
          .single()
      );
      return mapNoteRow(data as unknown as FluxogramaNoteRow);
    },
    async update(id, expectedVersion, draft) {
      const data = await run(() =>
        client
          .from(TABLE)
          .update(toColumns(draft, withStyle))
          .eq("id", id)
          .eq("user_id", userId)
          .eq("version", expectedVersion)
          .select(columns())
          .maybeSingle()
      );
      return data ? mapNoteRow(data as unknown as FluxogramaNoteRow) : null;
    },
    async get(id) {
      const data = await run(() => client.from(TABLE).select(columns()).eq("id", id).eq("user_id", userId).maybeSingle());
      return data ? mapNoteRow(data as unknown as FluxogramaNoteRow) : null;
    },
    async remove(id) {
      const { error } = await client.from(TABLE).delete().eq("id", id).eq("user_id", userId);
      if (error) fail(error);
    }
  };
}
