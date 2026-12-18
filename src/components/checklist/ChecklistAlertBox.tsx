import { ChecklistAlert } from "../../types/checklist";

interface Props {
  alerts: ChecklistAlert[];
}

const toneClass = {
  danger: "font-semibold text-red-700",
  warning: "text-amber-900",
  info: "text-goodblue-700"
};

export function ChecklistAlertBox({ alerts }: Props) {
  if (alerts.length === 0) return null;

  return (
    <section className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4">
      <h3 className="text-sm font-bold text-amber-900">Atenção</h3>
      <ul className="mt-2 space-y-1.5 text-sm leading-6">
        {alerts.map((alert) => (
          <li key={alert.id} className={toneClass[alert.tone ?? "warning"]}>
            {alert.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
