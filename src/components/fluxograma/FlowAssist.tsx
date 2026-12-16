/**
 * Apoio à tarefa: dicas dos agentes (ⓘ), atalhos de consulta e o menu "Links úteis".
 * Nada aqui avança o percurso, envia dados ou abre páginas sem um clique explícito.
 */
import { Check, Copy, ExternalLink, Info, Link2, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject
} from "react";
import { createPortal } from "react-dom";
import { AGENTS, CHATGPT_URL } from "./fluxogramaData";
import { LINK_TOPICS, linksForBank, type UsefulLink } from "./fluxogramaLinks";
import type { AgentId, AgentTask, BankId } from "./fluxogramaTypes";
import { Highlight } from "./fluxogramaUi";

/* ---------- Posição de camadas flutuantes, fora da área transformada do mapa ---------- */

function useAnchoredPosition(open: boolean, anchor: RefObject<HTMLElement | null>, width: number) {
  const [style, setStyle] = useState<CSSProperties>({ visibility: "hidden" });
  const popoverRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    let frame = 0;
    const place = () => {
      const box = anchor.current?.getBoundingClientRect();
      if (!box) return;
      const height = popoverRef.current?.offsetHeight ?? 140;
      const margin = 8;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const w = Math.min(width, vw - margin * 2);
      let left = box.left + box.width / 2 - w / 2;
      left = Math.max(margin, Math.min(left, vw - w - margin));
      const below = box.bottom + 8;
      const top = below + height > vh - margin && box.top - 8 - height > margin ? box.top - 8 - height : below;
      setStyle((current) =>
        current.left === left && current.top === top && current.width === w ? current : { position: "fixed", left, top, width: w }
      );
      // Acompanha o mapa enquanto ele se move por roda ou arraste.
      frame = window.requestAnimationFrame(place);
    };
    place();
    return () => window.cancelAnimationFrame(frame);
  }, [anchor, open, width]);

  return { style, popoverRef };
}

function useDismiss(open: boolean, close: (restoreFocus: boolean) => void, refs: Array<RefObject<HTMLElement | null>>) {
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (refs.some((ref) => ref.current?.contains(target))) return;
      close(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close(true);
      }
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [close, open, refs]);
}

/* ---------- ⓘ do agente ---------- */

/**
 * Abre por foco, cursor ou toque. Esc ou toque fora dispensam. O clique fixa a dica aberta e não
 * seleciona o cartão nem avança o percurso.
 */
export function AgentInfoButton({ agent, className = "" }: { agent: AgentId; className?: string }) {
  const info = AGENTS[agent];
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | null>(null);
  const id = useId();
  const { style, popoverRef } = useAnchoredPosition(open, buttonRef, 272);

  const cancelClose = () => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const close = useCallback((restoreFocus: boolean) => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    setOpen(false);
    setPinned(false);
    if (restoreFocus) buttonRef.current?.focus();
  }, []);
  const scheduleClose = () => {
    if (pinned) return;
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpen(false), 160);
  };
  useEffect(() => () => cancelClose(), []);
  useDismiss(open, close, [buttonRef, popoverRef]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={`Sobre o ${info.name}`}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          cancelClose();
          if (pinned) close(false);
          else {
            setOpen(true);
            setPinned(true);
          }
        }}
        onPointerEnter={(event) => {
          if (event.pointerType !== "mouse") return;
          cancelClose();
          setOpen(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") scheduleClose();
        }}
        onFocus={() => {
          cancelClose();
          setOpen(true);
        }}
        onBlur={(event) => {
          if (popoverRef.current?.contains(event.relatedTarget as Node)) return;
          if (!pinned) scheduleClose();
        }}
        className={`relative inline-grid h-4 w-4 shrink-0 place-items-center rounded-full text-goodgreen-800 outline-none transition-colors before:absolute before:-inset-2 before:content-[''] hover:bg-goodgreen-100 focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${className}`}
      >
        <Info className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <div
            ref={popoverRef}
            id={id}
            role="dialog"
            aria-label={`Sobre o ${info.name}`}
            data-map-overlay
            onPointerEnter={cancelClose}
            onPointerLeave={(event) => {
              if (event.pointerType === "mouse") scheduleClose();
            }}
            onBlur={(event) => {
              const next = event.relatedTarget as Node | null;
              if (next && (popoverRef.current?.contains(next) || buttonRef.current?.contains(next))) return;
              if (!pinned) scheduleClose();
            }}
            className="flx-pop z-[80] rounded-xl border border-slate-200 bg-white p-3 text-left text-sm leading-relaxed text-ink shadow-lift"
            style={style}
          >
            <p>{info.about}</p>
            <a
              href={CHATGPT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-goodgreen-800 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
            >
              Abrir ChatGPT · acesso geral
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only">(abre em nova aba)</span>
            </a>
            <p className="mt-1.5 text-xs text-ink-muted">O Hub não envia nada ao ChatGPT. Confira o resultado na fonte oficial.</p>
          </div>,
          document.body
        )}
    </>
  );
}

