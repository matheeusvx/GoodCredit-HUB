/**
 * Busca local do Fluxograma. Indexa apenas o conteúdo aprovado do banco selecionado: etapas,
 * siglas, condições, post-its, prazos, sistemas, alertas e itens de checklist, inclusive de ramos
 * fora do percurso atual. Não altera decisões, perfil, marcações ou andamento.
 */
import { AGENTS, agentTasksForEdge, agentTasksForNode } from "./fluxogramaData";
import { allNodeChecklists, nodeLabel, phaseTitle, resolveFlow } from "./fluxogramaFlow";
import { linksForBank, linksForNode } from "./fluxogramaLinks";
import type { BankId } from "./fluxogramaTypes";

export function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[-_/.,;:·()?!"'“”–—]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface SearchField {
  label: string;
  text: string;
  /** Peso do campo: títulos e siglas valem mais que texto de apoio. */
  weight: number;
}

export interface SearchDoc {
  key: string;
  type: "etapa" | "nota" | "link";
  targetId: string;
  title: string;
  context: string;
  phase: string;
  order: number;
  fields: SearchField[];
  exact: string[];
}

export interface SearchSnippet {
  label: string;
  text: string;
  /** Intervalos [início, fim) do trecho a destacar. */
  marks: Array<[number, number]>;
}

export interface SearchResult {
  key: string;
  type: "etapa" | "nota" | "link";
  targetId: string;
  title: string;
  context: string;
  phase: string;
  score: number;
  snippet: SearchSnippet;
  terms: string[];
}

const indexCache = new Map<BankId, SearchDoc[]>();

export function buildSearchIndex(bank: BankId): SearchDoc[] {
  const cached = indexCache.get(bank);
  if (cached) return cached;
  const flow = resolveFlow(bank);
  const docs: SearchDoc[] = [];

  flow.nodes.forEach((node, order) => {
    const fields: SearchField[] = [
      { label: "Etapa", text: node.title, weight: 6 },
      ...(node.code ? [{ label: "Número", text: node.code, weight: 5 }] : []),
      { label: "Fase", text: phaseTitle(node.phase), weight: 1 },
      { label: "Objetivo", text: node.objective, weight: 2 },
      ...node.actions.map((text) => ({ label: "Como fazer", text, weight: 2 })),
      ...node.conditions.map((text) => ({ label: "Condição", text, weight: 2 })),
      ...node.alerts.map((text) => ({ label: "Atenção", text, weight: 2 })),
      ...(node.deadline ? [{ label: "Prazo", text: `Prazo · ${node.deadline}`, weight: 3 }] : []),
      ...(node.system ? [{ label: "Sistema", text: node.system, weight: 4 }] : []),
      ...(node.finalNote ? [{ label: "Orientação final", text: node.finalNote, weight: 2 }] : []),
      ...allNodeChecklists(node, bank).flatMap((group) => [
        { label: "Checklist", text: group.title, weight: 2 },
        ...group.items.map((item) => ({ label: `Checklist · ${group.title}`, text: item.text, weight: 2 }))
      ]),
      ...node.keywords.map((text) => ({ label: "Termo relacionado", text, weight: 1 })),
      ...agentFields(agentTasksForNode(node.id).tasks),
      ...agentFields(agentTasksForNode(node.id).reminders, "Lembrete"),
      // Atalhos pesam pouco na etapa: o documento próprio do atalho aparece na busca com a instituição.
      ...linksForNode(node.id, bank).map((link) => ({
        label: "Consulta rápida",
        text: `${link.label} · ${link.institution} · ${link.keywords.join(", ")}`,
        weight: 0.1
      }))
    ];
    docs.push({
      key: `etapa:${node.id}`,
      type: "etapa",
      targetId: node.id,
      title: nodeLabel(node),
      context: node.kind === "decisao" ? "Decisão" : node.kind === "fim" ? "Final" : "Etapa",
      phase: phaseTitle(node.phase),
      order,
      fields,
      exact: [node.title, node.code ?? "", node.system ?? "", ...node.keywords].map(normalizeSearch).filter(Boolean)
    });
  });

  flow.edges.forEach((edge, index) => {
    const source = flow.nodeById.get(edge.from)!;
    const target = flow.nodeById.get(edge.to)!;
    docs.push({
      key: `nota:${edge.id}`,
      type: "nota",
      targetId: edge.id,
      title: edge.label,
      context: `Post-it · ${source.title} → ${target.title}`,
      phase: phaseTitle(source.phase),
      order: flow.nodes.length + index,
      fields: [
        { label: "Post-it", text: edge.label, weight: 4 },
        { label: "Ligação", text: `${nodeLabel(source)} → ${nodeLabel(target)}`, weight: 1 },
        ...agentFields(agentTasksForEdge(edge.id))
      ],
      exact: [normalizeSearch(edge.label)]
    });
  });

  // Consultas rápidas: o resultado mostra a instituição e leva à primeira etapa em que o atalho é usado.
  linksForBank(bank).forEach((link, index) => {
    const node = flow.nodeById.get(link.nodes[0]);
    if (!node) return;
    docs.push({
      key: `link:${link.id}`,
      type: "link",
      targetId: node.id,
      title: link.label,
      context: `Consulta rápida · ${link.institution} · em ${nodeLabel(node)}`,
      phase: phaseTitle(node.phase),
      order: flow.nodes.length + flow.edges.length + index,
      fields: [
        { label: "Consulta rápida", text: link.label, weight: 6 },
        { label: "Instituição", text: link.institution, weight: 5 },
        { label: "Para que serve", text: link.description, weight: 2 },
        ...link.keywords.map((text) => ({ label: "Termo relacionado", text, weight: 3 }))
      ],
      exact: [link.label, link.short, link.institution, ...link.keywords].map(normalizeSearch)
    });
  });

  indexCache.set(bank, docs);
  return docs;
}

