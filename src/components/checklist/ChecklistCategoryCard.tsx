import { ChecklistCategory } from "../../types/checklist";
import { ChecklistItemRow } from "./ChecklistItemRow";

interface Props {
  category: ChecklistCategory;
  checkedItems: Record<string, boolean>;
  onToggle: (itemKey: string) => void;
}

/** Alerts of a category are shown once, in the result's alert box, not repeated here. */
export function ChecklistCategoryCard({ category, checkedItems, onToggle }: Props) {
  if (category.items.length === 0) return null;

  const done = category.items.filter((item) => checkedItems[`${category.id}:${item.id}`]).length;

  return (
    <article className="surface p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-base font-bold text-ink">{category.title}</h3>
        <span className="shrink-0 text-sm tabular-nums text-ink-muted">
          {done}/{category.items.length}
        </span>
      </div>
      {category.note && <p className="mt-1 text-sm text-ink-muted">{category.note}</p>}

      <ul className="mt-3 divide-y divide-slate-100">
        {category.items.map((item) => {
          const key = `${category.id}:${item.id}`;
          return <ChecklistItemRow key={key} item={item} checked={Boolean(checkedItems[key])} onToggle={() => onToggle(key)} />;
        })}
      </ul>
    </article>
  );
}