/** Nome do agente com ⓘ, como aparece no cartão e no painel. */
export function AgentName({ agent, tone = "card" }: { agent: AgentId; tone?: "card" | "panel" }) {
  return (
    <span className={`inline-flex items-center gap-1 font-semibold text-goodgreen-900 ${tone === "card" ? "text-[11px]" : "text-sm"}`}>
      {AGENTS[agent].name}
      <AgentInfoButton agent={agent} />
    </span>
  );
}

/** Orientações do agente no início do painel: cada tarefa diz qual agente usar e para quê. */
export function AgentGuidance({
  tasks,
  reminders = [],
  terms
}: {
  tasks: AgentTask[];
  reminders?: AgentTask[];
  terms?: string[];
}) {
  if (!tasks.length && !reminders.length) return null;
  return (
    <section className="border-t border-slate-100 px-5 py-4" aria-label="Agente de apoio">
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Agente de apoio</h3>
      <ul className="space-y-2">
        {tasks.map((task) => (
          <AgentTaskItem key={task.id} task={task} terms={terms} />
        ))}
        {reminders.map((task) => (
          <AgentTaskItem key={task.id} task={task} terms={terms} reminder />
        ))}
      </ul>
      <p className="mt-2 text-xs text-ink-muted">Apoio opcional, fora do Hub. Não substitui a fonte oficial nem a decisão do banco.</p>
    </section>
  );
}

function AgentTaskItem({ task, terms, reminder }: { task: AgentTask; terms?: string[]; reminder?: boolean }) {
  return (
    <li className="rounded-xl bg-goodgreen-50/70 px-3 py-2.5 ring-1 ring-goodgreen-200">
      <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
        {reminder && <span className="text-xs font-semibold uppercase tracking-wide text-goodgreen-700">Lembrete ·</span>}
        <AgentName agent={task.agent} tone="panel" />
        <span aria-hidden="true" className="text-goodgreen-700">
          ·
        </span>
        <span className="font-semibold text-goodgreen-900">
          <Highlight text={task.task} terms={terms} />
        </span>
      </p>
      <p className="mt-1 text-sm leading-relaxed text-ink">
        <Highlight text={task.guidance} terms={terms} />
      </p>
    </li>
  );
}

/* ---------- Atalhos de consulta ---------- */

export function newTabLabel(link: UsefulLink): string {
  return `Abrir ${link.label} em nova aba`;
}

/** Atalho curto do cartão: abre o destino público em nova aba. */
export function LinkChip({ link, size = "card" }: { link: UsefulLink; size?: "card" | "list" }) {
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={newTabLabel(link)}
      title={`${link.label} · abre em nova aba`}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
      className={`relative inline-flex shrink-0 items-center gap-0.5 rounded-md border border-slate-200 bg-white font-semibold text-ink-soft outline-none transition-colors before:absolute before:-inset-y-1.5 before:-inset-x-0.5 before:content-[''] hover:border-goodgreen-400 hover:text-goodgreen-800 focus-visible:ring-2 focus-visible:ring-goodgreen-400 ${
        size === "card" ? "px-1.5 py-0.5 text-[10.5px]" : "px-2 py-1 text-xs"
      }`}
    >
      {link.short}
      <span aria-hidden="true">↗</span>
    </a>
  );
}

function useCopyLink() {
  const [copied, setCopied] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);
  const copy = useCallback(async (link: UsefulLink) => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(link.url);
      setFailed(null);
      setCopied(link.id);
    } catch {
      setCopied(null);
      setFailed(link.id);
    }
    timer.current = window.setTimeout(() => {
      setCopied(null);
      setFailed(null);
    }, 2200);
  }, []);
  return { copied, failed, copy };
}