function agentFields(tasks: ReturnType<typeof agentTasksForEdge>, prefix = "Agente"): SearchField[] {
  return tasks.flatMap((task) => [
    { label: prefix, text: `${AGENTS[task.agent].name} · ${task.task}`, weight: 4 },
    { label: `${prefix} · orientação`, text: task.guidance, weight: 2 },
    ...(task.keywords ?? []).map((text) => ({ label: `${prefix} · termo relacionado`, text, weight: 1 }))
  ]);
}

function markTerms(text: string, terms: string[]): Array<[number, number]> {
  // Mapeia posições do texto normalizado de volta ao original, caractere a caractere.
  const map: number[] = [];
  let normalized = "";
  for (let index = 0; index < text.length; index += 1) {
    const piece = normalizeSearch(text[index]) || " ";
    for (const char of piece) {
      if (char === " " && normalized.endsWith(" ")) continue;
      normalized += char;
      map.push(index);
    }
  }
  const marks: Array<[number, number]> = [];
  for (const term of terms) {
    let from = 0;
    while (term && from <= normalized.length) {
      const at = normalized.indexOf(term, from);
      if (at < 0) break;
      const start = map[at];
      const end = (map[at + term.length - 1] ?? text.length - 1) + 1;
      marks.push([start, end]);
      from = at + term.length;
    }
  }
  marks.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const mark of marks) {
    const last = merged[merged.length - 1];
    if (last && mark[0] <= last[1]) last[1] = Math.max(last[1], mark[1]);
    else merged.push([...mark]);
  }
  return merged;
}

function trimSnippet(text: string, marks: Array<[number, number]>): { text: string; marks: Array<[number, number]> } {
  const limit = 110;
  if (text.length <= limit || marks.length === 0) return { text, marks };
  const start = Math.max(0, marks[0][0] - 40);
  const end = Math.min(text.length, start + limit);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  const slice = text.slice(start, end);
  return {
    text: `${prefix}${slice}${suffix}`,
    marks: marks
      .filter(([a]) => a >= start && a < end)
      .map(([a, b]) => [a - start + prefix.length, Math.min(b, end) - start + prefix.length] as [number, number])
  };
}

export function searchTerms(query: string): string[] {
  return normalizeSearch(query).split(" ").filter(Boolean);
}

export function searchFlow(bank: BankId, query: string, limit = 30): SearchResult[] {
  const normalizedQuery = normalizeSearch(query);
  const terms = searchTerms(query);
  if (!terms.length) return [];
  const results: SearchResult[] = [];

  for (const doc of buildSearchIndex(bank)) {
    const fieldTexts = doc.fields.map((field) => normalizeSearch(field.text));
    const all = fieldTexts.join(" | ");
    if (!terms.every((term) => all.includes(term))) continue;

    let score = 0;
    if (doc.exact.includes(normalizedQuery)) score += 1000;
    const titleText = fieldTexts[0];
    if (titleText === normalizedQuery) score += 400;
    if (terms.every((term) => titleText.includes(term))) score += 300;
    doc.fields.forEach((field, index) => {
      const text = fieldTexts[index];
      for (const term of terms) {
        if (!text.includes(term)) continue;
        const wordStart = new RegExp(`(^| )${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(text);
        score += field.weight * (wordStart ? 10 : 4);
      }
    });
    if (doc.type === "nota") score -= 5;
    // Etapas vêm antes do atalho quando o termo só aparece no apoio da etapa.
    if (doc.type === "link" && !doc.exact.includes(normalizedQuery)) score -= 20;

    // Trecho: campo que reúne mais termos, preferindo o de maior peso.
    let best = 0;
    let bestHits = -1;
    doc.fields.forEach((field, index) => {
      const hits = terms.filter((term) => fieldTexts[index].includes(term)).length;
      if (hits > bestHits || (hits === bestHits && field.weight > doc.fields[best].weight)) {
        best = index;
        bestHits = hits;
      }
    });
    const field = doc.fields[best];
    const snippet = trimSnippet(field.text, markTerms(field.text, terms));

    results.push({
      key: doc.key,
      type: doc.type,
      targetId: doc.targetId,
      title: doc.title,
      context: doc.context,
      phase: doc.phase,
      score: score - doc.order * 0.01,
      snippet: { label: field.label, ...snippet },
      terms
    });
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}

export { markTerms as highlightRanges };
