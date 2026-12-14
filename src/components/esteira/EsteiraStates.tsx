import { CheckCircle2, CloudOff, Hourglass, Inbox, LockKeyhole, LogIn, RefreshCw, SearchX, WifiOff } from "lucide-react";
import type { ReactNode } from "react";

function StateCard({
  icon,
  title,
  children,
  action,
  tone = "slate",
  role
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  action?: ReactNode;
  tone?: "slate" | "green" | "amber" | "red";
  role?: "alert" | "status";
}) {
  const toneClass = {
    slate: "bg-slate-100 text-ink-soft",
    green: "bg-goodgreen-50 text-goodgreen-700",
    amber: "bg-amber-50 text-amber-800",
    red: "bg-rose-50 text-rose-700"
  }[tone];
  return (
    <div role={role} className="flex flex-col items-center px-6 py-12 text-center">
      <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${toneClass}`}>{icon}</span>
      <h2 className="mt-4 font-sans tracking-normal text-base font-bold text-ink">{title}</h2>
      <div className="mt-1.5 max-w-md text-sm leading-6 text-ink-muted">{children}</div>
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

const iconClass = "h-5 w-5";

export function AwaitingFirstSync({ onRetry }: { onRetry: () => void }) {
  return (
    <StateCard icon={<Hourglass className={iconClass} />} title="Aguardando a primeira sincronização com o Rauzee" tone="amber" role="status"
      action={<button type="button" className="btn-muted" onClick={onRetry}><RefreshCw className="h-4 w-4" />Atualizar lista</button>}>
      Ainda não houve uma carga bem-sucedida de processos. A carteira vazia não significa que não há atendimentos pendentes.
    </StateCard>
  );
}

export function NoResults({ onClear }: { onClear: () => void }) {
  return (
    <StateCard icon={<SearchX className={iconClass} />} title="Nenhum processo encontrado com estes filtros" role="status"
      action={<button type="button" className="btn-muted" onClick={onClear}>Limpar filtros</button>}>
      A busca considera a carteira inteira, não apenas a página exibida. Revise o nome, a etiqueta exata ou o período sem atualização.
    </StateCard>
  );
}

export function QueueClear({ queueLabel, onShowAll }: { queueLabel: string; onShowAll: () => void }) {
  return (
    <StateCard icon={<CheckCircle2 className={iconClass} />} title={`Fila em dia: nada em “${queueLabel}”`} tone="green" role="status"
      action={<button type="button" className="btn-muted" onClick={onShowAll}>Ver todos os processos</button>}>
      Não há processos nesta fila com os filtros atuais.
    </StateCard>
  );
}

export function EmptyPortfolio() {
  return (
    <StateCard icon={<Inbox className={iconClass} />} title="Nenhum processo ativo na sua carteira" role="status">
      A última sincronização não trouxe processos ativos nas etapas sob sua responsabilidade. Se isso parecer incorreto, fale com a supervisão.
    </StateCard>
  );
}

export function AccessDenied() {
  return (
    <StateCard icon={<LockKeyhole className={iconClass} />} title="Acesso restrito à Esteira de Atendimento" tone="amber" role="alert">
      Sua conta ainda não está habilitada na equipe da esteira. Peça à supervisão para liberar o seu acesso.
    </StateCard>
  );
}

export function SessionExpired({ onSignIn }: { onSignIn: () => void }) {
  return (
    <StateCard icon={<LogIn className={iconClass} />} title="Sua sessão expirou" tone="amber" role="alert"
      action={<button type="button" className="btn-primary" onClick={onSignIn}><LogIn className="h-4 w-4" />Entrar novamente</button>}>
      Por segurança, entre de novo para continuar. Você voltará para a Esteira de Atendimento.
    </StateCard>
  );
}

export function LoadFailure({ network, onRetry }: { network: boolean; onRetry: () => void }) {
  return (
    <StateCard icon={network ? <WifiOff className={iconClass} /> : <CloudOff className={iconClass} />}
      title={network ? "Sem comunicação com o Hub" : "A esteira não respondeu"} tone="red" role="alert"
      action={<button type="button" className="btn-primary" onClick={onRetry}><RefreshCw className="h-4 w-4" />Tentar novamente</button>}>
      {network
        ? "Verifique a conexão e tente novamente. Nenhum dado exibido foi alterado."
        : "O serviço da esteira está indisponível no momento. Tente novamente em instantes."}
    </StateCard>
  );
}