/** Linha de consulta com abrir e copiar. Usada no painel e em "Links úteis". */
function QuickLinkRow({
  link,
  copied,
  failed,
  onCopy,
  terms
}: {
  link: UsefulLink;
  copied: boolean;
  failed: boolean;
  onCopy: () => void;
  terms?: string[];
}) {
  return (
    <li className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">
            <Highlight text={link.label} terms={terms} />
          </p>
          <p className="text-xs text-ink-muted">
            {link.institution}
            {link.guide ? " · guia de orientação" : ""}
          </p>
        </div>
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={newTabLabel(link)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-goodgreen-700 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 focus-visible:ring-offset-1"
        >
          Abrir <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>
      <p className="mt-1 text-sm leading-relaxed text-ink-soft">
        <Highlight text={link.description} terms={terms} />
      </p>
      {link.note && (
        <p className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs leading-relaxed text-ink-soft ring-1 ring-slate-200">
          {link.note.text}{" "}
          <a
            href={link.note.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-goodgreen-800 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
          >
            {link.note.sourceLabel}
            <span className="sr-only"> (abre em nova aba)</span>
          </a>
        </p>
      )}
      <button
        type="button"
        onClick={onCopy}
        className="mt-1.5 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-xs font-semibold text-ink-soft transition-colors hover:text-goodgreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-goodgreen-700" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
        {copied ? "Link copiado" : "Copiar link"}
      </button>
      <span className="sr-only" aria-live="polite">
        {copied ? `Link de ${link.label} copiado` : failed ? "Não foi possível copiar. Use o botão Abrir." : ""}
      </span>
      {failed && <span className="ml-2 text-xs text-ink-muted">Não foi possível copiar.</span>}
    </li>
  );
}

/** Seção "Consultas rápidas" do painel da etapa. */
export function QuickLinks({ links, terms }: { links: UsefulLink[]; terms?: string[] }) {
  const { copied, failed, copy } = useCopyLink();
  if (!links.length) return null;
  return (
    <section className="border-t border-slate-100 px-5 py-4">
      <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Consultas rápidas</h3>
      <ul className="space-y-2">
        {links.map((link) => (
          <QuickLinkRow
            key={link.id}
            link={link}
            copied={copied === link.id}
            failed={failed === link.id}
            onCopy={() => void copy(link)}
            terms={terms}
          />
        ))}
      </ul>
      <p className="mt-2 text-xs text-ink-muted">Sites públicos, em nova aba. O titular entra com a própria conta. Nunca peça senha ou código de acesso.</p>
    </section>
  );
}

/* ---------- Menu "Links úteis" da barra superior ---------- */

export function UsefulLinksMenu({ bank }: { bank: BankId }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const { style, popoverRef } = useAnchoredPosition(open, buttonRef, 380);
  const { copied, failed, copy } = useCopyLink();
  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) buttonRef.current?.focus();
  }, []);
  useDismiss(open, close, [buttonRef, popoverRef]);
  const links = linksForBank(bank);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label="Links úteis"
        onClick={() => setOpen((value) => !value)}
        className={`flx-press inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold shadow-sm transition-[color,background-color,border-color,transform] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300 ${
          open ? "border-goodgreen-400 bg-goodgreen-50 text-goodgreen-800" : "border-slate-200 bg-white text-ink-soft hover:border-goodgreen-300 hover:text-goodgreen-800"
        }`}
      >
        <Link2 className={`h-4 w-4 ${open ? "flx-icon-link" : ""}`} aria-hidden="true" />
        <span className="hidden sm:inline">Links úteis</span>
      </button>
      {open &&
        createPortal(
          <div
            ref={popoverRef}
            id={id}
            role="dialog"
            aria-label="Links úteis"
            className="flx-popover z-[70] flex max-h-[min(70vh,560px)] flex-col rounded-2xl border border-slate-200 bg-white shadow-lift"
            style={style}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
              <div>
                <p className="font-display text-base font-bold text-ink">Links úteis</p>
                <p className="text-xs text-ink-muted">Sites públicos, em nova aba. Sem envio de dados.</p>
              </div>
              <button
                type="button"
                aria-label="Fechar links úteis"
                onClick={() => close(true)}
                className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:bg-slate-100 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-goodgreen-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
              {LINK_TOPICS.map((topic, index) => {
                const items = links.filter((link) => link.topic === topic.id);
                if (!items.length) return null;
                return (
                  <section key={topic.id} className="flx-rise" style={{ "--flx-i": index } as CSSProperties}>
                    <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{topic.title}</h3>
                    <ul className="space-y-2">
                      {items.map((link) => (
                        <QuickLinkRow
                          key={link.id}
                          link={link}
                          copied={copied === link.id}
                          failed={failed === link.id}
                          onCopy={() => void copy(link)}
                        />
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
