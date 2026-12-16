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
  isNoteColor,
  NotesUnavailableError,
  sanitizeDraft,
  type NoteDraft,
  type NoteRecord,
  type NotesBackend
} from "../components/fluxograma/fluxogramaNotes";

const TABLE = "fluxograma_notes";
const COLUMNS = "id, body, node_id, pos_x, pos_y, collapsed, width, height, color, transparent, version, created_at, updated_at";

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
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function toColumns(draft: NoteDraft) {
  const clean = sanitizeDraft(draft);
  return {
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
  return {
    async list() {
      const { data, error } = await client
        .from(TABLE)
        .select(COLUMNS)
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(500);
      if (error) fail(error);
      return (data as FluxogramaNoteRow[]).map(mapNoteRow);
    },
    async create(id, draft) {
      const { data, error } = await client
        .from(TABLE)
        .insert({ id, user_id: userId, ...toColumns(draft) })
        .select(COLUMNS)
        .single();
      if (error) fail(error);
      return mapNoteRow(data as FluxogramaNoteRow);
    },
    async update(id, expectedVersion, draft) {
      const { data, error } = await client
        .from(TABLE)
        .update(toColumns(draft))
        .eq("id", id)
        .eq("user_id", userId)
        .eq("version", expectedVersion)
        .select(COLUMNS)
        .maybeSingle();
      if (error) fail(error);
      return data ? mapNoteRow(data as FluxogramaNoteRow) : null;
    },
    async get(id) {
      const { data, error } = await client.from(TABLE).select(COLUMNS).eq("id", id).eq("user_id", userId).maybeSingle();
      if (error) fail(error);
      return data ? mapNoteRow(data as FluxogramaNoteRow) : null;
    },
    async remove(id) {
      const { error } = await client.from(TABLE).delete().eq("id", id).eq("user_id", userId);
      if (error) fail(error);
    }
  };
}
