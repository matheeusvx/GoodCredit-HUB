import { ChecklistItem } from "../../types/checklist";

interface Props {
  item: ChecklistItem;
  checked: boolean;
  onToggle: () => void;
}

export function ChecklistItemRow({ item, checked, onToggle }: Props) {
  return (
    <li>
      <label className="flex cursor-pointer items-start gap-3 py-2.5 text-sm">
        <input
          type="checkbox"
          checked={checked}
          onChange={onToggle}
          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-goodgreen-600"
        />
        <span className={checked ? "text-ink-muted line-through" : "text-ink"}>{item.label}</span>
      </label>
    </li>
  );
}
